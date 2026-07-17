import React, { useState } from 'react';
import { ScrollView, Text, Alert } from 'react-native';
import { Screen, PageHead, Card, Label, Field, Button } from '../components';
import { Store, heuristicExplain, smartExplain } from '../store';

export default function ExplainScreen() {
  const [term, setTerm] = useState('');
  const [grade, setGrade] = useState('');
  const [busy, setBusy] = useState(false);
  const [text, setText] = useState('');

  async function explain() {
    if (!term.trim()) { Alert.alert('Missing concept', 'Type a concept first.'); return; }
    setBusy(true);
    let out;
    try {
      out = Store.get().smartMode && Store.get().apiKey ? await smartExplain(term, grade) : heuristicExplain(term, grade);
    } catch (e) {
      out = heuristicExplain(term, grade);
    }
    setText(out);
    setBusy(false);
  }

  return (
    <Screen>
      <ScrollView keyboardShouldPersistTaps="handled">
        <PageHead eyebrow="Explain a Concept" title="Explain it simply" subtitle="Plain-language explanations, any grade level." />
        <Card>
          <Label>Concept</Label>
          <Field value={term} onChangeText={setTerm} placeholder="e.g. photosynthesis" />
          <Label>Grade level (optional)</Label>
          <Field value={grade} onChangeText={setGrade} placeholder="e.g. Grade 6" />
          <Button title={busy ? 'Thinking…' : 'Explain'} onPress={explain} disabled={busy} />
        </Card>
        {text ? (
          <Card>
            <Text style={{ fontWeight: '700', fontSize: 16, marginBottom: 8 }}>{term}</Text>
            <Text style={{ lineHeight: 20 }}>{text}</Text>
          </Card>
        ) : null}
      </ScrollView>
    </Screen>
  );
}
