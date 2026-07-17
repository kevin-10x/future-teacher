import React from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet } from 'react-native';
import { colors, radius } from './theme';

export function Screen({ children }) {
  return <View style={styles.screen}>{children}</View>;
}

export function PageHead({ eyebrow, title, subtitle }) {
  return (
    <View style={styles.pageHead}>
      {eyebrow ? <Text style={styles.eyebrow}>{eyebrow.toUpperCase()}</Text> : null}
      <Text style={styles.title}>{title}</Text>
      {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
    </View>
  );
}

export function Card({ children, style }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function Label({ children }) {
  return <Text style={styles.label}>{children}</Text>;
}

export function Field(props) {
  return <TextInput style={styles.input} placeholderTextColor="#8a8570" {...props} />;
}

export function Button({ title, onPress, variant = 'primary', disabled }) {
  const bg = variant === 'primary' ? colors.chalkboard : variant === 'danger' ? colors.redPen : 'transparent';
  const textColor = variant === 'secondary' ? colors.chalkboard : colors.chalk;
  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled}
      style={[
        styles.btn,
        { backgroundColor: bg, opacity: disabled ? 0.5 : 1 },
        variant === 'secondary' && { borderWidth: 1.5, borderColor: colors.chalkboard },
      ]}
    >
      <Text style={[styles.btnText, { color: textColor }]}>{title}</Text>
    </TouchableOpacity>
  );
}

export function Tag({ children, tone = 'red' }) {
  const bg = tone === 'green' ? 'rgba(76,122,86,0.14)' : tone === 'amber' ? 'rgba(224,168,60,0.2)' : 'rgba(190,74,60,0.12)';
  const fg = tone === 'green' ? colors.greenCheck : tone === 'amber' ? colors.amberDark : colors.redPenDark;
  return (
    <View style={[styles.tag, { backgroundColor: bg }]}>
      <Text style={[styles.tagText, { color: fg }]}>{children}</Text>
    </View>
  );
}

export function GradeMark({ pct }) {
  const c = pct >= 80 ? colors.greenCheck : pct >= 60 ? colors.amberDark : colors.redPen;
  return (
    <View style={[styles.gradeMark, { borderColor: c }]}>
      <Text style={[styles.gradeMarkText, { color: c }]}>{pct}%</Text>
    </View>
  );
}

export function EmptyState({ icon = '🗂️', text }) {
  return (
    <View style={styles.empty}>
      <Text style={{ fontSize: 28, marginBottom: 6 }}>{icon}</Text>
      <Text style={styles.emptyText}>{text}</Text>
    </View>
  );
}

export function BarRow({ label, pct }) {
  const c = pct >= 80 ? colors.greenCheck : pct >= 60 ? colors.amber : colors.redPen;
  return (
    <View style={{ marginBottom: 10 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Text style={{ fontSize: 13 }}>{label}</Text>
        <Text style={{ fontSize: 13 }}>{pct}%</Text>
      </View>
      <View style={styles.barWrap}>
        <View style={[styles.barFill, { width: `${pct}%`, backgroundColor: c }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.paper },
  pageHead: { paddingHorizontal: 20, paddingTop: 20, paddingBottom: 12, backgroundColor: colors.paper },
  eyebrow: { color: colors.redPen, fontWeight: '700', fontSize: 11, letterSpacing: 1, marginBottom: 4 },
  title: { fontSize: 24, fontWeight: '700', color: colors.ink, marginBottom: 4 },
  subtitle: { color: colors.inkSoft, fontSize: 14 },
  card: {
    backgroundColor: colors.paper,
    borderWidth: 1,
    borderColor: colors.paperLine,
    borderRadius: radius,
    padding: 16,
    marginHorizontal: 20,
    marginBottom: 16,
    shadowColor: '#152A20',
    shadowOpacity: 0.06,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
  label: { fontSize: 13, fontWeight: '600', color: colors.ink, marginTop: 10, marginBottom: 5 },
  input: {
    borderWidth: 1,
    borderColor: colors.paperLine,
    borderRadius: 7,
    paddingHorizontal: 11,
    paddingVertical: 9,
    fontSize: 14,
    backgroundColor: '#fff',
    color: colors.ink,
  },
  btn: { paddingVertical: 11, paddingHorizontal: 18, borderRadius: 7, alignItems: 'center', marginTop: 10 },
  btnText: { fontWeight: '700', fontSize: 14 },
  tag: { paddingHorizontal: 9, paddingVertical: 3, borderRadius: 20, alignSelf: 'flex-start' },
  tagText: { fontSize: 11, fontWeight: '700', textTransform: 'uppercase' },
  gradeMark: { width: 74, height: 74, borderRadius: 37, borderWidth: 3, alignItems: 'center', justifyContent: 'center' },
  gradeMarkText: { fontWeight: '700', fontSize: 18 },
  empty: { alignItems: 'center', paddingVertical: 30 },
  emptyText: { color: colors.inkSoft, textAlign: 'center' },
  barWrap: { height: 8, backgroundColor: '#eee7d6', borderRadius: 6, overflow: 'hidden', marginTop: 4 },
  barFill: { height: '100%' },
});
