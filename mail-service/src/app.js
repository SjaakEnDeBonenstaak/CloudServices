require("dotenv").config();
const { connect: connectRabbit } = require("./utils/rabbitmq");
const { registerConsumers } = require("./consumers/mail.consumer");

async function start() {
  await connectRabbit();
  await registerConsumers();
  console.log("Mail service running — listening for events");
}

start().catch(console.error);
