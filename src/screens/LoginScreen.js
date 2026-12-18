import React, { useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TextInput,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  Platform,
  KeyboardAvoidingView,
  Dimensions,
  useWindowDimensions,
  Image,
  ScrollView,
  SafeAreaView,
  StatusBar,
} from 'react-native';
import { createClient } from '../services/api';

const ANDROID_STATUS_BAR =
  StatusBar.currentHeight && StatusBar.currentHeight > 0
    ? StatusBar.currentHeight
    : 36;

export default function LoginScreen({ onLoginSuccess }) {
  const { width } = useWindowDimensions();
  const backgroundHeight = Dimensions.get('screen').height;
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleLogin = async () => {
    if (!username.trim() || !password.trim()) {
      Alert.alert('Error', 'Please enter both username and password.');
      return;
    }

    setIsLoading(true);
    try {
      const result = await createClient().login(username.trim(), password);
      onLoginSuccess(result.token, result.trainee);
    } catch (err) {
      Alert.alert('Login failed', err.message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <View style={styles.screen}>
      {/* Keep the collage at screen height as the keyboard shortens the form viewport. */}
      <Image
        source={require('../../assets/background.jpg')}
        style={[styles.backgroundImage, { width, height: backgroundHeight }]}
        resizeMode="cover"
        accessible={false}
        pointerEvents="none"
      />
      <StatusBar
        barStyle="dark-content"
        backgroundColor="transparent"
        translucent={true}
      />
      <SafeAreaView style={styles.safeArea}>
        <KeyboardAvoidingView
          behavior="padding"
          style={styles.screen}
        >
          <ScrollView
            style={styles.screen}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            bounces={false}
          >
            <View style={styles.card}>
              {/* Logo */}
              <Image
                source={require('../../assets/haryana_logo.png')}
                style={styles.logo}
              />

              {/* Title */}
              <Text style={styles.title}>Dual System of Training (DST)</Text>
              <Text style={styles.subtitle}>Trainee Login</Text>

              {/* Username */}
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>
                  Username<Text style={styles.asterisk}> *</Text>
                </Text>
                <TextInput
                  style={styles.input}
                  placeholder="Enter Username"
                  placeholderTextColor="#9ca3af"
                  value={username}
                  onChangeText={setUsername}
                  autoCapitalize="none"
                  autoCorrect={false}
                  editable={!isLoading}
                  returnKeyType="next"
                />
              </View>

              {/* Password */}
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>
                  Password<Text style={styles.asterisk}> *</Text>
                </Text>
                <TextInput
                  style={styles.input}
                  placeholder="Enter your Password"
                  placeholderTextColor="#9ca3af"
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry
                  autoCapitalize="none"
                  autoCorrect={false}
                  editable={!isLoading}
                  returnKeyType="done"
                  onSubmitEditing={handleLogin}
                />
              </View>

              {/* Login Button */}
              <TouchableOpacity
                style={[styles.loginButton, isLoading && styles.buttonDisabled]}
                onPress={handleLogin}
                disabled={isLoading}
              >
                {isLoading ? (
                  <ActivityIndicator color="#ffffff" />
                ) : (
                  <Text style={styles.loginButtonText}>Login</Text>
                )}
              </TouchableOpacity>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  backgroundImage: {
    position: 'absolute',
    top: 0,
    left: 0,
  },
  safeArea: {
    flex: 1,
    paddingTop: Platform.OS === 'android' ? ANDROID_STATUS_BAR + 8 : 0,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 24,
  },
  card: {
    flexShrink: 0,
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 8,
    width: '100%',
    maxWidth: 500,
    alignSelf: 'center',
  },
  logo: {
    width: 90,
    height: 100,
    resizeMode: 'contain',
    alignSelf: 'center',
    marginBottom: 16,
  },
  title: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#117A65', // Dark Teal
    textAlign: 'center',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#117A65',
    textAlign: 'center',
    marginBottom: 24,
  },
  inputGroup: {
    marginBottom: 16,
  },
  inputLabel: {
    fontSize: 13,
    color: '#374151',
    marginBottom: 6,
    fontWeight: '500',
  },
  asterisk: {
    color: 'red',
    fontSize: 13,
  },
  input: {
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 8,
    padding: 14,
    fontSize: 14,
    color: '#1f2937',
    backgroundColor: '#ffffff',
  },
  loginButton: {
    backgroundColor: '#117A65',
    borderRadius: 8,
    padding: 16,
    alignItems: 'center',
    marginTop: 8,
  },
  buttonDisabled: {
    opacity: 0.7,
  },
  loginButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: 'bold',
  },
});
