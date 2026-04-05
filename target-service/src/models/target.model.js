const mongoose = require("mongoose");

const targetSchema = new mongoose.Schema(
  {
    ownerId: { type: String, required: true },
    title: { type: String, required: true },
    description: { type: String },
    photoPath: { type: String, required: true },
    location: {
      type: { type: String, enum: ["Point"], default: "Point" },
      coordinates: { type: [Number], required: true }, // [lng, lat]
    },
    city: { type: String, required: true },
    radiusMeters: { type: Number, required: true },
    deadline: { type: Date, required: true },
    active: { type: Boolean, default: true },
  },
  { timestamps: true }
);

targetSchema.index({ location: "2dsphere" });

module.exports = mongoose.model("Target", targetSchema);
