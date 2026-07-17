import React, { useEffect, useState } from 'react';
import { ScrollView, View, Text } from 'react-native';
import { Screen, PageHead, Card, EmptyState, Tag, BarRow } from '../components';
import { Store, studentSummaries } from '../store';
import { colors } from '../theme';

export default function ProgressScreen() {
  const [summaries, setSummaries] = useState(studentSummaries());

  useEffect(() => {
    const unsub = Store.subscribe(() => setSummaries(studentSummaries()));
    return unsub;
  }, []);

  return (
    <Screen>
      <ScrollView>
        <PageHead eyebrow="Progress & Personalized Learning" title="Student progress" subtitle="Built automatically from Auto-Mark history." />
        {summaries.length === 0 ? (
          <Card><EmptyState icon="📊" text="Mark a few assignments first — reports build themselves." /></Card>
        ) : (
          summaries.map((s) => (
            <Card key={s.name}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                <Text style={{ fontWeight: '700', fontSize: 16 }}>{s.name}</Text>
                <Tag tone={s.avg >= 80 ? 'green' : s.avg >= 60 ? 'amber' : 'red'}>{s.avg}% avg</Tag>
              </View>
              <Text style={{ color: colors.inkSoft, fontSize: 12, marginBottom: 10 }}>
                {s.grades.length} assignment{s.grades.length > 1 ? 's' : ''} · Trend: {s.trend > 2 ? '▲ improving' : s.trend < -2 ? '▼ slipping' : '— steady'}
              </Text>
              {s.grades.map((g) => <BarRow key={g.id} label={g.title} pct={g.pct} />)}
              <Text style={{ fontWeight: '600', marginTop: 6, marginBottom: 4 }}>Suggested focus areas</Text>
              {s.weakest.map((w) => (
                <Text key={w.id} style={{ color: colors.inkSoft, fontSize: 13, marginBottom: 4 }}>
                  • {w.title} ({w.pct}%) — short re-teach + 2-3 targeted practice questions, recheck next week.
                </Text>
              ))}
            </Card>
          ))
        )}
      </ScrollView>
    </Screen>
  );
}
