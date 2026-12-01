const mongoose = require("mongoose");

const connectDB = async () => {
  const { MONGODB_URI } = process.env;

  if (!MONGODB_URI) {
    throw new Error("MONGODB_URI is not configured.");
  }
  if (/<[^>]+>/.test(MONGODB_URI)) {
    throw new Error("Replace the placeholders in MONGODB_URI with private Atlas settings.");
  }
  if (!MONGODB_URI.startsWith("mongodb+srv://")) {
    throw new Error("MONGODB_URI must be a MongoDB Atlas mongodb+srv connection string.");
  }

  await mongoose.connect(MONGODB_URI, {
    dbName: "smartqueue",
    serverSelectionTimeoutMS: 5000,
  });
  console.log("MongoDB connected.");

  return mongoose.connection;
};

module.exports = connectDB;
