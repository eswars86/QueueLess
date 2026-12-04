const mongoose = require("mongoose");

const serviceCenterSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 120,
    },
    category: {
      type: String,
      enum: ["Hospital", "Bank", "Clinic", "Government"],
      required: true,
    },
    address: {
      type: String,
      required: true,
      trim: true,
      minlength: 5,
      maxlength: 300,
    },
    averageServiceTimeMinutes: {
      type: Number,
      default: 7,
      min: 1,
      max: 240,
      required: true,
    },
    isActive: {
      type: Boolean,
      default: true,
      required: true,
    },
  },
  { timestamps: true }
);

serviceCenterSchema.index({ isActive: 1, category: 1, name: 1 });

module.exports = mongoose.model("ServiceCenter", serviceCenterSchema);
