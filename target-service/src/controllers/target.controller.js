const targetService = require("../services/target.service");

async function create(req, res, next) {
  try {
    if (!req.file) return res.status(400).json({ error: "Photo is required" });
    const target = await targetService.create({
      ownerId: req.headers["x-user-id"],
      ownerEmail: req.headers["x-user-email"],
      body: req.body,
      file: req.file,
      req,
    });
    res.status(201).json(target);
  } catch (err) {
    next(err);
  }
}

async function list(req, res, next) {
  try {
    const result = await targetService.list(req.query);
    res.json(result);
  } catch (err) {
    next(err);
  }
}

async function getById(req, res, next) {
  try {
    const target = await targetService.getById(req.params.id);
    res.json(target);
  } catch (err) {
    next(err);
  }
}

async function remove(req, res, next) {
  try {
    await targetService.remove(
      req.params.id,
      req.headers["x-user-id"],
      req.headers["x-user-role"]
    );
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}

async function update(req, res, next) {
  try {
    const target = await targetService.update(
      req.params.id,
      req.headers["x-user-id"],
      req.body
    );
    res.json(target);
  } catch (err) {
    next(err);
  }
}

module.exports = { create, list, getById, remove, update };
