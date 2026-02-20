# Math Blitz — Competitive Math Quiz

A real-time competitive math quiz where multiple users see the same problem and race to answer first. The first correct answer wins the round.

## Live Demo

**[https://math-blitz.onrender.com](https://math-blitz.onrender.com)** *(URL will be updated after deployment)*

## Features

- **Real-time multiplayer** — all players see the same question simultaneously via WebSockets
- **Concurrency-safe** — Node.js single-threaded event loop guarantees only one winner per round
- **Dynamic questions** — procedurally generated math problems across 3 difficulty tiers (easy → medium → hard)
- **Network-fair** — server-side timestamps determine the winner; Socket.IO handles reconnection and transport fallback
- **Live leaderboard** — scores, win streaks, and rankings update in real-time
- **Responsive UI** — works on desktop and mobile

## Tech Stack

| Layer | Technology | Why |
|-------|-----------|-----|
| Server | Node.js + Express | Lightweight, single-threaded event loop provides natural concurrency control |
| Real-time | Socket.IO | WebSocket with automatic long-polling fallback, reconnection, and heartbeat |
| Frontend | Vanilla HTML/CSS/JS | No build step, fast deployment, minimal overhead |
| Hosting | Render.com | Free tier, GitHub auto-deploy |

## How Concurrency Is Handled

The core challenge is ensuring exactly one winner per question when many users submit answers simultaneously.

**Solution:** Node.js processes Socket.IO events one at a time on the event loop. When an answer arrives:

1. Check `currentQuestion.solved === false` — this is atomic in single-threaded JS
2. Validate the answer
3. If correct, immediately set `solved = true` and record the winner
4. Broadcast to all clients
5. Any subsequent correct answers are rejected because `solved` is already `true`

No two handlers can interleave, so there is no race condition.

**Production scaling note:** With multiple server instances, we would use Redis `SETNX` (set-if-not-exists) for distributed locking and Redis pub/sub for cross-instance broadcasting.

## Network Fairness

- Server timestamps only — client clocks are never trusted
- Socket.IO provides automatic reconnection with exponential backoff
- Transport fallback: WebSocket → HTTP long-polling (handles restrictive firewalls)
- The question is broadcast to all connected clients simultaneously

**Corner cut:** We don't subtract estimated RTT from submission time. In production, we could measure per-client latency and apply compensation, though this adds complexity and debatable fairness.

## Dynamic Question Generation

Questions are generated procedurally across three tiers:

- **Easy (Rounds 1-3):** Single operations — addition, subtraction, multiplication, division
- **Medium (Rounds 4-8):** Multi-operation expressions, percentages, squares
- **Hard (Rounds 9+):** Square roots, cubes, factorials, primes, modular arithmetic

## Corners Cut (and Production Alternatives)

| Corner Cut | Production Alternative |
|-----------|----------------------|
| In-memory storage (scores lost on restart) | PostgreSQL or Redis for persistent leaderboard |
| Single server instance | Horizontal scaling with Redis pub/sub and sticky sessions |
| No authentication | OAuth or session-based auth with rate limiting |
| No input sanitization beyond basic trimming | Comprehensive validation, CSRF protection, rate limiting |
| No automated tests | Jest + Supertest unit/integration tests, Playwright E2E |

## Run Locally

```bash
npm install
npm start
# Open http://localhost:3000
```

## Project Structure

```
server.js              — Express + Socket.IO server, quiz engine, leaderboard
questionGenerator.js   — Dynamic math problem generation
public/
  index.html           — Main page
  style.css            — Styling
  app.js               — Client-side Socket.IO + UI logic
render.yaml            — Render.com deployment config
```

## Time Spent

Approximately 2 hours covering architecture design, implementation, and deployment.
