import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, Dimensions, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors, Font, Radius, Shadow } from '@/constants/theme';
import { Feather, FontAwesome5 } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import { BlurView } from 'expo-blur';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withDelay,
  withSpring,
  Easing,
  FadeInUp,
} from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';

const { width } = Dimensions.get('window');

const SLIDES = [
  { id: '1', title: 'Unlock Ultimate Potential', description: 'Because ordinary tracking yields ordinary results. Experience wellness redefined.', icon: 'crown' as const, pack: 'FontAwesome5' },
  { id: '2', title: 'AI Vision & Coaching', description: 'Instantly scan meals and get personalized voice guidance from your dedicated AI Coach.', icon: 'robot' as const, pack: 'FontAwesome5' },
  { id: '3', title: 'Earn Real Cash', description: 'Join the Emerald Showdown. Outlast the rest, dominate the leaderboard, and earn real cash.', icon: 'wallet' as const, pack: 'FontAwesome5' },
  { id: '4', title: 'Join the Elite', description: 'Step into the top 1% who take their vitality seriously. Your premium journey begins now.', icon: 'gem' as const, pack: 'FontAwesome5' },
];

function SlideContent({ item, visible, index }: { item: typeof SLIDES[0]; visible: boolean; index: number }) {
  const opacity = useSharedValue(0);
  const translateY = useSharedValue(40);
  const iconScale = useSharedValue(0.5);

  useEffect(() => {
    if (visible) {
      opacity.value = withDelay(100, withTiming(1, { duration: 600, easing: Easing.out(Easing.quad) }));
      translateY.value = withDelay(100, withSpring(0, { damping: 20, stiffness: 90 }));
      iconScale.value = withDelay(150, withSpring(1, { damping: 12, stiffness: 110 }));
    } else {
      opacity.value = withTiming(0, { duration: 300 });
      translateY.value = withTiming(40, { duration: 300 });
      iconScale.value = withTiming(0.5, { duration: 300 });
    }
  }, [visible]);

  const containerAnim = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: translateY.value }],
  }));

  const iconAnim = useAnimatedStyle(() => ({
    transform: [{ scale: iconScale.value }],
  }));

  return (
    <Animated.View style={[styles.slideContent, containerAnim]}>
      <Animated.View style={iconAnim}>
        <BlurView intensity={25} tint="light" style={styles.iconGlass}>
          <View style={styles.iconInner}>
            <FontAwesome5 name={item.icon} size={48} color={Colors.mint} />
          </View>
        </BlurView>
      </Animated.View>

      <Text style={styles.slideNum}>PHASE 0{index + 1}</Text>
      <Text style={styles.title}>{item.title}</Text>
      <Text style={styles.description}>{item.description}</Text>
    </Animated.View>
  );
}

export default function Onboarding() {
  const [currentIndex, setCurrentIndex] = useState(0);
  const router = useRouter();
  const progressAnim = useSharedValue(0);

  useEffect(() => {
    progressAnim.value = withTiming((currentIndex + 1) / SLIDES.length, {
      duration: 500,
      easing: Easing.out(Easing.quad),
    });
  }, [currentIndex]);

  const progressStyle = useAnimatedStyle(() => ({
    width: `${progressAnim.value * 100}%` as any,
  }));

  const handleNext = async () => {
    if (currentIndex < SLIDES.length - 1) {
      setCurrentIndex(currentIndex + 1);
    } else {
      await SecureStore.setItemAsync('has_seen_onboarding', 'true');
      router.replace({ pathname: '/login', params: { next: '/premium' } });
    }
  };

  const handleSkip = async () => {
    await SecureStore.setItemAsync('has_seen_onboarding', 'true');
    router.replace('/login');
  };

  const isLast = currentIndex === SLIDES.length - 1;

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.logo}>ZENTRA</Text>
        {!isLast && (
          <TouchableOpacity onPress={handleSkip} activeOpacity={0.7}>
            <Text style={styles.skipText}>SKIP</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Progress Track */}
      <View style={styles.progressTrack}>
        <Animated.View style={[styles.progressFill, progressStyle]} />
      </View>

      {/* Slides Area */}
      <View style={styles.slideArea}>
        {SLIDES.map((slide, i) => (
          <View key={slide.id} style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center', paddingHorizontal: 40 }]}>
            <SlideContent item={slide} visible={i === currentIndex} index={i} />
          </View>
        ))}
      </View>

      {/* Footer */}
      <View style={styles.footer}>
        <View style={styles.dotsRow}>
          {SLIDES.map((_, i) => (
            <View key={i} style={[styles.dot, i === currentIndex && styles.dotActive]} />
          ))}
        </View>

        <TouchableOpacity style={styles.nextBtn} onPress={handleNext} activeOpacity={0.88}>
          <LinearGradient
            colors={[Colors.mint, Colors.emerald]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.nextBtnGradient}
          >
            <Text style={styles.nextBtnText}>{isLast ? 'START PREMIUM' : 'CONTINUE'}</Text>
          </LinearGradient>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: 'transparent' },
  header: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: 24, paddingVertical: 20,
  },
  logo: { fontFamily: Font.black, fontSize: 18, color: Colors.white, letterSpacing: 8 },
  skipText: { fontFamily: Font.bold, color: Colors.textMuted, fontSize: 13, letterSpacing: 1.2 },
  progressTrack: {
    height: 1, backgroundColor: 'rgba(255,255,255,0.15)',
    marginHorizontal: 32, borderRadius: 1, overflow: 'hidden',
  },
  progressFill: { height: '100%', backgroundColor: Colors.mint },
  slideArea: { flex: 1, position: 'relative' },
  slideContent: { alignItems: 'center', width: '100%' },
  iconGlass: {
    width: 140, height: 140, borderRadius: 70,
    overflow: 'hidden', marginBottom: 44,
    borderWidth: 1, borderColor: Colors.glassBorder,
    ...Shadow.card,
  },
  iconInner: {
    width: '100%', height: '100%',
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  slideNum: {
    fontFamily: Font.light, fontSize: 11, color: Colors.mint,
    letterSpacing: 3, marginBottom: 14, textTransform: 'uppercase',
  },
  title: {
    fontFamily: Font.black, fontSize: 36, color: Colors.white,
    textAlign: 'center', letterSpacing: -0.8, marginBottom: 20, lineHeight: 42,
  },
  description: {
    fontFamily: Font.regular, fontSize: 16, color: Colors.textSecondary,
    textAlign: 'center', lineHeight: 28, maxWidth: 300,
  },
  footer: { paddingHorizontal: 32, paddingBottom: 50 },
  dotsRow: { flexDirection: 'row', justifyContent: 'center', marginBottom: 32, gap: 10 },
  dot: { width: 4, height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.2)' },
  dotActive: { width: 24, backgroundColor: Colors.mint, borderRadius: 2 },
  nextBtn: { borderRadius: Radius.full, overflow: 'hidden', ...Shadow.glow },
  nextBtnGradient: {
    paddingVertical: 18, alignItems: 'center', justifyContent: 'center',
  },
  nextBtnText: { fontFamily: Font.black, fontSize: 13, color: '#FFF', letterSpacing: 2.5 },
});
