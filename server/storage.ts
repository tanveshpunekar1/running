import { 
  users, runs, runPoints, tiles, tileOwnerships, userStats, competitions, competitionEntries,
  type User, type InsertUser, type Run, type RunPoint, type Tile, type TileOwnership, 
  type UserStats, type Competition, type CompetitionEntry, type LeaderboardEntry
} from "@shared/schema";
import { db } from "./db";
import { eq, desc, and, sql, gte, lte } from "drizzle-orm";
import { randomUUID } from "crypto";

const GRID_SIZE = 0.001;
const TILE_AREA_KM2 = 0.01;

export interface IStorage {
  getUser(id: string): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  createUser(user: Omit<User, "id" | "createdAt">): Promise<User>;
  
  createRun(userId: string): Promise<Run>;
  getRun(id: string): Promise<Run | undefined>;
  getRunsByUser(userId: string): Promise<Run[]>;
  addRunPoint(runId: string, lat: number, lng: number, seq: number): Promise<RunPoint>;
  getRunPoints(runId: string): Promise<RunPoint[]>;
  endRun(runId: string, distanceKm: number, durationSec: number, avgPace: string, calories: number): Promise<Run>;
  
  captureTile(lat: number, lng: number, userId: string, runId?: string): Promise<TileOwnership | null>;
  getTilesAround(lat: number, lng: number, radiusKm: number): Promise<(Tile & { ownership: (TileOwnership & { owner: User }) | null })[]>;
  getUserTiles(userId: string): Promise<TileOwnership[]>;
  
  getUserStats(userId: string): Promise<UserStats | undefined>;
  createOrUpdateUserStats(userId: string, updates: Partial<UserStats>): Promise<UserStats>;
  
  getGlobalLeaderboard(limit: number): Promise<LeaderboardEntry[]>;
  getLocalLeaderboard(city: string, limit: number): Promise<LeaderboardEntry[]>;
  getCompetitionLeaderboard(competitionId: string, limit: number): Promise<LeaderboardEntry[]>;
  
  getActiveCompetition(): Promise<Competition | undefined>;
  getUserCompetitionEntries(userId: string, competitionId: string): Promise<number>;
  addCompetitionEntry(userId: string, competitionId: string, entries: number): Promise<void>;
  
  searchPlayers(query: string): Promise<User[]>;
  getPlayerProfile(userId: string): Promise<{ user: User; stats: UserStats | null; recentRuns: Run[] } | null>;
}

export class DatabaseStorage implements IStorage {
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user || undefined;
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.email, email));
    return user || undefined;
  }

  async createUser(userData: Omit<User, "id" | "createdAt">): Promise<User> {
    const [user] = await db.insert(users).values({
      ...userData,
      id: randomUUID(),
    }).returning();
    
    await db.insert(userStats).values({
      id: randomUUID(),
      userId: user.id,
      totalDistanceKm: 0,
      totalTilesOwned: 0,
      totalAreaKm2: 0,
    });
    
    return user;
  }

  async createRun(userId: string): Promise<Run> {
    const [run] = await db.insert(runs).values({
      id: randomUUID(),
      userId,
      startTime: new Date(),
    }).returning();
    return run;
  }

  async getRun(id: string): Promise<Run | undefined> {
    const [run] = await db.select().from(runs).where(eq(runs.id, id));
    return run || undefined;
  }

  async getRunsByUser(userId: string): Promise<Run[]> {
    return db.select().from(runs).where(eq(runs.userId, userId)).orderBy(desc(runs.startTime));
  }

  async addRunPoint(runId: string, lat: number, lng: number, seq: number): Promise<RunPoint> {
    const [point] = await db.insert(runPoints).values({
      id: randomUUID(),
      runId,
      latitude: lat,
      longitude: lng,
      seq,
      timestamp: new Date(),
    }).returning();
    return point;
  }

  async getRunPoints(runId: string): Promise<RunPoint[]> {
    return db.select().from(runPoints).where(eq(runPoints.runId, runId)).orderBy(runPoints.seq);
  }

  async endRun(runId: string, distanceKm: number, durationSec: number, avgPace: string, calories: number): Promise<Run> {
    const [run] = await db.update(runs)
      .set({
        endTime: new Date(),
        totalDistanceKm: distanceKm,
        totalDurationSec: durationSec,
        avgPace,
        calories,
      })
      .where(eq(runs.id, runId))
      .returning();
    
    if (run) {
      const stats = await this.getUserStats(run.userId);
      if (stats) {
        await db.update(userStats)
          .set({
            totalDistanceKm: (stats.totalDistanceKm || 0) + distanceKm,
            updatedAt: new Date(),
          })
          .where(eq(userStats.userId, run.userId));
      }
    }
    
    return run;
  }

  async captureTile(lat: number, lng: number, userId: string, runId?: string): Promise<TileOwnership | null> {
    const tileX = Math.floor((lng + 180) / GRID_SIZE);
    const tileY = Math.floor((lat + 90) / GRID_SIZE);
    const tileId = `${tileX}_${tileY}`;
    
    const centerLat = (tileY * GRID_SIZE) - 90 + (GRID_SIZE / 2);
    const centerLng = (tileX * GRID_SIZE) - 180 + (GRID_SIZE / 2);
    
    let [tile] = await db.select().from(tiles).where(eq(tiles.id, tileId));
    if (!tile) {
      [tile] = await db.insert(tiles).values({
        id: tileId,
        centerLat,
        centerLng,
      }).returning();
    }
    
    const [existingOwnership] = await db.select().from(tileOwnerships).where(eq(tileOwnerships.tileId, tileId));
    
    if (existingOwnership) {
      if (existingOwnership.ownerId === userId) {
        return existingOwnership;
      }
      
      const prevStats = await this.getUserStats(existingOwnership.ownerId);
      if (prevStats) {
        await db.update(userStats)
          .set({
            totalTilesOwned: Math.max(0, (prevStats.totalTilesOwned || 0) - 1),
            totalAreaKm2: Math.max(0, (prevStats.totalAreaKm2 || 0) - TILE_AREA_KM2),
            updatedAt: new Date(),
          })
          .where(eq(userStats.userId, existingOwnership.ownerId));
      }
      
      const [updated] = await db.update(tileOwnerships)
        .set({
          ownerId: userId,
          capturedAt: new Date(),
          runId: runId || null,
        })
        .where(eq(tileOwnerships.id, existingOwnership.id))
        .returning();
      
      const newStats = await this.getUserStats(userId);
      if (newStats) {
        await db.update(userStats)
          .set({
            totalTilesOwned: (newStats.totalTilesOwned || 0) + 1,
            totalAreaKm2: (newStats.totalAreaKm2 || 0) + TILE_AREA_KM2,
            updatedAt: new Date(),
          })
          .where(eq(userStats.userId, userId));
      }
      
      const activeComp = await this.getActiveCompetition();
      if (activeComp) {
        await this.addCompetitionEntry(userId, activeComp.id, 1);
      }
      
      return updated;
    }
    
    const [newOwnership] = await db.insert(tileOwnerships).values({
      id: randomUUID(),
      tileId,
      ownerId: userId,
      capturedAt: new Date(),
      runId: runId || null,
    }).returning();
    
    const stats = await this.getUserStats(userId);
    if (stats) {
      await db.update(userStats)
        .set({
          totalTilesOwned: (stats.totalTilesOwned || 0) + 1,
          totalAreaKm2: (stats.totalAreaKm2 || 0) + TILE_AREA_KM2,
          updatedAt: new Date(),
        })
        .where(eq(userStats.userId, userId));
    }
    
    const activeComp = await this.getActiveCompetition();
    if (activeComp) {
      await this.addCompetitionEntry(userId, activeComp.id, 1);
    }
    
    return newOwnership;
  }

  async getTilesAround(lat: number, lng: number, radiusKm: number): Promise<(Tile & { ownership: (TileOwnership & { owner: User }) | null })[]> {
    const latDiff = radiusKm / 111;
    const lngDiff = radiusKm / (111 * Math.cos(lat * Math.PI / 180));
    
    const minLat = lat - latDiff;
    const maxLat = lat + latDiff;
    const minLng = lng - lngDiff;
    const maxLng = lng + lngDiff;
    
    const tilesInArea = await db.select().from(tiles)
      .where(and(
        gte(tiles.centerLat, minLat),
        lte(tiles.centerLat, maxLat),
        gte(tiles.centerLng, minLng),
        lte(tiles.centerLng, maxLng)
      ))
      .limit(500);
    
    const result = await Promise.all(tilesInArea.map(async (tile) => {
      const [ownership] = await db.select().from(tileOwnerships).where(eq(tileOwnerships.tileId, tile.id));
      
      if (ownership) {
        const [owner] = await db.select().from(users).where(eq(users.id, ownership.ownerId));
        return {
          ...tile,
          ownership: owner ? { ...ownership, owner } : null,
        };
      }
      
      return { ...tile, ownership: null };
    }));
    
    return result;
  }

  async getUserTiles(userId: string): Promise<TileOwnership[]> {
    return db.select().from(tileOwnerships).where(eq(tileOwnerships.ownerId, userId));
  }

  async getUserStats(userId: string): Promise<UserStats | undefined> {
    const [stats] = await db.select().from(userStats).where(eq(userStats.userId, userId));
    return stats || undefined;
  }

  async createOrUpdateUserStats(userId: string, updates: Partial<UserStats>): Promise<UserStats> {
    const existing = await this.getUserStats(userId);
    
    if (existing) {
      const [updated] = await db.update(userStats)
        .set({ ...updates, updatedAt: new Date() })
        .where(eq(userStats.userId, userId))
        .returning();
      return updated;
    }
    
    const [created] = await db.insert(userStats).values({
      id: randomUUID(),
      userId,
      totalDistanceKm: updates.totalDistanceKm || 0,
      totalTilesOwned: updates.totalTilesOwned || 0,
      totalAreaKm2: updates.totalAreaKm2 || 0,
    }).returning();
    
    return created;
  }

  async getGlobalLeaderboard(limit: number): Promise<LeaderboardEntry[]> {
    const results = await db
      .select({
        userId: users.id,
        name: users.name,
        city: users.city,
        totalTilesOwned: userStats.totalTilesOwned,
        totalAreaKm2: userStats.totalAreaKm2,
        totalDistanceKm: userStats.totalDistanceKm,
      })
      .from(users)
      .innerJoin(userStats, eq(users.id, userStats.userId))
      .orderBy(desc(userStats.totalAreaKm2))
      .limit(limit);
    
    return results.map((r, i) => ({
      rank: i + 1,
      userId: r.userId,
      name: r.name,
      city: r.city,
      totalTilesOwned: r.totalTilesOwned || 0,
      totalAreaKm2: r.totalAreaKm2 || 0,
      totalDistanceKm: r.totalDistanceKm || 0,
    }));
  }

  async getLocalLeaderboard(city: string, limit: number): Promise<LeaderboardEntry[]> {
    const results = await db
      .select({
        userId: users.id,
        name: users.name,
        city: users.city,
        totalTilesOwned: userStats.totalTilesOwned,
        totalAreaKm2: userStats.totalAreaKm2,
        totalDistanceKm: userStats.totalDistanceKm,
      })
      .from(users)
      .innerJoin(userStats, eq(users.id, userStats.userId))
      .where(eq(users.city, city))
      .orderBy(desc(userStats.totalAreaKm2))
      .limit(limit);
    
    return results.map((r, i) => ({
      rank: i + 1,
      userId: r.userId,
      name: r.name,
      city: r.city,
      totalTilesOwned: r.totalTilesOwned || 0,
      totalAreaKm2: r.totalAreaKm2 || 0,
      totalDistanceKm: r.totalDistanceKm || 0,
    }));
  }

  async getCompetitionLeaderboard(competitionId: string, limit: number): Promise<LeaderboardEntry[]> {
    const results = await db
      .select({
        userId: users.id,
        name: users.name,
        city: users.city,
        entries: competitionEntries.entries,
      })
      .from(competitionEntries)
      .innerJoin(users, eq(competitionEntries.userId, users.id))
      .where(eq(competitionEntries.competitionId, competitionId))
      .orderBy(desc(competitionEntries.entries))
      .limit(limit);
    
    const statsMap = new Map<string, { totalTilesOwned: number; totalAreaKm2: number; totalDistanceKm: number }>();
    for (const r of results) {
      const stats = await this.getUserStats(r.userId);
      if (stats) {
        statsMap.set(r.userId, {
          totalTilesOwned: stats.totalTilesOwned || 0,
          totalAreaKm2: stats.totalAreaKm2 || 0,
          totalDistanceKm: stats.totalDistanceKm || 0,
        });
      }
    }
    
    return results.map((r, i) => ({
      rank: i + 1,
      userId: r.userId,
      name: r.name,
      city: r.city,
      totalTilesOwned: statsMap.get(r.userId)?.totalTilesOwned || r.entries || 0,
      totalAreaKm2: statsMap.get(r.userId)?.totalAreaKm2 || 0,
      totalDistanceKm: statsMap.get(r.userId)?.totalDistanceKm || 0,
    }));
  }

  async getActiveCompetition(): Promise<Competition | undefined> {
    const now = new Date();
    const [competition] = await db
      .select()
      .from(competitions)
      .where(and(
        eq(competitions.active, true),
        lte(competitions.startDate, now),
        gte(competitions.endDate, now)
      ));
    return competition || undefined;
  }

  async getUserCompetitionEntries(userId: string, competitionId: string): Promise<number> {
    const [entry] = await db
      .select()
      .from(competitionEntries)
      .where(and(
        eq(competitionEntries.userId, userId),
        eq(competitionEntries.competitionId, competitionId)
      ));
    return entry?.entries || 0;
  }

  async addCompetitionEntry(userId: string, competitionId: string, entriesToAdd: number): Promise<void> {
    const [existing] = await db
      .select()
      .from(competitionEntries)
      .where(and(
        eq(competitionEntries.userId, userId),
        eq(competitionEntries.competitionId, competitionId)
      ));
    
    if (existing) {
      await db.update(competitionEntries)
        .set({ entries: (existing.entries || 0) + entriesToAdd })
        .where(eq(competitionEntries.id, existing.id));
    } else {
      await db.insert(competitionEntries).values({
        id: randomUUID(),
        competitionId,
        userId,
        entries: entriesToAdd,
      });
    }
  }

  async searchPlayers(query: string): Promise<User[]> {
    const searchPattern = `%${query.toLowerCase()}%`;
    return db
      .select()
      .from(users)
      .where(sql`LOWER(${users.name}) LIKE ${searchPattern} OR LOWER(${users.city}) LIKE ${searchPattern}`)
      .limit(20);
  }

  async getPlayerProfile(userId: string): Promise<{ user: User; stats: UserStats | null; recentRuns: Run[] } | null> {
    const user = await this.getUser(userId);
    if (!user) return null;
    
    const stats = await this.getUserStats(userId) || null;
    const recentRuns = await db
      .select()
      .from(runs)
      .where(eq(runs.userId, userId))
      .orderBy(desc(runs.startTime))
      .limit(10);
    
    return { user, stats, recentRuns };
  }
}

export const storage = new DatabaseStorage();
