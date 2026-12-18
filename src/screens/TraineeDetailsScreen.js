/**
 * This is the screen a trainee sees after login. It loads today's attendance
 * and lets the trainee choose a photo, confirm their location, and check in.
 * After the server confirms check-in, the screen starts the timer and uploads the photo.
 *
 * Direct API calls (paths relative to the configured API URL):
 * - api.profile  GET /trainee/{registration}
 * - api.options  GET /trainee/industries_by_trade_and_iti/{trade_id}/{iti_id}
 * - api.checkIn  POST /trainee/attendance/post
 * - api.photo    POST /trainee/upload-attendance-image
 * - api.checkOut POST /logout-time
 *
 * TraineeProfile uses api.options for dependent picklists and api.saveProfile
 * (PUT /trainee/update-profile). AttendanceHistory uses api.history
 * (GET /trainee/attendance/get) for date-filtered, paginated records.
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, AppState, Image, Platform, RefreshControl, SafeAreaView, ScrollView, StatusBar, StyleSheet, Text, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { File } from 'expo-file-system';
import CurrentLocationModal from '../components/CurrentLocationModal';
import TraineeProfile, { complete, TraineeSummary } from '../components/TraineeProfile';
import { Action, styles } from '../components/Fields';
import { AccountMenu, AttendanceCard, TraineeHeader } from '../components/TraineeDashboard';
import { useTraineeScale } from '../components/traineeLayout';
import AttendanceHistory from './AttendanceHistory';
import { validateAttendancePhotoSize } from '../services/attendancePhoto';

/** Attendance session limit in seconds. */
const LIMIT = 16 * 3600;
/** Layout for the attendance card and its paired photo actions. */
const attendanceStyles = StyleSheet.create({
  card: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#c5d2ce' },
  photoRow: { flexDirection: 'row', gap: 10 },
  photoButton: { flex: 1, minHeight: 44, justifyContent: 'center', paddingHorizontal: 8 },
});

/** Format elapsed seconds as zero-padded hours, minutes, and seconds. */
function duration(seconds) {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor(seconds / 60) % 60;
  const remainingSeconds = seconds % 60;
  return [hours, minutes, remainingSeconds].map(part => String(part).padStart(2, '0')).join(':');
}

/**
 * Display the signed-in trainee's details and coordinate attendance actions.
 * The parent supplies the session API client, trainee identity, and logout callback.
 */
export default function TraineeDetailsScreen({ api, trainee, onLogout }) {
  const scale = useTraineeScale();
  const [profile, setProfile] = useState(null);
  const [attendance, setAttendance] = useState(null);
  const [industry, setIndustry] = useState(null);
  const [industryError, setIndustryError] = useState('');
  const [revision, setRevision] = useState(0);
  const [photo, setPhoto] = useState(null);
  const [photoError, setPhotoError] = useState('');
  const [tab, setTab] = useState('today');
  const [modal, setModal] = useState(false);
  const [busy, setBusy] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  const [sessionCheckIn, setSessionCheckIn] = useState(null);
  const [now, setNow] = useState(Date.now);
  const [menuOpen, setMenuOpen] = useState(false);
  const [headerHeight, setHeaderHeight] = useState(69);
  const [savingProfile, setSavingProfile] = useState(false);
  const scroll = useRef(null);
  /** Close the account menu and open the destination or invoke the parent logout handler. */
  function selectMenu(destination) {
    setMenuOpen(false);
    if (destination === 'logout') return onLogout();
    if (destination === 'certificate') {
      Alert.alert('Generate Certificate', 'Certificate generation is unavailable in this app.');
      return;
    }
    setTab(destination);
    scroll.current?.scrollTo({ y: 0, animated: false });
  }
  /** Refs remember the current action and record between renders. They help prevent duplicate checkouts and stale updates. */
  const actionInProgress = useRef(false);
  const lastAutoCheckoutId = useRef(null);
  const lastDay = useRef(new Date().toDateString());
  const refreshSequence = useRef(0);
  const lastAttendanceId = useRef(null);
  const suspendRefresh = useRef(false);
  suspendRefresh.current = modal || tab !== 'today' || (profile && !complete(profile) && !attendance);
  /**
   * GET /trainee/{registration} loads the profile and today's attendance.
   * Show the latest reply or its error. Ignore older replies so that a slow
   * refresh cannot overwrite a newer check-in. Pulling down keeps the page visible.
   */
  const refresh = useCallback(async ({ fromPull = false } = {}) => {
    refreshSequence.current += 1;
    const requestNumber = refreshSequence.current;
    if (fromPull) setRefreshing(true);
    else setReady(false);
    try {
      const data = await api.profile(trainee.registration_id);
      if (requestNumber !== refreshSequence.current) return;
      if (!data?.registration_id) throw new Error('Profile response is incomplete.');
      const record = data.attendances?.[0] || null;
      if (lastAttendanceId.current && lastAttendanceId.current !== record?.id) {
        setPhoto(null);
        setSessionCheckIn(null);
      }
      lastAttendanceId.current = record?.id;
      setProfile(data);
      setAttendance(record);
      setReady(true);
    } catch (err) {
      if (requestNumber === refreshSequence.current) setError(err.message);
    } finally {
      if (fromPull) setRefreshing(false);
    }
  }, [api, trainee.registration_id]);
  /**
   * GET /trainee/{registration} loads the details when the screen opens. Refresh
   * again when the app reopens or the day changes and automatic refresh is allowed.
   * refresh() updates the page or displays the error.
   */
  useEffect(() => {
    refresh();
    const sub = AppState.addEventListener('change', state => {
      if (state === 'active' && !actionInProgress.current && !suspendRefresh.current) refresh();
    });
    const timer = setInterval(() => {
      const day = new Date().toDateString();
      if (day !== lastDay.current && !actionInProgress.current && !suspendRefresh.current) {
        lastDay.current = day;
        setPhoto(null);
        refresh();
      }
    }, 30000);
    return () => {
      sub.remove();
      clearInterval(timer);
      refreshSequence.current++;
    };
  }, [refresh]);
  /**
   * GET /trainee/industries_by_trade_and_iti/{trade_id}/{iti_id} lists industries.
   * Find the saved industry for the location check. Show an assignment error if
   * the request fails or the saved industry is missing.
   */
  useEffect(() => {
    let cancelled = false;
    setIndustry(null);
    setIndustryError('');

    /** Fetch the list for this trade and ITI. Ignore the reply if the assignment changed while waiting. */
    async function loadIndustry() {
      if (!profile?.trade_id || !profile?.iti_id || !profile?.industry_id) return;

      try {
        const path = `industries_by_trade_and_iti/${profile.trade_id}/${profile.iti_id}`;
        const industries = await api.options(path);
        if (cancelled) return;

        const site = industries.find(item => String(item.id) === String(profile.industry_id));
        setIndustry(site);
        if (!site) setIndustryError('Your saved industry is unavailable for this ITI and trade. Review your profile.');
      } catch (err) {
        if (!cancelled) setIndustryError(err.message);
      }
    }

    loadIndustry();
    return () => { cancelled = true; };
  }, [api, profile?.iti_id, profile?.trade_id, profile?.industry_id, revision]);

  /**
   * Run one action at a time so a second tap cannot submit it twice.
   * Disable buttons while it runs and show its error if it fails.
   */
  const runAction = useCallback(async (action, showError = setError) => {
    if (actionInProgress.current) return;
    actionInProgress.current = true;
    refreshSequence.current++;
    setBusy(true);
    setError('');
    try {
      await action();
    } catch (err) {
      showError(err.message);
    } finally {
      actionInProgress.current = false;
      setBusy(false);
    }
  }, []);
  /**
   * POST /logout-time sends the trainee and attendance IDs. A successful reply
   * shows Checked Out. On failure, reload the record and show the checkout error.
   */
  const checkout = useCallback(() => runAction(async () => {
    try {
      const updatedRecord = await api.checkOut(attendance);
      setAttendance(updatedRecord);
    } catch (err) {
      await refresh();
      throw err;
    }
  }), [api, attendance, refresh, runAction]);
  const active = !!attendance?.checkin_time && !attendance.checkout_time;
  const start = Date.parse(attendance?.checkin_time);
  /** Tick the visible timer once per second while the attendance record is active. */
  useEffect(() => {
    if (!active) return;
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [active, start]);
  /**
   * After 16 hours, call checkout once for this record (POST /logout-time).
   * It sends the trainee and attendance IDs and updates the status or shows an error.
   */
  useEffect(() => {
    if (ready && active && now - start >= LIMIT * 1000 && !actionInProgress.current && lastAutoCheckoutId.current !== attendance.id) {
      lastAutoCheckoutId.current = attendance.id;
      checkout();
    }
  }, [ready, active, now, start, attendance, checkout]);

  /**
   * Capture or select a local image, validate its type and size, and store it
   * for preview and upload. Cancellation leaves the selection as it was.
   */
  function choosePhoto(camera) {
    return runAction(async () => {
      setPhotoError('');
      const options = { mediaTypes: ['images'] };
      let result;
      if (camera) {
        const permission = await ImagePicker.requestCameraPermissionsAsync();
        if (!permission.granted) throw new Error('Camera access is required to take a photo.');
        result = await ImagePicker.launchCameraAsync({ ...options, quality: 0.8, cameraType: ImagePicker.CameraType.front });
      } else {
        // Ask iOS for a compatible copy of HEIC photos. Check the actual file below.
        if (Platform.OS === 'ios') {
          options.preferredAssetRepresentationMode = ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Compatible;
        }
        result = await ImagePicker.launchImageLibraryAsync({ ...options, quality: 1 });
      }
      if (result.canceled) return;
      const asset = result.assets?.[0];
      if (!asset?.uri) throw new Error('Could not read this photo. Please choose another one.');
      const file = new File(asset.uri);
      const ext = (asset.fileName || asset.uri).split('.').pop().toLowerCase();
      const typesByExtension = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };
      const type = (asset.mimeType || file.type || typesByExtension[ext] || '').toLowerCase();
      if (!['image/jpeg', 'image/jpg', 'image/png', 'image/webp'].includes(type)) {
        throw new Error('Unsupported photo format. Choose a JPG, PNG or WebP photo.');
      }
      validateAttendancePhotoSize(file, 'Selection');
      setPhoto({ uri: asset.uri, type, name: asset.fileName || 'attendance.' + type.split('/')[1] });
    }, setPhotoError);
  }
  /**
   * POST /trainee/upload-attendance-image sends the chosen photo and both IDs.
   * Clear the preview when it succeeds. Keep the photo and show a retry message
   * if it fails, since attendance has already been recorded.
   */
  async function upload(record) {
    try {
      const updated = await api.photo(record, photo);
      setAttendance(updated);
      setPhoto(null);
    } catch (err) {
      throw new Error('Attendance recorded. Photo upload needs a retry. ' + err.message);
    }
  }
  /**
   * POST /trainee/attendance/post sends trainee details, assignment IDs, and
   * verified coordinates. Start the timer and upload the photo only after the
   * server confirms check-in. On failure, reload attendance and show the error.
   */
  function checkIn(coords) {
    setModal(false);
    runAction(async () => {
      let record;
      try {
        record = await api.checkIn(profile, coords);
      } catch (err) {
        await refresh();
        throw err;
      }
      const confirmedAt = Date.now();
      setNow(confirmedAt);
      setSessionCheckIn({ id: record.id, startedAt: confirmedAt });
      lastAttendanceId.current = record.id;
      setAttendance(record);
      await upload(record);
    });
  }

  /**
   * Pull down to GET /trainee/{registration}. Show updated details or an error, then stop the spinner.
   */
  function handlePullToRefresh() {
    return runAction(() => refresh({ fromPull: true }));
  }

  /**
   * Retry GET /trainee/{registration}. Clear the old error and show the record or a new error.
   */
  function reloadProfile() {
    setError('');
    refresh();
  }

  /**
   * After PUT /trainee/update-profile succeeds, return to Today and refresh the
   * assignment and details (GET /trainee/{registration}). A save error stays in the form.
   */
  function handleProfileSaved(savedProfile) {
    setProfile(savedProfile);
    setTab('today');
    setError('');
    reloadAssignment();
    refresh();
    scroll.current?.scrollTo({ y: 0 });
  }

  /**
   * Run the industry lookup again (GET /trainee/industries_by_trade_and_iti/{trade_id}/{iti_id}).
   * The lookup shows the assigned industry or a retry message.
   */
  function reloadAssignment() {
    setRevision(previous => previous + 1);
  }

  /**
   * Retry POST /trainee/upload-attendance-image for the selected photo and record.
   * Success clears the preview. Failure keeps it available for another attempt.
   */
  function retryPhotoUpload() {
    return runAction(() => upload(attendance));
  }

  /**
   * Ask before calling POST /logout-time for the active record. Confirming updates
   * the attendance status or shows an error. Cancelling leaves the timer running.
   */
  function confirmCheckout() {
    Alert.alert('Check out?', 'Finish today’s attendance.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Check out', onPress: checkout },
    ]);
  }

  /** Choose the profile view and derive elapsed time for a check-in confirmed in this session. */
  const editable = tab === 'profile' || (profile && !complete(profile) && tab === 'today' && !attendance);
  let elapsed = '00:00:00';
  if (sessionCheckIn && sessionCheckIn.id === attendance?.id) {
    if (active) {
      const secondsSinceCheckIn = Math.floor((now - sessionCheckIn.startedAt) / 1000);
      const secondsToDisplay = Math.min(LIMIT, Math.max(0, secondsSinceCheckIn));
      elapsed = duration(secondsToDisplay);
    } else {
      elapsed = attendance.hours_logged || elapsed;
    }
  }
  /**
   * Render navigation, refresh and retry controls, and the active tab. The
   * location modal passes verified coordinates to checkIn on confirmation.
   */
  return <SafeAreaView style={[styles.screen, { backgroundColor: '#fff', paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight : 0 }]}>
    <StatusBar barStyle="dark-content" />
    <View style={{ flex: 1 }}>
      <View style={{ flex: 1 }} importantForAccessibility={menuOpen ? 'no-hide-descendants' : 'auto'} accessibilityElementsHidden={menuOpen}>
        <TraineeHeader open={menuOpen} disabled={busy || savingProfile} onToggle={() => setMenuOpen(true)}
          onLayout={event => setHeaderHeight(event.nativeEvent.layout.height)} />
        <ScrollView ref={scroll} keyboardShouldPersistTaps="handled"
          refreshControl={tab === 'today' && !editable && !modal && (ready || refreshing) ? (
            <RefreshControl refreshing={refreshing} onRefresh={handlePullToRefresh} />
          ) : undefined}
          contentContainerStyle={[styles.page, { paddingHorizontal: 16 * scale, paddingTop: 14.5 * scale, gap: 22 * scale }]}>
          {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
          {!ready && <View style={styles.card}>{error ? <Action title="Reload trainee record" onPress={reloadProfile} /> : <ActivityIndicator />}</View>}
          {ready && tab === 'history' && <AttendanceHistory api={api} traineeId={trainee.id} onBack={() => setTab('today')} />}
          {ready && tab !== 'history' && <>
            <AttendanceCard elapsed={elapsed} active={active} checkedOut={!!attendance?.checkout_time} />
            {editable ? <TraineeProfile api={api} profile={profile} onSavingChange={setSavingProfile} onSaved={handleProfileSaved}
              onCancel={complete(profile) || attendance ? () => setTab('today') : undefined} />
              : <TraineeSummary profile={profile} industry={industry} />}
          </>}
          {ready && !editable && tab === 'today' && <View style={[styles.card, attendanceStyles.card]}>
            <Text style={styles.heading}>Attendance actions</Text>
            {!!industryError && <><Text style={styles.error}>{industryError}</Text><Action secondary title="Reload assignment" onPress={reloadAssignment} /></>}
            {(!attendance || !attendance.image_url) && <>
              <Text style={styles.label}>{attendance ? 'Attendance photo pending' : 'Attendance photo (up to 5 MB)'}</Text>
              {photo && <Image key={photo.uri} source={{ uri: photo.uri }} style={{ height: 132, borderRadius: 8 }} resizeMode="contain"
                onError={() => {
                  setPhoto(null);
                  setPhotoError('Could not display this photo. Please choose another one.');
                }} />}
              {!!photoError && <Text accessibilityRole="alert" style={styles.error}>{photoError}</Text>}
              <View style={attendanceStyles.photoRow}>
                <Action title="Take photo" style={attendanceStyles.photoButton} secondary disabled />
                <Action title="Choose photo" style={attendanceStyles.photoButton} secondary disabled={busy} onPress={() => choosePhoto(false)} />
              </View>
              {attendance?.checkin_time && <Action title="Upload photo" disabled={busy || !photo} onPress={retryPhotoUpload} />}
            </>}
            {!attendance && <Action title="Check In" disabled={busy || !photo} onPress={() => setModal(true)} />}
            {active && <Action title="Check out" disabled={busy} onPress={confirmCheckout} />}
            {busy && !refreshing && <ActivityIndicator />}
          </View>}
        </ScrollView>
      </View>
      <AccountMenu visible={menuOpen} top={headerHeight} onClose={() => setMenuOpen(false)} onSelect={selectMenu} />
    </View>
    {modal && ready && !attendance && <CurrentLocationModal visible industryData={industry} industryError={industryError} onClose={() => setModal(false)} onConfirmLocation={checkIn} />}
  </SafeAreaView>;
}
