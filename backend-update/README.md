# Apply the attendance photo update

From the Express backend directory containing `controller/trainee/index.js`, run the following command. Replace the quoted path with the path to the patch in your extracted mobile project.

```sh
patch -p1 < "/path/to/MedhaDST-mobile/backend-update/attendance-photo.patch"
```

Restart or redeploy the backend using its existing database and S3 configuration. The mobile app must point to that backend through `EXPO_PUBLIC_API_URL`.

The mobile app first submits the location and trainee details to `POST /trainee/attendance/post`. After a successful check-in, it uploads the selected photo to `POST /trainee/upload-attendance-image` as the multipart field `image_url`, alongside `attendance_id` and `trainee_id`.

The backend verifies the authenticated trainee and today's check-in before writing the image to S3. A successful upload response includes the S3 URL in both `s3_url` and `data.image_url`. Retrying an upload for a record that already has a photo returns its saved URL. If the upload fails, use **Upload photo** on the recorded attendance to retry.
