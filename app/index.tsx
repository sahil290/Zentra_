import { useEffect, useState } from 'react';
import { Redirect } from 'expo-router';
import { useAuth } from '@/hooks/useAuth';
import * as SecureStore from 'expo-secure-store';
import { View, ActivityIndicator } from 'react-native';
import { Colors } from '@/constants/theme';

export default function Index() {
  const { user, isLoading } = useAuth();
  const [hasSeenOnboarding, setHasSeenOnboarding] = useState<boolean | null>(null);

  useEffect(() => {
    SecureStore.getItemAsync('has_seen_onboarding').then(val => {
      setHasSeenOnboarding(val === 'true');
    });
  }, []);

  if (isLoading || hasSeenOnboarding === null) {
    return (
      <View style={{ flex: 1, backgroundColor: Colors.background, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" color={Colors.teal} />
      </View>
    );
  }

  // If logged in, go to tabs
  if (user) {
    return <Redirect href="/(tabs)" />;
  }

  // If not logged in but has completed onboarding, go to login
  if (hasSeenOnboarding) {
    return <Redirect href="/login" />;
  }

  // Otherwise, show onboarding
  return <Redirect href="/onboarding" />;
}
