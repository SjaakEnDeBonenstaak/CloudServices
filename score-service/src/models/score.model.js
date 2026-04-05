const mongoose = require("mongoose");

const scoreSchema = new mongoose.Schema(
  {
    submissionId: { type: String, required: true, unique: true },
    targetId: { type: String, required: true },
    userId: { type: String, required: true },
    similarity: { type: Number, required: true },   // 0–100 from Imagga
    speedScore: { type: Number, required: true },    // 0–100 based on submission time
    finalScore: { type: Number, required: true },    // weighted formula
    submittedAt: { type: Date, required: true },
    winner: { type: Boolean, default: false },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Score", scoreSchema);
