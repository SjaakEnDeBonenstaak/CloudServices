require("dotenv").config();
const express = require("express");
const mongoose = require("mongoose");
const path = require("path");
const swaggerJsdoc = require("swagger-jsdoc");
const swaggerUi = require("swagger-ui-express");
const serviceGuard = require("./middleware/serviceGuard");
const targetRoutes = require("./routes/target.routes");
const targetService = require("./services/target.service");
const { connect: connectRabbit, subscribe } = require("./utils/rabbitmq");

const app = express();
app.use(express.json());
app.use(serviceGuard);
app.use("/targets/uploads", express.static(path.join(__dirname, "../uploads/targets")));

const swaggerSpec = swaggerJsdoc({
  definition: {
    openapi: "3.0.0",
    info: { title: "Target Service", version: "1.0.0" },
    components: {
      securitySchemes: {
        bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT" },
      },
    },
  },
  apis: ["./src/routes/*.js"],
});
app.use("/targets/docs", swaggerUi.serve, swaggerUi.setup(swaggerSpec));

app.use("/targets", targetRoutes);

app.use((err, req, res, _next) => {
  const status = err.status || 500;
  res.status(status).json({ error: err.message });
});

async function start() {
  await mongoose.connect(process.env.MONGO_URI);
  console.log("MongoDB connected");
  await connectRabbit();

  // Deactivate target when contest ends
  await subscribe("events", "contest.ended", "target-service.contest-ended", async ({ targetId }) => {
    await targetService.deactivate(targetId);
  });

  app.listen(process.env.PORT, () =>
    console.log(`Target service running on port ${process.env.PORT}`)
  );
}

start().catch(console.error);
