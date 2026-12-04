import { useEffect, useState } from 'react';
import * as SQLite from 'expo-sqlite';
import * as Crypto from 'expo-crypto';
import content from './assets/content.json';

// ---------------------------------------------------------------------------
// Session: who is logged in (null = guest)
// ---------------------------------------------------------------------------
export const Session = { user: null, refresh: 0 };
const listeners = new Set();
const emit = () => listeners.forEach((f) => f());
export const setUser = (u) => { Session.user = u; emit(); };
export const bumpRefresh = () => { Session.refresh++; emit(); };
export function useSession() {
  const [, set] = useState(0);
  useEffect(() => {
    const f = () => set((n) => n + 1);
    listeners.add(f);
    return () => listeners.delete(f);
  }, []);
  return Session;
}

export class AuthError extends Error {}

// ---------------------------------------------------------------------------
// Database
// ---------------------------------------------------------------------------
const DB_NAME = 'sagipbuhay_v6.db'; // new file because the table keys were renamed

const SCHEMA = [
  'CREATE TABLE IF NOT EXISTS users (user_id INTEGER PRIMARY KEY AUTOINCREMENT, username TEXT NOT NULL UNIQUE, password_hash TEXT NOT NULL, display_name TEXT NOT NULL, created_at TEXT NOT NULL)',
  'CREATE TABLE IF NOT EXISTS topics (topic_id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL UNIQUE, description TEXT NOT NULL)',
  'CREATE TABLE IF NOT EXISTS lesson_steps (lesson_step_id INTEGER PRIMARY KEY AUTOINCREMENT, topic_id INTEGER NOT NULL, step_no INTEGER NOT NULL, kind TEXT NOT NULL, speaker TEXT, message TEXT NOT NULL, icon TEXT, FOREIGN KEY (topic_id) REFERENCES topics(topic_id))',
  'CREATE TABLE IF NOT EXISTS questions (question_id INTEGER PRIMARY KEY AUTOINCREMENT, topic_id INTEGER NOT NULL, scenario TEXT NOT NULL, explanation TEXT NOT NULL, FOREIGN KEY (topic_id) REFERENCES topics(topic_id))',
  'CREATE TABLE IF NOT EXISTS choices (choice_id INTEGER PRIMARY KEY AUTOINCREMENT, question_id INTEGER NOT NULL, choice_text TEXT NOT NULL, is_correct INTEGER NOT NULL, FOREIGN KEY (question_id) REFERENCES questions(question_id))',
  'CREATE TABLE IF NOT EXISTS scores (score_id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, topic_id INTEGER NOT NULL, score INTEGER NOT NULL, total INTEGER NOT NULL, lives_left INTEGER NOT NULL, status TEXT NOT NULL, played_at TEXT NOT NULL, FOREIGN KEY (user_id) REFERENCES users(user_id), FOREIGN KEY (topic_id) REFERENCES topics(topic_id))',
  'CREATE TABLE IF NOT EXISTS score_answers (score_answer_id INTEGER PRIMARY KEY AUTOINCREMENT, score_id INTEGER NOT NULL, question_id INTEGER NOT NULL, choice_id INTEGER, is_correct INTEGER NOT NULL, seconds_used INTEGER NOT NULL, FOREIGN KEY (score_id) REFERENCES scores(score_id), FOREIGN KEY (question_id) REFERENCES questions(question_id), FOREIGN KEY (choice_id) REFERENCES choices(choice_id))',
];

let db;
let ready = null;

async function hash(username, password) {
  return Crypto.digestStringAsync(
    Crypto.CryptoDigestAlgorithm.SHA256,
    `${username.toLowerCase()}:${password}`
  );
}

async function seed() {
  const t = await db.getFirstAsync('SELECT COUNT(*) AS n FROM topics');
  const l = await db.getFirstAsync('SELECT COUNT(*) AS n FROM lesson_steps');
  const q = await db.getFirstAsync('SELECT COUNT(*) AS n FROM questions');
  if (t.n > 0 && l.n > 0 && q.n > 0) return;

  await db.runAsync('DELETE FROM score_answers');
  await db.runAsync('DELETE FROM scores');
  await db.runAsync('DELETE FROM choices');
  await db.runAsync('DELETE FROM questions');
  await db.runAsync('DELETE FROM lesson_steps');
  await db.runAsync('DELETE FROM topics');

  for (const topic of content.topics) {
    const r = await db.runAsync(
      'INSERT INTO topics (name, description) VALUES (?, ?)',
      [topic.name, topic.description]
    );
    const topicId = r.lastInsertRowId;

    const lesson = topic.lesson || [];
    for (let i = 0; i < lesson.length; i++) {
      const s = lesson[i];
      await db.runAsync(
        'INSERT INTO lesson_steps (topic_id, step_no, kind, speaker, message, icon) VALUES (?, ?, ?, ?, ?, ?)',
        [topicId, i + 1, s[0], s[1] ?? null, s[2], s[3] ?? null]
      );
    }

    for (const qu of topic.questions || []) {
      const qr = await db.runAsync(
        'INSERT INTO questions (topic_id, scenario, explanation) VALUES (?, ?, ?)',
        [topicId, qu.q, qu.e]
      );
      for (const c of qu.c) {
        await db.runAsync(
          'INSERT INTO choices (question_id, choice_text, is_correct) VALUES (?, ?, ?)',
          [qr.lastInsertRowId, c[0], c[1] ? 1 : 0]
        );
      }
    }
  }
}

const lessonCache = new Map();

function shuffle(a) {
  const x = [...a];
  for (let i = x.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [x[i], x[j]] = [x[j], x[i]];
  }
  return x;
}

function questionsFor(topicId) {
  let qid = 0, cid = 0;
  const out = [];
  content.topics.forEach((t, ti) => {
    (t.questions || []).forEach((qu) => {
      qid++;
      const choices = qu.c.map((c) => ({ id: ++cid, text: c[0], isCorrect: !!c[1] }));
      if (ti + 1 === Number(topicId)) {
        out.push({ id: qid, scenario: qu.q, explanation: qu.e, choices });
      }
    });
  });
  return out;
}
export const AppDb = {
  open() {
    if (!ready) {
      ready = (async () => {
        try {
          console.log('DB: opening');
          db = await SQLite.openDatabaseAsync(DB_NAME);
          for (const sql of SCHEMA) await db.execAsync(sql);
          console.log('DB: seeding');
          await seed();
          console.log('DB: ready');
        } catch (e) {
          console.log('DB: open failed', e);
          ready = null; // allow a retry on the next call
          throw e;
        }
      })();
    }
    return ready;
  },

  // ---- accounts ----
  async signUp(username, displayName, password) {
    await AppDb.open();
    const name = username.trim();
    const taken = await db.getAllAsync('SELECT user_id FROM users WHERE username = ? COLLATE NOCASE', [name]);
    if (taken.length > 0) throw new AuthError('That username is already taken.');
    const shown = displayName.trim() === '' ? name : displayName.trim();
    const r = await db.runAsync(
      'INSERT INTO users (username, password_hash, display_name, created_at) VALUES (?, ?, ?, ?)',
      [name, await hash(name, password), shown, new Date().toISOString()]
    );
    return { id: r.lastInsertRowId, username: name, displayName: shown };
  },

  async login(username, password) {
    await AppDb.open();
    const rows = await db.getAllAsync('SELECT * FROM users WHERE username = ? COLLATE NOCASE', [username.trim()]);
    if (rows.length === 0) throw new AuthError('Wrong username or password.');
    const r = rows[0];
    if (r.password_hash !== (await hash(r.username, password))) throw new AuthError('Wrong username or password.');
    return { id: r.user_id, username: r.username, displayName: r.display_name };
  },

  // ---- learning and testing ----
  async topics() {
    await AppDb.open();
    const rows = await db.getAllAsync(
      'SELECT t.topic_id, t.name, t.description, COUNT(q.question_id) AS n FROM topics t LEFT JOIN questions q ON q.topic_id = t.topic_id GROUP BY t.topic_id ORDER BY t.topic_id'
    );
    return rows.map((r) => ({ id: r.topic_id, name: r.name, description: r.description, questionCount: r.n }));
  },

async lessonSteps(topicId) {
  const t = content.topics[Number(topicId) - 1];
  return ((t && t.lesson) || []).map((s) => ({
    kind: s[0],
    speaker: s[1] || '',
    message: s[2],
    icon: s[3] || '',
  }));
},
 async loadQuestions(topicId, limit = 10) {
  return shuffle(questionsFor(topicId))
    .slice(0, limit)
    .map((q) => ({ ...q, choices: shuffle(q.choices) }));
},
  // ---- records ----
async saveGame({ userId, topicId, score, total, livesLeft, status, answers }) {
  await AppDb.open();
  if (!userId) { console.log('DB: guest, skip'); return; }

  console.log('A: before read');
  const test = db.getFirstSync('SELECT 1 AS x');
  console.log('B: read works', test);

  const r = db.runSync(
    'INSERT INTO scores (user_id, topic_id, score, total, lives_left, status, played_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [userId, Number(topicId), score ?? 0, total ?? 0, Math.max(livesLeft ?? 0, 0), status ?? 'done', new Date().toISOString()]
  );
  console.log('C: score row saved', r.lastInsertRowId);

  for (const a of answers || []) {
    db.runSync(
      'INSERT INTO score_answers (score_id, question_id, choice_id, is_correct, seconds_used) VALUES (?, ?, ?, ?, ?)',
      [r.lastInsertRowId, a.questionId ?? 0, a.choiceId ?? null, a.isCorrect ? 1 : 0, a.secondsUsed ?? 0]
    );
  }
  console.log('D: game saved');
},

  async scoresFor(userId) {
    await AppDb.open();
    const rows = await db.getAllAsync(
      'SELECT s.score_id, t.name AS topic, s.score, s.total, s.status, s.played_at FROM scores s JOIN topics t ON t.topic_id = s.topic_id WHERE s.user_id = ? ORDER BY s.played_at DESC',
      [userId]
    );
    return rows.map((r) => ({
      id: r.score_id, topic: r.topic, score: r.score, total: r.total, status: r.status, playedAt: r.played_at,
    }));
  },

  async answersFor(scoreId) {
    await AppDb.open();
    const rows = await db.getAllAsync(
      `SELECT q.scenario, q.explanation, c.choice_text AS picked, a.is_correct, a.seconds_used,
        (SELECT choice_text FROM choices WHERE question_id = q.question_id AND is_correct = 1 LIMIT 1) AS correct_text
       FROM score_answers a
       JOIN questions q ON q.question_id = a.question_id
       LEFT JOIN choices c ON c.choice_id = a.choice_id
       WHERE a.score_id = ? ORDER BY a.score_answer_id`,
      [scoreId]
    );
    return rows.map((r) => ({
      scenario: r.scenario,
      explanation: r.explanation,
      picked: r.picked,
      correct: r.correct_text || '',
      isCorrect: r.is_correct === 1,
      seconds: r.seconds_used,
    }));
  },

  async statsFor(userId) {
    await AppDb.open();
    const g = await db.getFirstAsync('SELECT COUNT(*) AS n FROM scores WHERE user_id = ?', [userId]);
    const b = await db.getFirstAsync(
      'SELECT score, total FROM scores WHERE user_id = ? AND total > 0 ORDER BY (score * 1.0 / total) DESC, score DESC LIMIT 1',
      [userId]
    );
    return { games: g.n, best: b ? `${b.score}/${b.total}` : '-' };
  },
};