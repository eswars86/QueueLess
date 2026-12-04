const mongoose = require("mongoose");
const QueueCounter = require("../models/QueueCounter");
const ServiceCenter = require("../models/ServiceCenter");
const Token = require("../models/Token");
const asyncHandler = require("../utils/asyncHandler");
const {
  emitQueueUpdated,
  emitTokenCalled,
  acquireQueueLock,
  getCurrentlyServing,
  getQueueDate,
  releaseQueueLock,
} = require("../utils/queue");

const normalizePhone = (phone) => phone.replace(/[\s()-]/g, "");

const assertStaffCanAccessCenter = (req, res, serviceCenterId) => {
  if (
    req.user?.role === "STAFF" &&
    req.user.serviceCenterId !== serviceCenterId.toString()
  ) {
    res.status(403).json({ message: "You can only manage your assigned service center." });
    return false;
  }
  return true;
};

const countPeopleAhead = (token) =>
  Token.countDocuments({
    serviceCenterId: token.serviceCenterId,
    queueDate: token.queueDate,
    status: "WAITING",
    $or: [
      { createdAt: { $lt: token.createdAt } },
      {
        createdAt: token.createdAt,
        sequence: { $lt: token.sequence },
      },
    ],
  });

const allocateDailySequence = async (serviceCenterId, queueDate) => {
  try {
    await QueueCounter.updateOne(
      { serviceCenterId, queueDate },
      { $setOnInsert: { sequence: 0 } },
      { upsert: true, setDefaultsOnInsert: true }
    );
  } catch (error) {
    if (error.code !== 11000) throw error;
  }

  const counter = await QueueCounter.findOneAndUpdate(
    { serviceCenterId, queueDate },
    { $inc: { sequence: 1 } },
    { new: true }
  );
  if (!counter) {
    throw new Error("Unable to allocate the next daily token number.");
  }
  return counter.sequence;
};

const getWaitingEstimate = (peopleAhead, currentlyServing, averageMinutes, tokenStatus) => {
  if (tokenStatus !== "WAITING") return 0;
  return (peopleAhead + (currentlyServing ? 1 : 0)) * averageMinutes;
};

const generateToken = asyncHandler(async (req, res) => {
  const serviceCenterId = req.body.serviceCenterId;
  const queueDate = getQueueDate();
  const customerPhone = normalizePhone(req.body.customerPhone);

  const center = await ServiceCenter.findOne({ _id: serviceCenterId, isActive: true });
  if (!center) {
    return res.status(404).json({ message: "Active service center not found." });
  }

  const lockId = await acquireQueueLock(serviceCenterId, queueDate);
  if (!lockId) {
    return res.status(409).json({
      message: "Queue is busy processing another request. Please retry shortly.",
    });
  }

  try {
    const existingToken = await Token.findOne({
      serviceCenterId,
      customerPhone,
      queueDate,
      status: { $in: ["WAITING", "SERVING"] },
    }).select("-isActive");
    if (existingToken) {
      return res.status(409).json({
        message: "This customer already has an active token at this service center today.",
        token: {
          id: existingToken.id,
          tokenNumber: existingToken.tokenNumber,
          status: existingToken.status,
          queueDate: existingToken.queueDate,
          serviceType: existingToken.serviceType,
        },
      });
    }

    const sequence = await allocateDailySequence(serviceCenterId, queueDate);
    const token = await Token.create({
        tokenNumber: String(sequence).padStart(3, "0"),
        sequence,
        serviceCenterId,
        customerName: req.body.customerName.trim(),
        customerPhone,
        serviceType: req.body.serviceType.trim(),
        queueDate,
        status: "WAITING",
        isActive: true,
    });

    const [peopleAhead, currentlyServing] = await Promise.all([
      countPeopleAhead(token),
      getCurrentlyServing(serviceCenterId, queueDate),
    ]);
    const estimatedWaitingMinutes = getWaitingEstimate(
      peopleAhead,
      currentlyServing,
      center.averageServiceTimeMinutes,
      token.status
    );

    await emitQueueUpdated(req.app.get("io"), serviceCenterId, queueDate);
    return res.status(201).json({
      message: "Token generated.",
      token,
      peopleAhead,
      currentlyServingToken: currentlyServing?.tokenNumber || null,
      estimatedWaitingMinutes,
    });
  } finally {
    await releaseQueueLock(serviceCenterId, queueDate, lockId);
  }
});

const getTokenStatus = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.tokenId)) {
    return res.status(400).json({ message: "tokenId must be a valid MongoDB ObjectId." });
  }

  const token = await Token.findById(req.params.tokenId).select("-isActive");
  if (!token) {
    return res.status(404).json({ message: "Token not found." });
  }

  const center = await ServiceCenter.findById(token.serviceCenterId).select(
    "name category address averageServiceTimeMinutes"
  );
  if (!center) {
    return res.status(404).json({ message: "Service center not found." });
  }

  const [peopleAhead, currentlyServing] = await Promise.all([
    token.status === "WAITING" ? countPeopleAhead(token) : Promise.resolve(0),
    getCurrentlyServing(token.serviceCenterId, token.queueDate),
  ]);

  return res.status(200).json({
    tokenId: token.id,
    tokenNumber: token.tokenNumber,
    serviceCenterId: token.serviceCenterId.toString(),
    customerName: token.customerName,
    serviceType: token.serviceType,
    status: token.status,
    queueDate: token.queueDate,
    centerName: center.name,
    category: center.category,
    address: center.address,
    averageServiceTimeMinutes: center.averageServiceTimeMinutes,
    createdAt: token.createdAt,
    servedAt: token.servedAt,
    completedAt: token.completedAt,
    currentlyServingToken: currentlyServing?.tokenNumber || null,
    peopleAhead,
    estimatedWaitingMinutes: getWaitingEstimate(
      peopleAhead,
      currentlyServing && currentlyServing.id !== token.id,
      center.averageServiceTimeMinutes,
      token.status
    ),
  });
});

const getCenterQueue = asyncHandler(async (req, res) => {
  const { serviceCenterId } = req.params;
  if (!assertStaffCanAccessCenter(req, res, serviceCenterId)) return;
  const queueDate = getQueueDate();
  const center = await ServiceCenter.findOne({ _id: serviceCenterId, isActive: true })
    .select("name category address averageServiceTimeMinutes");
  if (!center) {
    return res.status(404).json({ message: "Active service center not found." });
  }

  const [servingToken, waitingTokens, waitingCount] = await Promise.all([
    Token.findOne({ serviceCenterId, queueDate, status: "SERVING" })
      .select("tokenNumber customerName serviceType status servedAt createdAt")
      .lean(),
    Token.find({ serviceCenterId, queueDate, status: "WAITING" })
      .sort({ createdAt: 1, sequence: 1 })
      .select("tokenNumber customerName customerPhone serviceType status createdAt")
      .lean(),
    Token.countDocuments({ serviceCenterId, queueDate, status: "WAITING" }),
  ]);
  return res.status(200).json({
    serviceCenter: {
      id: center.id,
      name: center.name,
      category: center.category,
      address: center.address,
      averageServiceTimeMinutes: center.averageServiceTimeMinutes,
    },
    serviceCenterId,
    queueDate,
    servingToken,
    currentlyServingToken: servingToken?.tokenNumber || null,
    waitingCount,
    waitingTokens,
  });
});

const getCenterHistory = asyncHandler(async (req, res) => {
  const { serviceCenterId } = req.params;
  if (!assertStaffCanAccessCenter(req, res, serviceCenterId)) return;
  const centerExists = await ServiceCenter.exists({ _id: serviceCenterId });
  if (!centerExists) {
    return res.status(404).json({ message: "Service center not found." });
  }
  const tokens = await Token.find({
    serviceCenterId,
    status: { $in: ["COMPLETED", "CANCELLED", "SKIPPED"] },
  })
    .sort({ completedAt: -1, updatedAt: -1 })
    .limit(100)
    .select("tokenNumber customerName customerPhone serviceType status queueDate servedAt completedAt createdAt")
    .lean();
  return res.status(200).json({ serviceCenterId, tokens });
});

const updateTokenStatus = asyncHandler(async (req, res) => {
  const { status, customerPhone } = req.body;
  const isStaff = req.user && ["ADMIN", "STAFF"].includes(req.user.role);
  if (status === "SKIPPED" && !isStaff) {
    return res.status(403).json({ message: "Only staff or admins can skip a token." });
  }

  const token = await Token.findById(req.params.tokenId);
  if (!token) {
    return res.status(404).json({ message: "Token not found." });
  }
  if (isStaff && !assertStaffCanAccessCenter(req, res, token.serviceCenterId)) return;
  if (!isStaff && normalizePhone(customerPhone || "") !== token.customerPhone) {
    return res.status(403).json({ message: "The phone number does not match this token." });
  }
  if (token.status !== "WAITING" && !(status === "SKIPPED" && token.status === "SERVING")) {
    return res.status(409).json({ message: "Only waiting tokens can be cancelled." });
  }

  const updatedToken = await Token.findOneAndUpdate(
    { _id: token.id, status: token.status },
    {
      $set: {
        status,
        isActive: false,
        completedAt: new Date(),
      },
    },
    { new: true }
  ).select("-isActive");
  if (!updatedToken) {
    return res.status(409).json({ message: "Token status changed; refresh and try again." });
  }

  const snapshot = await emitQueueUpdated(
    req.app.get("io"),
    token.serviceCenterId,
    token.queueDate
  );
  return res.status(200).json({
    message: `Token ${status.toLowerCase()}.`,
    token: updatedToken,
    ...snapshot,
  });
});

const nextCustomer = asyncHandler(async (req, res) => {
  const { serviceCenterId } = req.body;
  if (!assertStaffCanAccessCenter(req, res, serviceCenterId)) return;
  const queueDate = getQueueDate();
  const center = await ServiceCenter.findOne({ _id: serviceCenterId, isActive: true });
  if (!center) {
    return res.status(404).json({ message: "Active service center not found." });
  }

  const lockId = await acquireQueueLock(serviceCenterId, queueDate, {
    waitMs: 100,
  });
  if (!lockId) {
    return res.status(409).json({
      message: "Queue operation already in progress. Please retry shortly.",
    });
  }

  try {
    const now = new Date();
    const completedToken = await Token.findOneAndUpdate(
      { serviceCenterId, queueDate, status: "SERVING" },
      { $set: { status: "COMPLETED", isActive: false, completedAt: now } },
      { new: true }
    ).select("-isActive");

    const waitingToken = await Token.findOneAndUpdate(
      { serviceCenterId, queueDate, status: "WAITING" },
      { $set: { status: "SERVING", servedAt: now, isActive: true } },
      { new: true, sort: { createdAt: 1, sequence: 1 } }
    ).select("-isActive");

    if (waitingToken) {
      emitTokenCalled(req.app.get("io"), waitingToken);
    }
    const snapshot = await emitQueueUpdated(
      req.app.get("io"),
      serviceCenterId,
      queueDate
    );
    return res.status(200).json({
      message: waitingToken ? "Next customer is now serving." : "No waiting customers.",
      completedToken,
      servingToken: waitingToken,
      ...snapshot,
    });
  } finally {
    await releaseQueueLock(serviceCenterId, queueDate, lockId);
  }
});

module.exports = {
  generateToken,
  getCenterQueue,
  getCenterHistory,
  getTokenStatus,
  nextCustomer,
  updateTokenStatus,
};
