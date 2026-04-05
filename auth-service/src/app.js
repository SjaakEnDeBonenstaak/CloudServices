require("dotenv").config();
const express = require("express");
const mongoose = require("mongoose");
const swaggerJsdoc = require("swagger-jsdoc");
const swaggerUi = require("swagger-ui-express");
const serviceGuard = require("./middleware/serviceGuard");
const authRoutes = require("./routes/auth.routes");
const { connect: connectRabbit } = require("./utils/rabbitmq");

const app = express();
app.use(express.json());
app.use(serviceGuard);

const swaggerSpec = swaggerJsdoc({
  definition: {
    openapi: "3.0.0",
    info: { title: "Auth Service", version: "1.0.0" },
    components: {
      securitySchemes: {
        bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT" },
      },
    },
  },
  apis: ["./src/routes/*.js"],
});
app.use("/auth/docs", swaggerUi.serve, swaggerUi.setup(swaggerSpec));

app.use("/auth", authRoutes);

app.use((err, req, res, _next) => {
  const status = err.status || 500;
  res.status(status).json({ error: err.message });
});

async function start() {
  await mongoose.connect(process.env.MONGO_URI);
  console.log("MongoDB connected");
  await connectRabbit();
  app.listen(process.env.PORT, () =>
    console.log(`Auth service running on port ${process.env.PORT}`)
  );
}

start().catch(console.error);
