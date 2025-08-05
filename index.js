// server/index.ts
import express2 from "express";

// server/routes.ts
import { createServer } from "http";

// server/storage.ts
var MemStorage = class {
  users;
  gameScores;
  gameSettings;
  currentUserId;
  currentScoreId;
  currentSettingsId;
  constructor() {
    this.users = /* @__PURE__ */ new Map();
    this.gameScores = /* @__PURE__ */ new Map();
    this.gameSettings = /* @__PURE__ */ new Map();
    this.currentUserId = 1;
    this.currentScoreId = 1;
    this.currentSettingsId = 1;
  }
  async getUser(id) {
    return this.users.get(id);
  }
  async getUserByUsername(username) {
    return Array.from(this.users.values()).find(
      (user) => user.username === username
    );
  }
  async createUser(insertUser) {
    const id = this.currentUserId++;
    const user = { ...insertUser, id };
    this.users.set(id, user);
    return user;
  }
  async getGameScores(userId) {
    return Array.from(this.gameScores.values()).filter(
      (score) => score.userId === userId
    );
  }
  async getHighScores(gameType) {
    return Array.from(this.gameScores.values()).filter((score) => score.gameType === gameType).sort((a, b) => b.score - a.score).slice(0, 10);
  }
  async createGameScore(insertScore) {
    const id = this.currentScoreId++;
    const score = {
      id,
      userId: insertScore.userId || null,
      gameType: insertScore.gameType,
      score: insertScore.score || 0,
      level: insertScore.level || 1,
      completedAt: /* @__PURE__ */ new Date()
    };
    this.gameScores.set(id, score);
    return score;
  }
  async getUserSettings(userId) {
    return Array.from(this.gameSettings.values()).find(
      (settings) => settings.userId === userId
    );
  }
  async updateUserSettings(userId, insertSettings) {
    const existingSettings = await this.getUserSettings(userId);
    if (existingSettings) {
      const updatedSettings = {
        ...existingSettings,
        ...insertSettings
      };
      this.gameSettings.set(existingSettings.id, updatedSettings);
      return updatedSettings;
    } else {
      const id = this.currentSettingsId++;
      const settings = {
        id,
        userId: insertSettings.userId || null,
        volume: insertSettings.volume || 50,
        difficulty: insertSettings.difficulty || "easy",
        soundEnabled: insertSettings.soundEnabled || true,
        animationsEnabled: insertSettings.animationsEnabled || true
      };
      this.gameSettings.set(id, settings);
      return settings;
    }
  }
};
var storage = new MemStorage();

// shared/schema.ts
import { pgTable, text, serial, integer, boolean, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
var users = pgTable("users", {
  id: serial("id").primaryKey(),
  username: text("username").notNull().unique(),
  password: text("password").notNull()
});
var gameScores = pgTable("game_scores", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => users.id),
  gameType: text("game_type").notNull(),
  score: integer("score").notNull().default(0),
  level: integer("level").notNull().default(1),
  completedAt: timestamp("completed_at").defaultNow()
});
var gameSettings = pgTable("game_settings", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => users.id),
  volume: integer("volume").notNull().default(50),
  difficulty: text("difficulty").notNull().default("easy"),
  soundEnabled: boolean("sound_enabled").notNull().default(true),
  animationsEnabled: boolean("animations_enabled").notNull().default(true)
});
var insertUserSchema = createInsertSchema(users).pick({
  username: true,
  password: true
});
var insertGameScoreSchema = createInsertSchema(gameScores).pick({
  userId: true,
  gameType: true,
  score: true,
  level: true
});
var insertGameSettingsSchema = createInsertSchema(gameSettings).pick({
  userId: true,
  volume: true,
  difficulty: true,
  soundEnabled: true,
  animationsEnabled: true
});

// server/routes.ts
async function registerRoutes(app2) {
  app2.get("/api/scores/:userId", async (req, res) => {
    try {
      const userId = parseInt(req.params.userId);
      const scores = await storage.getGameScores(userId);
      res.json(scores);
    } catch (error) {
      res.status(500).json({ message: "Error fetching scores" });
    }
  });
  app2.get("/api/highscores/:gameType", async (req, res) => {
    try {
      const gameType = req.params.gameType;
      const scores = await storage.getHighScores(gameType);
      res.json(scores);
    } catch (error) {
      res.status(500).json({ message: "Error fetching high scores" });
    }
  });
  app2.post("/api/scores", async (req, res) => {
    try {
      const scoreData = insertGameScoreSchema.parse(req.body);
      const score = await storage.createGameScore(scoreData);
      res.json(score);
    } catch (error) {
      res.status(400).json({ message: "Invalid score data" });
    }
  });
  app2.get("/api/settings/:userId", async (req, res) => {
    try {
      const userId = parseInt(req.params.userId);
      const settings = await storage.getUserSettings(userId);
      res.json(settings);
    } catch (error) {
      res.status(500).json({ message: "Error fetching settings" });
    }
  });
  app2.post("/api/settings/:userId", async (req, res) => {
    try {
      const userId = parseInt(req.params.userId);
      const settingsData = insertGameSettingsSchema.parse(req.body);
      const settings = await storage.updateUserSettings(userId, settingsData);
      res.json(settings);
    } catch (error) {
      res.status(400).json({ message: "Invalid settings data" });
    }
  });
  const httpServer = createServer(app2);
  return httpServer;
}

// server/vite.ts
import express from "express";
import fs from "fs";
import path2 from "path";
import { createServer as createViteServer, createLogger } from "vite";

// vite.config.ts
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "path";
import runtimeErrorOverlay from "@replit/vite-plugin-runtime-error-modal";
var vite_config_default = defineConfig({
  plugins: [
    react(),
    runtimeErrorOverlay(),
    ...process.env.NODE_ENV !== "production" && process.env.REPL_ID !== void 0 ? [
      await import("@replit/vite-plugin-cartographer").then(
        (m) => m.cartographer()
      )
    ] : []
  ],
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "client", "src"),
      "@shared": path.resolve(import.meta.dirname, "shared"),
      "@assets": path.resolve(import.meta.dirname, "attached_assets")
    }
  },
  root: path.resolve(import.meta.dirname, "client"),
  build: {
    outDir: path.resolve(import.meta.dirname, "dist/public"),
    emptyOutDir: true
  },
  server: {
    fs: {
      strict: true,
      deny: ["**/.*"]
    }
  }
});

// server/vite.ts
import { nanoid } from "nanoid";
var viteLogger = createLogger();
function log(message, source = "express") {
  const formattedTime = (/* @__PURE__ */ new Date()).toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
    hour12: true
  });
  console.log(`${formattedTime} [${source}] ${message}`);
}
async function setupVite(app2, server) {
  const serverOptions = {
    middlewareMode: true,
    hmr: { server },
    allowedHosts: true
  };
  const vite = await createViteServer({
    ...vite_config_default,
    configFile: false,
    customLogger: {
      ...viteLogger,
      error: (msg, options) => {
        viteLogger.error(msg, options);
        process.exit(1);
      }
    },
    server: serverOptions,
    appType: "custom"
  });
  app2.use(vite.middlewares);
  app2.use("*", async (req, res, next) => {
    const url = req.originalUrl;
    try {
      const clientTemplate = path2.resolve(
        import.meta.dirname,
        "..",
        "client",
        "index.html"
      );
      let template = await fs.promises.readFile(clientTemplate, "utf-8");
      template = template.replace(
        `src="/src/main.tsx"`,
        `src="/src/main.tsx?v=${nanoid()}"`
      );
      const page = await vite.transformIndexHtml(url, template);
      res.status(200).set({ "Content-Type": "text/html" }).end(page);
    } catch (e) {
      vite.ssrFixStacktrace(e);
      next(e);
    }
  });
}
function serveStatic(app2) {
  const distPath = path2.resolve(import.meta.dirname, "public");
  if (!fs.existsSync(distPath)) {
    throw new Error(
      `Could not find the build directory: ${distPath}, make sure to build the client first`
    );
  }
  app2.use(express.static(distPath));
  app2.use("*", (_req, res) => {
    res.sendFile(path2.resolve(distPath, "index.html"));
  });
}

// server/index.ts
var app = express2();
app.use(express2.json());
app.use(express2.urlencoded({ extended: false }));
app.use((req, res, next) => {
  const start = Date.now();
  const path3 = req.path;
  let capturedJsonResponse = void 0;
  const originalResJson = res.json;
  res.json = function(bodyJson, ...args) {
    capturedJsonResponse = bodyJson;
    return originalResJson.apply(res, [bodyJson, ...args]);
  };
  res.on("finish", () => {
    const duration = Date.now() - start;
    if (path3.startsWith("/api")) {
      let logLine = `${req.method} ${path3} ${res.statusCode} in ${duration}ms`;
      if (capturedJsonResponse) {
        logLine += ` :: ${JSON.stringify(capturedJsonResponse)}`;
      }
      if (logLine.length > 80) {
        logLine = logLine.slice(0, 79) + "\u2026";
      }
      log(logLine);
    }
  });
  next();
});
(async () => {
  const server = await registerRoutes(app);
  app.use((err, _req, res, _next) => {
    const status = err.status || err.statusCode || 500;
    const message = err.message || "Internal Server Error";
    res.status(status).json({ message });
    throw err;
  });
  if (app.get("env") === "development") {
    await setupVite(app, server);
  } else {
    serveStatic(app);
  }
  const port = parseInt(process.env.PORT || "5000", 10);
  server.listen({
    port,
    host: "0.0.0.0",
    reusePort: true
  }, () => {
    log(`serving on port ${port}`);
  });
})();
