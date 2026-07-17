import React, { useState } from 'react';
import { ScrollView, Text } from 'react-native';
import { Screen, PageHead, Card, Label, Field, Button } from '../components';
import { Store, heuristicLessonPlan, smartLessonPlan } from '../store';

export default function LessonScreen() {
  const [subject, setSubject] = useState('');
  const [topic, setTopic] = useState('');
  const [gradeLevel, setGradeLevel] = useState('');
  const [duration, setDuration] = useState('45');
  const [objectives, setObjectives] = useState('');
  const [busy, setBusy] = useState(false);
  const [content, setContent] = useState('');

  async function generate() {
    setBusy(true);
    const params = { subject: subject || 'General', topic: topic || "today's topic", gradeLevel: gradeLevel || 'mixed grade', duration, objectives };
    let text;
    try {
      text = Store.get().smartMode && Store.get().apiKey ? await smartLessonPlan(params) : heuristicLessonPlan(params);
    } catch (e) {
      text = heuristicLessonPlan(params);
    }
    setContent(text);
    await Store.addLesson({ title: `${params.subject} — ${params.topic}`, subject: params.subject, topic: params.topic, gradeLevel: params.gradeLevel, duration, content: text });
    setBusy(false);
  }

  return (
    <Screen>
      <ScrollView keyboardShouldPersistTaps="handled">
        <PageHead eyebrow="Lesson Plans" title="Create a lesson plan" subtitle="A structured, timed plan you can adjust." />
        <Card>
          <Label>Subject</Label>
          <Field value={subject} onChangeText={setSubject} placeholder="e.g. Mathematics" />
          <Label>Topic</Label>
          <Field value={topic} onChangeText={setTopic} placeholder="e.g. Adding fractions" />
          <Label>Grade level</Label>
          <Field value={gradeLevel} onChangeText={setGradeLevel} placeholder="e.g. Grade 5" />
          <Label>Duration (minutes)</Label>
          <Field value={duration} onChangeText={setDuration} keyboardType="numeric" />
          <Label>Objectives (optional, comma-separated)</Label>
          <Field value={objectives} onChangeText={setObjectives} multiline style={{ minHeight: 60 }} />
          <Button title={busy ? 'Building…' : 'Generate lesson plan'} onPress={generate} disabled={busy} />
        </Card>

        {content ? (
          <Card>
            <Text style={{ lineHeight: 20 }}>{content}</Text>
          </Card>
        ) : null}
      </ScrollView>
    </Screen>
  );
}
