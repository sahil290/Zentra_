import { Colors } from "@/constants/theme";
import { Lato_300Light, Lato_400Regular, Lato_700Bold, Lato_900Black, useFonts } from "@expo-google-fonts/lato";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { LinearGradient } from "expo-linear-gradient";
import { AuthProvider, useAuth } from "@/hooks/useAuth";
import { AlertProvider } from "@/components/GlassAlert";
import { View, StyleSheet } from "react-native";

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    Lato_300Light,
    Lato_400Regular,
    Lato_700Bold,
    Lato_900Black,
  });

  useEffect(() => {
    if (fontsLoaded) SplashScreen.hideAsync();
  }, [fontsLoaded]);

  if (!fontsLoaded) return null;

  return (
    <AlertProvider>
      <AuthProvider>
        <RootLayoutContent />
      </AuthProvider>
    </AlertProvider>
  );
}

function RootLayoutContent() {
  const { user, profile, refreshProfile } = useAuth();

  return (
    <View style={{ flex: 1 }}>
      <LinearGradient
        colors={Colors.gradientBg as any}
        start={{ x: 0.1, y: 0.1 }}
        end={{ x: 0.9, y: 0.9 }}
        style={StyleSheet.absoluteFill}
      />
      <View style={styles.radialHighlight} />
      
      <StatusBar style="light" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: 'transparent' } }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="onboarding" />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="login" />
        <Stack.Screen name="register" />
        <Stack.Screen name="stats" options={{ presentation: 'modal' }} />
      </Stack>
    </View>
  );
}

const styles = StyleSheet.create({
  radialHighlight: {
    position: 'absolute',
    top: -100,
    left: -100,
    width: 400,
    height: 400,
    borderRadius: 200,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    opacity: 0.8,
    // Note: Expo doesn't support radial-gradient directly without extra libs, 
    // using a soft translucent circle for the "highlight at the top-left" effect.
  }
});
