require("dotenv").config();
const express = require("express");
const mongoose = require("mongoose");
const path = require("path");
const swaggerJsdoc = require("swagger-jsdoc");
const swaggerUi = require("swagger-ui-express");
const serviceGuard = require("./middleware/serviceGuard");
const submissionRoutes = require("./routes/submission.routes");
const submissionService = require("./services/submission.service");
const { connect: connectRabbit, subscribe } = require("./utils/rabbitmq");

const app = express();
app.use(express.json());
app.use(serviceGuard);
app.use("/submissions/uploads", express.static(path.join(__dirname, "../uploads/submissions")));

const swaggerSpec = swaggerJsdoc({
  definition: {
    openapi: "3.0.0",
    info: { title: "Submission Service", version: "1.0.0" },
    components: {
      securitySchemes: {
        bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT" },
      },
    },
  },
  apis: ["./src/routes/*.js"],
});
app.use("/submissions/docs", swaggerUi.serve, swaggerUi.setup(swaggerSpec));

app.use("/submissions", submissionRoutes);

app.use((err, req, res, _next) => {
  const status = err.status || 500;
  res.status(status).json({ error: err.message });
});

async function start() {
  await mongoose.connect(process.env.MONGO_URI);
  console.log("MongoDB connected");
  await connectRabbit();

  // When a target is deleted, clean up all submissions
  await subscribe("events", "target.deleted", "submission-service.target-deleted", async ({ targetId }) => {
    await submissionService.deleteForTarget(targetId);
  });

  app.listen(process.env.PORT, () =>
    console.log(`Submission service running on port ${process.env.PORT}`)
  );
}

start().catch(console.error);
