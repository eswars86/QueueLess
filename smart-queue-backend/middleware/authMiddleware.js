const jwt = require("jsonwebtoken");
const User = require("../models/User");

const normalizeRole = (role) => {
  if (role === "admin" || role === "ADMIN") return "ADMIN";
  if (role === "staff" || role === "STAFF") return "STAFF";
  return "CUSTOMER";
};

const authenticate = async (req, res, next) => {
  const authorization = req.get("authorization");
  const match = authorization && authorization.match(/^Bearer\s+(.+)$/i);

  if (!match) {
    return res.status(401).json({ message: "A Bearer token is required." });
  }

  const { JWT_SECRET } = process.env;
  if (!JWT_SECRET) {
    return res.status(503).json({ message: "Authentication is not configured." });
  }

  let payload;
  try {
    payload = jwt.verify(match[1], JWT_SECRET);
  } catch (_error) {
    return res.status(401).json({ message: "Invalid or expired token." });
  }
  if (!payload || typeof payload !== "object" || typeof payload.sub !== "string") {
    return res.status(401).json({ message: "Invalid or expired token." });
  }

  try {
    if (User.db.readyState !== 1) {
      return res.status(503).json({
        message: "The database is currently unavailable. Please try again later.",
      });
    }

    const user = await User.findById(payload.sub).select(
      "_id name email role serviceCenterId"
    );
    if (!user) {
      return res.status(401).json({ message: "Invalid or expired token." });
    }

    req.user = {
      id: user.id,
      name: user.name,
      email: user.email,
      role: normalizeRole(user.role),
      serviceCenterId: user.serviceCenterId?.toString() || null,
    };
    return next();
  } catch (error) {
    return next(error);
  }
};

const optionalAuthenticate = (req, res, next) => {
  if (!req.get("authorization")) return next();
  return authenticate(req, res, next);
};

const authorizeRoles = (...allowedRoles) => (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({ message: "Authentication is required." });
  }
  if (!allowedRoles.includes(req.user.role)) {
    return res.status(403).json({ message: "You are not authorized to access this resource." });
  }
  return next();
};

module.exports = {
  authenticate,
  authorizeRoles,
  normalizeRole,
  optionalAuthenticate,
};
