require("dotenv").config();

const cors = require("cors");
const express = require("express");
const mongoose = require("mongoose");
const connectDB = require("./config/db");
const authRoutes = require("./routes/authRoutes");

const app = express();
const port = Number(process.env.PORT) || 5000;
const allowedOrigins = new Set(
  (process.env.CLIENT_URL || "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean)
);

app.use(
  cors({
    credentials: true,
    origin(origin, callback) {
      if (!origin || allowedOrigins.has(origin)) {
        return callback(null, true);
      }
      const error = new Error("Origin is not allowed by CORS.");
      error.statusCode = 403;
      return callback(error);
    },
  })
);
app.use(express.json({ limit: "10kb" }));

app.get("/api/health", (_req, res) => {
  const connected = mongoose.connection.readyState === 1;
  res.status(200).json({
    status: connected ? "ok" : "degraded",
    database: connected ? "connected" : "disconnected",
    timestamp: new Date().toISOString(),
  });
});

app.use("/api/auth", authRoutes);

app.use((_req, res) => {
  res.status(404).json({ message: "Route not found." });
});

app.use((error, _req, res, _next) => {
  if (error.type === "entity.parse.failed") {
    return res.status(400).json({ message: "Request body must contain valid JSON." });
  }

  const statusCode = error.statusCode || 500;
  if (statusCode >= 500) {
    console.error("Request failed:", error.name || "Error");
  }
  return res.status(statusCode).json({
    message: statusCode >= 500 ? "An unexpected server error occurred." : error.message,
  });
});

let server;

const startServer = async () => {
  try {
    await connectDB();
    server = app.listen(port, () => {
      console.log(`Smart Queue API listening on port ${port}.`);
    });
  } catch (error) {
    const code =
      typeof error.code === "string" || typeof error.code === "number"
        ? ` (${error.code})`
        : "";
    console.error(
      `MongoDB connection failed${code}. ${error.message} Check the URI, credentials, and Atlas network access.`
    );
    await mongoose.disconnect();
    process.exitCode = 1;
  }
};

startServer();

const shutdown = (signal) => {
  console.log(`${signal} received; shutting down.`);
  if (!server) {
    mongoose.disconnect().finally(() => process.exit(0));
    return;
  }
  server.close(() => {
    mongoose.disconnect().finally(() => process.exit(0));
  });
};

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));

module.exports = { app, startServer };
