const mongoose = require("mongoose");

const connectDB = async () => {
  const { MONGO_URI } = process.env;

  if (!MONGO_URI) {
    throw new Error("MONGO_URI is not configured.");
  }
  if (MONGO_URI.includes("<db_password>")) {
    throw new Error("Replace the <db_password> placeholder in MONGO_URI.");
  }
  if (!MONGO_URI.startsWith("mongodb+srv://")) {
    throw new Error("MONGO_URI must be a MongoDB Atlas mongodb+srv connection string.");
  }

  await mongoose.connect(MONGO_URI, {
    serverSelectionTimeoutMS: 5000,
  });
  console.log("MongoDB connected.");

  return mongoose.connection;
};

module.exports = connectDB;
