import React, { useEffect, useState } from 'react';
import { ScrollView, View, Text, Alert } from 'react-native';
import { Screen, PageHead, Card, Label, Field, Button, EmptyState, GradeMark } from '../components';
import { Store, heuristicMark, smartMark } from '../store';
import { colors } from '../theme';

export default function AutoMarkScreen() {
  const [title, setTitle] = useState('');
  const [modelAnswer, setModelAnswer] = useState('');
  const [keywords, setKeywords] = useState('');
  const [maxScore, setMaxScore] = useState('10');
  const [studentName, setStudentName] = useState('');
  const [studentAnswer, setStudentAnswer] = useState('');
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [grades, setGrades] = useState(Store.get().grades);

  useEffect(() => {
    const unsub = Store.subscribe((d) => setGrades(d.grades));
    return unsub;
  }, []);

  async function mark() {
    if (!studentAnswer.trim()) { Alert.alert('Missing answer', "Add the student's answer first."); return; }
    setBusy(true);
    const payload = {
      title: title || 'Untitled assignment',
      modelAnswer, keywords,
      maxScore: parseInt(maxScore) || 10,
      studentName: studentName || 'Unnamed',
      studentAnswer,
    };
    let res;
    try {
      res = Store.get().smartMode && Store.get().apiKey ? await smartMark(payload) : heuristicMark(payload);
    } catch (e) {
      res = heuristicMark(payload);
    }
    setResult(res);
    await Store.addGrade({ studentName: payload.studentName, title: payload.title, score: res.score, maxScore: res.maxScore, pct: res.pct, feedback: res.feedback });
    setBusy(false);
  }

  return (
    <Screen>
      <ScrollView keyboardShouldPersistTaps="handled">
        <PageHead eyebrow="Auto-Mark" title="Mark an assignment" subtitle="Score and feedback in one tap." />
        <Card>
          <Label>Assignment title</Label>
          <Field value={title} onChangeText={setTitle} placeholder="e.g. Photosynthesis short-answer" />
          <Label>Model answer or rubric</Label>
          <Field value={modelAnswer} onChangeText={setModelAnswer} placeholder="Ideal answer" multiline style={{ minHeight: 70 }} />
          <Label>Key concepts (comma-separated)</Label>
          <Field value={keywords} onChangeText={setKeywords} placeholder="chlorophyll, sunlight, glucose" />
          <Label>Max score</Label>
          <Field value={maxScore} onChangeText={setMaxScore} keyboardType="numeric" />
          <Label>Student name</Label>
          <Field value={studentName} onChangeText={setStudentName} placeholder="e.g. Amina K." />
          <Label>Student's answer</Label>
          <Field value={studentAnswer} onChangeText={setStudentAnswer} placeholder="Paste answer" multiline style={{ minHeight: 90 }} />
          <Button title={busy ? 'Marking…' : 'Mark answer'} onPress={mark} disabled={busy} />
        </Card>

        {result && (
          <Card>
            <Text style={{ fontWeight: '700', fontSize: 16, marginBottom: 10 }}>Result</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
              <GradeMark pct={result.pct} />
              <View>
                <Text style={{ fontWeight: '700', fontSize: 16 }}>{result.score} / {result.maxScore}</Text>
                <Text style={{ color: colors.inkSoft }}>{studentName || 'Unnamed'}</Text>
              </View>
            </View>
            <Text style={{ marginTop: 12, lineHeight: 20 }}>{result.feedback}</Text>
          </Card>
        )}

        <Card>
          <Text style={{ fontWeight: '700', fontSize: 16, marginBottom: 4 }}>History</Text>
          {grades.length === 0 ? (
            <EmptyState text="No history yet." />
          ) : (
            grades.map((g) => (
              <View key={g.id} style={{ paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.paperLine }}>
                <Text style={{ fontWeight: '600' }}>{g.studentName} · {g.title}</Text>
                <Text style={{ color: colors.inkSoft, fontSize: 12 }}>{g.score}/{g.maxScore} ({g.pct}%)</Text>
              </View>
            ))
          )}
        </Card>
      </ScrollView>
    </Screen>
  );
}
