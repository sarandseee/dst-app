import { File, Paths } from 'expo-file-system';
import { uuid } from 'expo-modules-core';

export function getDeviceId() {
  const file = new File(Paths.document, 'dst-installation-id');
  if (file.exists) {
    const saved = file.textSync().trim();
    if (saved) return saved;
  }
  const id = uuid.v4();
  file.write(id);
  return id;
}
