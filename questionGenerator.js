'use strict';

const PRIMES = [2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47, 53, 59, 61, 67, 71, 73, 79, 83, 89, 97];
const PERFECT_SQUARES = [1, 4, 9, 16, 25, 36, 49, 64, 81, 100, 121, 144, 169, 196, 225, 256, 289, 324, 361, 400];

function rand(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

const EASY_GENERATORS = [
  function addition() {
    const a = rand(10, 99);
    const b = rand(10, 99);
    return { text: `${a} + ${b}`, answer: a + b, category: 'addition' };
  },
  function subtraction() {
    const a = rand(30, 99);
    const b = rand(10, a - 1);
    return { text: `${a} − ${b}`, answer: a - b, category: 'subtraction' };
  },
  function multiplication() {
    const a = rand(2, 12);
    const b = rand(2, 12);
    return { text: `${a} × ${b}`, answer: a * b, category: 'multiplication' };
  },
  function division() {
    const b = rand(2, 12);
    const answer = rand(2, 12);
    const a = b * answer;
    return { text: `${a} ÷ ${b}`, answer, category: 'division' };
  },
];

const MEDIUM_GENERATORS = [
  function multiOp() {
    const a = rand(2, 15);
    const b = rand(2, 10);
    const c = rand(1, 30);
    const answer = a * b + c;
    return { text: `(${a} × ${b}) + ${c}`, answer, category: 'multi-operation' };
  },
  function multiOpSub() {
    const a = rand(50, 200);
    const b = rand(2, 9);
    const c = rand(2, 9);
    const answer = a - b * c;
    return { text: `${a} − (${b} × ${c})`, answer, category: 'multi-operation' };
  },
  function bigMultiplication() {
    const a = rand(11, 25);
    const b = rand(11, 25);
    return { text: `${a} × ${b}`, answer: a * b, category: 'multiplication' };
  },
  function percentOf() {
    const pct = pick([10, 20, 25, 50, 75]);
    const val = rand(2, 20) * (100 / pct);
    const answer = (pct / 100) * val;
    return { text: `What is ${pct}% of ${val}?`, answer, category: 'percentage' };
  },
  function squareNumber() {
    const a = rand(2, 15);
    return { text: `${a}²`, answer: a * a, category: 'powers' };
  },
];

const HARD_GENERATORS = [
  function sqrtPlus() {
    const sq = pick(PERFECT_SQUARES.slice(3));
    const root = Math.sqrt(sq);
    const b = rand(10, 50);
    return { text: `√${sq} + ${b}`, answer: root + b, category: 'roots' };
  },
  function nthPrime() {
    const n = rand(5, 25);
    return { text: `What is the ${ordinal(n)} prime number?`, answer: PRIMES[n - 1], category: 'primes' };
  },
  function cubeNumber() {
    const a = rand(2, 8);
    return { text: `${a}³`, answer: a * a * a, category: 'powers' };
  },
  function powerPlusRoot() {
    const a = rand(2, 6);
    const sq = pick(PERFECT_SQUARES.slice(1, 10));
    const root = Math.sqrt(sq);
    return { text: `${a}² + √${sq}`, answer: a * a + root, category: 'mixed' };
  },
  function modulo() {
    const a = rand(50, 200);
    const b = rand(3, 13);
    return { text: `${a} mod ${b}`, answer: a % b, category: 'modular arithmetic' };
  },
  function factorial() {
    const n = rand(3, 7);
    let ans = 1;
    for (let i = 2; i <= n; i++) ans *= i;
    return { text: `${n}!`, answer: ans, category: 'factorial' };
  },
];

function ordinal(n) {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

function getDifficulty(round) {
  if (round <= 3) return 'easy';
  if (round <= 8) return 'medium';
  return 'hard';
}

function generateQuestion(round) {
  const difficulty = getDifficulty(round);
  let generators;
  switch (difficulty) {
    case 'easy':   generators = EASY_GENERATORS; break;
    case 'medium': generators = MEDIUM_GENERATORS; break;
    case 'hard':   generators = HARD_GENERATORS; break;
  }

  const gen = pick(generators);
  const q = gen();
  return {
    text: q.text,
    answer: q.answer,
    difficulty,
    category: q.category,
    round,
  };
}

module.exports = { generateQuestion };
