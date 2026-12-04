const express = require("express");
const { body, param } = require("express-validator");
const {
  generateToken,
  getTokenStatus,
  updateTokenStatus,
} = require("../controllers/tokenController");
const { optionalAuthenticate } = require("../middleware/authMiddleware");
const validateRequest = require("../middleware/validateRequest");

const router = express.Router();

router.post(
  "/generate",
  body("serviceCenterId").isMongoId().withMessage("A valid serviceCenterId is required."),
  body("customerName").isString().trim().isLength({ min: 2, max: 100 }),
  body("customerPhone")
    .isString()
    .trim()
    .matches(/^\+?[0-9()\-\s]{7,30}$/)
    .withMessage("A valid customerPhone is required."),
  body("serviceType").isString().trim().isLength({ min: 2, max: 100 }),
  validateRequest,
  generateToken
);
router.get(
  "/:tokenId/status",
  param("tokenId").isMongoId().withMessage("A valid tokenId is required."),
  validateRequest,
  getTokenStatus
);
router.patch(
  "/:tokenId/status",
  optionalAuthenticate,
  param("tokenId").isMongoId().withMessage("A valid tokenId is required."),
  body("status").isIn(["CANCELLED", "SKIPPED"]),
  body("customerPhone")
    .optional()
    .isString()
    .matches(/^\+?[0-9()\-\s]{7,30}$/),
  validateRequest,
  updateTokenStatus
);
module.exports = router;
