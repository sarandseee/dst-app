import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { Action, Field, styles } from '../components/Fields';
import { validDate } from '../components/TraineeProfile';

function relativeDate(offset) {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  return [date.getFullYear(), String(date.getMonth()+1).padStart(2,'0'), String(date.getDate()).padStart(2,'0')].join('-');
}
function time(value) { return value ? new Date(value).toLocaleTimeString() : 'Pending'; }
export default function AttendanceHistory({ api, traineeId, onBack }) {
  const [start, setStart] = useState(() => relativeDate(-7));
  const [end, setEnd] = useState(() => relativeDate(1));
  const [query, setQuery] = useState({ start, end, page: 1 });
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let live = true;
    setResult(null); setError('');
    api.history(traineeId, query.page, query.start, query.end)
      .then(data => { if (live) setResult(data); }).catch(err => { if (live) setError(err.message); });
    return () => { live = false; };
  }, [api, traineeId, query]);
  function apply() {
    if (!validDate(start) || !validDate(end) || end < start) return setError('Enter a valid date range in YYYY-MM-DD format.');
    setQuery({ start, end, page: 1 });
  }
  return <View style={styles.card}><Text style={styles.heading}>Attendance history</Text>
    <Field label="From (YYYY-MM-DD)" value={start} onChange={setStart} />
    <Field label="Through (YYYY-MM-DD)" value={end} onChange={setEnd} />
    <View style={styles.row}><Action title="Apply dates" onPress={apply} /><Action title="Back" secondary onPress={onBack} /></View>
    {!!error && <Text style={styles.error}>{error}</Text>}
    {!error && !result && <ActivityIndicator />}
    {result?.data.map(row => <View key={row.id} style={[styles.input, { gap: 4 }]}>
      <Text style={styles.label}>{new Date(row.date).toLocaleDateString()} · {row.status}</Text>
      <Text>{[row.iti_master?.iti_name, row.trade_master?.trade_name, row.industry_master?.industry_name].filter(Boolean).join(' · ')}</Text>
      <Text>In {time(row.checkin_time)} · Out {time(row.checkout_time)}</Text><Text>Hours logged · {row.hours_logged || '—'}</Text>
    </View>)}
    {result && (result.data.length ? <View style={styles.row}>
      <Action title="Previous" secondary disabled={query.page <= 1} onPress={() => setQuery({ ...query, page: query.page - 1 })} />
      <Text>{query.page} / {result.meta.totalPages}</Text>
      <Action title="Next" secondary disabled={query.page >= result.meta.totalPages} onPress={() => setQuery({ ...query, page: query.page + 1 })} />
    </View> : <Text>No attendance in this date range.</Text>)}
  </View>;
}
