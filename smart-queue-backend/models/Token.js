const mongoose = require("mongoose");

const tokenSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    tokenNumber: {
      type: String,
      required: true,
      trim: true,
      maxlength: 30,
    },
    serviceCenter: {
      type: String,
      required: true,
      trim: true,
      maxlength: 150,
    },
    queueDate: {
      type: Date,
      required: true,
      default: () => {
        const now = new Date();
        return new Date(
          Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
        );
      },
    },
    status: {
      type: String,
      enum: ["waiting", "called", "serving", "completed", "cancelled", "skipped"],
      default: "waiting",
      required: true,
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

tokenSchema.index(
  { serviceCenter: 1, queueDate: 1, tokenNumber: 1 },
  { unique: true }
);
tokenSchema.index({ serviceCenter: 1, queueDate: 1, status: 1, createdAt: 1 });

module.exports = mongoose.model("Token", tokenSchema);
