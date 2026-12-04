const express = require("express");
const { body, param } = require("express-validator");
const {
  getCenterHistory,
  getCenterQueue,
  nextCustomer,
} = require("../controllers/tokenController");
const {
  authenticate,
  authorizeRoles,
} = require("../middleware/authMiddleware");
const validateRequest = require("../middleware/validateRequest");

const router = express.Router();

router.get(
  "/queue/:serviceCenterId",
  authenticate,
  authorizeRoles("ADMIN", "STAFF"),
  param("serviceCenterId").isMongoId().withMessage("A valid serviceCenterId is required."),
  validateRequest,
  getCenterQueue
);
router.get(
  "/queue/:serviceCenterId/history",
  authenticate,
  authorizeRoles("ADMIN", "STAFF"),
  param("serviceCenterId").isMongoId().withMessage("A valid serviceCenterId is required."),
  validateRequest,
  getCenterHistory
);

router.post(
  "/next-customer",
  authenticate,
  authorizeRoles("ADMIN", "STAFF"),
  body("serviceCenterId").isMongoId().withMessage("A valid serviceCenterId is required."),
  validateRequest,
  nextCustomer
);

module.exports = router;
