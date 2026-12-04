const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const ServiceCenter = require("../models/ServiceCenter");
const User = require("../models/User");
const asyncHandler = require("../utils/asyncHandler");
const { normalizeRole } = require("../middleware/authMiddleware");

const publicRole = (role) => {
  const normalized = normalizeRole(role);
  if (normalized === "ADMIN") return "admin";
  if (normalized === "STAFF") return "staff";
  return "user";
};

const serializeUser = (user) => ({
  id: user.id,
  name: user.name,
  email: user.email,
  role: publicRole(user.role),
  ...(user.serviceCenterId
    ? { serviceCenterId: user.serviceCenterId.toString() }
    : {}),
  createdAt: user.createdAt,
  updatedAt: user.updatedAt,
});

const validateCredentials = ({ name, email, password }) => {
  if (typeof name !== "string" || name.trim().length < 2 || name.trim().length > 100) {
    return "Name must be between 2 and 100 characters.";
  }
  if (
    typeof email !== "string" ||
    email.trim().length > 254 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
  ) {
    return "A valid email address is required.";
  }
  if (
    typeof password !== "string" ||
    password.length < 8 ||
    Buffer.byteLength(password, "utf8") > 72
  ) {
    return "Password must be at least 8 characters and at most 72 bytes.";
  }
  return null;
};

const register = asyncHandler(async (req, res) => {
  const { name, email, password } = req.body;
  const validationMessage = validateCredentials({ name, email, password });
  if (validationMessage) {
    return res.status(400).json({ message: validationMessage });
  }

  const normalizedEmail = email.trim().toLowerCase();
  const existingUser = await User.findOne({ email: normalizedEmail });
  if (existingUser) {
    return res.status(409).json({ message: "An account with this email already exists." });
  }

  const user = await User.create({
    name: name.trim(),
    email: normalizedEmail,
    password: await bcrypt.hash(password, 12),
    role: "CUSTOMER",
  });

  return res.status(201).json({
    message: "Registration successful.",
    user: serializeUser(user),
  });
});

const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  if (
    typeof email !== "string" ||
    typeof password !== "string" ||
    !email.trim() ||
    !password ||
    email.trim().length > 254 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
  ) {
    return res.status(400).json({ message: "A valid email and password are required." });
  }

  const user = await User.findOne({ email: email.trim().toLowerCase() }).select("+password");
  if (!user || !(await bcrypt.compare(password, user.password))) {
    return res.status(401).json({ message: "Invalid email or password." });
  }

  const { JWT_SECRET, JWT_EXPIRES_IN } = process.env;
  if (!JWT_SECRET || !JWT_EXPIRES_IN) {
    return res.status(503).json({ message: "Authentication is not configured." });
  }

  const token = jwt.sign(
    { sub: user.id, role: publicRole(user.role) },
    JWT_SECRET,
    { expiresIn: JWT_EXPIRES_IN }
  );
  return res.status(200).json({
    message: "Login successful.",
    token,
    user: serializeUser(user),
  });
});

const createStaff = asyncHandler(async (req, res) => {
  const { name, email, password, serviceCenterId } = req.body;
  const validationMessage = validateCredentials({ name, email, password });
  if (validationMessage) {
    return res.status(400).json({ message: validationMessage });
  }

  const center = await ServiceCenter.findOne({ _id: serviceCenterId, isActive: true });
  if (!center) {
    return res.status(404).json({ message: "Active service center not found." });
  }
  const normalizedEmail = email.trim().toLowerCase();
  if (await User.exists({ email: normalizedEmail })) {
    return res.status(409).json({ message: "An account with this email already exists." });
  }

  const user = await User.create({
    name: name.trim(),
    email: normalizedEmail,
    password: await bcrypt.hash(password, 12),
    role: "STAFF",
    serviceCenterId: center.id,
  });
  return res.status(201).json({
    message: "Staff account created.",
    user: serializeUser(user),
  });
});

module.exports = { createStaff, login, register, serializeUser };
