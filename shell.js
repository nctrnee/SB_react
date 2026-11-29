import React, { useEffect, useState } from 'react';
import { View, ScrollView, Pressable, useWindowDimensions } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppDb, useSession, setUser } from './db';
import { SceneArt, testSceneFor } from './art';
import {
  C, kInk, TS, Text, Icon, iconFor, PageBox, ComicFrame, OutlinedCard, CircleIcon, StatusChip, StatCard, Btn,
  GuestNote, formatDate, openWelcome,
} from './ui';
import LearnScreen from './learn';
import TestScreen from './test';

export { LearnScreen, TestScreen };

// ---------------------------------------------------------------------------
// Shell: bottom bar on mobile, side rail on PC
// ---------------------------------------------------------------------------
const TABS = [
  { label: 'Home', icon: 'mc:home-outline', selIcon: 'home' },
  { label: 'My scores', icon: 'mc:chart-bar', selIcon: 'bar-chart' },
  { label: 'Profile', icon: 'person-outline', selIcon: 'person' },
  { label: 'Info', icon: 'info-outline', selIcon: 'info' },
];

/** One destination of the NavigationRail / NavigationBar. */
function NavItem({ tab, selected, onPress, rail }) {
  return (
    <Pressable onPress={onPress} style={{ alignItems: 'center', justifyContent: 'center', flex: rail ? undefined : 1, paddingVertical: rail ? 6 : 0, width: rail ? 80 : undefined }}>
      <View style={{ width: 64, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: selected ? C.secondaryContainer : 'transparent' }}>
        <Icon name={selected ? tab.selIcon : tab.icon} size={24} color={selected ? C.onSecondaryContainer : C.onSurfaceVariant} />
      </View>
      <Text style={{ fontSize: 12, marginTop: 4, fontWeight: selected ? '700' : '500', color: selected ? C.onSurface : C.onSurfaceVariant }}>{tab.label}</Text>
    </Pressable>
  );
}

export function MainShell() {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [index, setIndex] = useState(0);
  const page = index === 0 ? <HomeTab /> : index === 1 ? <ScoresTab /> : index === 2 ? <ProfileTab /> : <InfoTab />;

  if (width >= 800) {
    return (
      <View style={{ flex: 1, flexDirection: 'row', backgroundColor: C.surface }}>
        <View style={{ width: 80, paddingTop: 12, alignItems: 'center', backgroundColor: C.surface }}>
          <View style={{ paddingVertical: 12 }}><Icon name="monitor-heart" color={C.primary} /></View>
          {TABS.map((t, i) => <NavItem key={t.label} tab={t} rail selected={i === index} onPress={() => setIndex(i)} />)}
        </View>
        <View style={{ width: 1, backgroundColor: C.outlineVariant }} />
        <View style={{ flex: 1 }}>{page}</View>
      </View>
    );
  }
  return (
    <View style={{ flex: 1, backgroundColor: C.surface }}>
      <View style={{ flex: 1, paddingTop: insets.top }}>{page}</View>
      <View style={{ flexDirection: 'row', height: 80 + insets.bottom, paddingBottom: insets.bottom, backgroundColor: C.surfaceContainer }}>
        {TABS.map((t, i) => <NavItem key={t.label} tab={t} selected={i === index} onPress={() => setIndex(i)} />)}
      </View>
    </View>
  );
}

// ---------------------------------------------------------------------------
// Home: choose a topic
// ---------------------------------------------------------------------------
function StatsRow({ userId }) {
  const session = useSession();
  const [s, setS] = useState(null);
  useEffect(() => { AppDb.statsFor(userId).then(setS); }, [userId, session.refresh]);
  return (
    <View style={{ flexDirection: 'row' }}>
      <StatCard label="Games played" value={s ? String(s.games) : '-'} />
      <View style={{ width: 12 }} />
      <StatCard label="Best score" value={s ? s.best : '-'} />
    </View>
  );
}

function Hero({ user }) {
  const [w, setW] = useState(0);
  const wide = w >= 640;
  const info = (
    <View style={{ padding: 18, flex: wide ? 1 : undefined }}>
      <Text style={[TS.headlineSmall, { fontWeight: '800' }]}>Hi, {user ? user.displayName : 'there'}</Text>
      <Text style={{ marginTop: 4 }}>Learn what to do, then test yourself.</Text>
      {user ? <View style={{ marginTop: 14 }}><StatsRow userId={user.id} /></View> : null}
    </View>
  );
  return (
    <ComicFrame>
      <View onLayout={(e) => setW(e.nativeEvent.layout.width)}>
        {wide ? (
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            {info}
            <View style={{ width: 300, borderLeftWidth: 2, borderLeftColor: kInk }}>
              <SceneArt scene="phone" topic="Stroke" height={160} />
            </View>
          </View>
        ) : (
          <View>
            <SceneArt scene="phone" topic="Stroke" height={110} />
            <View style={{ height: 2, backgroundColor: kInk }} />
            {info}
          </View>
        )}
      </View>
    </ComicFrame>
  );
}

function TopicCard({ topic }) {
  const navigation = useNavigation();
  return (
    <ComicFrame onPress={() => navigation.navigate('Topic', { topic })}>
      <SceneArt scene={testSceneFor(topic.name)} topic={topic.name} height={120} />
      <View style={{ height: 2, backgroundColor: kInk }} />
      <View style={{ padding: 14, flexDirection: 'row', alignItems: 'center' }}>
        <CircleIcon radius={20} size={24} icon={iconFor(topic.name.toLowerCase())} />
        <View style={{ width: 12 }} />
        <View style={{ flex: 1 }}>
          <Text style={[TS.titleMedium, { fontWeight: '800' }]}>{topic.name}</Text>
          <Text style={[TS.bodySmall, { marginTop: 2 }]}>{topic.description}</Text>
        </View>
        <Icon name="chevron-right" />
      </View>
    </ComicFrame>
  );
}

function HomeTab() {
  const session = useSession();
  const user = session.user;
  const [topics, setTopics] = useState([]);
  const [w, setW] = useState(0);
  useEffect(() => { AppDb.topics().then(setTopics); }, []);
  const cols = w >= 640 ? 3 : 1;
  const cw = (w - 12 * (cols - 1)) / cols;
  return (
    <PageBox maxWidth={1000}>
      <ScrollView>
        <Hero user={user} />
        <View style={{ height: 16 }} />
        {!user ? <View style={{ marginBottom: 16 }}><GuestNote /></View> : null}
        <Text style={[TS.titleMedium, { fontWeight: '800' }]}>Choose a topic</Text>
        <View style={{ height: 10 }} />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
          {w > 0 ? topics.map((t) => <View key={t.id} style={{ width: cw }}><TopicCard topic={t} /></View>) : null}
        </View>
      </ScrollView>
    </PageBox>
  );
}

// ---------------------------------------------------------------------------
// Topic page: Learn or Test
// ---------------------------------------------------------------------------
function ActionCard({ icon, title, subtitle, onPress, primary }) {
  return (
    <ComicFrame color={primary ? C.primaryContainer : C.surface} onPress={onPress} style={{ marginBottom: 16 }}>
      <View style={{ padding: 18, flexDirection: 'row', alignItems: 'center' }}>
        <Icon name={icon} size={36} color={primary ? kInk : C.primary} />
        <View style={{ width: 16 }} />
        <View style={{ flex: 1 }}>
          <Text style={[TS.titleMedium, { fontWeight: '800', color: primary ? kInk : C.onSurface }]}>{title}</Text>
          <Text style={{ marginTop: 2, color: primary ? kInk : C.onSurface }}>{subtitle}</Text>
        </View>
        <Icon name="chevron-right" color={primary ? kInk : C.onSurface} />
      </View>
    </ComicFrame>
  );
}

export function TopicScreen({ route, navigation }) {
  const { topic } = route.params;
  return (
    <PageBox maxWidth={600}>
      <ScrollView>
        <View style={{ height: 8 }} />
        <View style={{ alignItems: 'center' }}>
          <CircleIcon radius={40} size={44} icon={iconFor(topic.name.toLowerCase())} />
        </View>
        <View style={{ height: 12 }} />
        <Text style={[TS.titleMedium, { textAlign: 'center' }]}>{topic.description}</Text>
        <View style={{ height: 24 }} />
        <ActionCard primary icon="menu-book" title="Learn with images" subtitle="See what to do, step by step."
          onPress={() => navigation.navigate('Learn', { topic })} />
        <ActionCard icon="quiz" title="Test yourself"
          subtitle={`${topic.questionCount} questions, 20 seconds each, 3 lives.`}
          onPress={() => navigation.navigate('Test', { topic })} />
      </ScrollView>
    </PageBox>
  );
}

// ---------------------------------------------------------------------------
// Records
// ---------------------------------------------------------------------------
function ScoreCard({ row }) {
  const navigation = useNavigation();
  return (
    <OutlinedCard onPress={() => navigation.navigate('ScoreDetail', { row })} style={{ marginBottom: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', padding: 14 }}>
        <Icon name={iconFor(row.topic.toLowerCase())} color={C.primary} />
        <View style={{ width: 12 }} />
        <View style={{ flex: 1 }}>
          <Text style={{ fontWeight: '700' }}>{row.topic}</Text>
          <Text style={TS.bodySmall}>{formatDate(row.playedAt)}</Text>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Text style={{ fontWeight: '700', fontSize: 16 }}>{row.score}/{row.total}</Text>
          <View style={{ height: 4 }} />
          <StatusChip status={row.status} />
        </View>
      </View>
    </OutlinedCard>
  );
}

function ScoresTab() {
  const session = useSession();
  const user = session.user;
  const [rows, setRows] = useState(null);
  useEffect(() => {
    if (user) AppDb.scoresFor(user.id).then(setRows);
  }, [user, session.refresh]);
  return (
    <PageBox>
      <ScrollView>
        <Text style={[TS.headlineSmall, { fontWeight: '700' }]}>My scores</Text>
        <View style={{ height: user ? 12 : 16 }} />
        {!user ? (
          <GuestNote message="Log in to save and see your scores." />
        ) : (
          <>
            {rows && rows.length === 0 ? <Text>No games yet. Pick a topic on Home and test yourself.</Text> : null}
            {(rows || []).map((r) => <ScoreCard key={r.id} row={r} />)}
          </>
        )}
      </ScrollView>
    </PageBox>
  );
}

function AnswerTile({ index, a }) {
  const [open, setOpen] = useState(false);
  return (
    <OutlinedCard style={{ marginBottom: 8 }}>
      <Pressable onPress={() => setOpen(!open)} style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 8, minHeight: 56 }}>
        <Icon name={a.isCorrect ? 'check-circle' : 'cancel'} color={a.isCorrect ? '#4CAF50' : C.error} />
        <Text style={{ flex: 1, fontSize: 16, marginHorizontal: 16 }} numberOfLines={2}>Q{index + 1}. {a.scenario}</Text>
        <Icon name={open ? 'expand-less' : 'expand-more'} />
      </Pressable>
      {open ? (
        <View style={{ paddingHorizontal: 16, paddingBottom: 14 }}>
          <Text>Your answer: {a.picked ?? 'No answer (time ran out)'}</Text>
          <Text style={{ marginTop: 4 }}>Right answer: {a.correct}</Text>
          <Text style={{ marginTop: 4 }}>Time used: {a.seconds}s</Text>
          <Text style={{ marginTop: 8, lineHeight: 19.6 }}>{a.explanation}</Text>
        </View>
      ) : null}
    </OutlinedCard>
  );
}

export function ScoreDetailScreen({ route }) {
  const { row } = route.params;
  const [answers, setAnswers] = useState([]);
  useEffect(() => { AppDb.answersFor(row.id).then(setAnswers); }, []);
  return (
    <PageBox>
      <ScrollView>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Text style={[TS.headlineMedium, { fontWeight: '700' }]}>{row.score}/{row.total}</Text>
          <View style={{ width: 12 }} />
          <StatusChip status={row.status} />
        </View>
        <View style={{ height: 12 }} />
        {answers.map((a, i) => <AnswerTile key={i} index={i} a={a} />)}
      </ScrollView>
    </PageBox>
  );
}

// ---------------------------------------------------------------------------
// Profile
// ---------------------------------------------------------------------------
function ProfileTab() {
  const user = useSession().user;
  return (
    <PageBox maxWidth={600}>
      <ScrollView>
        <Text style={[TS.headlineSmall, { fontWeight: '700' }]}>Profile</Text>
        <View style={{ height: 16 }} />
        {!user ? (
          <GuestNote message="You are a guest. Log in to save your scores." />
        ) : (
          <>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <View style={{ width: 60, height: 60, borderRadius: 30, backgroundColor: C.primaryContainer, alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ fontSize: 24, fontWeight: '700', color: C.primary }}>
                  {user.displayName ? user.displayName[0].toUpperCase() : '?'}
                </Text>
              </View>
              <View style={{ width: 14 }} />
              <View>
                <Text style={[TS.titleLarge, { fontWeight: '700' }]}>{user.displayName}</Text>
                <Text>@{user.username}</Text>
              </View>
            </View>
            <View style={{ height: 16 }} />
            <StatsRow userId={user.id} />
            <View style={{ height: 24 }} />
            <Btn title="Log out" icon="logout" variant="outlined" color={C.error} height={48}
              onPress={() => { setUser(null); openWelcome(); }} />
          </>
        )}
      </ScrollView>
    </PageBox>
  );
}

// ---------------------------------------------------------------------------
// Info: how it works, emergency numbers, about
// ---------------------------------------------------------------------------
function InfoCard({ icon, title, children }) {
  return (
    <OutlinedCard style={{ marginBottom: 12 }}>
      <View style={{ padding: 16 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Icon name={icon} color={C.primary} />
          <View style={{ width: 10 }} />
          <Text style={[TS.titleMedium, { fontWeight: '700' }]}>{title}</Text>
        </View>
        <View style={{ height: 10 }} />
        {children}
      </View>
    </OutlinedCard>
  );
}
const Line = ({ t }) => <Text style={{ marginBottom: 6 }}>{t}</Text>;
const Num = ({ name, number }) => (
  <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 }}>
    <Text>{name}</Text>
    <Text style={{ fontWeight: '700' }}>{number}</Text>
  </View>
);

function InfoTab() {
  return (
    <PageBox maxWidth={600}>
      <ScrollView>
        <Text style={[TS.headlineSmall, { fontWeight: '700' }]}>Info</Text>
        <View style={{ height: 16 }} />
        <InfoCard icon="help-outline" title="How it works">
          <Line t="1. Pick a topic on Home." />
          <Line t="2. Learn: follow the comic and see what to do." />
          <Line t="3. Test: answer within 20 seconds. You have 3 lives." />
          <Line t="4. Your status: Needs more work, Good, or Ready to help." />
        </InfoCard>
        <InfoCard icon="mc:hospital-box-outline" title="Emergency numbers">
          <Num name="National emergency hotline" number="911" />
          <Num name="Philippine Red Cross" number="143" />
        </InfoCard>
        <InfoCard icon="info-outline" title="About">
          <Line t="SagipBuhay, version 1.0 (proof of concept)." />
          <Line t="A school project: first-aid learning and testing game." />
          <Line t="Made by: Arniel Trillo, Andrei Navarro, Daniel Mondragon" />
        </InfoCard>
      </ScrollView>
    </PageBox>
  );
}