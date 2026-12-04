const express = require("express");
const { body } = require("express-validator");
const { createStaff, login, register } = require("../controllers/authController");
const {
  authenticate,
  authorizeRoles,
} = require("../middleware/authMiddleware");
const validateRequest = require("../middleware/validateRequest");

const router = express.Router();
const emailRule = body("email")
  .isEmail()
  .withMessage("A valid email address is required.")
  .bail()
  .normalizeEmail();
const passwordRule = body("password")
  .isString()
  .withMessage("Password is required.")
  .bail()
  .isLength({ min: 8, max: 72 })
  .withMessage("Password must be between 8 and 72 characters.");
const nameRule = body("name")
  .isString()
  .withMessage("Name is required.")
  .bail()
  .trim()
  .isLength({ min: 2, max: 100 })
  .withMessage("Name must be between 2 and 100 characters.");

router.post("/register", nameRule, emailRule, passwordRule, validateRequest, register);
router.post("/login", emailRule, body("password").isString(), validateRequest, login);
router.post(
  "/staff",
  authenticate,
  authorizeRoles("ADMIN"),
  nameRule,
  emailRule,
  passwordRule,
  body("serviceCenterId").isMongoId().withMessage("A valid serviceCenterId is required."),
  validateRequest,
  createStaff
);
router.get("/protected", authenticate, (req, res) => {
  const role = req.user.role === "ADMIN"
    ? "admin"
    : req.user.role === "STAFF"
      ? "staff"
      : "user";
  res.status(200).json({
    message: "Authentication successful.",
    user: { ...req.user, role },
  });
});
router.get("/user-only", authenticate, authorizeRoles("CUSTOMER"), (req, res) => {
  res.status(200).json({ message: "User access granted.", user: req.user });
});
router.get(
  "/admin-only",
  authenticate,
  authorizeRoles("ADMIN"),
  (req, res) => {
    res.status(200).json({ message: "Admin access granted.", user: req.user });
  }
);

module.exports = router;
