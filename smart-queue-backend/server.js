require("dotenv").config();

const http = require("node:http");
const cors = require("cors");
const express = require("express");
const mongoose = require("mongoose");
const connectDB = require("./config/db");
const adminRoutes = require("./routes/adminRoutes");
const authRoutes = require("./routes/authRoutes");
const centerRoutes = require("./routes/centerRoutes");
const tokenRoutes = require("./routes/tokenRoutes");
const errorHandler = require("./middleware/errorHandler");
const attachSocketServer = require("./socket");

const app = express();
const httpServer = http.createServer(app);
const port = process.env.PORT ? Number(process.env.PORT) : 5000;
const localDevelopmentOrigins = [
  "http://localhost:5173",
  "http://127.0.0.1:5173",
  "http://localhost:5175",
  "http://127.0.0.1:5175",
];
const allowedOrigins = new Set([
  ...localDevelopmentOrigins,
  ...(process.env.CLIENT_URL || "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean),
]);
const corsOptions = {
  credentials: true,
  origin(origin, callback) {
    if (!origin || allowedOrigins.has(origin)) {
      return callback(null, true);
    }
    const error = new Error("Origin is not allowed by CORS.");
    error.statusCode = 403;
    return callback(error);
  },
};
const io = attachSocketServer(httpServer, allowedOrigins);
app.set("io", io);

app.use(cors(corsOptions));
app.use(express.json({ limit: "20kb" }));

app.get("/api/health", (_req, res) => {
  const connected = mongoose.connection.readyState === 1;
  res.status(connected ? 200 : 503).json({
    status: connected ? "ok" : "degraded",
    database: connected ? "connected" : "disconnected",
    timestamp: new Date().toISOString(),
  });
});
app.use("/api/auth", authRoutes);
app.use("/api/centers", centerRoutes);
app.use("/api/tokens", tokenRoutes);
app.use("/api/admin", adminRoutes);
app.use((_req, res) => {
  res.status(404).json({ message: "Route not found." });
});
app.use(errorHandler);

let isShuttingDown = false;
const validateStartupConfig = () => {
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("PORT must be an integer between 1 and 65535.");
  }
  if (!process.env.JWT_SECRET) {
    throw new Error("JWT_SECRET is not configured.");
  }
  if (!process.env.JWT_EXPIRES_IN) {
    throw new Error("JWT_EXPIRES_IN is not configured.");
  }
};

const startServer = async () => {
  validateStartupConfig();
  await connectDB();
  await new Promise((resolve, reject) => {
    httpServer.once("error", reject);
    httpServer.listen(port, () => {
      httpServer.removeListener("error", reject);
      console.log(`Smart Queue API and Socket.IO listening on port ${port}.`);
      resolve();
    });
  });
  return { app, httpServer, io };
};

const shutdown = async (signal) => {
  if (isShuttingDown) return;
  isShuttingDown = true;
  console.log(`${signal} received; shutting down.`);
  await new Promise((resolve) => io.close(resolve));
  await mongoose.disconnect();
};

if (require.main === module) {
  startServer().catch(async (error) => {
    console.error("Backend startup failed:", error.message);
    if (error.stack) {
      console.error(error.stack);
    }
    io.close();
    await mongoose.disconnect();
    process.exitCode = 1;
  });
  process.once("SIGINT", () => shutdown("SIGINT"));
  process.once("SIGTERM", () => shutdown("SIGTERM"));
}

module.exports = { app, httpServer, io, shutdown, startServer };
