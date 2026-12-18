const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

export function validateAttendancePhotoSize(file, stage) {
  const size = file.size;
  const readable = Number.isFinite(size) && size > 0;
  if (__DEV__) {
    const result = !readable ? 'size unavailable' : size > MAX_PHOTO_BYTES ? 'too large' : 'accepted';
    console.info('[DST Photo]', stage, { sizeBytes: size, limitBytes: MAX_PHOTO_BYTES, result });
  }
  if (!readable) {
    throw new Error('Could not read the photo size. Please choose the photo again.');
  }
  if (size > MAX_PHOTO_BYTES) {
    throw new Error('Choose a photo of 5 MB or smaller.');
  }
}
