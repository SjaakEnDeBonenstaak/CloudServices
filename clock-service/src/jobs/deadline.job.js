const cron = require("node-cron");
const Contest = require("../models/contest.model");
const { publish } = require("../utils/rabbitmq");

const REMINDER_MS = (parseInt(process.env.REMINDER_HOURS_BEFORE) || 1) * 60 * 60 * 1000;

function start() {
  // Check every minute
  cron.schedule("* * * * *", async () => {
    const now = new Date();

    // End expired contests
    const expired = await Contest.find({ ended: false, deadline: { $lte: now } });
    for (const contest of expired) {
      contest.ended = true;
      await contest.save();

      publish("events", "contest.ended", {
        targetId: contest.targetId,
        ownerId: contest.ownerId,
        ownerEmail: contest.ownerEmail,
        startedAt: contest.startedAt,
        duration: contest.deadline - contest.startedAt,
      });

      console.log(`Contest ended: ${contest.targetId}`);
    }

    // Send reminders
    const reminderThreshold = new Date(now.getTime() + REMINDER_MS);
    const needsReminder = await Contest.find({
      ended: false,
      reminderSent: false,
      deadline: { $lte: reminderThreshold },
    });

    for (const contest of needsReminder) {
      const unsubmitted = contest.registrations.filter((r) => !r.submitted);
      if (unsubmitted.length === 0) continue;

      publish("events", "reminder.due", {
        targetId: contest.targetId,
        deadline: contest.deadline,
        participants: unsubmitted.map((r) => ({ userId: r.userId, email: r.userEmail })),
      });

      contest.reminderSent = true;
      await contest.save();

      console.log(`Reminder sent for contest: ${contest.targetId}`);
    }
  });

  console.log("Deadline job started (checks every minute)");
}

module.exports = { start };
