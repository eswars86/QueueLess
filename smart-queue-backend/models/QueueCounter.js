const mongoose = require("mongoose");

const queueCounterSchema = new mongoose.Schema(
  {
    serviceCenterId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "ServiceCenter",
      required: true,
    },
    queueDate: {
      type: String,
      required: true,
      match: /^\d{4}-\d{2}-\d{2}$/,
    },
    sequence: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
    },
    lockId: {
      type: String,
      default: null,
    },
    lockUntil: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

queueCounterSchema.index(
  { serviceCenterId: 1, queueDate: 1 },
  { unique: true, name: "one_counter_per_center_per_day" }
);

module.exports = mongoose.model("QueueCounter", queueCounterSchema);
