import React, { useState } from 'react';
import { ScrollView, Text, Alert } from 'react-native';
import { Screen, PageHead, Card, Label, Field, Button, Tag } from '../components';
import { plagiarismCheck } from '../store';
import { colors } from '../theme';

export default function PlagiarismScreen() {
  const [a, setA] = useState('');
  const [b, setB] = useState('');
  const [result, setResult] = useState(null);

  function check() {
    if (!a.trim() || !b.trim()) { Alert.alert('Missing text', 'Paste both texts first.'); return; }
    setResult(plagiarismCheck(a, b));
  }

  const level = result ? (result.simPct >= 40 ? ['High overlap — review closely', 'red'] : result.simPct >= 15 ? ['Some overlap', 'amber'] : ['Low overlap', 'green']) : null;

  return (
    <Screen>
      <ScrollView keyboardShouldPersistTaps="handled">
        <PageHead eyebrow="Plagiarism Check" title="Compare two texts" subtitle="Shared 5-word phrase detection." />
        <Card>
          <Label>Text A</Label>
          <Field value={a} onChangeText={setA} multiline style={{ minHeight: 110 }} placeholder="Student submission" />
          <Label>Text B</Label>
          <Field value={b} onChangeText={setB} multiline style={{ minHeight: 110 }} placeholder="Suspected source" />
          <Button title="Check similarity" onPress={check} />
        </Card>

        {result && (
          <Card>
            <Text style={{ fontWeight: '700', fontSize: 18, marginBottom: 6 }}>Similarity: {result.simPct}%</Text>
            <Tag tone={level[1] === 'red' ? 'red' : level[1]}>{level[0]}</Tag>
            <Text style={{ color: colors.inkSoft, marginTop: 10, fontSize: 13 }}>
              A heuristic signal based on matching 5-word phrases — always review matches yourself.
            </Text>
          </Card>
        )}
      </ScrollView>
    </Screen>
  );
}
