import type { Express, Request, Response, NextFunction } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { z } from "zod";
import { insertUserSchema, loginSchema } from "@shared/schema";

const JWT_SECRET = process.env.SESSION_SECRET || "intvl-secret-key-change-in-production";

interface AuthRequest extends Request {
  userId?: string;
}

function authenticateToken(req: AuthRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers["authorization"];
  const token = authHeader && authHeader.split(" ")[1];

  if (!token) {
    return res.status(401).json({ message: "Authentication required" });
  }

  jwt.verify(token, JWT_SECRET, (err: any, decoded: any) => {
    if (err) {
      return res.status(403).json({ message: "Invalid or expired token" });
    }
    req.userId = decoded.userId;
    next();
  });
}

function optionalAuth(req: AuthRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers["authorization"];
  const token = authHeader && authHeader.split(" ")[1];

  if (token) {
    jwt.verify(token, JWT_SECRET, (err: any, decoded: any) => {
      if (!err) {
        req.userId = decoded.userId;
      }
    });
  }
  next();
}

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  
  app.post("/api/auth/signup", async (req, res) => {
    try {
      const validatedData = insertUserSchema.parse(req.body);
      
      const existingUser = await storage.getUserByEmail(validatedData.email);
      if (existingUser) {
        return res.status(400).json({ message: "Email already registered" });
      }
      
      const passwordHash = await bcrypt.hash(validatedData.password, 10);
      
      const user = await storage.createUser({
        name: validatedData.name,
        email: validatedData.email,
        passwordHash,
        city: validatedData.city,
        country: validatedData.country,
      });
      
      const token = jwt.sign({ userId: user.id }, JWT_SECRET, { expiresIn: "7d" });
      
      const stats = await storage.getUserStats(user.id);
      
      res.json({
        token,
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          city: user.city,
          country: user.country,
          createdAt: user.createdAt,
          stats,
        },
      });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: error.errors[0].message });
      }
      console.error("Signup error:", error);
      res.status(500).json({ message: "Failed to create account" });
    }
  });

  app.post("/api/auth/login", async (req, res) => {
    try {
      const validatedData = loginSchema.parse(req.body);
      
      const user = await storage.getUserByEmail(validatedData.email);
      if (!user) {
        return res.status(401).json({ message: "Invalid email or password" });
      }
      
      const validPassword = await bcrypt.compare(validatedData.password, user.passwordHash);
      if (!validPassword) {
        return res.status(401).json({ message: "Invalid email or password" });
      }
      
      const token = jwt.sign({ userId: user.id }, JWT_SECRET, { expiresIn: "7d" });
      const stats = await storage.getUserStats(user.id);
      
      res.json({
        token,
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          city: user.city,
          country: user.country,
          createdAt: user.createdAt,
          stats,
        },
      });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: error.errors[0].message });
      }
      console.error("Login error:", error);
      res.status(500).json({ message: "Login failed" });
    }
  });

  app.get("/api/auth/me", authenticateToken, async (req: AuthRequest, res) => {
    try {
      const user = await storage.getUser(req.userId!);
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }
      
      const stats = await storage.getUserStats(user.id);
      
      res.json({
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          city: user.city,
          country: user.country,
          createdAt: user.createdAt,
          stats,
        },
      });
    } catch (error) {
      console.error("Get user error:", error);
      res.status(500).json({ message: "Failed to get user" });
    }
  });

  app.post("/api/runs/start", authenticateToken, async (req: AuthRequest, res) => {
    try {
      const run = await storage.createRun(req.userId!);
      res.json({ runId: run.id, startTime: run.startTime });
    } catch (error) {
      console.error("Start run error:", error);
      res.status(500).json({ message: "Failed to start run" });
    }
  });

  app.post("/api/runs/:runId/point", authenticateToken, async (req: AuthRequest, res) => {
    try {
      const { runId } = req.params;
      const { lat, lng, seq } = req.body;
      
      if (typeof lat !== "number" || typeof lng !== "number") {
        return res.status(400).json({ message: "Invalid coordinates" });
      }
      
      const run = await storage.getRun(runId);
      if (!run) {
        return res.status(404).json({ message: "Run not found" });
      }
      if (run.userId !== req.userId) {
        return res.status(403).json({ message: "Not your run" });
      }
      
      const point = await storage.addRunPoint(runId, lat, lng, seq || 0);
      
      const capturedTile = await storage.captureTile(lat, lng, req.userId!, runId);
      
      res.json({ 
        point, 
        tileCaptured: !!capturedTile,
        tileId: capturedTile?.tileId,
      });
    } catch (error) {
      console.error("Add point error:", error);
      res.status(500).json({ message: "Failed to add point" });
    }
  });

  app.post("/api/runs/:runId/end", authenticateToken, async (req: AuthRequest, res) => {
    try {
      const { runId } = req.params;
      
      const run = await storage.getRun(runId);
      if (!run) {
        return res.status(404).json({ message: "Run not found" });
      }
      if (run.userId !== req.userId) {
        return res.status(403).json({ message: "Not your run" });
      }
      
      const points = await storage.getRunPoints(runId);
      
      let totalDistanceKm = 0;
      for (let i = 1; i < points.length; i++) {
        const R = 6371;
        const dLat = ((points[i].latitude - points[i - 1].latitude) * Math.PI) / 180;
        const dLon = ((points[i].longitude - points[i - 1].longitude) * Math.PI) / 180;
        const a =
          Math.sin(dLat / 2) * Math.sin(dLat / 2) +
          Math.cos((points[i - 1].latitude * Math.PI) / 180) *
            Math.cos((points[i].latitude * Math.PI) / 180) *
            Math.sin(dLon / 2) *
            Math.sin(dLon / 2);
        const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
        totalDistanceKm += R * c;
      }
      
      const startTime = new Date(run.startTime).getTime();
      const endTime = Date.now();
      const totalDurationSec = Math.round((endTime - startTime) / 1000);
      
      let avgPace = "--:--";
      if (totalDistanceKm > 0 && totalDurationSec > 0) {
        const paceMinPerKm = totalDurationSec / 60 / totalDistanceKm;
        const mins = Math.floor(paceMinPerKm);
        const secs = Math.round((paceMinPerKm - mins) * 60);
        avgPace = `${mins}:${secs.toString().padStart(2, "0")}`;
      }
      
      const calories = Math.round(totalDistanceKm * 60);
      
      const updatedRun = await storage.endRun(runId, totalDistanceKm, totalDurationSec, avgPace, calories);
      
      res.json({
        run: updatedRun,
        summary: {
          distanceKm: totalDistanceKm,
          durationSec: totalDurationSec,
          avgPace,
          calories,
          pointsCount: points.length,
        },
      });
    } catch (error) {
      console.error("End run error:", error);
      res.status(500).json({ message: "Failed to end run" });
    }
  });

  app.get("/api/runs/my", authenticateToken, async (req: AuthRequest, res) => {
    try {
      const runs = await storage.getRunsByUser(req.userId!);
      res.json({ runs });
    } catch (error) {
      console.error("Get runs error:", error);
      res.status(500).json({ message: "Failed to get runs" });
    }
  });

  app.get("/api/territory/my", authenticateToken, async (req: AuthRequest, res) => {
    try {
      const tiles = await storage.getUserTiles(req.userId!);
      const stats = await storage.getUserStats(req.userId!);
      
      res.json({
        tiles,
        stats: stats || { totalTilesOwned: 0, totalAreaKm2: 0, totalDistanceKm: 0 },
      });
    } catch (error) {
      console.error("Get territory error:", error);
      res.status(500).json({ message: "Failed to get territory" });
    }
  });

  app.get("/api/territory/around", optionalAuth, async (req: AuthRequest, res) => {
    try {
      const lat = parseFloat(req.query.lat as string);
      const lng = parseFloat(req.query.lng as string);
      const radiusKm = parseFloat(req.query.radiusKm as string) || 2;
      
      if (isNaN(lat) || isNaN(lng)) {
        return res.status(400).json({ message: "Invalid coordinates" });
      }
      
      const tiles = await storage.getTilesAround(lat, lng, Math.min(radiusKm, 5));
      res.json({ tiles });
    } catch (error) {
      console.error("Get territory around error:", error);
      res.status(500).json({ message: "Failed to get territory" });
    }
  });

  app.get("/api/territory/summary", authenticateToken, async (req: AuthRequest, res) => {
    try {
      const stats = await storage.getUserStats(req.userId!);
      res.json({
        stats: stats || { totalTilesOwned: 0, totalAreaKm2: 0, totalDistanceKm: 0 },
      });
    } catch (error) {
      console.error("Get summary error:", error);
      res.status(500).json({ message: "Failed to get summary" });
    }
  });

  app.get("/api/leaderboards/global", authenticateToken, async (req: AuthRequest, res) => {
    try {
      const entries = await storage.getGlobalLeaderboard(50);
      res.json({ entries });
    } catch (error) {
      console.error("Get global leaderboard error:", error);
      res.status(500).json({ message: "Failed to get leaderboard" });
    }
  });

  app.get("/api/leaderboards/local", authenticateToken, async (req: AuthRequest, res) => {
    try {
      const user = await storage.getUser(req.userId!);
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }
      
      const entries = await storage.getLocalLeaderboard(user.city, 50);
      res.json({ entries });
    } catch (error) {
      console.error("Get local leaderboard error:", error);
      res.status(500).json({ message: "Failed to get leaderboard" });
    }
  });

  app.get("/api/leaderboards/competition", authenticateToken, async (req: AuthRequest, res) => {
    try {
      const competition = await storage.getActiveCompetition();
      if (!competition) {
        return res.json({ entries: [], competition: null });
      }
      
      const entries = await storage.getCompetitionLeaderboard(competition.id, 50);
      res.json({ entries, competition });
    } catch (error) {
      console.error("Get competition leaderboard error:", error);
      res.status(500).json({ message: "Failed to get leaderboard" });
    }
  });

  app.get("/api/competition/current", authenticateToken, async (req: AuthRequest, res) => {
    try {
      const competition = await storage.getActiveCompetition();
      if (!competition) {
        return res.json({ competition: null, entries: 0 });
      }
      
      const entries = await storage.getUserCompetitionEntries(req.userId!, competition.id);
      res.json({ competition, entries });
    } catch (error) {
      console.error("Get current competition error:", error);
      res.status(500).json({ message: "Failed to get competition" });
    }
  });

  app.get("/api/players/search", authenticateToken, async (req: AuthRequest, res) => {
    try {
      const query = (req.query.query as string) || "";
      if (query.length < 2) {
        return res.json({ players: [] });
      }
      
      const players = await storage.searchPlayers(query);
      res.json({ players });
    } catch (error) {
      console.error("Search players error:", error);
      res.status(500).json({ message: "Failed to search players" });
    }
  });

  app.get("/api/players/:id", authenticateToken, async (req: AuthRequest, res) => {
    try {
      const profile = await storage.getPlayerProfile(req.params.id);
      if (!profile) {
        return res.status(404).json({ message: "Player not found" });
      }
      res.json(profile);
    } catch (error) {
      console.error("Get player profile error:", error);
      res.status(500).json({ message: "Failed to get player profile" });
    }
  });

  return httpServer;
}
