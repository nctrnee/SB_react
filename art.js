import React, { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import Svg, { Defs, LinearGradient, Stop, Rect, Circle, Ellipse, Line, Path, G, Text as SvgText } from 'react-native-svg';
import { kInk } from './ui';

const PI = Math.PI, sin = Math.sin, cos = Math.cos;

// ---------------------------------------------------------------------------
// Characters
// ---------------------------------------------------------------------------
const S = (skin, hair, shirt, pants, bg, hairStyle) => ({ skin, hair, shirt, pants, bg, hairStyle });
const lola = S('#F2C9A0', '#E0E0E0', '#B57EDC', '#6B4E71', '#EAD9F5', 'bun');
const kuya = S('#D9A074', '#2B1B12', '#4A90D9', '#34495E', '#D6E8F8', 'short');
const ate = S('#E0AC82', '#1F1410', '#F08FA0', '#5D6D7E', '#FBDDE3', 'long');
const you = S('#E8B98F', '#3B2A20', '#C62828', '#263238', '#FFE0DE', 'short');

function styleFor(who) {
  const w = (who || '').toLowerCase();
  if (w.startsWith('lola')) return lola;
  if (w === 'kuya') return kuya;
  if (w === 'ate') return ate;
  return you;
}

function victimFor(topic) {
  const t = (topic || '').toLowerCase();
  if (t === 'stroke') return 'Lola';
  if (t === 'choking') return 'Kuya';
  return 'Ate';
}

/** Picture used on the test screen for each topic. */
export function testSceneFor(topic) {
  const t = (topic || '').toLowerCase();
  if (t === 'stroke') return 'search';
  if (t === 'choking') return 'warning';
  return 'hand';
}

// ---------------------------------------------------------------------------
// Small math helpers
// ---------------------------------------------------------------------------
const pt = (x, y) => ({ x, y });
const lerp = (a, b, k) => a + (b - a) * k;
const lerpPt = (a, b, k) => pt(lerp(a.x, b.x, k), lerp(a.y, b.y, k));
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const mixColor = (a, b, k) => {
  if (k === 0) return a;
  const A = hex(a), B = hex(b);
  return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * k)).join(',')})`;
};
function bez(x1, y1, x2, y2) {
  return (x) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let lo = 0, hi = 1, t = x;
    for (let i = 0; i < 24; i++) {
      t = (lo + hi) / 2;
      const cx = 3 * (1 - t) * (1 - t) * t * x1 + 3 * (1 - t) * t * t * x2 + t * t * t;
      if (cx < x) lo = t; else hi = t;
    }
    return 3 * (1 - t) * (1 - t) * t * y1 + 3 * (1 - t) * t * t * y2 + t * t * t;
  };
}
const easeInOut = bez(0.42, 0, 0.58, 1);
const easeOutCubic = bez(0.215, 0.61, 0.355, 1);

/** Goes through the points one by one, pausing at each. */
function cycle(p, pts) {
  const n = pts.length;
  const f = (p % 1) * n;
  const i = Math.floor(f) % n;
  const k = easeInOut(clamp((f - Math.floor(f)) * 1.6 - 0.6, 0, 1));
  return lerpPt(pts[i], pts[(i + 1) % n], k);
}

/** SVG path for an elliptical arc (angles clockwise from +x, like Flutter). */
function arcPath(cx, cy, rx, ry, a0, sweep, center) {
  const x0 = cx + rx * cos(a0), y0 = cy + ry * sin(a0);
  const x1 = cx + rx * cos(a0 + sweep), y1 = cy + ry * sin(a0 + sweep);
  const large = Math.abs(sweep) > PI ? 1 : 0;
  return `M ${x0} ${y0} A ${rx} ${ry} 0 ${large} ${sweep > 0 ? 1 : 0} ${x1} ${y1}` + (center ? ` L ${cx} ${cy} Z` : '');
}

// ---------------------------------------------------------------------------
// Tiny "canvas" that collects SVG elements
// ---------------------------------------------------------------------------
function makeCanvas(gid) {
  let els = [];
  const stack = [];
  let n = 0;
  const k = () => n++;
  return {
    get els() { return els; },
    begin(transform) { stack.push({ els, transform }); els = []; },
    end() {
      const top = stack.pop();
      const g = <G key={k()} transform={top.transform}>{els}</G>;
      els = top.els;
      els.push(g);
    },
    rect: (x, y, w, h, fill, o = {}) =>
      els.push(<Rect key={k()} x={x} y={y} width={w} height={h} rx={o.rx || 0} fill={fill || 'none'} stroke={o.stroke} strokeWidth={o.sw} />),
    circle: (cx, cy, r, fill, o = {}) =>
      els.push(<Circle key={k()} cx={cx} cy={cy} r={r} fill={fill || 'none'} stroke={o.stroke} strokeWidth={o.sw} />),
    oval: (cx, cy, w, h, fill) => els.push(<Ellipse key={k()} cx={cx} cy={cy} rx={w / 2} ry={h / 2} fill={fill} />),
    line: (x1, y1, x2, y2, stroke, sw) =>
      els.push(<Line key={k()} x1={x1} y1={y1} x2={x2} y2={y2} stroke={stroke} strokeWidth={sw} strokeLinecap="round" />),
    path: (d, o) =>
      els.push(<Path key={k()} d={d} fill={o.fill || 'none'} stroke={o.stroke} strokeWidth={o.sw} strokeLinecap="round" />),
    text: (t, cx, cy, size, fill) =>
      els.push(<SvgText key={k()} x={cx} y={cy + size * 0.36} fontSize={size} fontWeight="900" fill={fill} textAnchor="middle">{t}</SvgText>),
    grad: (x, y, w, h, a, b) => {
      els.push(
        <Defs key={k()}>
          <LinearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={a} />
            <Stop offset="1" stopColor={b} />
          </LinearGradient>
        </Defs>
      );
      els.push(<Rect key={k()} x={x} y={y} width={w} height={h} fill={`url(#${gid})`} />);
    },
  };
}

// ---------------------------------------------------------------------------
// Drawing: head, person, extras
// ---------------------------------------------------------------------------
function drawHead(c, cx, cy, r, st, expr, mouth = 0) {
  if (st.hairStyle === 'long') c.rect(cx - r * 1.1, cy - r * 0.2, r * 2.2, r * 1.9, st.hair, { rx: r * 0.6 });
  c.circle(cx, cy, r, st.skin, { stroke: kInk, sw: Math.max(1.2, r * 0.07) });
  c.path(arcPath(cx, cy, r * 1.04, r * 1.04, PI, PI, true), { fill: st.hair });
  if (st.hairStyle === 'bun') c.circle(cx, cy - r * 1.15, r * 0.4, st.hair);

  const blush = 'rgba(229,57,53,0.2)';
  c.circle(cx - r * 0.62, cy + r * 0.42, r * 0.16, blush);
  c.circle(cx + r * 0.62, cy + r * 0.42, r * 0.16, blush);

  const sw = Math.max(1.2, r * 0.09);
  const eyeY = cy + r * 0.08;
  const dx = r * 0.4;
  const er = expr === 'scared' ? r * 0.16 : r * 0.11;
  c.circle(cx - dx, eyeY, er, kInk);
  c.circle(cx + dx, eyeY, er, kInk);

  if (expr === 'worried' || expr === 'scared') {
    c.line(cx - dx - r * 0.2, eyeY - r * 0.25, cx - dx + r * 0.2, eyeY - r * 0.45, kInk, sw);
    c.line(cx + dx - r * 0.2, eyeY - r * 0.45, cx + dx + r * 0.2, eyeY - r * 0.25, kInk, sw);
  }

  if (mouth > 0.05) {
    c.oval(cx, cy + r * 0.5, r * 0.4, r * (0.1 + 0.35 * mouth), kInk);
  } else if (expr === 'happy') {
    c.path(arcPath(cx, cy + r * 0.35, r * 0.4, r * 0.25, 0, PI, false), { stroke: kInk, sw });
  } else if (expr === 'scared') {
    c.oval(cx, cy + r * 0.55, r * 0.35, r * 0.45, kInk);
  } else if (expr === 'worried') {
    c.path(arcPath(cx, cy + r * 0.6, r * 0.3, r * 0.2, PI, PI, false), { stroke: kInk, sw });
  } else {
    c.line(cx - r * 0.25, cy + r * 0.45, cx + r * 0.25, cy + r * 0.45, kInk, sw);
  }
}

/** Key points on a person (head, shoulders, where the hands rest). */
function geo(x, g, h) {
  const r = h * 0.15;
  const head = pt(x, g - h + r);
  const neckY = head.y + r;
  const torsoTop = neckY + h * 0.01;
  const torsoH = h * 0.34;
  const torsoW = h * 0.3;
  const shL = pt(x - torsoW / 2 + h * 0.02, torsoTop + torsoH * 0.15);
  const shR = pt(x + torsoW / 2 - h * 0.02, torsoTop + torsoH * 0.15);
  return {
    x, g, h, r, head, neckY, torsoTop, torsoH, torsoW, shL, shR,
    armY: torsoTop + torsoH * 0.6,
    restL: pt(shL.x - h * 0.03, torsoTop + torsoH + h * 0.04),
    restR: pt(shR.x + h * 0.03, torsoTop + torsoH + h * 0.04),
    earR: pt(x + r * 1.1, head.y + r * 0.5),
    mouthPt: pt(x + r * 0.3, head.y + r * 0.7),
  };
}

function drawPerson(c, q, st, expr, { hl, hr, lean = 0, mouth = 0, legSwing = 0, glove = 0, phone = false }) {
  const { x, g, h, r, torsoTop, torsoH, torsoW } = q;
  c.oval(x, g + 2, h * 0.55, h * 0.55 * 0.18, 'rgba(0,0,0,0.25)');

  // Tilt the whole body around the feet.
  c.begin(`rotate(${(lean * 180) / PI} ${x} ${g})`);

  for (const k of [-0.22, 0.22]) {
    const sw = k < 0 ? legSwing : -legSwing;
    const foot = pt(x + torsoW * k + sw, g - Math.abs(sw) * 0.25);
    c.line(x + torsoW * k, torsoTop + torsoH * 0.9, foot.x, foot.y, st.pants, h * 0.075);
    c.oval(foot.x + h * 0.015, foot.y - h * 0.01, h * 0.1, h * 0.05, kInk);
  }
  c.rect(x - torsoW / 2, torsoTop, torsoW, torsoH, st.shirt, { rx: torsoW * 0.3, stroke: kInk, sw: 2 });

  const L = hl || q.restL;
  const R = hr || q.restR;
  c.line(q.shL.x, q.shL.y, L.x, L.y, st.skin, h * 0.055);
  c.line(q.shR.x, q.shR.y, R.x, R.y, st.skin, h * 0.055);
  const hand = mixColor(st.skin, '#42A5F5', glove);
  c.circle(L.x, L.y, h * 0.035 * (1 + 0.3 * glove), hand);
  c.circle(R.x, R.y, h * 0.035 * (1 + 0.3 * glove), hand);

  if (phone) {
    c.rect(R.x + r * 0.05 - r * 0.175, R.y - r * 0.2 - r * 0.45, r * 0.35, r * 0.9, kInk, { rx: r * 0.1 });
  }
  drawHead(c, q.head.x, q.head.y, r, st, expr, mouth);
  c.end();
}

function burst(c, cx, cy, r, t, color) {
  c.circle(cx, cy, r, color, { stroke: kInk, sw: 2 });
  c.text(t, cx, cy, r * 1.4, '#FFFFFF');
}

/** Short comic "tension" strokes fanned out above a point. */
function tensionLines(c, cx, cy, r) {
  for (const a of [-1.1, -0.55, 0.0]) {
    const dx = sin(a), dy = -cos(a);
    c.line(cx + dx * r, cy + dy * r, cx + dx * r * 1.45, cy + dy * r * 1.45, kInk, 2.5);
  }
}

function cloth(c, cx, cy, h, blood) {
  c.rect(cx - h * 0.07, cy - h * 0.055, h * 0.14, h * 0.11, '#FFFFFF', { rx: h * 0.025 });
  if (blood > 0) c.circle(cx, cy, h * blood, '#D32F2F');
  c.rect(cx - h * 0.07, cy - h * 0.055, h * 0.14, h * 0.11, 'none', { rx: h * 0.025, stroke: kInk, sw: 2 });
}

// ---------------------------------------------------------------------------
// Backgrounds
// ---------------------------------------------------------------------------
function drawBg(c, w, H, topic) {
  const g = H * 0.88;
  switch ((topic || '').toLowerCase()) {
    case 'stroke': // market
      c.grad(0, 0, w, H, '#90CAF9', '#E3F2FD');
      c.circle(w * 0.88, H * 0.2, H * 0.12, '#FFE082');
      for (const o of [0.12, 0.45, 0.62]) c.oval(w * o + w * 0.07, H * (0.1 + o * 0.12) + H * 0.045, w * 0.14, H * 0.09, '#FFFFFF');
      c.rect(0, g, w, H - g, '#B0BEC5');
      c.rect(w * 0.04, H * 0.42, w * 0.22, g - H * 0.42, '#8D6E63');
      for (let i = 0; i < 6; i++) c.rect(w * 0.03 + i * w * 0.04, H * 0.3, w * 0.04, H * 0.12, i % 2 === 0 ? '#E53935' : '#FFFFFF');
      for (let i = 0; i < 4; i++) c.circle(w * (0.08 + i * 0.055), H * 0.54, H * 0.045, i % 2 === 0 ? '#FB8C00' : '#7CB342');
      break;
    case 'choking': // dining room
      c.grad(0, 0, w, H, '#FFD9A8', '#FFF1DC');
      c.rect(0, g, w, H - g, '#C49A6C');
      c.rect(w * 0.08, H * 0.12, w * 0.2, H * 0.35, '#BFE3F5', { stroke: kInk, sw: 3 });
      c.line(w * 0.18, H * 0.12, w * 0.18, H * 0.47, kInk, 2);
      c.line(w * 0.08, H * 0.295, w * 0.28, H * 0.295, kInk, 2);
      c.rect(w * 0.72, g - H * 0.28, w * 0.26, H * 0.07, '#8D5B3A');
      c.rect(w * 0.75, g - H * 0.21, w * 0.02, H * 0.21, '#8D5B3A');
      c.rect(w * 0.93, g - H * 0.21, w * 0.02, H * 0.21, '#8D5B3A');
      c.oval(w * 0.76 + w * 0.035, g - H * 0.33 + H * 0.025, w * 0.07, H * 0.05, '#FFFFFF');
      c.oval(w * 0.87 + w * 0.035, g - H * 0.33 + H * 0.025, w * 0.07, H * 0.05, '#FFFFFF');
      break;
    default: // kitchen
      c.grad(0, 0, w, H, '#BFE6E0', '#E8F8F5');
      c.rect(0, g, w, H - g, '#B0A090');
      c.rect(w * 0.06, H * 0.1, w * 0.18, H * 0.28, '#A1887F');
      c.rect(w * 0.27, H * 0.1, w * 0.18, H * 0.28, '#A1887F');
      c.rect(w * 0.76, g - H * 0.3, w * 0.24, H * 0.3, '#6D4C41');
      c.rect(w * 0.74, g - H * 0.33, w * 0.26, H * 0.03, '#D7CCC8');
      c.circle(w * 0.62, H * 0.22, H * 0.09, '#455A64');
  }
  c.line(0, g, w, g, kInk, 2);
  for (let i = 1; i < 8; i++) {
    const x = (w * i) / 8;
    c.line(x, g, x + (x - w / 2) * 0.3, H, 'rgba(0,0,0,0.13)', 1);
  }
}

// ---------------------------------------------------------------------------
// Actions: what the characters DO on each slide
// ---------------------------------------------------------------------------
// actions: idle wobble weak ask tick stop phone operator calm gloves press soak
// press2 thrust blows cpr ouch throat askchoke choking coughing recover nose eat

/** Picks the action from the words of the slide (words must be lowercase). */
export function actionFor(topic, kind, speaker, message) {
  const m = (message || '').toLowerCase();
  const rules = [
    ['nosebleed', 'nose'], ['operator', 'operator'], ['f.a.s.t', 'tick'], ['check the signs', 'tick'],
    ['face:', 'tick'], ['do not give food', 'stop'], ['at the market', 'wobble'], ['arm feels weak', 'weak'],
    ['can you smile', 'ask'], ['sit down, lola', 'calm'], ['stops eating', 'eat'], ['grabs his throat', 'throat'],
    ['can you cough', 'askchoke'], ['coughing loudly', 'coughing'], ['cannot cough, speak', 'choking'],
    ['repeat back blows', 'thrust'], ['abdominal thrusts', 'thrust'], ['back blows', 'blows'],
    ['*cough!*', 'recover'], ['becomes limp', 'cpr'], ['knife slips', 'ouch'], ['ouch!', 'ouch'],
    ['stay calm', 'calm'], ['protect yourself', 'gloves'], ['press firmly on the wound', 'press'],
    ['pressing a clean cloth', 'press'], ['soaking', 'soak'], ['will not remove', 'press2'],
    ['do not remove soaked', 'press2'], ['call 911', 'phone'], ['time matters', 'phone'], ['does not stop', 'phone'],
  ];
  for (const r of rules) if (m.includes(r[0])) return r[1];
  return ''; // unknown: the scene picture decides
}

function sceneAction(scene, topic) {
  switch (scene) {
    case 'store': return 'wobble';
    case 'search': return 'tick';
    case 'phone': return 'phone';
    case 'food': return 'eat';
    case 'warning': return 'choking';
    case 'kitchen': return 'ouch';
    case 'hand': return (topic || '').toLowerCase() === 'choking' ? 'thrust' : 'press';
    default: return 'idle';
  }
}

/** Actions where you stand close to the patient (hands touch). */
const isContact = (a) => ['press', 'soak', 'press2', 'thrust', 'blows', 'cpr'].includes(a);

const P = (o = {}) => ({ hl: undefined, hr: undefined, lean: 0, glove: 0, mouth: 0, expr: undefined, phone: false, ...o });

/** t = 0..2π once per loop. o = 0..1 progress of the move into this action. */
function poseYou(a, y, v, t, o) {
  const h = y.h;
  const p2 = 0.5 + 0.5 * sin(2 * t);
  const p3 = 0.5 + 0.5 * sin(3 * t);
  const reach = y.x + h * 0.3;
  switch (a) {
    case 'ask':
    case 'askchoke':
      return P({ hr: pt(reach, y.armY - h * 0.05 + sin(2 * t) * h * 0.02) });
    case 'tick':
      return P({
        hr: cycle(t / (2 * PI), [
          pt(reach + h * 0.02, v.head.y + v.r * 0.2),
          pt(reach, v.armY - h * 0.02),
          pt(reach + h * 0.02, v.head.y + v.r * 0.8),
        ]),
      });
    case 'stop':
      return P({ hr: pt(reach - h * 0.04 + sin(2 * t) * h * 0.05, y.armY - h * 0.16) });
    case 'phone':
      return P({ hr: y.earR, phone: true });
    case 'operator':
      return P({ hr: y.earR, hl: pt(y.x - h * 0.2, y.armY - h * 0.1 + sin(2 * t) * h * 0.03), phone: true });
    case 'calm':
    case 'coughing':
    case 'nose':
      return P({ hr: pt(reach, y.armY + sin(2 * t) * h * 0.035) });
    case 'gloves':
      return P({
        hl: pt(y.x - h * 0.12, y.armY - h * 0.04 + sin(2 * t) * h * 0.015),
        hr: pt(y.x + h * 0.12, y.armY - h * 0.04 - sin(2 * t) * h * 0.015),
        glove: 1,
      });
    case 'press':
    case 'soak':
    case 'press2': {
      const c = pt(v.x - h * 0.26, v.armY);
      return P({ hr: pt(c.x - h * 0.03 + p2 * h * 0.015, c.y) });
    }
    case 'thrust':
      return P({ hr: pt(reach + p2 * h * 0.07, y.armY - p2 * h * 0.04) });
    case 'blows':
      return P({ hr: pt(reach - h * 0.02 + p3 * h * 0.08, y.armY - h * 0.16) });
    case 'cpr':
      return P({
        hl: pt(reach - h * 0.04 + p3 * h * 0.08, y.armY - h * 0.08),
        hr: pt(reach + p3 * h * 0.08, y.armY - h * 0.1),
      });
    case 'choking':
      return P({
        hl: pt(y.x - h * 0.2, y.armY - h * 0.3 + sin(7 * t) * h * 0.01),
        hr: pt(y.x + h * 0.2, y.armY - h * 0.3 - sin(7 * t) * h * 0.01),
        expr: 'worried',
      });
    case 'recover':
      return P({ expr: 'happy' });
    default:
      return P();
  }
}

function poseVictim(topic, a, v, t, o) {
  const h = v.h;
  const p2 = 0.5 + 0.5 * sin(2 * t);
  const p3 = 0.5 + 0.5 * sin(3 * t);

  // weak arm that tries to lift and falls (stroke)
  const weak = () =>
    P({
      lean: sin(t) * 0.04,
      hr: (() => { const q = lerpPt(v.restR, pt(v.x + h * 0.22, v.armY - h * 0.1), p2); return pt(q.x, q.y + sin(9 * t) * h * 0.005); })(),
      expr: 'worried',
    });
  // both hands on the throat, trembling (choking)
  const throat = (shake) =>
    P({
      hl: pt(v.x - v.r * 0.5, v.neckY + h * 0.03 + sin(8 * t) * h * 0.008),
      hr: pt(v.x + v.r * 0.5, v.neckY + h * 0.03 - sin(8 * t) * h * 0.008),
      lean: sin(8 * t) * shake,
      expr: 'scared',
    });
  // holding the hurt hand (bleeding)
  const ouch = () =>
    P({
      hl: pt(v.x - h * 0.2, v.armY + h * 0.02 + sin(8 * t) * h * 0.006),
      hr: pt(v.x - h * 0.06, v.armY + h * 0.05),
      expr: 'scared',
    });

  switch (a) {
    case 'weak':
    case 'tick':
      return weak();
    case 'wobble':
      return P({ lean: sin(t) * 0.06, hr: pt(v.x + v.r * 0.95, v.head.y - v.r * 0.2), expr: 'worried' });
    case 'ask':
      return P({
        lean: sin(t) * 0.03,
        hl: pt(v.x - h * 0.2, v.armY - h * 0.3),
        hr: pt(v.x + h * 0.22, v.armY - h * 0.12 + p2 * h * 0.04),
        expr: 'happy',
      });
    case 'throat':
    case 'askchoke':
      return throat(0.012);
    case 'choking':
      return throat(0.03);
    case 'blows': {
      const p = throat(0);
      return P({ hl: p.hl, hr: p.hr, lean: -p3 * 0.04, expr: 'scared' });
    }
    case 'thrust':
      return P({ hl: pt(v.x - h * 0.26, v.armY), lean: -p2 * 0.05, expr: 'scared' });
    case 'coughing':
      return P({ hr: v.mouthPt, lean: -(0.5 + 0.5 * sin(3 * t)) * 0.1, expr: 'scared' });
    case 'recover': {
      // one cough, then hand on the chest and a smile
      const k = clamp((o - 0.5) * 4, 0, 1);
      const cough = o < 0.5 ? sin((o / 0.5) * PI) * 0.14 : 0;
      return P({ hr: lerpPt(v.mouthPt, pt(v.x + h * 0.03, v.armY - h * 0.12), k), lean: -cough, expr: k > 0.5 ? 'happy' : 'scared' });
    }
    case 'cpr':
      return P({ lean: -0.3 });
    case 'nose':
      return P({ hr: pt(v.x + v.r * 0.1, v.head.y + v.r * 0.4), lean: -0.12, expr: 'worried' });
    case 'eat':
      return P({
        hr: lerpPt(pt(v.x + h * 0.18, v.armY + h * 0.08), v.mouthPt, p2),
        mouth: p2 > 0.85 ? 0.8 : 0,
      });
    case 'ouch':
      return ouch();
    case 'press':
    case 'soak':
    case 'press2':
      return P({ hl: pt(v.x - h * 0.26, v.armY), hr: pt(v.x - h * 0.08, v.armY + h * 0.05), expr: 'scared' });
    default:
      switch ((topic || '').toLowerCase()) {
        case 'stroke': return weak();
        case 'choking': return throat(0.012);
        default: return ouch();
      }
  }
}

// ---------------------------------------------------------------------------
// One frame of a scene
// ---------------------------------------------------------------------------
function drawFrame(c, W, H, topic, speaker, action, prev, loopV, enterV, onceV, speaking) {
  const t = loopV * 2 * PI;
  const e = easeOutCubic(enterV);
  const o = easeInOut(onceV);

  drawBg(c, W, H, topic);
  const g = H * 0.88;
  const h = H * 0.62;
  const slide = (1 - e) * W * 0.45; // walk-in distance
  // Close together when hands must touch, far apart otherwise.
  const gap = lerp(isContact(prev) ? h * 0.62 : W * 0.29, isContact(action) ? h * 0.62 : W * 0.29, o);
  const y = geo(W * 0.33 - slide, g, h);
  const v = geo(W * 0.33 + gap + slide, g, h);
  const vStyle = styleFor(victimFor(topic));

  const ya = poseYou(action, y, v, t, o);
  const yp = poseYou(prev, y, v, t, 1);
  const va = poseVictim(topic, action, v, t, o);
  const vp = poseVictim(topic, prev, v, t, 1);
  // Hands glide from the old pose into the new one.
  const mix = (p, q, rest) => lerpPt(p || rest, q || rest, o);

  const walk = sin(enterV * PI * 8) * h * 0.07 * (1 - e); // legs swing
  const talk = (who) => (who && speaking && action !== 'throat' ? 0.5 + 0.5 * sin(5 * t) : 0);
  const youTalks = speaker === 'You';
  const victimTalks = !!speaker && !youTalks && styleFor(speaker) === vStyle;

  drawPerson(c, v, vStyle, va.expr || 'normal', {
    hl: mix(vp.hl, va.hl, v.restL), hr: mix(vp.hr, va.hr, v.restR),
    lean: lerp(vp.lean, va.lean, o), mouth: Math.max(va.mouth, talk(victimTalks)),
    legSwing: walk, glove: lerp(vp.glove, va.glove, o), phone: va.phone,
  });
  drawPerson(c, y, you, ya.expr || 'normal', {
    hl: mix(yp.hl, ya.hl, y.restL), hr: mix(yp.hr, ya.hr, y.restR),
    lean: lerp(yp.lean, ya.lean, o), mouth: Math.max(ya.mouth, talk(youTalks)),
    legSwing: -walk, glove: lerp(yp.glove, ya.glove, o), phone: ya.phone,
  });

  // ---- extras that go with each action ----
  const isA = (l) => l.includes(action);
  const red = '#D32F2F';

  if (action === 'tick') burst(c, v.x + h * 0.3, g - h * 0.9, h * 0.09 * (1 + 0.08 * sin(2 * t)), '?', '#F9A825');
  if (isA(['throat', 'askchoke', 'choking', 'blows'])) {
    burst(c, v.x + h * 0.3, g - h * 0.9, h * 0.09 * (1 + 0.1 * Math.abs(sin(4 * t))), '!', red);
  }
  if (action === 'choking') tensionLines(c, v.x, g - h * 0.85, h * 0.19 * (1 + 0.1 * sin(6 * t)));
  if (isA(['phone', 'operator'])) {
    const bx = y.x + h * 0.6, by = g - h * 0.98;
    c.rect(bx - h * 0.25, by - h * 0.11, h * 0.5, h * 0.22, '#FFFFFF', { rx: h * 0.06, stroke: kInk, sw: 2 });
    c.text('911', bx, by, h * 0.14, sin(4 * t) > 0 ? red : kInk); // blinks
  }
  if (isA(['thrust', 'blows'])) {
    // ring pops out on every hit
    const pump = action === 'thrust' ? 0.5 + 0.5 * sin(2 * t) : 0.5 + 0.5 * sin(3 * t);
    const p = ya.hr || y.restR;
    c.circle(p.x, p.y, h * (0.07 + 0.06 * pump), 'none', { stroke: `rgba(211,47,47,${0.7 * (1 - pump)})`, sw: 3 });
  }
  if (isA(['press', 'soak', 'press2'])) {
    const cx = v.x - h * 0.27, cy = v.armY;
    if (action === 'press') cloth(c, cx, cy, h, 0.02);
    if (action === 'soak') cloth(c, cx, cy, h, 0.02 + 0.04 * o); // blood spreads
    if (action === 'press2') {
      cloth(c, cx, cy, h, 0.06);
      cloth(c, cx, cy - (1 - o) * h * 0.18, h, 0); // second cloth lands on top
    }
  }
  if ((topic || '').toLowerCase() === 'bleeding' && isA(['ouch', 'calm', 'gloves', 'phone'])) {
    // red cut on the hand and a drop that falls
    const hx = v.x - h * 0.2, hy = v.armY + h * 0.02;
    c.circle(hx, hy, h * 0.018, red);
    const f = loopV;
    const sy = hy + h * 0.03;
    c.circle(hx, sy + f * f * (g - h * 0.04 - sy), h * 0.022, `rgba(211,47,47,${1 - f * 0.5})`);
  }
  if (action === 'coughing' || (action === 'recover' && o < 0.5)) {
    // little puffs from the mouth
    for (let i = 0; i < 3; i++) {
      const f = (loopV * 3 + i / 3) % 1;
      const px = v.x + v.r * 1.1 + f * h * 0.22, py = v.head.y + v.r * 0.6 - f * h * 0.04;
      c.circle(px, py, h * 0.02 * (1 + f), `rgba(255,255,255,${1 - f})`, { stroke: `rgba(0,0,0,${0.4 * (1 - f)})`, sw: 1 });
    }
  }
}

// ---------------------------------------------------------------------------
// Components
// ---------------------------------------------------------------------------
let gidCounter = 0;

/** A full scene. scene: store, food, kitchen, search, phone, warning, hand
 *  action says what the characters do (see actionFor). If empty, the scene
 *  picture decides. beat changes on every slide, speaker is who talks
 *  (their mouth moves for speakMs milliseconds). */
export function SceneArt({ scene, topic, height = 150, beat = 0, speaker = '', speakMs = 0, action = '' }) {
  const [w, setW] = useState(0);
  const [, setFrame] = useState(0);
  const gid = useRef('g' + gidCounter++).current;
  const st = useRef(null);
  const now = Date.now();
  const act = action || sceneAction(scene, topic);

  if (!st.current) st.current = { t0: now, enter0: now, last: act, prev: 'idle', once0: now, beat, speak0: now };
  const s = st.current;
  if (act !== s.last) { s.prev = s.last; s.last = act; s.once0 = now; }
  if (beat !== s.beat) { s.beat = beat; s.speak0 = now; }

  useEffect(() => {
    let id, last = 0;
    const loop = (ts) => {
      id = requestAnimationFrame(loop);
      if (ts - last >= 33) { last = ts; setFrame((n) => n + 1); }
    };
    id = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(id);
  }, []);

  let els = null;
  if (w > 0) {
    const c = makeCanvas(gid);
    const speaking = !!speaker && speakMs > 0 && now - s.speak0 < speakMs;
    drawFrame(
      c, w, height, topic, speaker, act, s.prev,
      ((now - s.t0) % 1600) / 1600,
      clamp((now - s.enter0) / 900, 0, 1),
      clamp((now - s.once0) / 700, 0, 1),
      speaking
    );
    els = c.els;
  }
  return (
    <View style={{ height, width: '100%', overflow: 'hidden' }} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
      {els ? <Svg width={w} height={height}>{els}</Svg> : null}
    </View>
  );
}

/** Round face used in speech bubbles. */
export function FaceAvatar({ speaker, icon, size = 44 }) {
  const st = styleFor(speaker);
  const expr = icon === 'scared' ? 'scared' : icon === 'happy' ? 'happy' : icon === 'elderly' ? 'worried' : 'normal';
  const s = size - 4;
  const c = makeCanvas('face' + size);
  c.rect(0, 0, s, s, st.bg);
  c.rect(s * 0.18, s * 0.8, s * 0.64, s * 0.4, st.shirt, { rx: s * 0.2 });
  drawHead(c, s / 2, s * 0.5, s * 0.3, st, expr);
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, borderWidth: 2, borderColor: kInk, overflow: 'hidden' }}>
      <Svg width={s} height={s}>{c.els}</Svg>
    </View>
  );
}