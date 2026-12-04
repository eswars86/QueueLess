const express = require("express");
const { body } = require("express-validator");
const { createCenter, listCenters } = require("../controllers/centerController");
const {
  authenticate,
  authorizeRoles,
} = require("../middleware/authMiddleware");
const validateRequest = require("../middleware/validateRequest");

const router = express.Router();

router.get("/", listCenters);
router.post(
  "/",
  authenticate,
  authorizeRoles("ADMIN"),
  body("name").isString().trim().isLength({ min: 2, max: 120 }),
  body("category").isIn(["Hospital", "Bank", "Clinic", "Government"]),
  body("address").isString().trim().isLength({ min: 5, max: 300 }),
  body("averageServiceTimeMinutes")
    .optional()
    .isInt({ min: 1, max: 240 })
    .toInt(),
  validateRequest,
  createCenter
);

module.exports = router;
