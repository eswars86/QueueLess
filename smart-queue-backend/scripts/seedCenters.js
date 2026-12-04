require("dotenv").config();

const mongoose = require("mongoose");
const ServiceCenter = require("../models/ServiceCenter");

const centers = [
  {
    name: "Central City Hospital",
    category: "Hospital",
    address: "100 Main Street, Central City",
    averageServiceTimeMinutes: 10,
  },
  {
    name: "Riverside Family Clinic",
    category: "Clinic",
    address: "24 Riverside Avenue, Central City",
    averageServiceTimeMinutes: 7,
  },
  {
    name: "Community Bank - Main Branch",
    category: "Bank",
    address: "8 Market Square, Central City",
    averageServiceTimeMinutes: 8,
  },
  {
    name: "Central Public Services Office",
    category: "Government",
    address: "50 Civic Plaza, Central City",
    averageServiceTimeMinutes: 12,
  },
];

const seedCenters = async () => {
  const mongoUri = process.env.MONGO_URI || process.env.MONGODB_URI;
  if (!mongoUri || /<[^>]+>/.test(mongoUri)) {
    throw new Error("Set a valid MONGO_URI in the local .env file.");
  }
  await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 10000 });
  await Promise.all(
    centers.map(({ name, ...center }) =>
      ServiceCenter.updateOne(
        { name },
        { $setOnInsert: { name, ...center, isActive: true } },
        { upsert: true, runValidators: true }
      )
    )
  );
  console.log(`Seeded ${centers.length} service centers (existing records preserved).`);
};

seedCenters()
  .catch((error) => {
    console.error(
      `Service center seeding failed (${error.name || "Error"}). Check MONGO_URI and database access.`
    );
    process.exitCode = 1;
  })
  .finally(async () => mongoose.disconnect());
