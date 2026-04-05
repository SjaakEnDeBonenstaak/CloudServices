const mongoose = require("mongoose");

// Tracks which participants have registered interest in a contest
const registrationSchema = new mongoose.Schema(
  {
    targetId: { type: String, required: true },
    userId: { type: String, required: true },
    userEmail: { type: String, required: true },
    submitted: { type: Boolean, default: false },
  },
  { timestamps: true }
);

registrationSchema.index({ targetId: 1, userId: 1 }, { unique: true });

module.exports = mongoose.model("Registration", registrationSchema);
