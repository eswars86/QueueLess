const { randomUUID } = require("node:crypto");
const QueueCounter = require("../models/QueueCounter");
const Token = require("../models/Token");

const getQueueDate = (date = new Date()) => date.toISOString().slice(0, 10);

const getCurrentlyServing = (serviceCenterId, queueDate) =>
  Token.findOne({
    serviceCenterId,
    queueDate,
    status: "SERVING",
  }).select("tokenNumber customerPhone servedAt");

const getQueueSnapshot = async (serviceCenterId, queueDate = getQueueDate()) => {
  const [currentlyServing, waitingCount] = await Promise.all([
    getCurrentlyServing(serviceCenterId, queueDate),
    Token.countDocuments({
      serviceCenterId,
      queueDate,
      status: "WAITING",
    }),
  ]);

  return {
    serviceCenterId: serviceCenterId.toString(),
    queueDate,
    currentlyServingToken: currentlyServing?.tokenNumber || null,
    waitingCount,
  };
};

const acquireQueueLock = async (
  serviceCenterId,
  queueDate,
  { waitMs = 5000, leaseMs = 30000 } = {}
) => {
  const lockId = randomUUID();
  const deadline = Date.now() + waitMs;

  while (true) {
    const now = new Date();
    try {
      await QueueCounter.findOneAndUpdate(
        {
          serviceCenterId,
          queueDate,
          $or: [
            { lockUntil: null },
            { lockUntil: { $exists: false } },
            { lockUntil: { $lte: now } },
          ],
        },
        {
          $set: {
            lockId,
            lockUntil: new Date(now.getTime() + leaseMs),
          },
          $setOnInsert: { sequence: 0 },
        },
        { new: true, upsert: true, setDefaultsOnInsert: true }
      );
      return lockId;
    } catch (error) {
      if (error.code !== 11000) throw error;
      if (Date.now() >= deadline) return null;
      await new Promise((resolve) => setTimeout(resolve, 25));
    }
  }
};

const releaseQueueLock = (serviceCenterId, queueDate, lockId) =>
  QueueCounter.updateOne(
    { serviceCenterId, queueDate, lockId },
    { $set: { lockId: null, lockUntil: new Date(0) } }
  );

const emitQueueUpdated = async (io, serviceCenterId, queueDate) => {
  const snapshot = await getQueueSnapshot(serviceCenterId, queueDate);
  io.to(serviceCenterId.toString()).emit("queue:updated", snapshot);

  const [nextCandidate] = await Token.find({
    serviceCenterId,
    queueDate,
    status: "WAITING",
  })
    .sort({ createdAt: 1, sequence: 1 })
    .skip(1)
    .limit(1)
    .select("_id")
    .lean();

  if (nextCandidate) {
    const notifiedToken = await Token.findOneAndUpdate(
      {
        _id: nextCandidate._id,
        status: "WAITING",
        nextNotifiedAt: null,
      },
      { $set: { nextNotifiedAt: new Date() } },
      { new: true }
    ).select("tokenNumber customerPhone serviceCenterId");
    if (notifiedToken) {
      emitTokenCalled(io, notifiedToken, "NEXT");
    }
  }

  return snapshot;
};

const emitTokenCalled = (io, token, phase = "SERVING") => {
  const phoneDigits = token.customerPhone.replace(/\D/g, "");
  io.to(token.serviceCenterId.toString()).emit("token:called", {
    tokenId: token.id,
    tokenNumber: token.tokenNumber,
    customerPhone: phoneDigits ? `***${phoneDigits.slice(-4)}` : "***",
    phase,
  });
};

module.exports = {
  emitQueueUpdated,
  emitTokenCalled,
  acquireQueueLock,
  getCurrentlyServing,
  getQueueDate,
  getQueueSnapshot,
  releaseQueueLock,
};
