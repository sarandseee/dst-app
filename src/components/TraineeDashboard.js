import React from 'react';
import { Image, Modal, Platform, Pressable, SafeAreaView, ScrollView, StatusBar, StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import { useTraineeScale, useTraineeStyles } from './traineeLayout';

const teal = '#0e766d';
const icons = {
  person: require('../../assets/trainee/person.png'),
  chevron: require('../../assets/trainee/chevron.png'),
  history: require('../../assets/trainee/history.png'),
  certificate: require('../../assets/trainee/certificate.png'),
  logout: require('../../assets/trainee/logout.png'),
  details: require('../../assets/trainee/id-card.png'),
};

export function Icon({ name, size = 22, color = teal, flipped = false }) {
  const scale = useTraineeScale();
  return <Image accessible={false} source={icons[name]} resizeMode="contain"
    style={{ width: size * scale, height: size * scale, tintColor: color, transform: [{ rotate: flipped ? '180deg' : '0deg' }] }} />;
}

export function TraineeHeader({ open, disabled, onToggle, onLayout }) {
  const s = useTraineeStyles(template);
  return <View style={s.header} onLayout={onLayout}>
    <Image source={require('../../assets/haryana_logo.png')} resizeMode="contain" style={s.crest} />
    <Text style={s.brand}>{'Dual System\nof Training\n(DST)'}</Text>
    <View style={s.divider} />
    <View style={s.institute}>
      <Image source={require('../../assets/iti_logo.png')} resizeMode="contain" style={s.itiLogo} />
      <Text style={s.instituteName}>Industrial Training Institute</Text>
    </View>
    <Pressable accessibilityLabel="Account menu" accessibilityRole="button" accessibilityState={{ expanded: open, disabled }}
      disabled={disabled} onPress={onToggle} style={s.account}>
      <View style={s.avatar}><Icon name="person" /></View><Icon name="chevron" size={17} flipped={open} />
    </Pressable>
  </View>;
}

const menu = [
  ['person', 'My Profile', 'profile'],
  ['history', 'Attendance History', 'history'],
  ['certificate', 'Generate Certificate', 'certificate'],
  ['logout', 'Logout', 'logout'],
];

export function AccountMenu({ visible, top, onClose, onSelect }) {
  const s = useTraineeStyles(template);
  const scale = useTraineeScale();
  const { height, fontScale } = useWindowDimensions();
  const rows = menu.map(([icon, label, key]) => {
    const logout = key === 'logout';
    return <View key={key} style={logout && s.logoutSection}>
      <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={() => onSelect(key)}
        style={({ pressed }) => [s.menuItem, logout && s.logoutItem, pressed && s.pressed]}>
        <Icon name={icon} color={logout ? '#bd3c2e' : teal} />
        <Text style={[s.menuText, logout && s.logoutText]}>{label}</Text>
      </Pressable>
    </View>;
  });
  const compactHeight = height - top < 330 * scale * (fontScale || 1);
  return <Modal visible={visible} transparent animationType="none" presentationStyle="overFullScreen"
    statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
    <SafeAreaView style={[s.modalSafeArea, Platform.OS === 'android' && { paddingTop: StatusBar.currentHeight || 0 }]}>
      <View style={s.modalBody} accessibilityViewIsModal>
        <Pressable accessibilityRole="button" accessibilityLabel="Close account menu" onPress={onClose} style={s.scrim} />
        <Pressable accessibilityRole="button" accessibilityLabel="Account menu" accessibilityState={{ expanded: true }}
          onPress={onClose} style={[s.closeAtAvatar, { height: top }]} />
        <View style={[s.menu, { top: top + scale }]}>
          <View pointerEvents="none" style={s.arrow} />
          {compactHeight
            ? <ScrollView bounces={false} keyboardShouldPersistTaps="handled" style={s.compactMenu} contentContainerStyle={s.menuContent}>{rows}</ScrollView>
            : <View style={s.menuContent}>{rows}</View>}
        </View>
      </View>
    </SafeAreaView>
  </Modal>;
}

export function AttendanceCard({ elapsed, active, checkedOut }) {
  const s = useTraineeStyles(template);
  const digits = String(elapsed).split(':');
  const status = checkedOut ? 'Checked Out' : active ? 'Checked In' : 'Not Checked In';
  return <View style={s.attendance}>
    <Text style={s.cardTitle}>Attendance</Text>
    <View style={s.clockRow}>
      <View accessible accessibilityLabel={elapsed + ', hours, minutes, seconds'} style={s.clock}>
        {['Hours', 'Minutes', 'Seconds'].map((unit, index) => <React.Fragment key={unit}>
          {index > 0 && <Text style={s.colon}>:</Text>}
          <View style={s.unit}>
            <View style={s.numberBox}><Text style={s.number}>{(digits[index] || '0').padStart(2, '0')}</Text></View>
            <Text style={s.caption}>{unit}</Text>
          </View>
        </React.Fragment>)}
      </View>
      <View style={[s.badge, !active && s.neutralBadge]}>
        <View style={[s.dot, !active && { backgroundColor: '#64748b' }]} />
        <Text style={[s.badgeText, !active && { color: '#475569' }]}>{status}</Text>
      </View>
    </View>
  </View>;
}

export function DetailsTitle() {
  const s = useTraineeStyles(template);
  return <View style={s.sectionTitle}><Icon name="details" size={26} /><Text style={s.title}>Trainee Details</Text></View>;
}

const template = {
  header: { minHeight: 69, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 8, flexDirection: 'row', alignItems: 'center', gap: 7, borderBottomWidth: 1, borderColor: '#f1f5f9', backgroundColor: 'white' },
  crest: { width: 37, height: 38 },
  brand: { width: 80, color: teal, fontSize: 13, fontWeight: '700', lineHeight: 15 },
  divider: { height: 32, width: 1, marginLeft: 1, backgroundColor: '#e2e8f0' },
  institute: { alignItems: 'center', flexShrink: 1, gap: 1 },
  itiLogo: { width: 40, height: 25 },
  instituteName: { textAlign: 'center', color: '#334155', fontSize: 8 },
  account: { marginLeft: 'auto', paddingHorizontal: 7, minHeight: 41, minWidth: 67, justifyContent: 'center', borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 24, flexDirection: 'row', alignItems: 'center', gap: 4 },
  avatar: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: '#d9f3eb' },
  modalSafeArea: { flex: 1, backgroundColor: 'transparent' },
  modalBody: { flex: 1 },
  closeAtAvatar: { position: 'absolute', top: 0, right: 16, width: 67 },
  compactMenu: { flexShrink: 1 },
  scrim: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.25)' },
  menu: { position: 'absolute', right: 16, width: 224, maxWidth: '92%', backgroundColor: 'white', borderWidth: 1, borderColor: '#e2e8f0', maxHeight: '76%', borderRadius: 16,
    shadowColor: '#0f172a', shadowOpacity: 0.20, shadowRadius: 9, shadowOffset: { width: 0, height: 4 }, elevation: 8 },
  menuContent: { padding: 11, paddingTop: 13, gap: 6 },
  arrow: { position: 'absolute', top: -6, right: 26, width: 11, height: 11, backgroundColor: 'white', transform: [{ rotate: '45deg' }] },
  menuItem: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingLeft: 13, paddingRight: 5, paddingVertical: 10, minHeight: 47, backgroundColor: '#f9fafc', borderRadius: 11,
    borderWidth: 1, borderColor: '#e8edf1', shadowColor: '#0f172a', shadowOpacity: 0.09, shadowRadius: 2, shadowOffset: { width: 0, height: 1 }, elevation: 1 },
  menuText: { color: '#0f172a', fontWeight: '500', fontSize: 15, flexShrink: 1 },
  logoutText: { color: '#dc2626' },
  logoutSection: { marginTop: 3, borderTopWidth: 1, borderColor: '#f1f5f9', paddingTop: 8 },
  logoutItem: { minHeight: 49, backgroundColor: 'white', borderWidth: 0, elevation: 0, shadowOpacity: 0 },
  pressed: { backgroundColor: '#e6f4f1' },
  attendance: { backgroundColor: '#f1fdf9', borderWidth: 1, borderColor: '#ccfbf1', borderRadius: 16, padding: 16, gap: 12,
    shadowColor: '#134e4a', shadowOffset: { width: 0, height: 1 }, shadowRadius: 2, shadowOpacity: 0.10, elevation: 2 },
  cardTitle: { lineHeight: 24, fontSize: 18, fontWeight: '500', color: teal },
  clockRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  clock: { flexDirection: 'row', alignItems: 'flex-start' },
  unit: { alignItems: 'center', gap: 4 },
  numberBox: { backgroundColor: teal, borderRadius: 10, minWidth: 45, minHeight: 39, paddingHorizontal: 5, alignItems: 'center', justifyContent: 'center' },
  number: { fontSize: 20, color: 'white', fontWeight: '600', fontVariant: ['tabular-nums'] },
  colon: { width: 18, lineHeight: 39, textAlign: 'center', fontSize: 19, fontWeight: '700', color: teal },
  caption: { lineHeight: 16, fontSize: 12, color: teal, fontWeight: '500' },
  badge: { borderRadius: 22, borderWidth: 1, borderColor: '#bbf7d0', backgroundColor: '#dcfce7', flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, minHeight: 37 },
  neutralBadge: { backgroundColor: '#f1f5f9', borderColor: '#e2e8f0' },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#22c55e' },
  badgeText: { fontSize: 14, fontWeight: '500', color: '#15803d' },
  sectionTitle: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  title: { lineHeight: 26, color: teal, fontWeight: '700', fontSize: 19 },
};
