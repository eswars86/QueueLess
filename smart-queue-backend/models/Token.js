const mongoose = require("mongoose");

const tokenSchema = new mongoose.Schema(
  {
    tokenNumber: {
      type: String,
      required: true,
      trim: true,
      maxlength: 30,
    },
    sequence: {
      type: Number,
      required: true,
      min: 1,
    },
    serviceCenterId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "ServiceCenter",
      required: true,
    },
    customerName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    customerPhone: {
      type: String,
      required: true,
      trim: true,
      maxlength: 30,
    },
    serviceType: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    status: {
      type: String,
      enum: ["WAITING", "SERVING", "COMPLETED", "CANCELLED", "SKIPPED"],
      default: "WAITING",
      required: true,
    },
    queueDate: {
      type: String,
      required: true,
      match: /^\d{4}-\d{2}-\d{2}$/,
    },
    servedAt: {
      type: Date,
      default: null,
    },
    completedAt: {
      type: Date,
      default: null,
    },
    nextNotifiedAt: {
      type: Date,
      default: null,
      select: false,
    },
    isActive: {
      type: Boolean,
      default: true,
      select: false,
    },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform(_document, returnedObject) {
        delete returnedObject.isActive;
        delete returnedObject.sequence;
        delete returnedObject.nextNotifiedAt;
        delete returnedObject.__v;
        return returnedObject;
      },
    },
  }
);

tokenSchema.index(
  { serviceCenterId: 1, customerPhone: 1, status: 1 },
  { name: "center_phone_status" }
);
tokenSchema.index(
  { serviceCenterId: 1, customerPhone: 1, queueDate: 1 },
  {
    name: "one_active_token_per_customer_daily",
    unique: true,
    partialFilterExpression: { isActive: true },
  }
);
tokenSchema.index(
  { serviceCenterId: 1, queueDate: 1, sequence: 1 },
  { name: "unique_daily_center_sequence", unique: true }
);
tokenSchema.index(
  { serviceCenterId: 1, queueDate: 1, status: 1, createdAt: 1 },
  { name: "daily_queue_order" }
);
tokenSchema.index(
  { serviceCenterId: 1, queueDate: 1 },
  {
    name: "one_serving_token_per_center",
    unique: true,
    partialFilterExpression: { status: "SERVING" },
  }
);

module.exports = mongoose.model("Token", tokenSchema);
