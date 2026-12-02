import React, { useEffect, useRef, useState } from 'react';
import { View, Text as RNText, ScrollView, Pressable, Animated, Easing, Platform } from 'react-native';
import { AppDb } from './db';
import { SceneArt, FaceAvatar, actionFor } from './art';
import { C, kInk, Text, Icon, Btn, PageBox } from './ui';

/** Progress bar that slides to its new value. */
function AnimatedProgress({ value }) {
  const v = useRef(new Animated.Value(value)).current;
  useEffect(() => {
    Animated.timing(v, { toValue: value, duration: 350, easing: Easing.out(Easing.quad), useNativeDriver: false }).start();
  }, [value]);
  return (
    <View style={{ height: 6, borderRadius: 4, backgroundColor: C.secondaryContainer, overflow: 'hidden' }}>
      <Animated.View
        style={{ height: 6, backgroundColor: C.primary, width: v.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }}
      />
    </View>
  );
}

/** Slides and fades in each time the slide changes (the parent gives it a new key). */
function SlideIn({ forward, children }) {
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(a, { toValue: 1, duration: 280, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, []);
  return (
    <Animated.View
      style={{
        opacity: a,
        transform: [{ translateX: a.interpolate({ inputRange: [0, 1], outputRange: [forward ? 30 : -30, 0] }) }],
      }}
    >
      {children}
    </Animated.View>
  );
}

/** Pops the child in with a little bounce. */
function Pop({ children }) {
  const s = useRef(new Animated.Value(0.5)).current;
  useEffect(() => {
    Animated.spring(s, { toValue: 1, friction: 4, tension: 120, useNativeDriver: true }).start();
  }, []);
  return <Animated.View style={{ transform: [{ scale: s }] }}>{children}</Animated.View>;
}

/** Types the text out letter by letter. The not-yet-typed part stays invisible,
 *  so the box does not change size while typing. */
function Typewriter({ text, style, prefix }) {
  const ms = Math.min(1800, Math.max(300, text.length * 20));
  const [n, setN] = useState(0);
  useEffect(() => {
    setN(0);
    const start = Date.now();
    const t = setInterval(() => {
      const p = Math.min(1, (Date.now() - start) / ms);
      setN(Math.round(p * text.length));
      if (p >= 1) clearInterval(t);
    }, 40);
    return () => clearInterval(t);
  }, [text]);
  return (
    <Text style={style}>
      {prefix}
      <RNText>{text.slice(0, n)}</RNText>
      <RNText style={{ color: 'transparent' }}>{text.slice(n)}</RNText>
    </Text>
  );
}

/** Scene-based lesson: one moment at a time. Use Next / Previous (or the
 *  arrow keys) to play the story forward or step back. */
export default function LearnScreen({ route, navigation }) {
  const { topic } = route.params;
  const topicId = topic && topic.id;

  const [steps, setSteps] = useState([]);
  const [index, setIndex] = useState(0);
  const [forward, setForward] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Load the lesson. Depends on the id number only, and always ends loading.
  useEffect(() => {
    let alive = true;
    console.log('LEARN: start, topic.id =', topicId);

    const timeout = new Promise((_, reject) =>
      setTimeout(() => reject(new Error('Loading timed out. Please go back and try again.')), 30000)
    );

    Promise.race([AppDb.lessonSteps(topicId), timeout])
      .then((list) => {
        console.log('LEARN: got steps =', list && list.length);
        if (!alive) return;
        setSteps(list || []);
        setIndex(0);
      })
      .catch((e) => {
        console.log('LEARN: error', e);
        if (alive) setError(String(e && e.message ? e.message : e));
      })
      .finally(() => {
        if (alive) setLoading(false);
      });

    return () => {
      alive = false;
      console.log('LEARN: cleanup');
    };
  }, [topicId]);

  const atEnd = steps.length === 0 || index >= steps.length - 1;
  const next = () => { if (!atEnd) { setForward(true); setIndex((i) => i + 1); } };
  const prev = () => { if (index > 0) { setForward(false); setIndex((i) => i - 1); } };
  const replay = () => { setForward(false); setIndex(0); };

  // Arrow keys and space (web / desktop).
  const keyRef = useRef({});
  keyRef.current = { next, prev };
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const onKey = (e) => {
      if (e.key === 'ArrowRight' || e.key === ' ') { e.preventDefault(); keyRef.current.next(); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); keyRef.current.prev(); }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  if (error) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', padding: 24 }}>
        <Text style={{ textAlign: 'center' }}>ERROR: {error}</Text>
      </View>
    );
  }
  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center' }}>
        <Text style={{ textAlign: 'center' }}>Loading...</Text>
      </View>
    );
  }
  if (steps.length === 0) {
    return (
      <View style={{ flex: 1, justifyContent: 'center' }}>
        <Text style={{ textAlign: 'center' }}>No lesson yet for this topic.</Text>
      </View>
    );
  }

  // The backdrop stays on the most recent "scene" step until a new one starts.
  let backdrop = null;
  for (let i = index; i >= 0; i--) if (steps[i].kind === 'scene') { backdrop = steps[i].icon; break; }
  if (!backdrop) backdrop = (steps.find((s) => s.kind === 'scene') || steps[0]).icon;

  const step = steps[index];
  const speaker = step.kind === 'scene' || step.kind === 'tip' ? '' : step.speaker;
  const speakMs = speaker === '' ? 0 : Math.min(1800, Math.max(300, step.message.length * 20));
  const action = actionFor(topic.name, step.kind, step.speaker, step.message);

  return (
    <PageBox maxWidth={640}>
      <AnimatedProgress value={(index + 1) / steps.length} />
      <View style={{ height: 14 }} />
      {/* The stage: backdrop art on top, dialogue below. */}
      <View style={{ flex: 1, marginRight: 4, marginBottom: 4 }}>
        <View style={{ position: 'absolute', left: 4, top: 4, right: -4, bottom: -4, backgroundColor: kInk, borderRadius: 8 }} />
        <View style={{ flex: 1, backgroundColor: C.surface, borderWidth: 3, borderColor: kInk, borderRadius: 8, overflow: 'hidden' }}>
          <SceneArt
            key={backdrop}
            scene={backdrop}
            topic={topic.name}
            height={200}
            beat={index}
            speaker={speaker}
            speakMs={speakMs}
            action={action}
          />
          <View style={{ height: 3, backgroundColor: kInk }} />
          <Pressable style={{ flex: 1 }} onPress={next}>
            <ScrollView contentContainerStyle={{ padding: 16 }}>
              <SlideIn key={index} forward={forward}>
                <StepView step={step} />
              </SlideIn>
            </ScrollView>
          </Pressable>
        </View>
      </View>
      <View style={{ height: 14 }} />
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Btn title="Previous" icon="arrow-back" variant="outlined" height={48} disabled={index === 0} onPress={prev} style={{ flex: 1 }} />
        <Text style={{ fontWeight: '700', paddingHorizontal: 12 }}>{index + 1} / {steps.length}</Text>
        {atEnd ? (
          <Btn title="Take the test" icon="quiz" height={48} onPress={() => navigation.navigate('Test', { topic })} style={{ flex: 1 }} />
        ) : (
          <Btn title="Next" iconRight="arrow-forward" height={48} onPress={next} style={{ flex: 1 }} />
        )}
      </View>
      {atEnd ? <Btn title="Replay from the start" icon="replay" variant="text" onPress={replay} /> : null}
    </PageBox>
  );
}

function StepView({ step }) {
  if (step.kind === 'scene') {
    // Narration caption for a new scene.
    return (
      <View style={{ padding: 14, backgroundColor: '#fff', borderWidth: 2, borderColor: kInk, borderRadius: 6 }}>
        <Typewriter
          text={step.message.toUpperCase()}
          style={{ fontWeight: '900', fontSize: 15, letterSpacing: 0.5, color: kInk }}
        />
      </View>
    );
  }
  if (step.kind === 'tip') {
    // Yellow "remember this" box.
    return (
      <View style={{ flexDirection: 'row', padding: 14, backgroundColor: '#FFF3B0', borderWidth: 2, borderColor: kInk, borderRadius: 6 }}>
        <Pop><Icon name="lightbulb" color={kInk} /></Pop>
        <View style={{ width: 10 }} />
        <View style={{ flex: 1 }}>
          <Typewriter
            text={step.message}
            style={{ color: kInk, fontSize: 15, lineHeight: 20, fontWeight: '600' }}
            prefix={<RNText style={{ fontWeight: '900' }}>REMEMBER  </RNText>}
          />
        </View>
      </View>
    );
  }
  // Dialogue: avatar and speaker name, then the line they say.
  const mine = step.speaker === 'You';
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
      <Pop><FaceAvatar speaker={step.speaker} icon={step.icon} size={56} /></Pop>
      <View style={{ width: 12 }} />
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 13, fontWeight: '800' }}>{step.speaker}</Text>
        <View
          style={{
            marginTop: 4, paddingHorizontal: 14, paddingVertical: 12, borderWidth: 2, borderColor: kInk,
            backgroundColor: mine ? C.primaryContainer : '#fff',
            borderTopLeftRadius: 2, borderTopRightRadius: 16, borderBottomLeftRadius: 16, borderBottomRightRadius: 16,
          }}
        >
          <Typewriter text={step.message} style={{ color: kInk, fontSize: 16, lineHeight: 22, fontWeight: '600' }} />
        </View>
      </View>
    </View>
  );
}