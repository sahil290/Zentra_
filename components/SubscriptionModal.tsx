import { Colors, Font, Radius } from '@/constants/theme';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/lib/supabase';
import { Feather, Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import * as WebBrowser from 'expo-web-browser';
import React, { useState } from 'react';
import { ActivityIndicator, Alert, Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useAlert } from './GlassAlert';

interface SubscriptionModalProps {
  visible: boolean;
  onSuccess: () => void;
}

const SUBSCRIPTION_AMOUNT_USD = 7.99;
const SUBSCRIPTION_AMOUNT_DISPLAY = '$7.99';

export default function SubscriptionModal({ visible, onSuccess }: SubscriptionModalProps) {
  const { user, refreshProfile } = useAuth();
  const { showSuccess, showError } = useAlert();
  const [isProcessing, setIsProcessing] = useState(false);

  const handleSubscribe = async () => {
    if (!user) return;
    setIsProcessing(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    try {
      // Open Universal Gateway
      const paymentUrl = `https://zentra-six-tau.vercel.app/pay?uid=${user.id}&amount=${SUBSCRIPTION_AMOUNT_USD}&name=Zentra%20Premium&desc=Monthly%20Subscription&scheme=zentra`;
      const result = await WebBrowser.openBrowserAsync(paymentUrl);

      // Verify success after browser closes
      if (result.type !== 'cancel' && result.type !== 'dismiss') {
        showSuccess('Verifying... ⏳', 'Checking your subscription status...');

        let verified = false;
        // Poll for up to 10 seconds (5 attempts)
        for (let i = 0; i < 5; i++) {
          await new Promise(r => setTimeout(r, 2000));
          const { data: profile } = await supabase
            .from('profiles')
            .select('is_subscribed')
            .eq('id', user.id)
            .single();

          if (profile?.is_subscribed) {
            verified = true;
            break;
          }
        }

        if (verified) {
          await refreshProfile();
          onSuccess();
          showSuccess('Welcome to Premium! 🌿', 'You now have full access to Zentra.');
        } else {
          Alert.alert('Status Pending', 'Your payment is being confirmed. Please check back in a moment!');
        }
      }
    } catch (err: any) {
      console.error('Subscription Error:', err);
      showError('Subscription Failed', err.message || 'Unable to process payment.');
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade">
      <View style={styles.backdrop}>
        <BlurView intensity={60} tint="dark" style={StyleSheet.absoluteFill} />

        <View style={styles.content}>
          <LinearGradient
            colors={['rgba(52,211,153,0.15)', 'rgba(16,185,129,0.05)']}
            style={StyleSheet.absoluteFill}
          />

          <View style={styles.iconContainer}>
            <View style={styles.iconCircle}>
              <Ionicons name="sparkles" size={40} color={Colors.teal} />
            </View>
          </View>

          <Text style={styles.title}>Unlock Zentra Premium</Text>
          <Text style={styles.subtitle}>Join the forest guardians and get unlimited access to all features.</Text>

          <View style={styles.features}>
            <View style={styles.featureItem}>
              <Feather name="check-circle" size={18} color={Colors.teal} />
              <Text style={styles.featureText}>Unlimited Emerald Showdowns</Text>
            </View>
            <View style={styles.featureItem}>
              <Feather name="check-circle" size={18} color={Colors.teal} />
              <Text style={styles.featureText}>Advanced AI Coach History</Text>
            </View>
            <View style={styles.featureItem}>
              <Feather name="check-circle" size={18} color={Colors.teal} />
              <Text style={styles.featureText}>Detailed Health Analytics</Text>
            </View>
            <View style={styles.featureItem}>
              <Feather name="check-circle" size={18} color={Colors.teal} />
              <Text style={styles.featureText}>Exclusive Social Badges</Text>
            </View>
          </View>

          <View style={styles.priceContainer}>
            <Text style={styles.price}>{SUBSCRIPTION_AMOUNT_DISPLAY}</Text>
            <Text style={styles.period}>/month</Text>
          </View>

          <TouchableOpacity
            style={styles.button}
            onPress={handleSubscribe}
            disabled={isProcessing}
          >
            <LinearGradient
              colors={[Colors.mint, Colors.emerald]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.buttonGradient}
            >
              {isProcessing ? (
                <ActivityIndicator color="#000" />
              ) : (
                <>
                  <Text style={styles.buttonText}>Subscribe via Zentra Web</Text>
                  <Text style={styles.buttonSubtext}>Cards • UPI • Net Banking</Text>
                </>
              )}
            </LinearGradient>
          </TouchableOpacity>

          <Text style={styles.footerText}>Cancel anytime. Secure payment via Razorpay.</Text>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  content: {
    width: '100%',
    backgroundColor: 'rgba(20, 20, 20, 0.9)',
    borderRadius: Radius.xl,
    padding: 32,
    borderWidth: 1,
    borderColor: 'rgba(52, 211, 153, 0.2)',
    overflow: 'hidden',
    alignItems: 'center',
  },
  iconContainer: { marginBottom: 24 },
  iconCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: 'rgba(52, 211, 153, 0.1)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(52, 211, 153, 0.3)',
  },
  title: {
    fontFamily: Font.black,
    fontSize: 24,
    color: Colors.white,
    textAlign: 'center',
    marginBottom: 12,
  },
  subtitle: {
    fontFamily: Font.regular,
    fontSize: 15,
    color: Colors.whiteLow,
    textAlign: 'center',
    marginBottom: 32,
    lineHeight: 22,
  },
  features: { width: '100%', marginBottom: 32, gap: 16 },
  featureItem: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  featureText: { fontFamily: Font.bold, fontSize: 14, color: Colors.white },
  priceContainer: { flexDirection: 'row', alignItems: 'baseline', marginBottom: 24 },
  price: { fontFamily: Font.black, fontSize: 48, color: Colors.white },
  period: { fontFamily: Font.regular, fontSize: 18, color: Colors.whiteLow, marginLeft: 4 },
  button: { width: '100%', height: 64, borderRadius: Radius.md, overflow: 'hidden', marginBottom: 16 },
  buttonGradient: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  buttonText: { fontFamily: Font.black, fontSize: 18, color: '#000' },
  buttonSubtext: { fontFamily: Font.regular, fontSize: 11, color: 'rgba(0,0,0,0.6)', marginTop: 2 },
  footerText: { fontFamily: Font.regular, fontSize: 12, color: Colors.whiteLow, textAlign: 'center' },
});
