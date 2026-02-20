'use strict';

const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');
const { generateQuestion } = require('./questionGenerator');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*' },
  pingInterval: 10000,
  pingTimeout: 5000,
});

app.use(express.static(path.join(__dirname, 'public')));

// --------------- Game State ---------------

const QUESTION_TIMEOUT_MS = 30_000;
const NEXT_QUESTION_DELAY_MS = 5_000;

let round = 0;
let currentQuestion = null;
let questionTimer = null;

// username -> { score, wins, currentStreak, bestStreak }
const leaderboard = new Map();

// socketId -> { username }
const players = new Map();

function getOnlineCount() {
  return players.size;
}

function getLeaderboardArray() {
  return Array.from(leaderboard.entries())
    .map(([username, stats]) => ({ username, ...stats }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 20);
}

// --------------- Quiz Engine ---------------

function startNewQuestion() {
  round++;
  const q = generateQuestion(round);
  currentQuestion = {
    id: round,
    text: q.text,
    answer: q.answer,
    difficulty: q.difficulty,
    category: q.category,
    solved: false,
    winner: null,
    startedAt: Date.now(),
  };

  io.emit('new-question', {
    id: currentQuestion.id,
    text: currentQuestion.text,
    difficulty: currentQuestion.difficulty,
    category: currentQuestion.category,
    round,
    timeLimit: QUESTION_TIMEOUT_MS,
  });

  clearTimeout(questionTimer);
  questionTimer = setTimeout(() => {
    if (currentQuestion && !currentQuestion.solved) {
      io.emit('question-timeout', {
        answer: currentQuestion.answer,
        round: currentQuestion.id,
      });
      scheduleNext();
    }
  }, QUESTION_TIMEOUT_MS);
}

function scheduleNext() {
  clearTimeout(questionTimer);
  questionTimer = setTimeout(startNewQuestion, NEXT_QUESTION_DELAY_MS);
}

/**
 * Core concurrency mechanism: Node.js processes socket events sequentially
 * on the event loop. The `solved` flag is checked and set synchronously,
 * so no two handlers can race past the check simultaneously.
 */
function handleAnswer(socket, { answer }) {
  if (!currentQuestion || currentQuestion.solved) {
    socket.emit('answer-result', { correct: false, reason: 'too-late' });
    return;
  }

  const player = players.get(socket.id);
  if (!player) {
    socket.emit('answer-result', { correct: false, reason: 'not-registered' });
    return;
  }

  const numericAnswer = parseFloat(answer);
  if (isNaN(numericAnswer) || numericAnswer !== currentQuestion.answer) {
    socket.emit('answer-result', { correct: false, reason: 'wrong' });
    return;
  }

  // --- First correct answer: atomic set in single-threaded event loop ---
  currentQuestion.solved = true;
  currentQuestion.winner = player.username;

  const stats = leaderboard.get(player.username) || {
    score: 0,
    wins: 0,
    currentStreak: 0,
    bestStreak: 0,
  };
  stats.score += difficultyPoints(currentQuestion.difficulty);
  stats.wins += 1;
  stats.currentStreak += 1;
  if (stats.currentStreak > stats.bestStreak) {
    stats.bestStreak = stats.currentStreak;
  }
  leaderboard.set(player.username, stats);

  // Reset streaks for everyone else
  for (const [username, s] of leaderboard.entries()) {
    if (username !== player.username) {
      s.currentStreak = 0;
    }
  }

  socket.emit('answer-result', { correct: true, reason: 'winner' });

  io.emit('question-solved', {
    winner: player.username,
    answer: currentQuestion.answer,
    round: currentQuestion.id,
    score: stats.score,
  });

  io.emit('leaderboard-update', getLeaderboardArray());

  scheduleNext();
}

function difficultyPoints(difficulty) {
  switch (difficulty) {
    case 'easy':   return 10;
    case 'medium': return 25;
    case 'hard':   return 50;
    default:       return 10;
  }
}

// --------------- Socket.IO Events ---------------

io.on('connection', (socket) => {
  socket.on('register', ({ username }) => {
    if (!username || typeof username !== 'string') return;
    const clean = username.trim().slice(0, 20);
    if (!clean) return;

    players.set(socket.id, { username: clean });

    if (!leaderboard.has(clean)) {
      leaderboard.set(clean, { score: 0, wins: 0, currentStreak: 0, bestStreak: 0 });
    }

    socket.emit('registered', { username: clean });

    io.emit('player-count', getOnlineCount());

    if (currentQuestion && !currentQuestion.solved) {
      const elapsed = Date.now() - currentQuestion.startedAt;
      socket.emit('new-question', {
        id: currentQuestion.id,
        text: currentQuestion.text,
        difficulty: currentQuestion.difficulty,
        category: currentQuestion.category,
        round: currentQuestion.id,
        timeLimit: QUESTION_TIMEOUT_MS,
        elapsed,
      });
    }

    socket.emit('leaderboard-update', getLeaderboardArray());
  });

  socket.on('submit-answer', (data) => handleAnswer(socket, data));

  socket.on('reset-game', () => {
    clearTimeout(questionTimer);
    round = 0;
    currentQuestion = null;

    for (const [, stats] of leaderboard.entries()) {
      stats.score = 0;
      stats.wins = 0;
      stats.currentStreak = 0;
      stats.bestStreak = 0;
    }

    io.emit('game-reset');
    io.emit('leaderboard-update', getLeaderboardArray());

    questionTimer = setTimeout(startNewQuestion, 3000);
  });

  socket.on('disconnect', () => {
    players.delete(socket.id);
    io.emit('player-count', getOnlineCount());
  });
});

// --------------- Start Server ---------------

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`Math Quiz server running on port ${PORT}`);
  startNewQuestion();
});
