const Submission = require("../models/submission.model");
const Registration = require("../models/registration.model");
const { publish } = require("../utils/rabbitmq");

async function register({ targetId, userId, userEmail }) {
  const reg = await Registration.findOneAndUpdate(
    { targetId, userId },
    { userEmail },
    { upsert: true, new: true }
  );
  publish("events", "participant.registered", { targetId, userId, userEmail });
  return reg;
}

async function submit({ targetId, targetPhotoPath, userId, file }) {
  const existing = await Submission.findOne({ targetId, userId });
  if (existing) {
    throw Object.assign(new Error("Already submitted for this target"), { status: 409 });
  }

  const submission = await Submission.create({
    targetId,
    targetPhotoPath,
    userId,
    photoPath: file.path,
  });

  // Mark as submitted in registrations
  const registration = await Registration.findOneAndUpdate(
      { targetId, userId },
      { submitted: true },
      { new: true }
  );

  publish("events", "submission.received", {
    submissionId: submission._id.toString(),
    targetId,
    userId,
    submissionPhotoPath: submission.photoPath,
    targetPhotoPath,
    submittedAt: submission.createdAt,
    userEmail: registration?.userEmail,
  });

  return submission;
}

async function getMySubmissions(userId, { page = 1, limit = 20 } = {}) {
  const skip = (parseInt(page) - 1) * parseInt(limit);
  const [data, total] = await Promise.all([
    Submission.find({ userId }).skip(skip).limit(parseInt(limit)),
    Submission.countDocuments({ userId }),
  ]);
  return { data, total, page: parseInt(page), limit: parseInt(limit) };
}

async function getForTarget(targetId, requesterId, requesterRole) {
  if (requesterRole !== "target_owner") {
    throw Object.assign(new Error("Only target owners can view all submissions"), { status: 403 });
  }
  return Submission.find({ targetId });
}

async function remove(id, userId) {
  const sub = await Submission.findById(id);
  if (!sub) throw Object.assign(new Error("Submission not found"), { status: 404 });
  if (sub.userId !== userId) throw Object.assign(new Error("Forbidden"), { status: 403 });
  await sub.deleteOne();
  publish("events", "submission.deleted", { submissionId: id });
}

async function vote(id, userId, voteValue) {
  const sub = await Submission.findOne({ _id: id, userId });
  if (!sub) throw Object.assign(new Error("Submission not found"), { status: 404 });
  sub.vote = voteValue;
  await sub.save();
  return sub;
}

async function getUnsubmittedRegistrations(targetId) {
  return Registration.find({ targetId, submitted: false });
}

async function deleteForTarget(targetId) {
  await Submission.deleteMany({ targetId });
  await Registration.deleteMany({ targetId });
}

module.exports = {
  register,
  submit,
  getMySubmissions,
  getForTarget,
  remove,
  vote,
  getUnsubmittedRegistrations,
  deleteForTarget,
};
