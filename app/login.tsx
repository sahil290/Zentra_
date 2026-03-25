import { Colors, Font, Radius, Shadow } from "@/constants/theme";
import { supabase } from "@/lib/supabase";
import { router } from "expo-router";
import React, { useState } from "react";
import {
  KeyboardAvoidingView, Platform, StyleSheet, Text,
  TextInput, TouchableOpacity, View, ScrollView,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { BlurView } from "expo-blur";
import { LinearGradient } from "expo-linear-gradient";
import { Feather } from "@expo/vector-icons";
import { useAlert } from "@/components/GlassAlert";
import { useLocalSearchParams } from "expo-router";

export default function LoginScreen() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [focusedField, setFocusedField] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const { showError } = useAlert();
  const { next } = useLocalSearchParams();

  const handleLogin = async () => {
    if (!email || !password) return showError('Missing Fields', 'Please fill in all fields.');
    setLoading(true);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setLoading(false);
    if (error) return showError('Login Failed', error.message);
    router.replace((next as any) || "/(tabs)");
  };

  const inputStyle = (field: string) => [
    styles.inputWrap,
    focusedField === field && styles.inputFocused,
  ];

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={styles.kav}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>

          {/* Logo */}
          <View style={styles.logoBlock}>
            <Text style={styles.logo}>ZENTRA</Text>
            <Text style={styles.tagline}>THE VITAL PATH</Text>
          </View>

          {/* Glass Card Form */}
          <BlurView intensity={25} tint="light" style={styles.formGlass}>
            <View style={styles.form}>
              <Text style={styles.formTitle}>Welcome Back</Text>

              <View style={styles.fieldGroup}>
                <Text style={styles.label}>EMAIL ADDRESS</Text>
                <View style={inputStyle('email')}>
                  <Feather name="mail" size={16} color={focusedField === 'email' ? Colors.mint : Colors.whiteLow} style={styles.inputIcon} />
                  <TextInput
                    style={styles.input}
                    placeholder="you@emerald.com"
                    placeholderTextColor={Colors.whiteLow}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    value={email}
                    onChangeText={setEmail}
                    onFocus={() => setFocusedField('email')}
                    onBlur={() => setFocusedField(null)}
                  />
                </View>
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.label}>PASSPHRASE</Text>
                <View style={inputStyle('password')}>
                  <Feather name="lock" size={16} color={focusedField === 'password' ? Colors.mint : Colors.whiteLow} style={styles.inputIcon} />
                  <TextInput
                    style={[styles.input, { flex: 1 }]}
                    placeholder="••••••••"
                    placeholderTextColor={Colors.whiteLow}
                    secureTextEntry={!showPassword}
                    value={password}
                    onChangeText={setPassword}
                    onFocus={() => setFocusedField('password')}
                    onBlur={() => setFocusedField(null)}
                  />
                  <TouchableOpacity onPress={() => setShowPassword(p => !p)} style={styles.eyeBtn}>
                    <Feather name={showPassword ? "eye-off" : "eye"} size={16} color={Colors.whiteLow} />
                  </TouchableOpacity>
                </View>
              </View>

              <TouchableOpacity
                style={[styles.btnWrap, loading && { opacity: 0.6 }]}
                onPress={handleLogin}
                disabled={loading}
                activeOpacity={0.88}
              >
                <LinearGradient
                  colors={[Colors.mint, Colors.emerald]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={styles.btn}
                >
                  <Text style={styles.btnText}>{loading ? "VERIFYING..." : "ENTER FOREST"}</Text>
                </LinearGradient>
              </TouchableOpacity>
            </View>
          </BlurView>

          {/* Footer */}
          <TouchableOpacity onPress={() => router.push("/register")} style={styles.footerLink}>
            <Text style={styles.footerText}>
              NEW WALKER?{" "}
              <Text style={styles.footerAccent}>BEGIN JOURNEY</Text>
            </Text>
          </TouchableOpacity>

        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "transparent" },
  kav: { flex: 1 },
  scroll: { flexGrow: 1, justifyContent: "center", paddingHorizontal: 24, paddingVertical: 40 },
  logoBlock: { alignItems: "center", marginBottom: 40 },
  logo: {
    fontFamily: Font.black, fontSize: 32, color: Colors.white,
    letterSpacing: 10, marginBottom: 8,
  },
  tagline: {
    fontFamily: Font.light, fontSize: 11, color: Colors.mint,
    letterSpacing: 4, textTransform: "uppercase",
  },
  formGlass: {
    borderRadius: Radius.xl, overflow: "hidden",
    borderWidth: 1, borderColor: Colors.glassBorder,
    marginBottom: 32, ...Shadow.card,
  },
  form: { padding: 32 },
  formTitle: {
    fontFamily: Font.bold, fontSize: 24, color: Colors.white,
    marginBottom: 28, letterSpacing: -0.5,
  },
  fieldGroup: { marginBottom: 20 },
  label: {
    fontFamily: Font.light, fontSize: 10, color: Colors.textMuted,
    textTransform: "uppercase", letterSpacing: 1.2, marginBottom: 10,
  },
  inputWrap: {
    flexDirection: "row", alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.06)",
    borderRadius: Radius.md, borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    paddingHorizontal: 16, paddingVertical: 16,
  },
  inputFocused: { borderColor: Colors.accentBorder, backgroundColor: "rgba(255,255,255,0.10)" },
  inputIcon: { marginRight: 12 },
  input: { flex: 1, fontSize: 15, fontFamily: Font.regular, color: Colors.white },
  eyeBtn: { padding: 4 },
  btnWrap: { borderRadius: Radius.full, overflow: "hidden", marginTop: 12, ...Shadow.glow },
  btn: { paddingVertical: 18, alignItems: "center", justifyContent: "center" },
  btnText: { fontFamily: Font.black, fontSize: 14, color: "#FFF", letterSpacing: 3 },
  footerLink: { alignItems: "center" },
  footerText: { fontFamily: Font.light, fontSize: 12, color: Colors.textMuted, letterSpacing: 1.5 },
  footerAccent: { color: Colors.emerald, fontFamily: Font.bold },
});
