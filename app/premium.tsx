import { useAlert } from '@/components/GlassAlert';
import { Colors, Font, Radius, Shadow } from '@/constants/theme';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/lib/supabase';
import { Feather, FontAwesome5 } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import React, { useState } from 'react';
import { ActivityIndicator, Dimensions, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Animated, {
  FadeInUp
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

const PREMIUM_PRICE = 7.99;

const FEATURES = [
  { id: '1', title: 'AI Meal Scanner', description: 'Instantly know your macros and calories with a single photo.', icon: 'camera' as const, pack: 'Feather' },
  { id: '2', title: 'AI Audio Coach', description: 'Personalized voice guidance from our elite AI fitness models.', icon: 'robot' as const, pack: 'FontAwesome5' },
  { id: '3', title: 'Double Rewards', description: 'Earn 2x Emeralds on every step challenge you participate in.', icon: 'gem' as const, pack: 'FontAwesome5' },
  { id: '4', title: 'VIP Profile Status', description: 'Stand out on the leaderboards with an exclusive premium crown.', icon: 'crown' as const, pack: 'FontAwesome5' },
];

export default function Premium() {
  const router = useRouter();
  const { user, profile, refreshProfile } = useAuth();
  const [isProcessing, setIsProcessing] = useState(false);
  const { showAlert, showError, showSuccess, showInfo } = useAlert();

  const handleSubscribe = async () => {
    if (!user || isProcessing) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setIsProcessing(true);

    try {
      const checkoutUrl = `https://zentra-six-tau.vercel.app/pay?uid=${user.id}&amount=${PREMIUM_PRICE}&name=Zentra%20Premium&desc=Lifetime%20Premium%20Unlock&scheme=zentra`;

      const result = await WebBrowser.openBrowserAsync(checkoutUrl);

      if (result.type !== 'cancel' && result.type !== 'dismiss') {
        showInfo('Verifying...', 'Checking your subscription status...');

        let verified = false;
        // Poll up to 5 times (10 seconds)
        for (let i = 0; i < 5; i++) {
          await new Promise(r => setTimeout(r, 2000));
          const { data } = await supabase
            .from('profiles')
            .select('is_subscribed')
            .eq('id', user.id)
            .single();

          if (data?.is_subscribed) {
            verified = true;
            break;
          }
        }

        if (verified) {
          await refreshProfile();
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          showSuccess('Welcome to Premium! 👑', 'All AI and VIP features are now unlocked.');
          setTimeout(() => {
            if (router.canGoBack()) {
              router.back();
            } else {
              router.replace('/(tabs)' as any);
            }
          }, 2000);
        } else {
          showInfo('Pending Confirmation', 'Your payment is still processing. Check back soon!');
          // Ensure they don't get trapped on this screen if they didn't pay
        }
      }
    } catch (e: any) {
      console.error('Checkout Error:', e);
      showError('Error', 'Failed to initiate checkout.');
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Background Aurora */}
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: 0.15 }]}>
        <LinearGradient
          colors={['transparent', Colors.emerald, 'transparent']}
          style={{ flex: 1 }}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
        />
      </Animated.View>

      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => router.canGoBack() ? router.back() : router.replace('/(tabs)' as any)}
          style={styles.backBtn}
          activeOpacity={0.7}
        >
          <Feather name="x" size={24} color={Colors.white} />
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => router.canGoBack() ? router.back() : router.replace('/(tabs)' as any)}
          style={styles.skipBtn}
          activeOpacity={0.7}
        >
          <Text style={styles.skipText}>Not Now</Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Crown Icon */}
        <Animated.View entering={FadeInUp.delay(100).duration(800)} style={styles.iconContainer}>
          <View style={styles.glowCircle} />
          <BlurView intensity={30} tint="light" style={styles.iconGlass}>
            <FontAwesome5 name="crown" size={48} color={Colors.mint} />
          </BlurView>
        </Animated.View>

        {/* Titles */}
        <Animated.View entering={FadeInUp.delay(200).duration(800)} style={styles.titleContainer}>
          <Text style={styles.subtitle}>ELEVATE YOUR JOURNEY</Text>
          <Text style={styles.title}>ZENTRA PREMIUM</Text>
          <Text style={styles.priceText}>Unlock everything for a lifetime payment of ${PREMIUM_PRICE}</Text>
        </Animated.View>

        {/* Features List */}
        <View style={styles.featuresContainer}>
          {FEATURES.map((feat, i) => (
            <Animated.View key={feat.id} entering={FadeInUp.delay(300 + (i * 100)).duration(800)} style={styles.featureRow}>
              <View style={styles.featureIconWrap}>
                {feat.pack === 'Feather' ? (
                  <Feather name={feat.icon as any} size={20} color={Colors.mint} />
                ) : (
                  <FontAwesome5 name={feat.icon as any} size={20} color={Colors.mint} />
                )}
              </View>
              <View style={styles.featureTextWrap}>
                <Text style={styles.featureTitle}>{feat.title}</Text>
                <Text style={styles.featureDesc}>{feat.description}</Text>
              </View>
            </Animated.View>
          ))}
        </View>

      </ScrollView>

      {/* Sticky Footer */}
      <Animated.View entering={FadeInUp.delay(800).duration(800)} style={styles.footer}>
        <BlurView intensity={25} tint="dark" style={styles.footerGlass}>
          <TouchableOpacity
            style={styles.subscribeBtn}
            activeOpacity={0.88}
            onPress={handleSubscribe}
            disabled={isProcessing}
          >
            <LinearGradient
              colors={[Colors.mint, Colors.emerald]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.subscribeBtnGradient}
            >
              {isProcessing ? (
                <ActivityIndicator color="#FFF" />
              ) : (
                <Text style={styles.subscribeBtnText}>UNLOCK PREMIUM</Text>
              )}
            </LinearGradient>
          </TouchableOpacity>
          <Text style={styles.disclaimerText}>Powered by Razorpay Secure Checkout</Text>
        </BlurView>
      </Animated.View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: { paddingHorizontal: 20, paddingTop: 10, paddingBottom: 10, zIndex: 10, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  backBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.1)', justifyContent: 'center', alignItems: 'center' },
  skipBtn: { paddingHorizontal: 12, paddingVertical: 8 },
  skipText: { fontFamily: Font.bold, color: Colors.textMuted, fontSize: 13, letterSpacing: 1 },

  scrollContent: { paddingHorizontal: 24, paddingBottom: 160 },

  iconContainer: { alignItems: 'center', marginTop: 20, marginBottom: 40, position: 'relative' },
  glowCircle: { position: 'absolute', width: 140, height: 140, borderRadius: 70, backgroundColor: Colors.mint, opacity: 0.15, top: 0, shadowColor: Colors.mint, shadowRadius: 40, shadowOpacity: 0.5, shadowOffset: { width: 0, height: 0 } },
  iconGlass: { width: 120, height: 120, borderRadius: 60, overflow: 'hidden', justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: Colors.glassBorder, ...Shadow.card, backgroundColor: 'rgba(52,211,153,0.05)' },

  titleContainer: { alignItems: 'center', marginBottom: 40 },
  subtitle: { fontFamily: Font.light, fontSize: 11, color: Colors.mint, letterSpacing: 4, marginBottom: 8 },
  title: { fontFamily: Font.black, fontSize: 32, color: Colors.white, letterSpacing: -1, marginBottom: 16, textAlign: 'center' },
  priceText: { fontFamily: Font.regular, fontSize: 14, color: Colors.textSecondary, textAlign: 'center', lineHeight: 22 },

  featuresContainer: { gap: 24 },
  featureRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.03)', padding: 16, borderRadius: 20, borderWidth: 1, borderColor: 'rgba(255,255,255,0.05)' },
  featureIconWrap: { width: 48, height: 48, borderRadius: 24, backgroundColor: 'rgba(52,211,153,0.1)', justifyContent: 'center', alignItems: 'center', marginRight: 16, borderWidth: 1, borderColor: 'rgba(52,211,153,0.2)' },
  featureTextWrap: { flex: 1 },
  featureTitle: { fontFamily: Font.black, fontSize: 15, color: Colors.white, letterSpacing: 0.5, marginBottom: 4 },
  featureDesc: { fontFamily: Font.regular, fontSize: 13, color: Colors.textSecondary, lineHeight: 18 },

  footer: { position: 'absolute', bottom: 0, width: '100%' },
  footerGlass: { paddingHorizontal: 24, paddingTop: 24, paddingBottom: 40, borderTopWidth: 1, borderTopColor: Colors.glassBorder },
  subscribeBtn: { borderRadius: Radius.full, overflow: 'hidden', ...Shadow.glow, marginBottom: 16 },
  subscribeBtnGradient: { paddingVertical: 18, alignItems: 'center', justifyContent: 'center' },
  subscribeBtnText: { fontFamily: Font.black, fontSize: 14, color: '#FFF', letterSpacing: 2 },
  disclaimerText: { fontFamily: Font.light, fontSize: 10, color: Colors.textMuted, textAlign: 'center', letterSpacing: 1 },
});
