import React, { useMemo, useState } from 'react';
import { Alert } from 'react-native';
import LoginScreen from './src/screens/LoginScreen';
import TraineeDetailsScreen from './src/screens/TraineeDetailsScreen';
import { createClient } from './src/services/api';

export default function App() {
  const [session, setSession] = useState(null);
  const api = useMemo(() => session && createClient(session.token, (message) => {
    setSession(null);
    Alert.alert('Sign in again', message);
  }), [session]);

  if (!session) return <LoginScreen onLoginSuccess={(token, trainee) => setSession({ token, trainee })} />;
  return <TraineeDetailsScreen api={api} trainee={session.trainee} onLogout={() => setSession(null)} />;
}
