require("dotenv").config();

const bcrypt = require("bcryptjs");
const mongoose = require("mongoose");
const User = require("../models/User");

const safeError = (message) => {
  const error = new Error(message);
  error.safeMessage = true;
  return error;
};

const createAdmin = async () => {
  if (process.env.NODE_ENV !== "development") {
    throw safeError("Admin bootstrap is available only when NODE_ENV=development.");
  }

  const { MONGODB_URI, ADMIN_NAME, ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
  if (!MONGODB_URI || !ADMIN_NAME || !ADMIN_EMAIL || !ADMIN_PASSWORD) {
    throw safeError(
      "Set MONGODB_URI, ADMIN_NAME, ADMIN_EMAIL, and ADMIN_PASSWORD in the local environment."
    );
  }
  if (/<[^>]+>/.test(MONGODB_URI)) {
    throw safeError("Replace the placeholders in MONGODB_URI with private Atlas settings.");
  }
  if (
    ADMIN_NAME.trim().length < 2 ||
    ADMIN_NAME.trim().length > 100 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(ADMIN_EMAIL.trim()) ||
    ADMIN_PASSWORD.length < 8 ||
    Buffer.byteLength(ADMIN_PASSWORD, "utf8") > 72
  ) {
    throw safeError("Admin details are invalid; use a valid email and an 8-72 byte password.");
  }

  try {
    await mongoose.connect(MONGODB_URI, {
      dbName: "smartqueue",
      serverSelectionTimeoutMS: 5000,
    });
  } catch (_error) {
    throw safeError("Could not connect to MongoDB. Check MONGODB_URI and Atlas network access.");
  }

  const email = ADMIN_EMAIL.trim().toLowerCase();
  const existingUser = await User.findOne({ email });
  if (existingUser) {
    throw safeError("An account with this email already exists; no changes were made.");
  }

  const password = await bcrypt.hash(ADMIN_PASSWORD, 12);
  await User.create({
    name: ADMIN_NAME.trim(),
    email,
    password,
    role: "admin",
  });
  console.log("Development admin account created.");
};

createAdmin()
  .catch((error) => {
    const message = error.safeMessage
      ? error.message
      : "An unexpected error occurred; check the development environment.";
    console.error("Admin bootstrap failed:", message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
