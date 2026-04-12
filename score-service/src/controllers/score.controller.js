const scoreService = require("../services/score.service");

async function getMyScores(req, res, next) {
  try {
    const result = await scoreService.getMyScores(req.headers["x-user-id"], req.query);
    res.json(result);
  } catch (err) {
    next(err);
  }
}

async function getScoresForTarget(req, res, next) {
  try {
    if (req.headers["x-user-role"] !== "target_owner") {
      return res.status(403).json({ error: "Only target owners can view all scores" });
    }
    const scores = await scoreService.getScoresForTarget(req.params.targetId, req.query);
    res.json(scores);
  } catch (err) {
    next(err);
  }
}

module.exports = { getMyScores, getScoresForTarget };
