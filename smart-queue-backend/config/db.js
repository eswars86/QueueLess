const mongoose = require("mongoose");
const QueueCounter = require("../models/QueueCounter");
const ServiceCenter = require("../models/ServiceCenter");
const Token = require("../models/Token");
const User = require("../models/User");

const connectDB = async () => {
  const mongoUri = process.env.MONGO_URI || process.env.MONGODB_URI;
  if (!mongoUri) {
    throw new Error("MONGO_URI is not configured.");
  }
  if (/<[^>]+>/.test(mongoUri)) {
    throw new Error("Replace the placeholders in MONGO_URI with private database settings.");
  }

  await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 10000 });
  await Promise.all([
    User.init(),
    ServiceCenter.init(),
    Token.init(),
    QueueCounter.init(),
  ]);
  console.log("MongoDB connected and indexes are ready.");
  return mongoose.connection;
};

module.exports = connectDB;
