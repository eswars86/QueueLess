const express = require("express");
const { login, register } = require("../controllers/authController");
const { authenticate, authorizeRoles } = require("../middleware/authMiddleware");

const router = express.Router();

router.post("/register", register);
router.post("/login", login);
router.get("/protected", authenticate, (req, res) => {
  res.status(200).json({
    message: "Authentication successful.",
    user: req.user,
  });
});
router.get("/user-only", authenticate, authorizeRoles("user"), (req, res) => {
  res.status(200).json({ message: "User access granted.", user: req.user });
});
router.get("/admin-only", authenticate, authorizeRoles("admin"), (req, res) => {
  res.status(200).json({ message: "Admin access granted.", user: req.user });
});

module.exports = router;
