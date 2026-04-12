const { subscribe } = require("../utils/rabbitmq");
const { send } = require("../services/mail.service");

async function registerConsumers() {
  // Welcome email after registration
  await subscribe("events", "user.registered", "mail-service.user-registered", async ({ name, email, role, password }) => {
    await send({
      to: email,
      subject: "Welkom bij Photo Prestiges!",
      html: `
        <h2>Welkom, ${name}!</h2>
        <p>Je account is aangemaakt als <strong>${role}</strong>.</p>
        <p>Inloggegevens:</p>
        <ul>
          <li><strong>E-mail:</strong> ${email}</li>
          <li><strong>Wachtwoord:</strong> ${password}</li>
        </ul>
        <p>Bewaar dit wachtwoord goed en wijzig het na je eerste login.</p>
      `,
    });
  });

  // Score notification to participant
  await subscribe("events", "score.calculated", "mail-service.score-calculated", async ({ userId, targetId, similarity, speedScore, finalScore, userEmail }) => {
    if (!userEmail) {
      console.warn(`score.calculated received for user ${userId} but no email address - skipping`);
      return;
    }

    await send({
      to: userEmail,
      subject: "Jouw score op Photo Prestiges!",
      html: `                                                                                                                                                                             
        <h2>Je foto is beoordeeld!</h2>          
        <p>Hier zijn je resultaten voor target <strong>${targetId}</strong>:</p>                                                                                                          
        <ul>                                                                       
          <li><strong>Gelijkenis:</strong> ${similarity}%</li>                                                                                                                            
          <li><strong>Snelheidsscore:</strong> ${speedScore}</li>                                                                                                                       
          <li><strong>Eindscore:</strong> ${finalScore}</li>                                                                                                                              
        </ul>                                                                                                                                                                           
        <p>Bedankt voor je deelname, veel succes!</p>                                                                                                                                     
      `,
    });
  });

  // Winner notification with all scores to target owner
  await subscribe("events", "winner.determined", "mail-service.winner-determined", async ({ targetId, winnerId, scores, ownerEmail }) => {
    if (!ownerEmail) return;
    const scoreRows = scores
      .map((s) => `<tr><td>${s.userId}</td><td>${s.similarity}%</td><td>${s.speedScore}</td><td>${s.finalScore}</td><td>${s.winner ? "Winnaar" : ""}</td></tr>`)
      .join("");
    await send({
      to: ownerEmail,
      subject: `Wedstrijd afgelopen — winnaar bepaald voor target ${targetId}`,
      html: `
        <h2>De wedstrijd is voorbij!</h2>
        <p>Winnaar: <strong>${winnerId}</strong></p>
        <table border="1" cellpadding="6">
          <thead><tr><th>Gebruiker</th><th>Gelijkenis</th><th>Snelheid</th><th>Eindscore</th><th></th></tr></thead>
          <tbody>${scoreRows}</tbody>
        </table>
      `,
    });
  });

  // Reminder to participants who haven't submitted yet
  await subscribe("events", "reminder.due", "mail-service.reminder-due", async ({ targetId, deadline, participants }) => {
    const deadlineStr = new Date(deadline).toLocaleString("nl-NL");
    for (const { email } of participants) {
      if (!email) continue;
      await send({
        to: email,
        subject: `Herinnering: nog tijd over voor Photo Prestiges wedstrijd`,
        html: `
          <h2>Je hebt nog niet ingestuurd!</h2>
          <p>De wedstrijd voor target <strong>${targetId}</strong> sluit op <strong>${deadlineStr}</strong>.</p>
          <p>Stuur snel je foto in en maak kans op de prijs!</p>
        `,
      });
    }
  });
}

module.exports = { registerConsumers };
