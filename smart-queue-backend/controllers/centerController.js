const ServiceCenter = require("../models/ServiceCenter");
const asyncHandler = require("../utils/asyncHandler");

const listCenters = asyncHandler(async (_req, res) => {
  const centers = await ServiceCenter.find({ isActive: true })
    .sort({ name: 1 })
    .lean();
  return res.status(200).json({ centers });
});

const createCenter = asyncHandler(async (req, res) => {
  const center = await ServiceCenter.create({
    name: req.body.name.trim(),
    category: req.body.category,
    address: req.body.address.trim(),
    averageServiceTimeMinutes: req.body.averageServiceTimeMinutes ?? 7,
    isActive: true,
  });
  return res.status(201).json({ message: "Service center created.", center });
});

module.exports = { createCenter, listCenters };
