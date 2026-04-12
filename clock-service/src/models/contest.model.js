const mongoose = require("mongoose");

const contestSchema = new mongoose.Schema(
  {
    targetId: { type: String, required: true, unique: true },
    ownerId: { type: String, required: true },
    ownerEmail: { type: String },
    deadline: { type: Date, required: true },
    startedAt: { type: Date, default: Date.now },
    ended: { type: Boolean, default: false },
    reminderSent: { type: Boolean, default: false },
    // Participants who registered but have not submitted
    registrations: [
      {
        userId: String,
        userEmail: String,
        submitted: { type: Boolean, default: false },
      },
    ],
  },
  { timestamps: true }
);

module.exports = mongoose.model("Contest", contestSchema);
