# Medha DST trainee app

The Expo app uses the trainee routes in the supplied Medha DST Express backend. Start that backend with its configured database and image storage, then set the public API address for your device.

Inside the mobile project, create a file named `.env.local` with the following setting. Replace the example hostname with your backend hostname or, for a local Android development build, your computer’s reachable LAN address and backend port. Keep the `/v1/api` suffix. Use HTTPS for a deployed service. The original local development URL remains the fallback.

```dotenv
EXPO_PUBLIC_API_URL=https://your-backend.example/v1/api
```

Install the locked dependencies and start Expo.

```sh
npm ci
npm start
```

Use a compatible Expo Go app or a development build. For a native build with a configured Android SDK run `npm run android`. On a Mac with Xcode run `npm run ios`. Restart Expo after changing the API setting.

Apply the included [backend attendance photo patch](backend-update/README.md) to the Express backend before testing photo uploads.

## Trainee workflow

Sign in with a backend trainee account. Complete and confirm your profile, including your district, ITI, trade and industry. Take or choose a JPG, PNG or WebP attendance photo up to 5 MB. Tap **Check In** below the photo controls and allow location access. The modal shows your coordinates and the assigned industry’s coordinates. **Record Attendance** becomes available when the measured distance is at most 25 m. Outside that radius, move closer and tap **Check location again**. Missing coordinates block submission.

The server records attendance first and attaches the photo in a separate request. If the upload fails, use **Upload photo** on the existing record. After an app restart, sign in and choose the photo again if it still needs uploading. Check-out displays the server's logged hours. History supports date filters and pagination. The 16-hour automatic check-out requires an active app session and a reachable backend.

The dashboard timer starts at 00:00:00 for each login. A successful check-in during that session starts the timer. Existing attendance records still control check-out and photo retries.
