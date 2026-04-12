require("dotenv").config();
const express = require("express");
const mongoose = require("mongoose");
const swaggerJsdoc = require("swagger-jsdoc");
const swaggerUi = require("swagger-ui-express");
const serviceGuard = require("./middleware/serviceGuard");
const contestRoutes = require("./routes/contest.routes");
const Contest = require("./models/contest.model");
const deadlineJob = require("./jobs/deadline.job");
const { connect: connectRabbit, subscribe } = require("./utils/rabbitmq");

const app = express();
app.use(express.json());
app.use(serviceGuard);

const swaggerSpec = swaggerJsdoc({
  definition: {
    openapi: "3.0.0",
    info: { title: "Clock Service", version: "1.0.0" },
    components: {
      securitySchemes: {
        bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT" },
      },
    },
  },
  apis: ["./src/routes/*.js"],
});
app.use("/contests/docs", swaggerUi.serve, swaggerUi.setup(swaggerSpec));

app.use("/contests", contestRoutes);

app.use((err, req, res, _next) => {
  const status = err.status || 500;
  res.status(status).json({ error: err.message });
});

async function start() {
  await mongoose.connect(process.env.MONGO_URI);
  console.log("MongoDB connected");
  await connectRabbit();

  // New contest created
  await subscribe("events", "contest.created", "clock-service.contest-created", async ({ targetId, ownerId, ownerEmail, deadline }) => {
    await Contest.findOneAndUpdate(
      { targetId },
      { targetId, ownerId, ownerEmail, deadline: new Date(deadline) },
      { upsert: true, new: true }
    );
    console.log(`Contest registered: ${targetId}, deadline: ${deadline}`);
  });

  // Deadline updated
  await subscribe("events", "contest.updated", "clock-service.contest-updated", async ({ targetId, deadline }) => {
    await Contest.findOneAndUpdate({ targetId }, { deadline: new Date(deadline), reminderSent: false });
  });

  // Participant registered
  await subscribe("events", "participant.registered", "clock-service.participant-registered", async ({ targetId, userId, userEmail }) => {
    await Contest.findOneAndUpdate(
      { targetId },
      { $addToSet: { registrations: { userId, userEmail, submitted: false } } }
    );
  });

  // Submission received — mark as submitted
  await subscribe("events", "submission.received", "clock-service.submission-received", async ({ targetId, userId }) => {
    await Contest.findOneAndUpdate(
      { targetId, "registrations.userId": userId },
      { $set: { "registrations.$.submitted": true } }
    );
  });

  deadlineJob.start();

  app.listen(process.env.PORT, () =>
    console.log(`Clock service running on port ${process.env.PORT}`)
  );
}

start().catch(console.error);
