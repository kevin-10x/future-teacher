import React, { useEffect, useState } from 'react';
import { ScrollView, View, Text } from 'react-native';
import { Screen, PageHead, Card, EmptyState } from '../components';
import { Store } from '../store';
import { colors } from '../theme';

export default function DashboardScreen({ navigation }) {
  const [data, setData] = useState(Store.get());

  useEffect(() => {
    const unsub = Store.subscribe(setData);
    Store.load();
    return unsub;
  }, []);

  const classAvg = data.grades.length
    ? Math.round(data.grades.reduce((a, x) => a + x.pct, 0) / data.grades.length)
    : null;

  return (
    <Screen>
      <ScrollView>
        <PageHead eyebrow="Overview" title="Good to see you 👋" subtitle="Mark, plan, and understand your class — all in one app." />

        <View style={{ flexDirection: 'row', marginHorizontal: 20, marginBottom: 16, gap: 10 }}>
          {[
            { num: data.grades.length, lbl: 'Marked' },
            { num: classAvg !== null ? classAvg + '%' : '—', lbl: 'Class avg' },
            { num: data.exams.length, lbl: 'Exams' },
          ].map((s, i) => (
            <View key={i} style={{ flex: 1, borderWidth: 1, borderColor: colors.paperLine, borderRadius: 10, padding: 12, backgroundColor: colors.paper }}>
              <Text style={{ fontSize: 20, fontWeight: '700' }}>{s.num}</Text>
              <Text style={{ fontSize: 11, color: colors.inkSoft, textTransform: 'uppercase' }}>{s.lbl}</Text>
            </View>
          ))}
        </View>

        <Card>
          <Text style={{ fontWeight: '700', fontSize: 16, marginBottom: 4 }}>Recently marked</Text>
          {data.grades.length === 0 ? (
            <EmptyState icon="🗂️" text="No assignments marked yet." />
          ) : (
            data.grades.slice(0, 5).map((g) => (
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
