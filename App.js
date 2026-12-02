import React, { useEffect, useState } from 'react';
import { View, ActivityIndicator } from 'react-native';
import { NavigationContainer, DefaultTheme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { AppDb } from './db';
import { C, Text, navRef, formatDate } from './ui';
import { WelcomeScreen, LoginScreen, SignUpScreen } from './auth';
import { MainShell, TopicScreen, ScoreDetailScreen, LearnScreen, TestScreen } from './shell';
import { ResultScreen } from './test';




// Same page color as the Flutter theme (ColorScheme.fromSeed 0xFFC62828).
const theme = {
  ...DefaultTheme,
  colors: { ...DefaultTheme.colors, primary: C.primary, background: C.surface, card: C.surface, text: C.onSurface, border: C.outlineVariant },
};

// Material AppBar look: surface color, left title, 22px, no shadow.
const appBar = {
  headerStyle: { backgroundColor: C.surface },
  headerTintColor: C.onSurface,
  headerTitleStyle: { fontSize: 22, fontWeight: '400', color: C.onSurface },
  headerTitleAlign: 'left',
  headerShadowVisible: false,
  contentStyle: { backgroundColor: C.surface },
};

const Stack = createNativeStackNavigator();

export default function App() {
  const [ready, setReady] = useState(false);
  const [error, setError] = useState(null);
  
  
  useEffect(() => {
    AppDb.open().then(() => setReady(true)).catch((e) => setError(String(e)));
  }, []);

  if (error) return <View style={{ flex: 1, justifyContent: 'center', padding: 24 }}><Text>Database error: {error}</Text></View>;
  if (!ready) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: C.surface }}>
        <ActivityIndicator size="large" color={C.primary} />
      </View>
    );
  }

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <NavigationContainer ref={navRef} theme={theme}>
        <Stack.Navigator initialRouteName="Welcome" screenOptions={appBar}>
          <Stack.Screen name="Welcome" component={WelcomeScreen} options={{ headerShown: false }} />
          <Stack.Screen name="Login" component={LoginScreen} options={{ headerShown: false }} />
          <Stack.Screen name="SignUp" component={SignUpScreen} options={{ headerShown: false }} />
          <Stack.Screen name="Main" component={MainShell} options={{ headerShown: false }} />
          <Stack.Screen name="Topic" component={TopicScreen} options={({ route }) => ({ title: route.params.topic.name })} />
          <Stack.Screen name="Learn" component={LearnScreen} options={({ route }) => ({ title: 'Learn with images: ' + route.params.topic.name })} />
          <Stack.Screen name="Test" component={TestScreen} options={({ route }) => ({ title: 'Test: ' + route.params.topic.name })} />
          <Stack.Screen name="Result" component={ResultScreen} options={{ headerShown: false, gestureEnabled: false }} />
          <Stack.Screen
            name="ScoreDetail"
            component={ScoreDetailScreen}
            options={({ route }) => ({ title: `${route.params.row.topic}, ${formatDate(route.params.row.playedAt)}` })}
          />
        </Stack.Navigator>
      </NavigationContainer>
    </SafeAreaProvider>
  );
}