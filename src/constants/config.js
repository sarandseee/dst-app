export const CONFIG = {
  API_URL: (process.env.EXPO_PUBLIC_API_URL || 'http://192.168.0.104:4000/v1/api').replace(/\/+$/, ''),
  TIMEOUT_MS: 20000,
};
