import React, { useEffect } from 'react';
import { Text } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { StatusBar } from 'expo-status-bar';

import DashboardScreen from './src/screens/DashboardScreen';
import AutoMarkScreen from './src/screens/AutoMarkScreen';
import ExamScreen from './src/screens/ExamScreen';
import LessonScreen from './src/screens/LessonScreen';
import PlagiarismScreen from './src/screens/PlagiarismScreen';
import ExplainScreen from './src/screens/ExplainScreen';
import ProgressScreen from './src/screens/ProgressScreen';
import SettingsScreen from './src/screens/SettingsScreen';
import { Store } from './src/store';
import { colors } from './src/theme';

const Tab = createBottomTabNavigator();

const ICONS = {
  Dashboard: '🏠', 'Auto-Mark': '✅', Exams: '📝', Lessons: '📚',
  Plagiarism: '🔍', Explain: '💡', Progress: '📊', Settings: '⚙️',
};

export default function App() {
  useEffect(() => { Store.load(); }, []);

  return (
    <NavigationContainer>
      <StatusBar style="light" />
      <Tab.Navigator
        screenOptions={({ route }) => ({
          headerShown: false,
          tabBarActiveTintColor: colors.amber,
          tabBarInactiveTintColor: 'rgba(242,238,225,0.6)',
          tabBarStyle: { backgroundColor: colors.chalkboard, borderTopWidth: 0, height: 62, paddingBottom: 8, paddingTop: 6 },
          tabBarLabelStyle: { fontSize: 10, fontWeight: '600' },
          tabBarIcon: () => <Text style={{ fontSize: 18 }}>{ICONS[route.name]}</Text>,
        })}
      >
        <Tab.Screen name="Dashboard" component={DashboardScreen} />
        <Tab.Screen name="Auto-Mark" component={AutoMarkScreen} />
        <Tab.Screen name="Exams" component={ExamScreen} />
        <Tab.Screen name="Lessons" component={LessonScreen} />
        <Tab.Screen name="Plagiarism" component={PlagiarismScreen} />
        <Tab.Screen name="Explain" component={ExplainScreen} />
        <Tab.Screen name="Progress" component={ProgressScreen} />
        <Tab.Screen name="Settings" component={SettingsScreen} />
      </Tab.Navigator>
    </NavigationContainer>
  );
}
