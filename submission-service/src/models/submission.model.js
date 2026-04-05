const mongoose = require("mongoose");

const submissionSchema = new mongoose.Schema(
  {
    targetId: { type: String, required: true },
    targetPhotoPath: { type: String, required: true },
    userId: { type: String, required: true },
    photoPath: { type: String, required: true },
    vote: { type: String, enum: ["up", "down", null], default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Submission", submissionSchema);
