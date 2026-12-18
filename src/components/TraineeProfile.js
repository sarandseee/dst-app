import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, Text, View } from 'react-native';
import { useTraineeScale, useTraineeStyles } from './traineeLayout';
import { DetailsTitle } from './TraineeDashboard';
import { Action, Field, Choice, styles } from './Fields';

const personal = [
  ['name', 'Full Name'], ['phone_number', 'Phone Number'], ['date_of_birth', 'Date of Birth'],
  ['father_name', "Father’s Name"], ['mother_name', "Mother’s Name"],
];
const groups = [
  ['district_of_ITI', 'District', 'district'], ['iti_id', 'ITI', 'iti_name'],
  ['trade_id', 'Trade', 'trade_name'], ['industry_id', 'Industry', 'industry_name'],
];
const required = [...personal.map(([key]) => key), ...groups.map(([key]) => key), 'gender', 'batch_of_trade', 'registration_id'];
export function complete(profile) {
  return profile?.isInformationCorrect === 'Yes' && required.every(key => String(profile[key] ?? '').trim());
}
function formValues(profile) {
  const values = {};
  for (const key of [...required, 'course_affiliation_', 'isInformationCorrect']) values[key] = profile[key] ?? '';
  values.date_of_birth = String(values.date_of_birth).slice(0, 10).replace(/^(\d{4})-(\d{2})-(\d{2})$/, '$3/$2/$1');
  return values;
}
export function validDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T00:00:00Z');
  return Number.isFinite(+date) && date.toISOString().slice(0, 10) === value;
}
function useOptions(api, path, attempt) {
  const [result, setResult] = useState({});
  useEffect(() => {
    let live = true;
    if (path) api.options(path).then(list => { if (live) setResult({ path, attempt, list }); })
      .catch(error => { if (live) setResult({ path, attempt, error: error.message }); });
    return () => { live = false; };
  }, [api, path, attempt]);
  if (!path) return { list: [] };
  return result.path === path && result.attempt === attempt ? result : { loading: true };
}

const genderStyles = {
  field: { gap: 6 },
  label: { color: '#4b5563', fontSize: 14 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  option: { flexDirection: 'row', alignItems: 'center', minWidth: 96, minHeight: 38, gap: 8, paddingHorizontal: 12, paddingVertical: 6,
    borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 9, backgroundColor: '#f9fafc' },
  selectedOption: { backgroundColor: '#dff2ec', borderColor: '#dff2ec' },
  ring: { alignItems: 'center', justifyContent: 'center', width: 16, height: 16, borderWidth: 1.5, borderRadius: 8, borderColor: '#475569' },
  selectedRing: { borderColor: '#09594c' },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#09594c' },
  text: { color: '#1f2937', fontSize: 15, flexShrink: 1 },
  selectedText: { color: '#09594c', fontWeight: '600' },
};

function GenderField({ value, onChange, disabled }) {
  const s = useTraineeStyles(genderStyles);
  const options = onChange ? ['Male', 'Female', 'Others'] : ['Male', 'Female'];
  const savedLabel = String(value ?? '').trim();
  const selected = savedLabel.toLowerCase();
  if (selected && !options.some(option => option.toLowerCase() === selected)) options.push(savedLabel);
  const readOnly = disabled || !onChange;
  return <View style={s.field}>
    <Text style={s.label}>Gender{onChange && <Text style={{ color: '#dc2626' }}> *</Text>}</Text>
    <View style={s.row} accessibilityRole="radiogroup" accessibilityLabel="Gender">
      {options.map(option => {
        const checked = option.toLowerCase() === selected;
        return <Pressable key={option} accessibilityRole="radio" accessibilityLabel={option}
          accessibilityState={{ checked, disabled: readOnly }} disabled={readOnly}
          onPress={() => onChange?.('gender', option)} style={[s.option, checked && s.selectedOption]}>
          <View style={[s.ring, checked && s.selectedRing]}>{checked && <View style={s.dot} />}</View>
          <Text style={[s.text, checked && s.selectedText]}>{option}</Text>
        </Pressable>;
      })}
    </View>
  </View>;
}

function PersonalDetails({ form, onChange, disabled = false }) {
  function personalField([key, label]) {
    return <Field key={key} detail required label={label} value={form[key]} editable={!!onChange && !disabled}
      placeholder={key === 'date_of_birth' ? 'DD/MM/YYYY' : undefined}
      keyboardType={key === 'phone_number' ? 'phone-pad' : 'default'} onChange={v => onChange?.(key, v)} />;
  }
  return <><DetailsTitle />
    <Field detail required label="Enter your registration number" value={form.registration_id} editable={false} />
    {personal.slice(0, 2).map(personalField)}
    <GenderField value={form.gender} onChange={onChange} disabled={disabled} />
    {personal.slice(2).map(personalField)}
  </>;
}

export function TraineeSummary({ profile, industry }) {
  const scale = useTraineeScale();
  return <View style={{ gap: 16 * scale }}>
    <PersonalDetails form={formValues(profile)} />
    <Field detail label="District" value={profile.district_of_ITI} editable={false} />
    <Field detail label="Industry" value={industry?.industry_name} editable={false} />
  </View>;
}

export default function TraineeProfile({ api, profile, onSaved, onCancel, onSavingChange }) {
  const scale = useTraineeScale();
  const [form, setForm] = useState(() => formValues(profile));
  const [attempt, retry] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const district = useOptions(api, 'get_district_picklist', attempt);
  const itis = useOptions(api, form.district_of_ITI && 'get_iti_picklist/' + encodeURIComponent(form.district_of_ITI), attempt);
  const trades = useOptions(api, form.iti_id && 'trades_by_iti/' + form.iti_id, attempt);
  const industries = useOptions(api, form.trade_id && form.iti_id && 'industries_by_trade_and_iti/' + form.trade_id + '/' + form.iti_id, attempt);
  const lists = [district, itis, trades, industries];
  const listError = lists.find(item => item.error);
  const set = (key, value) => setForm(prev => ({ ...prev, [key]: value }));
  function choose(index, id) {
    setForm(prev => {
      const next = { ...prev, [groups[index][0]]: id };
      for (const [key] of groups.slice(index + 1)) next[key] = '';
      return next;
    });
  }
  function fixed(label, key, items) {
    const available = [...new Set([...items, ...(form[key] ? [form[key]] : [])])];
    return <Choice label={label} options={available.map(id => ({ id, label: id }))} value={form[key]}
      disabled={saving} required={required.includes(key)} onChange={v => set(key, v)} />;
  }
  async function save() {
    if (!complete(form)) return setError('Complete the required fields and confirm the information.');
    const birthDate = String(form.date_of_birth).replace(/^(\d{2})\/(\d{2})\/(\d{4})$/, '$3-$2-$1');
    if (!/^\d{10}$/.test(form.phone_number) || !validDate(birthDate)) return setError('Enter a 10-digit phone number and a valid birth date (DD/MM/YYYY).');
    if (!lists.every(({ list }, i) => list?.some(row => String(row.id ?? row.district) === String(form[groups[i][0]])))) {
      return setError('Select a current district, ITI, trade and industry.');
    }
    setSaving(true); onSavingChange(true); setError('');
    try { onSaved(await api.saveProfile({ ...form, date_of_birth: birthDate })); }
    catch (err) { setError(err.message); }
    finally { setSaving(false); onSavingChange(false); }
  }
  return <View style={{ gap: 16 * scale }}>
    <PersonalDetails form={form} onChange={set} disabled={saving} />
    {fixed('Batch', 'batch_of_trade', ['2024-2026', '2025-2026', '2025-2027'])}
    {groups.map(([key, label, name], i) => <Choice key={key} label={label} value={form[key]}
      options={(lists[i].list || []).map(row => ({ id: row.id ?? row.district, label: row[name] }))}
      required disabled={saving || !lists[i].list?.length} onChange={id => choose(i, id)} />)}
    {lists.some(item => item.loading) && <ActivityIndicator />}
    {listError && <><Text style={styles.error}>{listError.error}</Text><Action title="Retry lists" secondary onPress={() => retry(a => a + 1)} /></>}
    {fixed('Course affiliation', 'course_affiliation_', ['NCVT', 'SCVT'])}
      <Action title={(form.isInformationCorrect === 'Yes' ? '☑' : '☐') + '  I confirm my information is correct'} secondary disabled={saving}
        onPress={() => set('isInformationCorrect', form.isInformationCorrect === 'Yes' ? 'No' : 'Yes')} />
      <Action title="Report incorrect details" secondary onPress={() => Linking.openURL('https://forms.office.com/r/Mc5s4vxzPT').catch(err => setError(err.message))} />
      {!!error && <Text style={styles.error}>{error}</Text>}
      <Action title={saving ? 'Saving…' : 'Save profile'} disabled={saving || lists.some(item => item.loading)} onPress={save} />
      {onCancel && <Action title="Cancel" secondary disabled={saving} onPress={onCancel} />}
  </View>;
}
