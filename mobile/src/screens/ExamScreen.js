import React, { useState } from 'react';
import { ScrollView, View, Text } from 'react-native';
import { Screen, PageHead, Card, Label, Field, Button, Tag } from '../components';
import { Store, heuristicExam, smartExam } from '../store';
import { colors } from '../theme';

export default function ExamScreen() {
  const [subject, setSubject] = useState('');
  const [topic, setTopic] = useState('');
  const [difficulty, setDifficulty] = useState('Medium');
  const [mcq, setMcq] = useState('3');
  const [short, setShort] = useState('2');
  const [tf, setTf] = useState('2');
  const [essay, setEssay] = useState('1');
  const [busy, setBusy] = useState(false);
  const [questions, setQuestions] = useState(null);

  async function generate() {
    setBusy(true);
    const counts = { mcq: parseInt(mcq) || 0, short: parseInt(short) || 0, truefalse: parseInt(tf) || 0, essay: parseInt(essay) || 0 };
    const params = { subject: subject || 'General', topic: topic || 'the topic', difficulty, counts };
    let qs;
    try {
      qs = Store.get().smartMode && Store.get().apiKey ? await smartExam(params) : heuristicExam(params);
    } catch (e) {
      qs = heuristicExam(params);
    }
    setQuestions(qs);
    await Store.addExam({ title: `${params.subject} — ${params.topic}`, subject: params.subject, topic: params.topic, difficulty, questions: qs });
    setBusy(false);
  }

  return (
    <Screen>
      <ScrollView keyboardShouldPersistTaps="handled">
        <PageHead eyebrow="Exam Generator" title="Build an exam" subtitle="Pick a mix of question types." />
        <Card>
          <Label>Subject</Label>
          <Field value={subject} onChangeText={setSubject} placeholder="e.g. Biology" />
          <Label>Topic</Label>
          <Field value={topic} onChangeText={setTopic} placeholder="e.g. Photosynthesis" />
          <Label>Difficulty</Label>
          <Field value={difficulty} onChangeText={setDifficulty} placeholder="Easy / Medium / Hard" />
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 8 }}>
            <View style={{ flex: 1 }}><Label>MCQ</Label><Field value={mcq} onChangeText={setMcq} keyboardType="numeric" /></View>
            <View style={{ flex: 1 }}><Label>Short</Label><Field value={short} onChangeText={setShort} keyboardType="numeric" /></View>
          </View>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1 }}><Label>True/False</Label><Field value={tf} onChangeText={setTf} keyboardType="numeric" /></View>
            <View style={{ flex: 1 }}><Label>Essay</Label><Field value={essay} onChangeText={setEssay} keyboardType="numeric" /></View>
          </View>
          <Button title={busy ? 'Generating…' : 'Generate exam'} onPress={generate} disabled={busy} />
        </Card>

        {questions && (
          <Card>
            <Text style={{ fontWeight: '700', fontSize: 16, marginBottom: 8 }}>Exam preview</Text>
            {questions.map((q, i) => (
              <View key={i} style={{ paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.paperLine }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                  <Text style={{ fontWeight: '700', color: colors.redPen }}>{q.n}.</Text>
                  <Tag tone="amber">{q.type}</Tag>
                </View>
                <Text>{q.text}</Text>
                {q.options && q.options.map((o, idx) => (
                  <Text key={idx} style={{ paddingLeft: 14, color: colors.inkSoft }}>{String.fromCharCode(65 + idx)}) {o}</Text>
                ))}
              </View>
            ))}
          </Card>
        )}
      </ScrollView>
    </Screen>
  );
}
