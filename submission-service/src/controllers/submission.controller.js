const submissionService = require("../services/submission.service");

async function registerForContest(req, res, next) {
  try {
    const { targetId, targetPhotoPath } = req.body;
    const userEmail = req.headers["x-user-email"];
    if (!targetId || !targetPhotoPath) {
      return res.status(400).json({ error: "targetId and targetPhotoPath are required" });
    }
    const reg = await submissionService.register({
      targetId,
      targetPhotoPath,
      userId: req.headers["x-user-id"],
      userEmail,
    });
    res.status(201).json(reg);
  } catch (err) {
    next(err);
  }
}

async function submit(req, res, next) {
  try {
    if (!req.file) return res.status(400).json({ error: "Photo is required" });
    const { targetId, targetPhotoPath } = req.body;
    if (!targetId || !targetPhotoPath) {
      return res.status(400).json({ error: "targetId and targetPhotoPath are required" });
    }
    const submission = await submissionService.submit({
      targetId,
      targetPhotoPath,
      userId: req.headers["x-user-id"],
      file: req.file,
    });
    res.status(201).json(submission);
  } catch (err) {
    next(err);
  }
}

async function getMySubmissions(req, res, next) {
  try {
    const result = await submissionService.getMySubmissions(req.headers["x-user-id"], req.query);
    res.json(result);
  } catch (err) {
    next(err);
  }
}

async function getForTarget(req, res, next) {
  try {
    const result = await submissionService.getForTarget(
      req.params.targetId,
      req.headers["x-user-id"],
      req.headers["x-user-role"]
    );
    res.json(result);
  } catch (err) {
    next(err);
  }
}

async function remove(req, res, next) {
  try {
    await submissionService.remove(req.params.id, req.headers["x-user-id"]);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}

async function vote(req, res, next) {
  try {
    const { vote } = req.body;
    if (!["up", "down"].includes(vote)) {
      return res.status(400).json({ error: "vote must be 'up' or 'down'" });
    }
    const result = await submissionService.vote(req.params.id, req.headers["x-user-id"], vote);
    res.json(result);
  } catch (err) {
    next(err);
  }
}

module.exports = { registerForContest, submit, getMySubmissions, getForTarget, remove, vote };
