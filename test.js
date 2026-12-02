import React, { useEffect, useRef, useState } from 'react';
import { View, ScrollView, Pressable, ActivityIndicator } from 'react-native';
import { AppDb, Session, bumpRefresh } from './db';
import { SceneArt, testSceneFor } from './art';
import { C, kInk, TS, Text, Icon, iconFor, Btn, PageBox, ProgressBar, StatusChip, statusFor } from './ui';

const SECONDS = 20;
const START_LIVES = 3;

const Loading = () => (
  <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: C.surface }}>
    <ActivityIndicator size="large" color={C.primary} />
  </View>
);

export default function TestScreen({ route, navigation }) {
  const { topic } = route.params;
  const [questions, setQuestions] = useState([]);
  const answers = useRef([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [index, setIndex] = useState(0);
  const [lives, setLives] = useState(START_LIVES);
  const [score, setScore] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(SECONDS);
  const [selectedId, setSelectedId] = useState(null); // null = no pick (time ran out)
  const [answered, setAnswered] = useState(false);
  const [box, setBox] = useState({ w: 0, h: 0 });

  useEffect(() => {
    AppDb.loadQuestions(topic.id).then((list) => { setQuestions(list); setLoading(false); });
  }, []);

  // Count down every second while a question is open.
  useEffect(() => {
    if (loading || saving || questions.length === 0 || answered) return;
    const t = setInterval(() => setSecondsLeft((s) => s - 1), 1000);
    return () => clearInterval(t);
  }, [loading, saving, questions.length, index, answered]);

  // Time ran out.
  useEffect(() => {
    if (!loading && questions.length > 0 && !answered && secondsLeft <= 0) {
      answers.current.push({ questionId: questions[index].id, choiceId: null, isCorrect: false, secondsUsed: SECONDS });
      setAnswered(true);
      setSelectedId(null);
      setLives((l) => l - 1);
    }
  }, [secondsLeft]);

  if (loading || saving) return <Loading />;
  if (questions.length === 0) {
    return <View style={{ flex: 1, justifyContent: 'center' }}><Text style={{ textAlign: 'center' }}>No questions yet.</Text></View>;
  }

  const q = questions[index];
  const finished = lives <= 0 || index === questions.length - 1;

  const pick = (c) => {
    if (answered) return;
    answers.current.push({ questionId: q.id, choiceId: c.id, isCorrect: c.isCorrect, secondsUsed: SECONDS - secondsLeft });
    setSelectedId(c.id);
    setAnswered(true);
    if (c.isCorrect) setScore((s) => s + 1);
    else setLives((l) => l - 1);
  };

  const finish = async () => {
  setSaving(true);
  const total = answers.current.length;
  const status = statusFor(score, total);
  const user = Session.user;
  let saved = false;

  if (user) {
    try {
      await Promise.race([
        AppDb.saveGame({
          userId: user.id,
          topicId: topic.id,
          score,
          total,
          livesLeft: lives,
          status,
          answers: answers.current,
        }),
        new Promise((_, reject) =>
          setTimeout(() => reject(new Error('Save timed out')), 8000)
        ),
      ]);
      saved = true;
      bumpRefresh();
    } catch (e) {
      console.log('SAVE FAILED', e);
    }
  }

  setSaving(false);
  navigation.replace('Result', { topic, score, total, livesLeft: lives, status, saved });
};

  const next = () => {
    if (finished) {
      finish();
    } else {
      setIndex(index + 1);
      setSelectedId(null);
      setAnswered(false);
      setSecondsLeft(SECONDS);
    }
  };

  const low = secondsLeft <= 5 && !answered;
  const secs = String(Math.min(Math.max(secondsLeft, 0), 99)).padStart(2, '0');
  const progress = (index + (answered ? 1 : 0)) / questions.length;
  const compact = box.h > 0 && box.h < 600; // small screen: tighter spacing

  return (
    <PageBox maxWidth={900}>
      <View style={{ flex: 1 }} onLayout={(e) => setBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
        {/* header */}
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          {[0, 1, 2].map((i) => (
            <Icon key={i} name={i < lives ? 'favorite' : 'favorite-border'} color={C.error} size={22} />
          ))}
          <View style={{ flex: 1 }} />
          <Text>Question {index + 1} of {questions.length}</Text>
          <View style={{ flex: 1 }} />
          <Icon name="mc:timer-outline" size={20} color={low ? C.error : C.onSurface} />
          <View style={{ width: 4 }} />
          <Text style={{ fontWeight: '700', color: low ? C.error : C.onSurface }}>0:{secs}</Text>
        </View>
        <View style={{ height: 10 }} />
        <ProgressBar value={progress} />
        <View style={{ height: compact ? 10 : 16 }} />

        {/* picture on top (takes the leftover space) */}
        <Scenario q={q} topic={topic} compact={compact} />
        <View style={{ height: compact ? 8 : 14 }} />
        {/* 4 choices below */}
        <View>
          {q.choices.map((c) => (
            <Option key={c.id} c={c} answered={answered} selectedId={selectedId} onPick={pick} compact={compact} />
          ))}
          {answered ? <Feedback q={q} selectedId={selectedId} finished={finished} onNext={next} compact={compact} /> : null}
        </View>
      </View>
    </PageBox>
  );
}

// The picture is the flexible part: it takes the space that is left and
// shrinks (or hides) when the answers need more room. No scrolling needed.
function Scenario({ q, topic, compact }) {
  const [artH, setArtH] = useState(0);
  const h = Math.min(Math.max(artH, 0), 300);
  return (
    <View style={{ flex: 1, marginRight: 3, marginBottom: 3 }}>
      <View style={{ position: 'absolute', left: 3, top: 3, right: -3, bottom: -3, backgroundColor: kInk, borderRadius: 8 }} />
      <View style={{ flex: 1, padding: compact ? 14 : 20, backgroundColor: C.primaryContainer, borderWidth: 2, borderColor: kInk, borderRadius: 8 }}>
        <View style={{ flex: 1, overflow: 'hidden' }} onLayout={(e) => setArtH(e.nativeEvent.layout.height)}>
          {h >= 70 ? (
            <View style={{ borderRadius: 6, overflow: 'hidden' }}>
              <SceneArt scene={testSceneFor(topic.name)} topic={topic.name} height={h} />
            </View>
          ) : null}
        </View>
        <Text style={{ marginTop: compact ? 8 : 12, fontSize: 12, fontWeight: '800', color: kInk }}>{topic.name.toUpperCase()}</Text>
        <Text style={{ marginTop: 6, fontSize: compact ? 16 : 18, fontWeight: '700', lineHeight: compact ? 21 : 23.4, color: kInk }}>{q.scenario}</Text>
      </View>
    </View>
  );
}

function Option({ c, answered, selectedId, onPick, compact }) {
  let bg = 'transparent', border = C.outlineVariant, icon = null, filled = false;
  if (answered) {
    if (c.isCorrect) { bg = '#E8F5E9'; border = '#4CAF50'; icon = 'check-circle'; filled = true; }
    else if (c.id === selectedId) { bg = '#FFEBEE'; border = '#F44336'; icon = 'cancel'; filled = true; }
  }
  return (
    <Pressable
      onPress={() => onPick(c)}
      disabled={answered}
      style={{
        flexDirection: 'row', alignItems: 'center', padding: compact ? 10 : 14, marginBottom: compact ? 8 : 10,
        borderRadius: 12, borderWidth: 1.5, borderColor: border, backgroundColor: bg,
      }}
    >
      <Text style={{ flex: 1, fontSize: 15, color: filled ? kInk : C.onSurface }}>{c.text}</Text>
      {icon ? <Icon name={icon} color={border} /> : null}
    </Pressable>
  );
}

function Feedback({ q, selectedId, finished, onNext, compact }) {
  let title, color;
  if (selectedId === null) { title = "Time's up"; color = C.error; }
  else if (q.choices.find((c) => c.id === selectedId).isCorrect) { title = 'Correct'; color = '#2E7D32'; }
  else { title = 'Not quite'; color = C.error; }
  return (
    <View style={{ padding: compact ? 12 : 16, borderRadius: 12, backgroundColor: C.primaryContainer + '66' }}>
      <Text style={[TS.titleMedium, { color, fontWeight: '700' }]}>{title}</Text>
      <Text style={{ marginTop: 4, fontSize: compact ? 13 : 14, lineHeight: compact ? 17.5 : 19 }}>{q.explanation}</Text>
      <View style={{ marginTop: compact ? 6 : 12, alignItems: 'flex-end' }}>
        <Btn title={finished ? 'See result' : 'Next question'} onPress={onNext} />
      </View>
    </View>
  );
}

export function ResultScreen({ route, navigation }) {
  const { topic, score, total, livesLeft, status, saved } = route.params;
  return (
    <ScrollView
      style={{ backgroundColor: C.surface }}
      contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', alignItems: 'center', padding: 24 }}
    >
      <View style={{ width: '100%', maxWidth: 380 }}>
        <View style={{ alignItems: 'center' }}><Icon name={iconFor(topic.name.toLowerCase())} size={40} color={C.primary} /></View>
        <View style={{ height: 8 }} />
        <Text style={[TS.titleMedium, { textAlign: 'center' }]}>{livesLeft <= 0 ? 'Out of lives' : 'Test complete'}</Text>
        <View style={{ height: 8 }} />
        <Text style={[TS.displayMedium, { textAlign: 'center', fontWeight: '700' }]}>{score}/{total}</Text>
        <View style={{ height: 8 }} />
        <View style={{ alignItems: 'center' }}><StatusChip status={status} /></View>
        <View style={{ height: 12 }} />
        <Text style={[TS.bodySmall, { textAlign: 'center' }]}>
          {saved ? 'Saved to My scores.' : 'Guest mode: this score is not saved.'}
        </Text>
        <View style={{ height: 28 }} />
        <Btn title="Play again" height={48} onPress={() => navigation.replace('Test', { topic })} />
        <View style={{ height: 8 }} />
        <Btn title="Review the lesson" variant="outlined" height={48} onPress={() => navigation.replace('Learn', { topic })} />
        <View style={{ height: 8 }} />
        <Btn title="Back to home" variant="text" onPress={() => navigation.popToTop()} />
      </View>
    </ScrollView>
  );
}