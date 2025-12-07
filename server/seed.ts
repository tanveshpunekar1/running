import { db } from "./db";
import { users, userStats, competitions, competitionEntries, tiles, tileOwnerships } from "@shared/schema";
import bcrypt from "bcryptjs";
import { randomUUID } from "crypto";

const GRID_SIZE = 0.001;
const TILE_AREA_KM2 = 0.01;

async function seed() {
  console.log("Seeding database...");
  
  const existingUsers = await db.select().from(users).limit(1);
  if (existingUsers.length > 0) {
    console.log("Database already seeded, skipping...");
    return;
  }
  
  const passwordHash = await bcrypt.hash("demo123", 10);
  
  const demoUsers = [
    { name: "Alex Runner", email: "alex@demo.com", city: "New York", country: "USA" },
    { name: "Maria Sprint", email: "maria@demo.com", city: "New York", country: "USA" },
    { name: "John Dash", email: "john@demo.com", city: "New York", country: "USA" },
    { name: "Emma Fast", email: "emma@demo.com", city: "Los Angeles", country: "USA" },
    { name: "Carlos Speed", email: "carlos@demo.com", city: "Miami", country: "USA" },
  ];
  
  const createdUsers: { id: string; name: string; city: string }[] = [];
  
  for (const userData of demoUsers) {
    const [user] = await db.insert(users).values({
      id: randomUUID(),
      name: userData.name,
      email: userData.email,
      passwordHash,
      city: userData.city,
      country: userData.country,
    }).returning();
    
    createdUsers.push({ id: user.id, name: user.name, city: user.city });
  }
  
  console.log(`Created ${createdUsers.length} demo users`);
  
  const statsData = [
    { tilesOwned: 45, areaKm2: 0.45, distanceKm: 25.5 },
    { tilesOwned: 38, areaKm2: 0.38, distanceKm: 22.3 },
    { tilesOwned: 29, areaKm2: 0.29, distanceKm: 18.7 },
    { tilesOwned: 22, areaKm2: 0.22, distanceKm: 15.2 },
    { tilesOwned: 15, areaKm2: 0.15, distanceKm: 10.8 },
  ];
  
  for (let i = 0; i < createdUsers.length; i++) {
    await db.insert(userStats).values({
      id: randomUUID(),
      userId: createdUsers[i].id,
      totalTilesOwned: statsData[i].tilesOwned,
      totalAreaKm2: statsData[i].areaKm2,
      totalDistanceKm: statsData[i].distanceKm,
    });
  }
  
  console.log("Created user stats");
  
  const baseLat = 40.7128;
  const baseLng = -74.006;
  
  for (let i = 0; i < createdUsers.length; i++) {
    const userTileCount = statsData[i].tilesOwned;
    const offsetLat = (i * 0.005);
    const offsetLng = (i * 0.003);
    
    for (let t = 0; t < userTileCount; t++) {
      const lat = baseLat + offsetLat + ((t % 10) * GRID_SIZE);
      const lng = baseLng + offsetLng + (Math.floor(t / 10) * GRID_SIZE);
      
      const tileX = Math.floor((lng + 180) / GRID_SIZE);
      const tileY = Math.floor((lat + 90) / GRID_SIZE);
      const tileId = `${tileX}_${tileY}`;
      
      const centerLat = (tileY * GRID_SIZE) - 90 + (GRID_SIZE / 2);
      const centerLng = (tileX * GRID_SIZE) - 180 + (GRID_SIZE / 2);
      
      await db.insert(tiles).values({
        id: tileId,
        centerLat,
        centerLng,
      }).onConflictDoNothing();
      
      await db.insert(tileOwnerships).values({
        id: randomUUID(),
        tileId,
        ownerId: createdUsers[i].id,
        capturedAt: new Date(Date.now() - Math.random() * 7 * 24 * 60 * 60 * 1000),
      }).onConflictDoNothing();
    }
  }
  
  console.log("Created demo tiles and ownerships");
  
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);
  
  const [competition] = await db.insert(competitions).values({
    id: randomUUID(),
    name: `${now.toLocaleString('default', { month: 'long' })} Challenge`,
    startDate: monthStart,
    endDate: monthEnd,
    active: true,
  }).returning();
  
  console.log("Created monthly competition");
  
  for (let i = 0; i < createdUsers.length; i++) {
    await db.insert(competitionEntries).values({
      id: randomUUID(),
      competitionId: competition.id,
      userId: createdUsers[i].id,
      entries: statsData[i].tilesOwned,
    });
  }
  
  console.log("Created competition entries");
  console.log("Database seeding complete!");
}

seed()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("Seed error:", error);
    process.exit(1);
  });
