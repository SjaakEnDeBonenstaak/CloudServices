require("dotenv").config();
const express = require("express");
const mongoose = require("mongoose");
const swaggerJsdoc = require("swagger-jsdoc");
const swaggerUi = require("swagger-ui-express");
const serviceGuard = require("./middleware/serviceGuard");
const scoreRoutes = require("./routes/score.routes");
const scoreService = require("./services/score.service");
const ContestMeta = require("./models/contest_meta.model");
const { connect: connectRabbit, subscribe } = require("./utils/rabbitmq");

const app = express();
app.use(express.json());
app.use(serviceGuard);

const swaggerSpec = swaggerJsdoc({
  definition: {
    openapi: "3.0.0",
    info: { title: "Score Service", version: "1.0.0" },
    components: {
      securitySchemes: {
        bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT" },
      },
    },
  },
  apis: ["./src/routes/*.js"],
});
app.use("/scores/docs", swaggerUi.serve, swaggerUi.setup(swaggerSpec));

app.use("/scores", scoreRoutes);

app.use((err, req, res, _next) => {
  const status = err.status || 500;
  res.status(status).json({ error: err.message });
});

async function start() {
  await mongoose.connect(process.env.MONGO_URI);
  console.log("MongoDB connected");
  await connectRabbit();

  // Track contest metadata for speed score calculation
  await subscribe("events", "contest.created", "score-service.contest-created", async ({ targetId, deadline }) => {
    await ContestMeta.findOneAndUpdate(
      { targetId },
      { targetId, startedAt: new Date(), deadline: new Date(deadline) },
      { upsert: true }
    );
  });

  await subscribe("events", "submission.received", "score-service.submission", async (data) => {
    const meta = await ContestMeta.findOne({ targetId: data.targetId });
    await scoreService.processSubmission({
      ...data,
      contestStart: meta ? meta.startedAt : data.submittedAt,
      contestDuration: meta ? meta.deadline - meta.startedAt : 3600000,
    });
  });

  await subscribe("events", "contest.ended", "score-service.contest-ended", async ({ targetId, ownerEmail }) => {
    await scoreService.determineWinner(targetId, ownerEmail);
  });

  app.listen(process.env.PORT, () =>
    console.log(`Score service running on port ${process.env.PORT}`)
  );
}

start().catch(console.error);
