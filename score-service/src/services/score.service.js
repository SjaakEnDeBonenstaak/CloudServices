const Score = require("../models/score.model");
const { compareImages } = require("./imagga.service");
const { publish } = require("../utils/rabbitmq");

// speedScore = max(0, 100 - elapsed_fraction * 100)
// finalScore = similarity * 0.7 + speedScore * 0.3
function calcFinalScore(similarity, speedScore) {
  return Math.round(similarity * 0.7 + speedScore * 0.3);
}

async function processSubmission({ submissionId, targetId, userId, submissionPhotoPath, targetPhotoPath, submittedAt, contestStart, contestDuration, userEmail }) {
  const similarity = await compareImages(targetPhotoPath, submissionPhotoPath);

  const start = contestStart ? new Date(contestStart) : new Date(submittedAt);
  const duration = contestDuration || 3600000; // default 1 hour in ms
  const elapsed = new Date(submittedAt) - start;
  const speedScore = Math.max(0, Math.round(100 - (elapsed / duration) * 100));
  const finalScore = calcFinalScore(similarity, speedScore);

  const score = await Score.create({
    submissionId,
    targetId,
    userId,
    similarity,
    speedScore,
    finalScore,
    submittedAt: new Date(submittedAt),
  });

  publish("events", "score.calculated", {
    submissionId,
    targetId,
    userId,
    similarity,
    speedScore,
    finalScore,
    userEmail,
  });

  return score;
}

async function determineWinner(targetId, ownerEmail) {
  const scores = await Score.find({ targetId }).sort({ finalScore: -1 });
  if (scores.length === 0) return null;

  await Score.updateMany({ targetId }, { winner: false });
  scores[0].winner = true;
  await scores[0].save();

  publish("events", "winner.determined", {
    targetId,
    winnerId: scores[0].userId,
    ownerEmail,
    scores: scores.map((s) => ({
      userId: s.userId,
      similarity: s.similarity,
      speedScore: s.speedScore,
      finalScore: s.finalScore,
      winner: s.userId === scores[0].userId,
    })),
  });

  return scores[0];
}

async function getMyScores(userId, { page = 1, limit = 20 } = {}) {
  const skip = (parseInt(page) - 1) * parseInt(limit);
  const [data, total] = await Promise.all([
    Score.find({ userId }).skip(skip).limit(parseInt(limit)),
    Score.countDocuments({ userId }),
  ]);
  return { data, total, page: parseInt(page), limit: parseInt(limit) };
}

async function getScoresForTarget(targetId, { page = 1, limit = 20 } = {}) {
  const skip = (parseInt(page) - 1) * parseInt(limit);
  const [data, total] = await Promise.all([
    Score.find({ targetId }).sort({ finalScore: -1 }).skip(skip).limit(parseInt(limit)),
    Score.countDocuments({ targetId }),
  ]);
  return { data, total, page: parseInt(page), limit: parseInt(limit) };
}

module.exports = { processSubmission, determineWinner, getMyScores, getScoresForTarget };
