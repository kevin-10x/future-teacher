import React, { useEffect, useState } from 'react';
import { ScrollView, Text, View, Switch, Alert } from 'react-native';
import { Screen, PageHead, Card, Label, Field, Button } from '../components';
import { Store } from '../store';
import { colors } from '../theme';

export default function SettingsScreen() {
  const [apiKey, setApiKey] = useState('');
  const [smartMode, setSmartMode] = useState(false);

  useEffect(() => {
    const d = Store.get();
    setApiKey(d.apiKey);
    setSmartMode(d.smartMode);
  }, []);

  async function save() {
    await Store.setSettings({ apiKey: apiKey.trim(), smartMode });
    Alert.alert('Saved', 'Settings saved.');
  }

  async function clearAll() {
    Alert.alert('Clear all data', 'This permanently deletes all locally stored grades, exams, and lesson plans.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Clear', style: 'destructive', onPress: async () => { await Store.clearAll(); Alert.alert('Done', 'All data cleared.'); } },
    ]);
  }

  return (
    <Screen>
      <ScrollView>
        <PageHead eyebrow="Settings" title="Settings" subtitle="Works fully offline by default. Smart Mode is optional." />
        <Card>
          <Text style={{ fontWeight: '700', fontSize: 16, marginBottom: 6 }}>Smart Mode (optional)</Text>
          <Text style={{ color: colors.inkSoft, fontSize: 13, lineHeight: 18, marginBottom: 6 }}>
            Add your own Anthropic API key for AI-generated feedback, exams, lesson plans, and explanations.
            Your key is stored only on this device and sent directly to Anthropic's API — never anywhere else.
            Without a key, every feature still works using built-in logic.
          </Text>
          <Label>Anthropic API key</Label>
          <Field value={apiKey} onChangeText={setApiKey} placeholder="sk-ant-..." secureTextEntry />
          <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 14, gap: 10 }}>
            <Switch value={smartMode} onValueChange={setSmartMode} trackColor={{ true: colors.amber }} />
            <Text>Enable Smart Mode</Text>
          </View>
          <Button title="Save settings" onPress={save} />
        </Card>
        <Card>
          <Text style={{ fontWeight: '700', fontSize: 16, marginBottom: 6 }}>Your data</Text>
          <Text style={{ color: colors.inkSoft, fontSize: 13, marginBottom: 6 }}>
            Everything lives only on this device, via local storage.
          </Text>
          <Button title="Clear all data" onPress={clearAll} variant="danger" />
        </Card>
      </ScrollView>
    </Screen>
  );
}
