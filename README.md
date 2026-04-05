# Photo Prestiges — Cloud Services Eindopdracht

Massively multiplayer online fotospeurtocht. Upload een target-foto, anderen maken hem na. De snelste én meest gelijkende foto wint.

---

## Architectuur

```
┌─────────────────────────────────────────────────────────────────┐
│                        Client (Postman)                         │
└───────────────────────────────┬─────────────────────────────────┘
                                │ HTTP (port 3000)
                                ▼
┌─────────────────────────────────────────────────────────────────┐
│                         API Gateway                             │
│   • JWT verificatie (jsonwebtoken)                              │
│   • Circuit breaker per service (opossum)                       │
│   • Voegt X-Service-Token toe aan doorgestuurde requests        │
│   • Enige toegang van buiten het Docker-netwerk                 │
└──┬──────┬──────┬──────┬──────┬──────────────────────────────────┘
   │      │      │      │      │   Intern Docker-netwerk
   ▼      ▼      ▼      ▼      ▼
┌──────┐ ┌──────┐ ┌──────┐ ┌──────┐ ┌──────┐ ┌──────┐
│ auth │ │target│ │subm. │ │score │ │clock │ │ mail │
│ :3001│ │ :3002│ │ :3003│ │ :3004│ │ :3005│ │(geen │
│      │ │      │ │      │ │      │ │      │ │ port)│
└──────┘ └──────┘ └──────┘ └──────┘ └──────┘ └──────┘
    │        │        │        │        │        │
    └────────┴────────┴────────┴────────┴────────┘
                           │
                    ┌─────────────┐
                    │  RabbitMQ   │  (topic exchange: "events")
                    └─────────────┘
                           │
                    ┌─────────────┐
                    │   MongoDB   │  (aparte database per service)
                    └─────────────┘
```

### Services

| Service | Poort | Database | Verantwoordelijkheid |
|---|---|---|---|
| api-gateway | 3000 | — | Routing, JWT-check, circuit breaker |
| auth-service | 3001 | auth_db | Registratie, login, JWT uitgeven |
| target-service | 3002 | target_db | Targets CRUD, foto-upload, locatie |
| submission-service | 3003 | submission_db | Inzendingen, registraties, stemmen |
| score-service | 3004 | score_db | Imagga-analyse, score berekening, winnaar |
| clock-service | 3005 | clock_db | Deadline tracking, reminders (cron) |
| mail-service | — | — | Queue consumer → Mailtrap |

---

## RabbitMQ Events

Alle services communiceren asynchroon via de `events` topic exchange.

| Event | Publisher | Consumers |
|---|---|---|
| `user.registered` | auth-service | mail-service |
| `contest.created` | target-service | clock-service |
| `contest.updated` | target-service | clock-service |
| `contest.ended` | clock-service | target-service, score-service |
| `target.deleted` | target-service | submission-service |
| `participant.registered` | submission-service | clock-service |
| `submission.received` | submission-service | score-service, clock-service |
| `submission.deleted` | submission-service | — |
| `score.calculated` | score-service | mail-service |
| `winner.determined` | score-service | mail-service |
| `reminder.due` | clock-service | mail-service |

---

## Score Formule

```
similarity   = cosine-gelijkenis van Imagga-tags (0–100)
speedScore   = max(0, 100 - (elapsed / duration) × 100)
finalScore   = similarity × 0.7 + speedScore × 0.3
```

Hoogste `finalScore` wint. Bij gelijke score wint de vroegste inzending (gesorteerd op `finalScore DESC`).

---

## Rollen

| Rol | Rechten |
|---|---|
| `participant` | Targets bekijken, registreren, foto inzenden, eigen inzending verwijderen, stemmen |
| `target_owner` | Target aanmaken/verwijderen/updaten, alle inzendingen en scores bekijken |

---

## Security

- Alle requests gaan via de API Gateway (poort 3000 is de enige externe poort).
- De gateway valideert het JWT en injecteert `x-user-id` en `x-user-role` headers.
- Elke interne service controleert de `X-Service-Token` header — directe toegang omzeilen de gateway geeft `403`.
- Rollen worden per endpoint afgedwongen met de `authorize()` middleware.

---

## Schaalbaarheid

- Alle configuratie staat in `.env` bestanden (poorten, database-URLs, secrets, API-keys).
- Alle services zijn stateless — geen lokale sessies, geen in-memory state.
- Schalen: `docker-compose up --scale submission-service=3` werkt direct.
- Uploads staan op een gedeeld Docker-volume (`uploads`), toegankelijk voor target- en submission-service.

---

## Autonomie

- RabbitMQ gebruikt durable queues en persistent messages — berichten blijven bewaard als een service offline gaat.
- Elke service heeft een eigen queue per event zodat berichten niet verloren gaan.
- De circuit breaker in de gateway (opossum) retryt calls en geeft een `503` terug in plaats van te hangen.

---

## Installatie

### Vereisten

- Docker + Docker Compose
- Imagga-account (gratis, geen creditcard): https://imagga.com
- Mailtrap-account (gratis): https://mailtrap.io

### 1. Imagga API-sleutels invullen

Pas `score-service/.env` aan:

```
IMAGGA_API_KEY=jouw_api_key
IMAGGA_API_SECRET=jouw_api_secret
```

### 2. Mailtrap SMTP invullen

Pas `mail-service/.env` aan:

```
MAILTRAP_USER=jouw_mailtrap_user
MAILTRAP_PASS=jouw_mailtrap_password
```

### 3. Service token instellen (zelfde waarde in alle .env bestanden)

```
SERVICE_TOKEN=kies_een_sterk_geheim
JWT_SECRET=kies_een_sterk_geheim
```

Pas dit aan in: `api-gateway/.env`, `auth-service/.env`, `target-service/.env`, `submission-service/.env`, `score-service/.env`, `clock-service/.env`.

### 4. Opstarten

```bash
docker-compose up --build
```

---

## API Endpoints

De gateway staat op `http://localhost:3000`. Alle endpoints worden hieronder beschreven.

### Auth

| Methode | Pad | Rol | Beschrijving |
|---|---|---|---|
| POST | /auth/register | — | Registreer (geeft mail met credentials) |
| POST | /auth/login | — | Login, ontvang JWT |
| GET | /auth/me | Allen | Huidig gebruikersprofiel |

**Register body:**
```json
{
  "name": "Jan Jansen",
  "email": "jan@example.com",
  "password": "geheim123",
  "role": "participant"
}
```

**Login body:**
```json
{ "email": "jan@example.com", "password": "geheim123" }
```

**Login response:**
```json
{ "token": "eyJ...", "user": { "id": "...", "name": "Jan", "role": "participant" } }
```

Gebruik de token als: `Authorization: Bearer <token>`

---

### Targets

| Methode | Pad | Rol | Beschrijving |
|---|---|---|---|
| GET | /targets | Allen | Lijst targets (filters: city, lat, lng, radius, page, limit) |
| GET | /targets/:id | Allen | Één target |
| POST | /targets | target_owner | Nieuw target aanmaken (multipart/form-data) |
| PATCH | /targets/:id | target_owner | Deadline of details aanpassen |
| DELETE | /targets/:id | target_owner | Target verwijderen (triggert verwijdering inzendingen) |

**POST /targets (form-data):**
```
photo        = <bestand>
title        = "Standbeeld Dam"
description  = "Het bekende standbeeld op de Dam"
city         = "Amsterdam"
lat          = 52.3731
lng          = 4.8932
radiusMeters = 100
deadline     = 2026-04-04T13:00:00Z
```

**GET /targets?city=Amsterdam&page=1&limit=10**

**GET /targets?lat=52.3731&lng=4.8932&radius=500**

---

### Submissions

| Methode | Pad | Rol | Beschrijving |
|---|---|---|---|
| POST | /submissions/register | participant | Aanmelden voor wedstrijd (vereist voor reminder) |
| POST | /submissions | participant | Foto inzenden |
| GET | /submissions/me | participant | Eigen inzendingen |
| GET | /submissions/target/:targetId | target_owner | Alle inzendingen voor een target |
| DELETE | /submissions/:id | participant | Eigen inzending verwijderen |
| POST | /submissions/:id/vote | participant | Stemmen (up/down) op het target |

**POST /submissions/register:**
```json
{
  "targetId": "...",
  "targetPhotoPath": "uploads/targets/abc123.jpg",
  "userEmail": "jan@example.com"
}
```

**POST /submissions (form-data):**
```
photo            = <bestand>
targetId         = <id van het target>
targetPhotoPath  = uploads/targets/abc123.jpg
```

**POST /submissions/:id/vote:**
```json
{ "vote": "up" }
```

---

### Scores

| Methode | Pad | Rol | Beschrijving |
|---|---|---|---|
| GET | /scores/me | participant | Eigen scores |
| GET | /scores/target/:targetId | target_owner | Alle scores voor een target |

---

### Contests (Read Service)

| Methode | Pad | Rol | Beschrijving |
|---|---|---|---|
| GET | /contests | Allen | Actieve wedstrijden met resterende tijd |

---

## Swagger Docs (per service, intern bereikbaar)

| Service | URL |
|---|---|
| auth-service | http://localhost:3001/auth/docs |
| target-service | http://localhost:3002/targets/docs |
| submission-service | http://localhost:3003/submissions/docs |
| score-service | http://localhost:3004/scores/docs |
| clock-service | http://localhost:3005/contests/docs |

---

## Voorbeeld Flow (Rijksmuseum Wedstrijd)

```
1.  POST /auth/register          → Rijksmuseum registreert als target_owner
2.  POST /auth/login             → JWT ophalen
3.  POST /targets                → Target uploaden (foto standbeeld, deadline 13:00)
    → RabbitMQ: contest.created  → clock-service start timer

4.  POST /auth/register          → Deelnemer registreert als participant
5.  POST /auth/login             → JWT ophalen
6.  POST /submissions/register   → Aanmelden voor wedstrijd
    → RabbitMQ: participant.registered → clock-service slaat op

7.  POST /submissions            → Deelnemer stuurt foto in
    → RabbitMQ: submission.received → score-service analyseert via Imagga
    → RabbitMQ: score.calculated → mail-service mailt score naar deelnemer

8.  [cron: elke minuut]          → clock-service checkt deadlines
    → 1 uur voor sluiting:
       RabbitMQ: reminder.due → mail-service mailt niet-ingestuurde deelnemers
    → Na 13:00:
       RabbitMQ: contest.ended → score-service bepaalt winnaar
                               → target-service deactiveert target
       RabbitMQ: winner.determined → mail-service mailt alle scores naar target_owner

9.  GET /scores/target/:id       → Rijksmuseum ziet scorelijst
10. GET /contests                → Iedereen ziet actieve wedstrijden
```

---

## Architectuurkeuzes

### Waarom deze service-splitsing?

- **auth-service** — Authenticatie en autorisatie is een losstaande verantwoordelijkheid. Wijzigingen in het tokenformaat raken geen andere domeinlogica.
- **target-service** — Targets zijn het domeinobject van de eigenaar. Foto-opslag en locatielogica horen hier thuis.
- **submission-service** — Inzendingen zijn het domeinobject van de deelnemer. Registraties en stemmen horen bij inzendingen.
- **score-service** — Externe API-integratie (Imagga) is geïsoleerd. Als Imagga een andere interface krijgt, raakt dat alleen deze service.
- **clock-service** — Tijdlogica is volatiel (deadlines, reminders). Isolatie voorkomt dat cron-crashes andere processen verstoren.
- **mail-service** — Pure side-effect service. Asynchroon via RabbitMQ zodat mail-problemen nooit een hoofdflow blokkeren.

### Waarom RabbitMQ en niet directe HTTP-calls?

Directe HTTP-calls tussen services creëren harde afhankelijkheden. Als de mail-service offline gaat en de submission-service belt hem direct, crasht de submission-flow. Met RabbitMQ gaan berichten in de queue en worden alsnog afgeleverd als de service terugkomt.

### Waarom één MongoDB-instance met aparte databases?

Voor lokaal draaien is één container eenvoudiger. De databases zijn logisch gescheiden (`auth_db`, `target_db`, etc.) zodat elke service alleen zijn eigen schema ziet. In productie kan elke service zijn eigen MongoDB-instance krijgen zonder code-wijzigingen — alleen de `MONGO_URI` env var verandert.

### Waarom lokale opslag in plaats van S3/Cloudinary?

Voor het assessment is externe cloudopslag niet vereist. Lokale opslag met een Docker-volume werkt voor demonstratie. Overstappen naar S3 vereist alleen aanpassing van `upload.js` per service — de rest van de code blijft onveranderd.
