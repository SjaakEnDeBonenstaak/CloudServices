const mongoose = require("mongoose");

// Minimal contest metadata needed for speed score calculation
const contestMetaSchema = new mongoose.Schema({
  targetId: { type: String, required: true, unique: true },
  startedAt: { type: Date, required: true },
  deadline: { type: Date, required: true },
});

module.exports = mongoose.model("ContestMeta", contestMetaSchema);
