require("dotenv").config();
const express = require("express");
const verifyJwt = require("./middleware/verifyJwt");
const buildProxies = require("./routes/proxy");

const app = express();

app.use(verifyJwt);
buildProxies(app);

app.use((req, res) => res.status(404).json({ error: "Route not found" }));

app.listen(process.env.PORT, () => {
  console.log(`API Gateway running on port ${process.env.PORT}`);
});
