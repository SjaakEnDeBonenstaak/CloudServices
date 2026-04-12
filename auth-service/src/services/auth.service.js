const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const User = require("../models/user.model");
const { publish } = require("../utils/rabbitmq");
const crypto = require("crypto");

async function register({ name, email, password, role }) {
  const exists = await User.findOne({ email });
  if (exists) throw Object.assign(new Error("Email already in use"), { status: 409 });

  const rawPassword = password || crypto.randomBytes(8).toString("hex");
  const hashed = await bcrypt.hash(rawPassword, 12);
  const user = await User.create({ name, email, password: hashed, role });

  publish("events", "user.registered", {
    userId: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    password: rawPassword,
  });

  return { id: user._id, name: user.name, email: user.email, role: user.role };
}

async function login({ email, password }) {
  const user = await User.findOne({ email });
  if (!user) throw Object.assign(new Error("Invalid credentials"), { status: 401 });

  const match = await bcrypt.compare(password, user.password);
  if (!match) throw Object.assign(new Error("Invalid credentials"), { status: 401 });

  const token = jwt.sign(
    { sub: user._id.toString(), role: user.role, email: user.email },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN }
  );

  return { token, user: { id: user._id, name: user.name, email: user.email, role: user.role } };
}

async function getMe(userId) {
  const user = await User.findById(userId).select("-password");
  if (!user) throw Object.assign(new Error("User not found"), { status: 404 });
  return user;
}

module.exports = { register, login, getMe };
