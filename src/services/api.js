/**
 * Screens call these functions to talk to the DST backend. Each function sends
 * one request and returns the data the screen needs, or throws an error the
 * screen can show. The shared request function adds the base URL and login token.
 *
 * Client methods and routes:
 * - login       POST /trainee/login
 * - profile     GET  /trainee/{registration}
 * - options     GET  /trainee/{picklistPath}
 * - saveProfile PUT  /trainee/update-profile
 * - checkIn     POST /trainee/attendance/post
 * - photo       POST /trainee/upload-attendance-image
 * - checkOut    POST /logout-time
 * - history     GET  /trainee/attendance/get
 *
 * The options method serves get_district_picklist, get_iti_picklist/{district},
 * trades_by_iti/{iti_id}, and industries_by_trade_and_iti/{trade_id}/{iti_id}.
 */
import { File, UploadType } from 'expo-file-system';
import { CONFIG } from '../constants/config';
import { getDeviceId } from './device';
import { validateAttendancePhotoSize } from './attendancePhoto';

/**
 * POST /trainee/upload-attendance-image sends the file on the phone as image_url
 * along with trainee_id and attendance_id. Pass the reply back to photo() so
 * the screen can show the saved attendance or offer another upload attempt.
 */
async function uploadPhoto(url, upload, headers, signal) {
  const { image, record } = upload;
  const file = new File(image.uri);
  validateAttendancePhotoSize(file, 'Before upload');
  const response = await file.upload(url, {
    httpMethod: 'POST',
    uploadType: UploadType.MULTIPART,
    fieldName: 'image_url',
    mimeType: image.type,
    parameters: { trainee_id: String(record.trainee_id), attendance_id: String(record.id) },
    headers,
    signal,
  });
  return new Response(response.body || null, { status: response.status });
}

/**
 * Prepare the API functions for this phone. After login, requests include the
 * trainee's token. If the server reports an expired session, App shows the login screen.
 */
export function createClient(token, onExpired) {
  const deviceId = getDeviceId();
  /**
   * Send a request to CONFIG.API_URL plus the path supplied by the caller.
   * Read the JSON reply. If the server reports an error or takes too long,
   * throw a message for the calling screen to display.
   */
  async function request(path, { method = 'GET', json, form, upload } = {}) {
    const headers = { 'x-device-id': deviceId, Accept: 'application/json' };
    if (token) headers.Authorization = 'Bearer ' + token;
    if (json) headers['Content-Type'] = 'application/json';
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), CONFIG.TIMEOUT_MS);
    // Log only route names, never query values or path parameters.
    let debugLabel;
    if (__DEV__) {
      const route = path.split('?')[0]
        .replace(/^\/trainee\/(get_iti_picklist|trades_by_iti|industries_by_trade_and_iti)\/.+$/, '/trainee/$1/:params')
        .replace(/^\/trainee\/(?!(?:login|update-profile|upload-attendance-image|get_district_picklist)$)[^/]+$/, '/trainee/:registration');
      debugLabel = `${upload ? 'POST' : method} ${route}`;
    }
    try {
      const url = CONFIG.API_URL + path;
      if (__DEV__) console.info('[DST API]', debugLabel, 'started');
      let response;
      if (upload) {
        response = await uploadPhoto(url, upload, headers, controller.signal);
      } else {
        const requestBody = json ? JSON.stringify(json) : form;
        response = await fetch(url, { method, headers, signal: controller.signal, body: requestBody });
      }
      const body = await response.json().catch(() => ({}));
      if (__DEV__) console.info('[DST API]', debugLabel, { status: response.status, success: response.ok && body.success === true });
      if (!response.ok || body.success !== true) {
        const message = body.message || body.msg || body.error || 'Request failed (HTTP ' + response.status + ').';
        if (token && response.status === 401 && body.code) onExpired?.(message);
        throw new Error(message);
      }
      return body;
    } catch (error) {
      if (__DEV__) console.info('[DST API]', debugLabel, error.name === 'AbortError' ? 'timed out' : 'failed');
      if (error.name === 'AbortError') throw new Error('The server timed out. Refresh to check the latest record.');
      throw error;
    } finally {
      clearTimeout(timeout);
    }
  }

  /** Build form fields from non-null values, converting each value to a string. */
  function multipart(fields) {
    const form = new FormData();
    Object.entries(fields).forEach(([key, value]) => {
      if (value != null) form.append(key, String(value));
    });
    return form;
  }

  const encode = encodeURIComponent;
  return {
    /**
     * POST /trainee/login checks the username and password. A valid reply opens
     * Trainee Details. A failed or incomplete reply shows a login alert.
     */
    async login(username, password) {
      const result = await request('/trainee/login', { method: 'POST', json: { username, password } });
      if (!result.token || !result.trainee?.id || !result.trainee.registration_id) throw new Error('Login returned an incomplete trainee record.');
      return result;
    },
    /**
     * GET /trainee/{registration} loads the trainee and attendance using the
     * registration ID. The screen shows the returned details or an error message.
     */
    async profile(registration) {
      const result = await request('/trainee/' + encode(registration));
      return result.trainee;
    },
    /**
     * GET /trainee/{path} loads choices such as industries for a trade and ITI.
     * The profile form shows the choices, or the attendance screen shows the
     * assigned industry. Both screens offer a retry if the lookup fails.
     */
    async options(path) {
      const result = await request('/trainee/' + path);
      return result.data;
    },
    /**
     * PUT /trainee/update-profile sends the form fields, including registration
     * and assignment IDs. Success returns to Today. Failure shows an error in the form.
     */
    async saveProfile(fields) {
      const result = await request('/trainee/update-profile', { method: 'PUT', form: multipart(fields) });
      return result.data;
    },
    /**
     * POST /trainee/attendance/post sends the trainee's details, assignment,
     * GPS coordinates, and Pending status. A confirmed check-in starts the timer
     * and allows the photo upload. On failure the screen refreshes and shows the error.
     */
    async checkIn(profile, coords) {
      const { registration_id, name, batch_of_trade, iti_id, trade_id, industry_id, district_of_ITI } = profile;
      const form = multipart({
        registration_id, name, batch_of_trade, iti_id, trade_id, industry_id,
        district: district_of_ITI,
        latitude: coords.latitude,
        longitude: coords.longitude,
        status: 'Pending',
      });
      const { data } = await request('/trainee/attendance/post', { method: 'POST', form });
      if (!data?.id || data.trainee_id !== profile.id || !data.checkin_time) throw new Error('Check-in response incomplete. Refresh your attendance.');
      return data;
    },
    /**
     * POST /trainee/upload-attendance-image sends the photo and both record IDs.
     * The screen clears the preview after receiving a matching record with an HTTPS
     * photo URL. If the upload fails, the trainee can retry with the selected photo.
     */
    async photo(record, image) {
      if (!record?.id || !record.trainee_id || !record.checkin_time || !image?.uri) {
        throw new Error('A confirmed check-in and a photo are required.');
      }
      const { data } = await request('/trainee/upload-attendance-image', { upload: { record, image } });
      if (data?.id !== record.id || data.trainee_id !== record.trainee_id || !/^https:\/\//i.test(data.image_url || '')) {
        throw new Error('The server did not return a photo URL for this attendance record.');
      }
      return data;
    },
    /**
     * POST /logout-time sends trainee_id and attendance_id. A matching record
     * with a checkout time stops the timer. On failure the screen refreshes the
     * attendance record and shows the error.
     */
    async checkOut(row) {
      const { data } = await request('/logout-time', { method: 'POST', json: { trainee_id: row.trainee_id, attendance_id: row.id } });
      if (!data?.checkout_time || data.id !== row.id) throw new Error('Check-out response incomplete. Refresh your attendance.');
      return data;
    },
    /**
     * GET /trainee/attendance/get loads up to 10 records for a trainee, page,
     * and date range (YYYY-MM-DD). History shows the records, an empty list
     * message, or the error if the request fails.
     */
    history(traineeId, page, startDate, endDate) {
      if (!traineeId) throw new Error('Trainee ID missing.');
      return request('/trainee/attendance/get?trainee_id=' + encode(traineeId) + '&page=' + page +
        '&limit=10&startDate=' + encode(startDate) + '&endDate=' + encode(endDate));
    },
  };
}
