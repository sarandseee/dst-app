import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  Text,
  View,
  Modal,
  TouchableOpacity,
  ActivityIndicator,
  Image,
  ScrollView,
} from 'react-native';
import * as Location from 'expo-location';

const matchedIcon = require('../../assets/location-image/matched.jpg');
const notMatchedIcon = require('../../assets/location-image/notmatched.png');

export const haversineDistance = (lat1, lon1, lat2, lon2) => {
  const R = 6371; // Earth radius in km
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c; // km
};

const CHECK_IN_RADIUS_METERS = 25;

function coordinate(value, limit) {
  if (value == null || String(value).trim() === '') return null;
  const number = Number(value);
  return Number.isFinite(number) && Math.abs(number) <= limit ? number : null;
}

export default function CurrentLocationModal({
  visible,
  industryData,
  industryError,
  onConfirmLocation,
  onClose,
  isSubmitting = false,
}) {
  const [position, setPosition] = useState(null);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);
  const targetLat = coordinate(industryData?.latitude, 90);
  const targetLon = coordinate(industryData?.longitude, 180);
  const industryName = industryData?.industry_name || 'Assigned industry';
  const hasTarget = targetLat !== null && targetLon !== null;

  useEffect(() => {
    if (!visible) return;
    let live = true;
    async function locate() {
      setIsLoading(true);
      setError('');
      setPosition(null);
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (!live) return;
        if (status !== 'granted') throw new Error('Allow location access to verify your check-in.');
        const { coords } = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
        const latitude = coordinate(coords.latitude, 90);
        const longitude = coordinate(coords.longitude, 180);
        if (latitude === null || longitude === null) throw new Error('GPS did not return valid coordinates. Check your location again.');
        if (live) setPosition({ latitude, longitude });
      } catch (err) {
        if (live) setError(err.message || 'Unable to get your current location.');
      } finally {
        if (live) setIsLoading(false);
      }
    }
    locate();
    return () => { live = false; };
  }, [visible, attempt]);

  const distanceMeters = position && hasTarget
    ? haversineDistance(position.latitude, position.longitude, targetLat, targetLon) * 1000
    : null;
  const isWithinRadius = distanceMeters !== null && distanceMeters <= CHECK_IN_RADIUS_METERS;
  const canRecord = isWithinRadius && !isLoading && !isSubmitting;
  const assignmentMessage = industryError || (!industryData
    ? 'Waiting for the assigned industry location.'
    : !hasTarget ? 'The assigned industry has no valid coordinates. Please report the assignment.' : '');

  function handleSubmit() {
    if (canRecord) onConfirmLocation({ ...position, distance: distanceMeters });
  }

  return (
    <Modal transparent animationType="fade" visible={visible} onRequestClose={onClose}>
      <View style={styles.modalOverlay}>
        <View style={styles.modalContainer} accessibilityViewIsModal>
          <View style={styles.header}>
            <Text accessibilityRole="header" style={styles.headerTitle}>Location Verification</Text>
            <TouchableOpacity accessibilityRole="button" accessibilityLabel="Close location verification"
              style={styles.closeButton} onPress={onClose} disabled={isSubmitting}>
              <Text style={styles.closeIcon}>×</Text>
            </TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={styles.content}>
            <View style={styles.infoCard}>
              <Text style={styles.infoLabel}>Industry</Text>
              <Text style={styles.infoValue}>{industryName}</Text>
            </View>

            {isLoading && (
              <View style={styles.loadingBox}>
                <ActivityIndicator color="#117a65" />
                <Text style={styles.infoLabel}>Checking your location…</Text>
              </View>
            )}
            {!!(error || assignmentMessage) && (
              <Text accessibilityLiveRegion="polite" style={[styles.banner, styles.error]}>
                {error || assignmentMessage}
              </Text>
            )}

            {!isLoading && distanceMeters !== null && (
              <>
                <Image accessible={false} source={isWithinRadius ? matchedIcon : notMatchedIcon}
                  style={styles.statusImage} resizeMode="contain" />
                <Text accessibilityLiveRegion="polite" style={[styles.banner, isWithinRadius ? styles.success : styles.warning]}>
                  {isWithinRadius
                    ? `✓ Within range (${Math.round(distanceMeters)} m) — ready to record`
                    : `You are ${Math.ceil(distanceMeters)} m away. Move within ${CHECK_IN_RADIUS_METERS} m and check again.`}
                </Text>
              </>
            )}

            <View style={styles.infoCard}>
              <View style={styles.coordinateRow}>
                <Text style={styles.coordinateLabel}>Current Latitude</Text>
                <Text style={styles.coordinateValue}>{position ? position.latitude.toFixed(6) : '—'}</Text>
              </View>
              <View style={styles.divider} />
              <View style={styles.coordinateRow}>
                <Text style={styles.coordinateLabel}>Current Longitude</Text>
                <Text style={styles.coordinateValue}>{position ? position.longitude.toFixed(6) : '—'}</Text>
              </View>
            </View>

            {!isLoading && (error || (distanceMeters !== null && !isWithinRadius)) ? (
              <TouchableOpacity accessibilityRole="button" style={styles.retryButton} onPress={() => setAttempt(i => i + 1)}>
                <Text style={styles.retryText}>Check location again</Text>
              </TouchableOpacity>
            ) : null}

            <TouchableOpacity accessibilityRole="button" accessibilityState={{ disabled: !canRecord }}
              disabled={!canRecord} onPress={handleSubmit} style={[styles.submitButton, !canRecord && styles.disabled]}>
              {isSubmitting ? <ActivityIndicator color="#fff" /> : <Text style={styles.submitText}>Record Attendance</Text>}
            </TouchableOpacity>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalOverlay: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 16, backgroundColor: 'rgba(0,0,0,0.5)' },
  modalContainer: {
    width: '100%', maxWidth: 420, maxHeight: '90%', paddingHorizontal: 20, paddingTop: 12, paddingBottom: 12,
    backgroundColor: '#fff', borderRadius: 18, elevation: 8, shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.2, shadowRadius: 10,
  },
  header: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    borderBottomWidth: 1, borderBottomColor: '#edf0f3', paddingBottom: 8,
  },
  headerTitle: { flexShrink: 1, fontSize: 19, fontWeight: '600', color: '#117a65' },
  closeButton: { width: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  closeIcon: { fontSize: 27, color: '#667085' },
  content: { gap: 14, paddingTop: 14, paddingBottom: 18 },
  infoCard: { backgroundColor: '#f7f8fa', borderRadius: 10, borderWidth: 1, borderColor: '#dce2ea', padding: 14, gap: 5 },
  infoLabel: { fontSize: 14, color: '#475569' },
  infoValue: { fontSize: 16, lineHeight: 21, color: '#101828', fontWeight: '500' },
  loadingBox: { alignItems: 'center', gap: 8, paddingVertical: 16 },
  statusImage: { width: 144, height: 116, alignSelf: 'center' },
  banner: { paddingHorizontal: 10, paddingVertical: 8, borderRadius: 8, overflow: 'hidden', textAlign: 'center', fontSize: 14, fontWeight: '500' },
  success: { color: '#166534', backgroundColor: '#dcfce7' },
  warning: { color: '#9a3412', backgroundColor: '#fff7ed' },
  error: { color: '#a12c25', backgroundColor: '#fef2f2' },
  coordinateRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  coordinateLabel: { flex: 1, fontSize: 14, color: '#596579' },
  coordinateValue: { flex: 1, fontSize: 16, fontWeight: '600', color: '#101828', fontVariant: ['tabular-nums'] },
  divider: { height: 1, marginVertical: 5, backgroundColor: '#e4e9ee' },
  retryButton: { minHeight: 44, justifyContent: 'center', alignItems: 'center', borderRadius: 8, backgroundColor: '#e8f2f0' },
  retryText: { color: '#125d54', fontWeight: '600' },
  submitButton: { minHeight: 46, marginTop: 8, padding: 12, justifyContent: 'center', alignItems: 'center', borderRadius: 9, backgroundColor: '#086954' },
  disabled: { backgroundColor: '#627a74' },
  submitText: { color: '#fff', fontSize: 16, fontWeight: '600' },
});
