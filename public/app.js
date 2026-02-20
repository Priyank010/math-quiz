'use strict';

const socket = io({ reconnection: true, reconnectionDelay: 1000, reconnectionDelayMax: 5000 });

// --- DOM refs ---
const usernameModal = document.getElementById('usernameModal');
const usernameForm  = document.getElementById('usernameForm');
const usernameInput = document.getElementById('usernameInput');
const appEl         = document.getElementById('app');
const currentUserEl = document.getElementById('currentUser');
const playerCountEl = document.getElementById('playerCount');
const roundNumberEl = document.getElementById('roundNumber');
const diffBadge     = document.getElementById('difficultyBadge');
const catBadge      = document.getElementById('categoryBadge');
const timerFill     = document.getElementById('timerFill');
const questionEl    = document.getElementById('questionDisplay');
const winnerBanner  = document.getElementById('winnerBanner');
const winnerNameEl  = document.getElementById('winnerName');
const correctAnsEl  = document.getElementById('correctAnswer');
const timeoutBanner = document.getElementById('timeoutBanner');
const timeoutAnsEl  = document.getElementById('timeoutAnswer');
const answerForm    = document.getElementById('answerForm');
const answerInput   = document.getElementById('answerInput');
const submitBtn     = document.getElementById('submitBtn');
const feedbackEl    = document.getElementById('feedback');
const leaderboardEl = document.getElementById('leaderboardList');
const connDot       = document.getElementById('connectionDot');
const connText      = document.getElementById('connectionText');
const restartBtn    = document.getElementById('restartBtn');
const resetGameBtn  = document.getElementById('resetGameBtn');
const disconnectBtn = document.getElementById('disconnectBtn');

let myUsername = null;
let timerInterval = null;
let questionActive = false;

// --- Username & Registration ---

const saved = localStorage.getItem('mathblitz_username');
if (saved) {
  registerUser(saved);
} else {
  usernameModal.classList.remove('hidden');
}

usernameForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const name = usernameInput.value.trim();
  if (!name) return;
  localStorage.setItem('mathblitz_username', name);
  registerUser(name);
});

function registerUser(name) {
  myUsername = name;
  usernameModal.classList.add('hidden');
  appEl.classList.remove('hidden');
  currentUserEl.textContent = name;
  socket.emit('register', { username: name });
}

// --- Restart & Disconnect ---

restartBtn.addEventListener('click', () => {
  localStorage.removeItem('mathblitz_username');
  myUsername = null;
  questionActive = false;
  stopTimer();
  socket.disconnect();
  appEl.classList.add('hidden');
  usernameModal.classList.remove('hidden');
  usernameInput.value = '';
  usernameInput.focus();
  hideFeedback();
  hideAllBanners();
  socket.connect();
});

resetGameBtn.addEventListener('click', () => {
  if (!confirm('Reset the entire game? All scores will be wiped and the game starts from Round 1 for everyone.')) return;
  socket.emit('reset-game');
});

disconnectBtn.addEventListener('click', () => {
  questionActive = false;
  stopTimer();
  socket.disconnect();
  answerInput.disabled = true;
  submitBtn.disabled = true;
  setConnectionStatus(false);
  connText.textContent = 'Disconnected';
  showFeedback('You left the game. Restart to rejoin.', 'too-late');
  disconnectBtn.disabled = true;
});

// --- Socket Events ---

socket.on('connect', () => {
  setConnectionStatus(true);
  disconnectBtn.disabled = false;
  if (myUsername) {
    socket.emit('register', { username: myUsername });
  }
});

socket.on('disconnect', () => setConnectionStatus(false));
socket.on('reconnect', () => {
  setConnectionStatus(true);
  if (myUsername) socket.emit('register', { username: myUsername });
});

socket.on('player-count', (count) => {
  playerCountEl.textContent = `${count} online`;
});

socket.on('new-question', (data) => {
  questionActive = true;
  hideAllBanners();
  hideFeedback();

  roundNumberEl.textContent = `Round ${data.round}`;
  diffBadge.textContent = data.difficulty;
  diffBadge.className = `difficulty-badge ${data.difficulty}`;
  catBadge.textContent = data.category;
  questionEl.textContent = data.text;

  answerInput.value = '';
  answerInput.disabled = false;
  submitBtn.disabled = false;
  answerInput.focus();

  startTimer(data.timeLimit, data.elapsed || 0);
});

socket.on('question-solved', (data) => {
  questionActive = false;
  stopTimer();
  answerInput.disabled = true;
  submitBtn.disabled = true;

  winnerNameEl.textContent = data.winner;
  correctAnsEl.textContent = `Answer: ${data.answer}`;
  winnerBanner.classList.remove('hidden');
  timeoutBanner.classList.add('hidden');
});

socket.on('question-timeout', (data) => {
  questionActive = false;
  stopTimer();
  answerInput.disabled = true;
  submitBtn.disabled = true;

  timeoutAnsEl.textContent = `Answer: ${data.answer}`;
  timeoutBanner.classList.remove('hidden');
  winnerBanner.classList.add('hidden');
});

socket.on('answer-result', (data) => {
  if (data.correct) {
    showFeedback('You got it first!', 'winner');
  } else if (data.reason === 'wrong') {
    showFeedback('Wrong answer, try again!', 'wrong');
    answerInput.value = '';
    answerInput.focus();
  } else if (data.reason === 'too-late') {
    showFeedback('Too late — someone else answered first!', 'too-late');
  }
});

socket.on('leaderboard-update', (data) => {
  renderLeaderboard(data);
});

socket.on('game-reset', () => {
  questionActive = false;
  stopTimer();
  hideAllBanners();
  answerInput.value = '';
  answerInput.disabled = true;
  submitBtn.disabled = true;
  roundNumberEl.textContent = 'Round —';
  diffBadge.textContent = '';
  diffBadge.className = 'difficulty-badge';
  catBadge.textContent = '';
  questionEl.textContent = 'Game reset! Starting fresh...';
  timerFill.style.width = '0%';
  showFeedback('All scores cleared! New round starting in 3s...', 'winner');
});

// --- Answer Submission ---

answerForm.addEventListener('submit', (e) => {
  e.preventDefault();
  if (!questionActive) return;
  const val = answerInput.value.trim();
  if (!val) return;
  socket.emit('submit-answer', { answer: val });
});

// --- Timer ---

function startTimer(totalMs, elapsedMs) {
  stopTimer();
  const remaining = totalMs - (elapsedMs || 0);
  const startTime = Date.now();

  timerFill.style.width = `${((remaining) / totalMs) * 100}%`;
  timerFill.classList.remove('warning');

  timerInterval = setInterval(() => {
    const elapsed = Date.now() - startTime;
    const pct = Math.max(0, ((remaining - elapsed) / totalMs) * 100);
    timerFill.style.width = `${pct}%`;

    if (pct < 30) timerFill.classList.add('warning');

    if (pct <= 0) stopTimer();
  }, 100);
}

function stopTimer() {
  clearInterval(timerInterval);
  timerInterval = null;
}

// --- UI Helpers ---

function hideAllBanners() {
  winnerBanner.classList.add('hidden');
  timeoutBanner.classList.add('hidden');
}

function showFeedback(msg, type) {
  feedbackEl.textContent = msg;
  feedbackEl.className = `feedback ${type}`;
  feedbackEl.classList.remove('hidden');
}

function hideFeedback() {
  feedbackEl.classList.add('hidden');
}

function setConnectionStatus(connected) {
  connDot.className = connected ? 'dot dot-connected' : 'dot dot-disconnected';
  connText.textContent = connected ? 'Connected' : 'Reconnecting...';
}

function renderLeaderboard(entries) {
  if (!entries.length) {
    leaderboardEl.innerHTML = '<li class="empty-state">No scores yet</li>';
    return;
  }

  leaderboardEl.innerHTML = entries.map((e, i) => {
    const rankClass = i === 0 ? 'gold' : i === 1 ? 'silver' : i === 2 ? 'bronze' : '';
    const meClass = e.username === myUsername ? 'is-me' : '';
    const streak = e.currentStreak > 1 ? `<span class="lb-streak">${e.currentStreak} streak</span>` : '';
    return `
      <li>
        <span class="lb-rank ${rankClass}">${i + 1}</span>
        <span class="lb-name ${meClass}">${escapeHtml(e.username)}</span>
        ${streak}
        <span class="lb-score">${e.score}</span>
      </li>`;
  }).join('');
}

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}
