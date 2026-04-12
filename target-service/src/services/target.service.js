const Target = require("../models/target.model");
const { publish } = require("../utils/rabbitmq");

function photoUrl(req, photoPath) {
  return `${process.env.BASE_URL}/targets/uploads/${photoPath.replace(/^uploads\/targets\//, "")}`;
}

async function create({ ownerId, ownerEmail, body, file, req }) {
  const { title, description, city, lng, lat, radiusMeters, deadline } = body;
  const target = await Target.create({
    ownerId,
    title,
    description,
    city,
    photoPath: file.path,
    location: { type: "Point", coordinates: [parseFloat(lng), parseFloat(lat)] },
    radiusMeters: parseInt(radiusMeters),
    deadline: new Date(deadline),
  });

  publish("events", "contest.created", {
    targetId: target._id.toString(),
    ownerId,
    ownerEmail,
    deadline: target.deadline,
  });

  return { ...target.toObject(), photoUrl: photoUrl(req, target.photoPath) };
}

async function list({ city, lat, lng, radius, page = 1, limit = 20 }) {
  const query = { active: true };

  if (city) query.city = { $regex: city, $options: "i" };

  if (lat && lng && radius) {
    query.location = {
      $near: {
        $geometry: { type: "Point", coordinates: [parseFloat(lng), parseFloat(lat)] },
        $maxDistance: parseFloat(radius),
      },
    };
  }

  const skip = (parseInt(page) - 1) * parseInt(limit);
  const [data, total] = await Promise.all([
    Target.find(query).skip(skip).limit(parseInt(limit)),
    Target.countDocuments(query),
  ]);

  return { data, total, page: parseInt(page), limit: parseInt(limit) };
}

async function getById(id) {
  const target = await Target.findById(id);
  if (!target) throw Object.assign(new Error("Target not found"), { status: 404 });
  return target;
}

async function remove(id, userId, role) {
  const target = await Target.findById(id);
  if (!target) throw Object.assign(new Error("Target not found"), { status: 404 });
  if (target.ownerId !== userId && role !== "admin") {
    throw Object.assign(new Error("Forbidden"), { status: 403 });
  }

  publish("events", "target.deleted", { targetId: id });
  await target.deleteOne();
}

async function update(id, userId, body) {
  const target = await Target.findById(id);
  if (!target) throw Object.assign(new Error("Target not found"), { status: 404 });
  if (target.ownerId !== userId) {
    throw Object.assign(new Error("Forbidden"), { status: 403 });
  }

  const allowed = ["title", "description", "deadline", "radiusMeters"];
  for (const key of allowed) {
    if (body[key] !== undefined) target[key] = body[key];
  }
  await target.save();

  if (body.deadline) {
    publish("events", "contest.updated", {
      targetId: id,
      deadline: target.deadline,
    });
  }

  return target;
}

async function deactivate(targetId) {
  await Target.findByIdAndUpdate(targetId, { active: false });
}

module.exports = { create, list, getById, remove, update, deactivate };
