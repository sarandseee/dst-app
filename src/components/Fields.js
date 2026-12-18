import React, { useState } from 'react';
import { FlatList, Modal, Pressable, SafeAreaView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Icon } from './TraineeDashboard';
import { useTraineeStyles } from './traineeLayout';
import { COLORS } from '../constants/theme';

export const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#f1f5f4' },
  page: { padding: 16, gap: 14, paddingBottom: 40 },
  card: { backgroundColor: '#fff', borderRadius: 14, padding: 18, gap: 12 },
  row: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 10 },
  title: { fontSize: 22, fontWeight: '700', color: '#17453f' },
  heading: { fontSize: 18, fontWeight: '700', color: '#16453e' },
  label: { color: '#374151', fontWeight: '600' },
  text: { color: '#374151', fontSize: 15 },
  input: { borderColor: '#c5d2ce', borderWidth: 1, padding: 11, minHeight: 44, backgroundColor: '#fff', borderRadius: 8, color: '#172f2b' },
  button: { backgroundColor: COLORS.primary, borderRadius: 8, paddingHorizontal: 15, paddingVertical: 12, alignItems: 'center' },
  secondary: { backgroundColor: '#e8f2f0' },
  muted: { opacity: 0.5 },
  error: { color: '#a12c25' },
});

const detailTemplate = {
  field: { gap: 6 },
  detailLabel: { fontSize: 14, lineHeight: 18, color: '#4b5563' },
  detailInput: { backgroundColor: '#f9fafc', color: '#1f2937', borderColor: '#e2e8f0', borderWidth: 1, borderRadius: 8, minHeight: 40, paddingVertical: 7, paddingHorizontal: 12, fontSize: 15, lineHeight: 20 },
  choiceBox: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  choiceText: { color: '#374151', fontSize: 15, flexShrink: 1 },
};

export function Action({ title, onPress, disabled = false, secondary = false, style }) {
  return <Pressable accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled} onPress={onPress}
    style={[styles.button, style, secondary && styles.secondary, disabled && styles.muted]}>
    <Text style={{ color: secondary ? '#125d54' : '#fff', fontWeight: '600' }}>{title}</Text>
  </Pressable>;
}

function FieldLabel({ label, required, detail }) {
  const ui = useTraineeStyles(detailTemplate);
  return <Text style={detail ? ui.detailLabel : styles.label}>{label}
    {required && <Text style={{ color: '#dc2626' }}> *</Text>}
  </Text>;
}

export function Field({ label, value, onChange, required = false, detail = false, ...props }) {
  const ui = useTraineeStyles(detailTemplate);
  return <View style={detail ? ui.field : { gap: 5 }}><FieldLabel label={label} required={required} detail={detail} />
    <TextInput accessibilityLabel={label} value={String(value ?? '')} onChangeText={onChange} style={detail ? ui.detailInput : styles.input} {...props} />
  </View>;
}

export function Choice({ label, options, value, onChange, disabled, required = false, readOnly = false }) {
  const ui = useTraineeStyles(detailTemplate);
  const [open, setOpen] = useState(false);
  const selected = options.find(item => String(item.id) === String(value));
  return <View style={ui.field}><FieldLabel label={label} required={required} detail />
    <Pressable accessibilityLabel={label} accessibilityRole="button" accessibilityState={{ disabled: disabled || readOnly }}
      disabled={disabled || readOnly} onPress={() => setOpen(true)} style={[ui.detailInput, ui.choiceBox]}>
      <Text style={ui.choiceText}>{selected?.label || String(value || 'Select an option')}</Text>
      {!readOnly && <Icon name="chevron" size={14} color="#64748b" />}
    </Pressable>
    {open && <Modal visible animationType="slide" onRequestClose={() => setOpen(false)}>
      <SafeAreaView style={[styles.screen, { padding: 16 }]}>
        <View style={[styles.row, { justifyContent: 'space-between', marginVertical: 12 }]}>
          <Text style={styles.heading}>{label}</Text><Action title="Close" secondary onPress={() => setOpen(false)} />
        </View>
        <FlatList data={options} keyExtractor={item => String(item.id)} ListEmptyComponent={<Text>No options available.</Text>}
          renderItem={({ item }) => <Pressable accessibilityRole="button" style={styles.input} onPress={() => { setOpen(false); onChange(item.id); }}>
            <Text style={styles.text}>{item.label}</Text></Pressable>} />
      </SafeAreaView>
    </Modal>}
  </View>;
}
