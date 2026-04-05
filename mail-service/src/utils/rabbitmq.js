const amqp = require("amqplib");

let channel;

async function connect() {
  const conn = await amqp.connect(process.env.RABBITMQ_URL);
  channel = await conn.createChannel();
  console.log("RabbitMQ connected");
  return channel;
}

function publish(exchange, routingKey, payload) {
  if (!channel) throw new Error("RabbitMQ not connected");
  channel.assertExchange(exchange, "topic", { durable: true });
  channel.publish(
    exchange,
    routingKey,
    Buffer.from(JSON.stringify(payload)),
    { persistent: true }
  );
}

async function subscribe(exchange, routingKey, queue, handler) {
  if (!channel) throw new Error("RabbitMQ not connected");
  await channel.assertExchange(exchange, "topic", { durable: true });
  const q = await channel.assertQueue(queue, { durable: true });
  await channel.bindQueue(q.queue, exchange, routingKey);
  channel.consume(q.queue, async (msg) => {
    if (!msg) return;
    try {
      await handler(JSON.parse(msg.content.toString()));
      channel.ack(msg);
    } catch (err) {
      console.error("Consumer error:", err.message);
      channel.nack(msg, false, false);
    }
  });
}

module.exports = { connect, publish, subscribe };
