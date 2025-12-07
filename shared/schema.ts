import { sql, relations } from "drizzle-orm";
import { pgTable, text, varchar, integer, real, timestamp, boolean, index } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const users = pgTable("users", {
  id: varchar("id", { length: 36 }).primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  city: text("city").notNull(),
  country: text("country").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const runs = pgTable("runs", {
  id: varchar("id", { length: 36 }).primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id", { length: 36 }).notNull().references(() => users.id),
  startTime: timestamp("start_time").defaultNow().notNull(),
  endTime: timestamp("end_time"),
  totalDistanceKm: real("total_distance_km").default(0),
  totalDurationSec: integer("total_duration_sec").default(0),
  avgPace: text("avg_pace"),
  calories: integer("calories").default(0),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => [
  index("runs_user_id_idx").on(table.userId),
]);

export const runPoints = pgTable("run_points", {
  id: varchar("id", { length: 36 }).primaryKey().default(sql`gen_random_uuid()`),
  runId: varchar("run_id", { length: 36 }).notNull().references(() => runs.id),
  seq: integer("seq").notNull(),
  latitude: real("latitude").notNull(),
  longitude: real("longitude").notNull(),
  timestamp: timestamp("timestamp").defaultNow().notNull(),
}, (table) => [
  index("run_points_run_id_idx").on(table.runId),
]);

export const tiles = pgTable("tiles", {
  id: text("id").primaryKey(),
  centerLat: real("center_lat").notNull(),
  centerLng: real("center_lng").notNull(),
});

export const tileOwnerships = pgTable("tile_ownerships", {
  id: varchar("id", { length: 36 }).primaryKey().default(sql`gen_random_uuid()`),
  tileId: text("tile_id").notNull().references(() => tiles.id),
  ownerId: varchar("owner_id", { length: 36 }).notNull().references(() => users.id),
  capturedAt: timestamp("captured_at").defaultNow().notNull(),
  runId: varchar("run_id", { length: 36 }).references(() => runs.id),
}, (table) => [
  index("tile_ownerships_owner_id_idx").on(table.ownerId),
  index("tile_ownerships_tile_id_idx").on(table.tileId),
]);

export const userStats = pgTable("user_stats", {
  id: varchar("id", { length: 36 }).primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id", { length: 36 }).notNull().unique().references(() => users.id),
  totalDistanceKm: real("total_distance_km").default(0),
  totalTilesOwned: integer("total_tiles_owned").default(0),
  totalAreaKm2: real("total_area_km2").default(0),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const competitions = pgTable("competitions", {
  id: varchar("id", { length: 36 }).primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  startDate: timestamp("start_date").notNull(),
  endDate: timestamp("end_date").notNull(),
  active: boolean("active").default(true),
});

export const competitionEntries = pgTable("competition_entries", {
  id: varchar("id", { length: 36 }).primaryKey().default(sql`gen_random_uuid()`),
  competitionId: varchar("competition_id", { length: 36 }).notNull().references(() => competitions.id),
  userId: varchar("user_id", { length: 36 }).notNull().references(() => users.id),
  entries: integer("entries").default(0),
}, (table) => [
  index("competition_entries_competition_id_idx").on(table.competitionId),
  index("competition_entries_user_id_idx").on(table.userId),
]);

export const usersRelations = relations(users, ({ many, one }) => ({
  runs: many(runs),
  tileOwnerships: many(tileOwnerships),
  stats: one(userStats),
  competitionEntries: many(competitionEntries),
}));

export const runsRelations = relations(runs, ({ one, many }) => ({
  user: one(users, {
    fields: [runs.userId],
    references: [users.id],
  }),
  points: many(runPoints),
}));

export const runPointsRelations = relations(runPoints, ({ one }) => ({
  run: one(runs, {
    fields: [runPoints.runId],
    references: [runs.id],
  }),
}));

export const tilesRelations = relations(tiles, ({ one }) => ({
  ownership: one(tileOwnerships),
}));

export const tileOwnershipsRelations = relations(tileOwnerships, ({ one }) => ({
  tile: one(tiles, {
    fields: [tileOwnerships.tileId],
    references: [tiles.id],
  }),
  owner: one(users, {
    fields: [tileOwnerships.ownerId],
    references: [users.id],
  }),
  run: one(runs, {
    fields: [tileOwnerships.runId],
    references: [runs.id],
  }),
}));

export const userStatsRelations = relations(userStats, ({ one }) => ({
  user: one(users, {
    fields: [userStats.userId],
    references: [users.id],
  }),
}));

export const competitionsRelations = relations(competitions, ({ many }) => ({
  entries: many(competitionEntries),
}));

export const competitionEntriesRelations = relations(competitionEntries, ({ one }) => ({
  competition: one(competitions, {
    fields: [competitionEntries.competitionId],
    references: [competitions.id],
  }),
  user: one(users, {
    fields: [competitionEntries.userId],
    references: [users.id],
  }),
}));

export const insertUserSchema = createInsertSchema(users).omit({
  id: true,
  createdAt: true,
  passwordHash: true,
}).extend({
  password: z.string().min(6, "Password must be at least 6 characters"),
});

export const loginSchema = z.object({
  email: z.string().email("Invalid email address"),
  password: z.string().min(1, "Password is required"),
});

export const insertRunSchema = createInsertSchema(runs).omit({
  id: true,
  createdAt: true,
  startTime: true,
  endTime: true,
  totalDistanceKm: true,
  totalDurationSec: true,
  avgPace: true,
  calories: true,
});

export const insertRunPointSchema = createInsertSchema(runPoints).omit({
  id: true,
  timestamp: true,
});

export const insertTileSchema = createInsertSchema(tiles);

export const insertTileOwnershipSchema = createInsertSchema(tileOwnerships).omit({
  id: true,
  capturedAt: true,
});

export const insertUserStatsSchema = createInsertSchema(userStats).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertCompetitionSchema = createInsertSchema(competitions).omit({
  id: true,
});

export const insertCompetitionEntrySchema = createInsertSchema(competitionEntries).omit({
  id: true,
});

export type InsertUser = z.infer<typeof insertUserSchema>;
export type LoginUser = z.infer<typeof loginSchema>;
export type User = typeof users.$inferSelect;
export type Run = typeof runs.$inferSelect;
export type RunPoint = typeof runPoints.$inferSelect;
export type Tile = typeof tiles.$inferSelect;
export type TileOwnership = typeof tileOwnerships.$inferSelect;
export type UserStats = typeof userStats.$inferSelect;
export type Competition = typeof competitions.$inferSelect;
export type CompetitionEntry = typeof competitionEntries.$inferSelect;

export type UserWithStats = User & {
  stats: UserStats | null;
};

export type TileWithOwner = Tile & {
  ownership: (TileOwnership & { owner: User }) | null;
};

export type RunWithPoints = Run & {
  points: RunPoint[];
};

export type LeaderboardEntry = {
  rank: number;
  userId: string;
  name: string;
  city: string;
  totalTilesOwned: number;
  totalAreaKm2: number;
  totalDistanceKm: number;
};
