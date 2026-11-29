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
const SCHEMA = [
  'CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY AUTOINCREMENT, username TEXT NOT NULL UNIQUE, password_hash TEXT NOT NULL, display_name TEXT NOT NULL, created_at TEXT NOT NULL)',
  'CREATE TABLE IF NOT EXISTS topics (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL UNIQUE, description TEXT NOT NULL)',
  'CREATE TABLE IF NOT EXISTS lesson_steps (id INTEGER PRIMARY KEY AUTOINCREMENT, topic_id INTEGER NOT NULL, step_no INTEGER NOT NULL, kind TEXT NOT NULL, speaker TEXT, message TEXT NOT NULL, icon TEXT, FOREIGN KEY (topic_id) REFERENCES topics(id))',
  'CREATE TABLE IF NOT EXISTS questions (id INTEGER PRIMARY KEY AUTOINCREMENT, topic_id INTEGER NOT NULL, scenario TEXT NOT NULL, explanation TEXT NOT NULL, FOREIGN KEY (topic_id) REFERENCES topics(id))',
  'CREATE TABLE IF NOT EXISTS choices (id INTEGER PRIMARY KEY AUTOINCREMENT, question_id INTEGER NOT NULL, choice_text TEXT NOT NULL, is_correct INTEGER NOT NULL, FOREIGN KEY (question_id) REFERENCES questions(id))',
  'CREATE TABLE IF NOT EXISTS scores (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, topic_id INTEGER NOT NULL, score INTEGER NOT NULL, total INTEGER NOT NULL, lives_left INTEGER NOT NULL, status TEXT NOT NULL, played_at TEXT NOT NULL, FOREIGN KEY (user_id) REFERENCES users(id), FOREIGN KEY (topic_id) REFERENCES topics(id))',
  'CREATE TABLE IF NOT EXISTS score_answers (id INTEGER PRIMARY KEY AUTOINCREMENT, score_id INTEGER NOT NULL, question_id INTEGER NOT NULL, choice_id INTEGER, is_correct INTEGER NOT NULL, seconds_used INTEGER NOT NULL, FOREIGN KEY (score_id) REFERENCES scores(id), FOREIGN KEY (question_id) REFERENCES questions(id), FOREIGN KEY (choice_id) REFERENCES choices(id))',
];

let db;

async function hash(username, password) {
  return Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, `${username.toLowerCase()}:${password}`);
}

async function seed() {
  const row = await db.getFirstAsync('SELECT COUNT(*) AS n FROM topics');
  if (row.n > 0) return;
  await db.withTransactionAsync(async () => {
    for (const t of content.topics) {
      const r = await db.runAsync('INSERT INTO topics (name, description) VALUES (?, ?)', [t.name, t.description]);
      const topicId = r.lastInsertRowId;
      for (let i = 0; i < t.lesson.length; i++) {
        const s = t.lesson[i];
        await db.runAsync(
          'INSERT INTO lesson_steps (topic_id, step_no, kind, speaker, message, icon) VALUES (?, ?, ?, ?, ?, ?)',
          [topicId, i + 1, s[0], s[1], s[2], s[3]]
        );
      }
      for (const q of t.questions) {
        const qr = await db.runAsync('INSERT INTO questions (topic_id, scenario, explanation) VALUES (?, ?, ?)', [topicId, q.q, q.e]);
        for (const c of q.c) {
          await db.runAsync('INSERT INTO choices (question_id, choice_text, is_correct) VALUES (?, ?, ?)', [qr.lastInsertRowId, c[0], c[1] ? 1 : 0]);
        }
      }
    }
  });
}

export const AppDb = {
  async open() {
    db = await SQLite.openDatabaseAsync('sagipbuhay.db');
    await db.execAsync('PRAGMA foreign_keys = ON;');
    for (const sql of SCHEMA) await db.execAsync(sql);
    await seed();
  },

  // ---- accounts ----
  async signUp(username, displayName, password) {
    const name = username.trim();
    const taken = await db.getAllAsync('SELECT id FROM users WHERE username = ? COLLATE NOCASE', [name]);
    if (taken.length > 0) throw new AuthError('That username is already taken.');
    const shown = displayName.trim() === '' ? name : displayName.trim();
    const r = await db.runAsync(
      'INSERT INTO users (username, password_hash, display_name, created_at) VALUES (?, ?, ?, ?)',
      [name, await hash(name, password), shown, new Date().toISOString()]
    );
    return { id: r.lastInsertRowId, username: name, displayName: shown };
  },

  async login(username, password) {
    const rows = await db.getAllAsync('SELECT * FROM users WHERE username = ? COLLATE NOCASE', [username.trim()]);
    if (rows.length === 0) throw new AuthError('Wrong username or password.');
    const r = rows[0];
    if (r.password_hash !== (await hash(r.username, password))) throw new AuthError('Wrong username or password.');
    return { id: r.id, username: r.username, displayName: r.display_name };
  },

  // ---- learning and testing ----
  async topics() {
    const rows = await db.getAllAsync(
      'SELECT t.id, t.name, t.description, COUNT(q.id) AS n FROM topics t LEFT JOIN questions q ON q.topic_id = t.id GROUP BY t.id ORDER BY t.id'
    );
    return rows.map((r) => ({ id: r.id, name: r.name, description: r.description, questionCount: r.n }));
  },

  async lessonSteps(topicId) {
    const rows = await db.getAllAsync('SELECT * FROM lesson_steps WHERE topic_id = ? ORDER BY step_no', [topicId]);
    return rows.map((r) => ({ kind: r.kind, speaker: r.speaker || '', message: r.message, icon: r.icon || '' }));
  },

  async loadQuestions(topicId, limit = 10) {
    const qRows = await db.getAllAsync(
      'SELECT id, scenario, explanation FROM questions WHERE topic_id = ? ORDER BY RANDOM() LIMIT ?',
      [topicId, limit]
    );
    const list = [];
    for (const q of qRows) {
      const cRows = await db.getAllAsync(
        'SELECT id, choice_text, is_correct FROM choices WHERE question_id = ? ORDER BY RANDOM()',
        [q.id]
      );
      list.push({
        id: q.id,
        scenario: q.scenario,
        explanation: q.explanation,
        choices: cRows.map((c) => ({ id: c.id, text: c.choice_text, isCorrect: c.is_correct === 1 })),
      });
    }
    return list;
  },

  // ---- records ----
  async saveGame({ userId, topicId, score, total, livesLeft, status, answers }) {
    await db.withTransactionAsync(async () => {
      const r = await db.runAsync(
        'INSERT INTO scores (user_id, topic_id, score, total, lives_left, status, played_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [userId, topicId, score, total, livesLeft < 0 ? 0 : livesLeft, status, new Date().toISOString()]
      );
      for (const a of answers) {
        await db.runAsync(
          'INSERT INTO score_answers (score_id, question_id, choice_id, is_correct, seconds_used) VALUES (?, ?, ?, ?, ?)',
          [r.lastInsertRowId, a.questionId, a.choiceId, a.isCorrect ? 1 : 0, a.secondsUsed]
        );
      }
    });
  },

  async scoresFor(userId) {
    const rows = await db.getAllAsync(
      'SELECT s.id, t.name AS topic, s.score, s.total, s.status, s.played_at FROM scores s JOIN topics t ON t.id = s.topic_id WHERE s.user_id = ? ORDER BY s.played_at DESC',
      [userId]
    );
    return rows.map((r) => ({ id: r.id, topic: r.topic, score: r.score, total: r.total, status: r.status, playedAt: r.played_at }));
  },

  async answersFor(scoreId) {
    const rows = await db.getAllAsync(
      `SELECT q.scenario, q.explanation, c.choice_text AS picked, a.is_correct, a.seconds_used,
        (SELECT choice_text FROM choices WHERE question_id = q.id AND is_correct = 1 LIMIT 1) AS correct_text
       FROM score_answers a
       JOIN questions q ON q.id = a.question_id
       LEFT JOIN choices c ON c.id = a.choice_id
       WHERE a.score_id = ? ORDER BY a.id`,
      [scoreId]
    );
    return rows.map((r) => ({
      scenario: r.scenario, explanation: r.explanation, picked: r.picked,
      correct: r.correct_text || '', isCorrect: r.is_correct === 1, seconds: r.seconds_used,
    }));
  },

  async statsFor(userId) {
    const g = await db.getFirstAsync('SELECT COUNT(*) AS n FROM scores WHERE user_id = ?', [userId]);
    const b = await db.getFirstAsync(
      'SELECT score, total FROM scores WHERE user_id = ? AND total > 0 ORDER BY (score * 1.0 / total) DESC, score DESC LIMIT 1',
      [userId]
    );
    return { games: g.n, best: b ? `${b.score}/${b.total}` : '-' };
  },
};
