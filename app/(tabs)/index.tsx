import { useAlert } from "@/components/GlassAlert";
import { Colors, Font, Radius, Shadow } from "@/constants/theme";
import { useAuth } from "@/hooks/useAuth";
import { useStepCounter } from "@/hooks/useStepCounter";
import { supabase } from "@/lib/supabase";
import { Feather, FontAwesome5, Ionicons } from "@expo/vector-icons";
import { BlurView } from "expo-blur";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Dimensions, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import Animated, {
  Easing,
  FadeInUp,
  useAnimatedProps,
  useSharedValue,
  withDelay,
  withTiming
} from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import Svg, { Circle, Defs, Path, Stop, LinearGradient as SvgGradient } from "react-native-svg";

const AnimatedPath = Animated.createAnimatedComponent(Path);
const { width: SCREEN_WIDTH } = Dimensions.get("window");

const ENTRY_FEE = 3.99;
const STEP_GOAL = 10000;

function getGreeting(): string {
  const h = new Date().getHours();
  if (h < 5) return "Quiet Forest Night";
  if (h < 12) return "Fresh Morning Mist";
  if (h < 17) return "Vital Afternoon Sun";
  if (h < 21) return "Peaceful Forest Dusk";
  return "Quiet Forest Night";
}

export default function Dashboard() {
  const { user, profile, refreshProfile } = useAuth();
  const { currentStepCount } = useStepCounter();
  const router = useRouter();
  const { showAlert, showError, showSuccess, showInfo } = useAlert();
  const [isJoining, setIsJoining] = useState(false);
  const [hasCheckedInToday, setHasCheckedInToday] = useState(false);
  const [isCheckingIn, setIsCheckingIn] = useState(false);
  const [activeChallenge, setActiveChallenge] = useState<any>(null);
  const [isInChallenge, setIsInChallenge] = useState(false);

  const progress = Math.min(currentStepCount / STEP_GOAL, 1);
  const ringProgress = useSharedValue(0);

  useEffect(() => {
    ringProgress.value = withDelay(400, withTiming(progress, { duration: 1500, easing: Easing.out(Easing.exp) }));
  }, [progress]);

  const arcLength = 377; // semi-circle approx length
  const animatedRingProps = useAnimatedProps(() => ({
    strokeDashoffset: arcLength - arcLength * ringProgress.value,
  }));

  const today = new Date().toISOString().split("T")[0];
  const greeting = useMemo(() => getGreeting(), []);
  const stepGoal = profile?.step_goal || STEP_GOAL;

  // Fetch check-in status and active challenge
  useEffect(() => {
    if (!user) return;
    const fetchCheckInStatus = async () => {
      // Find active challenge
      const { data: challenge } = await supabase
        .from('challenges')
        .select('id')
        .eq('status', 'active')
        .eq('type', 'daily')
        .order('start_date', { ascending: false })
        .limit(1)
        .single();

      if (challenge) {
        setActiveChallenge(challenge);

        // Check if user is a participant
        const { data: participant } = await supabase
          .from('challenge_participants')
          .select('id, status')
          .eq('user_id', user.id)
          .eq('challenge_id', challenge.id)
          .single();

        setIsInChallenge(!!participant && participant.status === 'active');

        // Check if already checked in today
        const { data: checkin } = await supabase
          .from('daily_checkins')
          .select('id')
          .eq('user_id', user.id)
          .eq('challenge_id', challenge.id)
          .eq('date', today)
          .single();

        setHasCheckedInToday(!!checkin);
      }
    };
    fetchCheckInStatus();
  }, [user, today]);

  // Pending friend requests count for notification badge
  const [pendingCount, setPendingCount] = useState(0);
  useEffect(() => {
    if (!user) return;
    const fetchPending = async () => {
      const { count } = await supabase
        .from('friendships')
        .select('*', { count: 'exact', head: true })
        .eq('friend_id', user.id)
        .eq('status', 'pending');
      setPendingCount(count || 0);
    };
    fetchPending();
  }, [user]);

  // Dynamic Weekly Data for the Chart
  const [weeklyData, setWeeklyData] = useState<{ day: string; steps: number }[]>([]);

  useEffect(() => {
    if (!user) return;
    const fetchWeekly = async () => {
      const last7Days: string[] = [];
      const dayNames = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
      const template: { day: string; steps: number }[] = [];

      for (let i = 6; i >= 0; i--) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        last7Days.push(d.toISOString().split('T')[0]);
        template.push({ day: dayNames[d.getDay()], steps: 0 });
      }

      const { data } = await supabase
        .from('daily_steps')
        .select('date, step_count')
        .eq('user_id', user.id)
        .in('date', last7Days);

      if (data) {
        data.forEach(item => {
          const idx = last7Days.indexOf(item.date);
          if (idx !== -1) template[idx].steps = item.step_count;
        });
      }
      setWeeklyData(template);
    };
    fetchWeekly();
  }, [user]);

  const { chartPath, fillPath, lastY } = useMemo(() => {
    if (weeklyData.length === 0) return { chartPath: "", fillPath: "", lastY: 50 };
    const max = Math.max(...weeklyData.map(d => d.steps), 5000);
    const points = weeklyData.map((d, i) => ({
      x: (i * (400 / 6)),
      y: 100 - (d.steps / max) * 80 - 10, // 10-90 range
    }));

    // Smooth cubic bezier curve for Premium look
    let p = `M ${points[0].x} ${points[0].y}`;
    for (let i = 0; i < points.length - 1; i++) {
      const xMid = (points[i].x + points[i + 1].x) / 2;
      p += ` C ${xMid} ${points[i].y}, ${xMid} ${points[i + 1].y}, ${points[i + 1].x} ${points[i + 1].y}`;
    }
    const f = `${p} V 100 H 0 Z`;
    return { chartPath: p, fillPath: f, lastY: points[points.length - 1].y };
  }, [weeklyData]);

  const handleCheckIn = async () => {
    if (!user || isCheckingIn || !isInChallenge || !activeChallenge) return;

    // Step goal validation
    if (currentStepCount < stepGoal) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      showInfo('Keep Walking! 🚶', `You need ${stepGoal.toLocaleString()} steps to check in. You have ${currentStepCount.toLocaleString()} so far.`);
      return;
    }

    setIsCheckingIn(true);
    try {
      // Check for missed days (disqualification check)
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      const yesterdayStr = yesterday.toISOString().split('T')[0];

      // Get user's first check-in to know if they've been in the challenge before
      const { data: lastCheckin } = await supabase
        .from('daily_checkins')
        .select('date')
        .eq('user_id', user.id)
        .eq('challenge_id', activeChallenge.id)
        .order('date', { ascending: false })
        .limit(1)
        .single();

      // If they have previous check-ins but missed yesterday → disqualify
      if (lastCheckin && lastCheckin.date !== yesterdayStr && lastCheckin.date !== today) {
        await supabase
          .from('challenge_participants')
          .update({ status: 'eliminated' })
          .eq('user_id', user.id)
          .eq('challenge_id', activeChallenge.id);

        setIsInChallenge(false);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        showAlert({
          title: 'Eliminated! 💔',
          message: 'You missed a day and have been disqualified from the Emerald Showdown. Your check-in streak has been reset.',
          type: 'error',
          buttons: [{ text: 'OK' }],
        });
        setIsCheckingIn(false);
        return;
      }

      // Insert check-in
      const { error } = await supabase
        .from('daily_checkins')
        .insert({
          user_id: user.id,
          challenge_id: activeChallenge.id,
          date: today,
          step_count: currentStepCount,
        });

      if (error) {
        if (error.code === '23505') {
          showInfo('Already Checked In ✅', 'You have already checked in today.');
        } else {
          throw error;
        }
      } else {
        setHasCheckedInToday(true);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        showSuccess('Checked In! 🔥', `Great work! ${currentStepCount.toLocaleString()} steps logged for today.`);
      }
    } catch (e: any) {
      console.error('Check-in error:', e);
      showError('Error', 'Failed to check in. Please try again.');
    } finally {
      setIsCheckingIn(false);
    }
  };

  const joinChallenge = async () => {
    if (!user || isJoining) return;

    // Premium gate
    if (!profile?.is_subscribed) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      showAlert({
        title: 'Premium Required 👑',
        message: 'You need a Zentra Premium subscription to join the Emerald Showdown.',
        type: 'info',
        buttons: [
          { text: 'Not Now' },
          { text: 'Upgrade', onPress: () => router.push('/premium' as any) },
        ],
      });
      return;
    }

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setIsJoining(true);

    try {
      // 1. Find active daily challenge
      let { data: activeChallenge } = await supabase
        .from('challenges')
        .select('id')
        .eq('status', 'active')
        .eq('type', 'daily')
        .order('start_date', { ascending: false })
        .limit(1)
        .single();

      if (!activeChallenge?.id) {
        showInfo('Not Started Yet 🏕️', 'The daily Emerald Showdown has not started yet.');
        setIsJoining(false);
        return;
      }

      // 2. Check if already in challenge
      const { data: existing } = await supabase
        .from('challenge_participants')
        .select('id')
        .eq('user_id', user.id)
        .eq('challenge_id', activeChallenge.id)
        .single();

      if (existing) {
        showInfo('Already Joined! 🏃‍♂️', 'You are already in the Emerald Showdown.');
        setIsJoining(false);
        return;
      }

      // 3. Open Web Payment Portal (Universal Gateway)
      const entryUrl = `https://zentra-six-tau.vercel.app/pay?uid=${user.id}&amount=${ENTRY_FEE}&name=Zentra%20Challenge&desc=Emerald%20Showdown%20Entry&scheme=zentra`;
      const result = await WebBrowser.openBrowserAsync(entryUrl);

      // 4. Verification Check
      if (result.type !== 'cancel' && result.type !== 'dismiss') {
        showInfo('Verifying... ⏳', 'Checking your registration status...');

        let verified = false;
        // Poll up to 5 times with delay
        for (let i = 0; i < 5; i++) {
          await new Promise(r => setTimeout(r, 2000));
          const { data: check } = await supabase
            .from('challenge_participants')
            .select('id')
            .eq('user_id', user.id)
            .eq('challenge_id', activeChallenge.id)
            .single();

          if (check) {
            verified = true;
            break;
          }
        }

        if (verified) {
          await refreshProfile();
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          showSuccess('Entry Confirmed! 🏆', 'Welcome to the Emerald Showdown. Keep stepping!');
        } else {
          showInfo('Pending Confirmation', 'Your payment is being processed. It will appear on your dashboard shortly!');
        }
      }
    } catch (e: any) {
      console.error('Join Error', e);
      showError('Error', 'Failed to initiate challenge entry.');
    } finally {
      setIsJoining(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Aurora Background Effect */}
      <Animated.View style={[{ position: 'absolute', top: -100, left: -100, width: SCREEN_WIDTH * 1.5, height: 400, opacity: 0.15 }]}>
        <LinearGradient colors={[Colors.emerald, 'transparent']} style={{ flex: 1, borderRadius: 200 }} />
      </Animated.View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>

        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.greeting}>{greeting.toUpperCase()}</Text>
            <Text style={styles.userName}>{profile?.display_name || "Forest Walker"}</Text>
          </View>
          <TouchableOpacity style={styles.bellBtn} activeOpacity={0.7} onPress={() => router.push('/friends' as any)}>
            <LinearGradient colors={["rgba(255,255,255,0.15)", "rgba(255,255,255,0.05)"]} style={styles.bellInner}>
              <Feather name="bell" size={20} color={Colors.white} />
            </LinearGradient>
            {pendingCount > 0 && (
              <View style={styles.bellBadge}>
                <Text style={styles.bellBadgeText}>{pendingCount}</Text>
              </View>
            )}
          </TouchableOpacity>
        </View>

        {/* Main Step Arc Card */}
        <Animated.View entering={FadeInUp.delay(200).duration(800)} style={styles.glassCardWrap}>
          <BlurView intensity={25} tint="light" style={styles.glassCard}>
            <View style={styles.arcContainer}>
              <Svg width="240" height="150" viewBox="0 0 240 150">
                <Defs>
                  <SvgGradient id="emeraldGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                    <Stop offset="0%" stopColor={Colors.mint} />
                    <Stop offset="100%" stopColor={Colors.emerald} />
                  </SvgGradient>
                </Defs>
                <Path d="M 20 130 A 100 100 0 0 1 220 130" fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="16" strokeLinecap="round" />
                <AnimatedPath d="M 20 130 A 100 100 0 0 1 220 130" fill="none" stroke="url(#emeraldGrad)" strokeWidth="16" strokeLinecap="round"
                  strokeDasharray={arcLength} animatedProps={animatedRingProps} />
              </Svg>
              <View style={styles.arcInner}>
                <Text style={styles.stepsValue}>{currentStepCount.toLocaleString()}</Text>
                <Text style={styles.stepsLabel}>VITAL STEPS</Text>
              </View>
            </View>

            {/* Stat Chips Row: 3 chips, 14px radius, low opacity fill */}
            <View style={styles.chipsRow}>
              {[
                { label: "BURN", value: `${Math.round(currentStepCount * 0.04)}k`, icon: "zap" },
                { label: "GOAL", value: "10k", icon: "target" },
                { label: "LEVEL", value: "14", icon: "trending-up" },
              ].map((chip) => (
                <View key={chip.label} style={styles.statChip}>
                  <Feather name={chip.icon as any} size={12} color={Colors.mint} />
                  <Text style={styles.chipValue}>{chip.value}</Text>
                  <Text style={styles.chipLabel}>{chip.label}</Text>
                </View>
              ))}
            </View>

            {/* Check-In Button */}
            {isInChallenge && (
              <TouchableOpacity
                style={[
                  styles.checkInBtn,
                  hasCheckedInToday && styles.checkInBtnDone,
                  (!hasCheckedInToday && currentStepCount < stepGoal) && styles.checkInBtnLocked,
                ]}
                onPress={handleCheckIn}
                disabled={hasCheckedInToday || isCheckingIn}
                activeOpacity={0.88}
              >
                <LinearGradient
                  colors={hasCheckedInToday ? ['rgba(255,255,255,0.1)', 'rgba(255,255,255,0.05)'] : [Colors.mint, Colors.emerald]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={styles.checkInBtnGrad}
                >
                  {isCheckingIn ? (
                    <ActivityIndicator color="#FFF" size="small" />
                  ) : hasCheckedInToday ? (
                    <>
                      <Feather name="check-circle" size={16} color={Colors.mint} />
                      <Text style={[styles.checkInBtnText, { color: Colors.mint }]}>CHECKED IN TODAY</Text>
                    </>
                  ) : currentStepCount < stepGoal ? (
                    <>
                      <Feather name="lock" size={16} color={Colors.textMuted} />
                      <Text style={[styles.checkInBtnText, { color: Colors.textMuted }]}>{stepGoal.toLocaleString()} STEPS TO UNLOCK</Text>
                    </>
                  ) : (
                    <>
                      <Feather name="check" size={16} color="#FFF" />
                      <Text style={styles.checkInBtnText}>CHECK IN</Text>
                    </>
                  )}
                </LinearGradient>
              </TouchableOpacity>
            )}
          </BlurView>
        </Animated.View>

        {/* Premium Upgrade CTA (If Not Subscribed) */}
        {!profile?.is_subscribed && (
          <Animated.View entering={FadeInUp.delay(300).duration(800)} style={styles.premiumCtaWrap}>
            <TouchableOpacity activeOpacity={0.9} onPress={() => router.push('/premium' as any)}>
              <LinearGradient colors={['rgba(52,211,153,0.15)', 'rgba(5,150,105,0.05)']} style={styles.premiumCtaInner}>
                <View style={styles.premiumIconWrap}>
                  <FontAwesome5 name="crown" size={20} color={Colors.mint} />
                </View>
                <View style={styles.premiumTextWrap}>
                  <Text style={styles.premiumTitle}>Unlock AI Coaching</Text>
                  <Text style={styles.premiumDesc}>Upgrade to Zentra Premium for instant meal scanning & voice guidance.</Text>
                </View>
                <Ionicons name="chevron-forward" size={20} color={Colors.mint} />
              </LinearGradient>
            </TouchableOpacity>
          </Animated.View>
        )}

        {/* Smooth Area Line Chart Section */}
        <View style={[styles.sectionHeader, { marginTop: profile?.is_subscribed ? 12 : 24 }]}>
          <Text style={styles.sectionTitle}>VITALITY TREND</Text>
        </View>
        <Animated.View entering={FadeInUp.delay(400).duration(800)} style={styles.chartCardWrap}>
          <BlurView intensity={20} tint="light" style={styles.chartCard}>
            <Svg width="100%" height="100" viewBox="0 0 400 100" style={styles.chartSvg}>
              <Defs>
                <SvgGradient id="chartFill" x1="0%" y1="0%" x2="0%" y2="100%">
                  <Stop offset="0%" stopColor={Colors.emerald} stopOpacity="0.4" />
                  <Stop offset="100%" stopColor={Colors.emerald} stopOpacity="0" />
                </SvgGradient>
                <SvgGradient id="lineGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                  <Stop offset="0%" stopColor={Colors.mint} />
                  <Stop offset="100%" stopColor={Colors.emerald} />
                </SvgGradient>
              </Defs>
              <Path d={fillPath} fill="url(#chartFill)" />
              <Path d={chartPath} fill="none" stroke="url(#lineGrad)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
              {/* Glowing endpoint dot */}
              <Circle cx="400" cy={lastY} r="6" fill={Colors.emerald} opacity="0.5" />
              <Circle cx="400" cy={lastY} r="3" fill="#FFF" />
            </Svg>
            <View style={styles.chartLabels}>
              {weeklyData.map((d, i) => <Text key={i} style={styles.chartDay}>{d.day}</Text>)}
            </View>
          </BlurView>
        </Animated.View>

        {/* CTA / Next Session Card: Elevated glass, circular emerald button */}
        <Animated.View entering={FadeInUp.delay(600).duration(800)} style={styles.ctaCardWrap}>
          <TouchableOpacity activeOpacity={0.88} onPress={joinChallenge} disabled={isJoining} style={{ flex: 1 }}>
            <BlurView intensity={35} tint="light" style={styles.ctaCard}>
              <View style={styles.ctaContent}>
                <Text style={styles.ctaTitle}>READY FOR THE NEXT TRAIL?</Text>
                <Text style={styles.ctaSubtitle}>Join the ${ENTRY_FEE} Emerald Showdown</Text>
              </View>
              <View style={styles.ctaCircleBtn}>
                <LinearGradient colors={[Colors.mint, Colors.emerald]} style={styles.ctaBtnInner}>
                  {isJoining ? (
                    <ActivityIndicator color="#FFF" />
                  ) : (
                    <Ionicons name="arrow-forward" size={24} color="#FFF" />
                  )}
                </LinearGradient>
              </View>
            </BlurView>
          </TouchableOpacity>
        </Animated.View>

      </ScrollView>

      {/* Floating AI Coach Chat FAB */}
      <TouchableOpacity
        style={styles.fab}
        onPress={() => router.push('/ai-coach' as any)}
        activeOpacity={0.85}
      >
        <LinearGradient colors={[Colors.mint, Colors.emerald]} style={styles.fabInner}>
          <Ionicons name="chatbubble-ellipses" size={24} color="#FFF" />
        </LinearGradient>
      </TouchableOpacity>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "transparent" },
  scrollContent: { padding: 16, paddingBottom: 110 },

  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 32, marginTop: 8 },
  greeting: { fontFamily: Font.light, color: Colors.mint, fontSize: 11, letterSpacing: 2.5, marginBottom: 6 },
  userName: { fontFamily: Font.black, color: Colors.white, fontSize: 30, letterSpacing: -0.8 },
  bellBtn: { width: 48, height: 48, borderRadius: 24, overflow: "visible", borderWidth: 1, borderColor: "rgba(255,255,255,0.15)" },
  bellInner: { width: "100%", height: "100%", justifyContent: "center", alignItems: "center", borderRadius: 24, overflow: "hidden" },
  bellBadge: { position: "absolute", top: -4, right: -4, backgroundColor: "#f87171", minWidth: 20, height: 20, borderRadius: 10, justifyContent: "center", alignItems: "center", paddingHorizontal: 4, borderWidth: 2, borderColor: "#0d3b2e" },
  bellBadgeText: { fontFamily: Font.black, fontSize: 10, color: "#FFF" },

  fab: { position: "absolute", bottom: 100, right: 20, width: 60, height: 60, borderRadius: 30, overflow: "hidden", ...Shadow.glow, elevation: 10 },
  fabInner: { width: "100%", height: "100%", justifyContent: "center", alignItems: "center" },

  glassCardWrap: { borderRadius: 24, overflow: "hidden", borderWidth: 1, borderColor: Colors.glassBorder, marginBottom: 16, ...Shadow.card },
  glassCard: { padding: 24, alignItems: "center" },
  arcContainer: { position: "relative", width: 240, height: 160, justifyContent: "flex-end", alignItems: "center" },
  arcInner: { position: "absolute", bottom: 10, alignItems: "center" },
  stepsValue: { fontFamily: Font.black, fontSize: 44, color: Colors.white, letterSpacing: -1 },
  stepsLabel: { fontFamily: Font.light, fontSize: 10, color: Colors.textMuted, letterSpacing: 3, marginTop: 4 },

  chipsRow: { flexDirection: "row", justifyContent: "space-between", width: "100%", marginTop: 28, gap: 10 },
  statChip: { flex: 1, backgroundColor: "rgba(255,255,255,0.08)", height: 70, borderRadius: 14, borderWidth: 1, borderColor: "rgba(255,255,255,0.14)", justifyContent: "center", alignItems: "center", gap: 4 },
  chipValue: { fontFamily: Font.bold, fontSize: 16, color: Colors.white },
  chipLabel: { fontFamily: Font.light, fontSize: 9, color: Colors.textMuted, letterSpacing: 1.5 },

  sectionHeader: { marginBottom: 16 },
  sectionTitle: { fontFamily: Font.bold, fontSize: 13, color: Colors.white, letterSpacing: 2 },

  premiumCtaWrap: { borderRadius: 20, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(52,211,153,0.3)', marginBottom: 8 },
  premiumCtaInner: { flexDirection: 'row', alignItems: 'center', padding: 16 },
  premiumIconWrap: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(52,211,153,0.1)', justifyContent: 'center', alignItems: 'center', marginRight: 16 },
  premiumTextWrap: { flex: 1 },
  premiumTitle: { fontFamily: Font.black, fontSize: 14, color: Colors.white, letterSpacing: 0.5 },
  premiumDesc: { fontFamily: Font.regular, fontSize: 12, color: Colors.textSecondary, marginTop: 2, lineHeight: 18 },

  chartCardWrap: { borderRadius: 20, overflow: "hidden", borderWidth: 1, borderColor: Colors.glassBorder, marginBottom: 24, paddingVertical: 10 },
  chartCard: { padding: 20 },
  chartSvg: { marginBottom: 16 },
  chartLabels: { flexDirection: "row", justifyContent: "space-between", paddingHorizontal: 4 },
  chartDay: { fontFamily: Font.light, fontSize: 10, color: Colors.textMuted },

  ctaCardWrap: { borderRadius: 24, overflow: "hidden", borderWidth: 1, borderColor: "rgba(52,211,153,0.3)", ...Shadow.card },
  ctaCard: { padding: 24, flexDirection: "row", alignItems: "center", backgroundColor: "rgba(52,211,153,0.15)" },
  ctaContent: { flex: 1 },
  ctaTitle: { fontFamily: Font.black, fontSize: 14, color: Colors.white, letterSpacing: 1.5, marginBottom: 4 },
  ctaSubtitle: { fontFamily: Font.regular, fontSize: 13, color: Colors.textSecondary },
  ctaCircleBtn: { width: 56, height: 56, borderRadius: 28, overflow: "hidden", ...Shadow.glow },
  ctaBtnInner: { width: "100%", height: "100%", justifyContent: "center", alignItems: "center" },

  // Check-In Button
  checkInBtn: { marginTop: 16, borderRadius: Radius.full, overflow: 'hidden' },
  checkInBtnDone: { opacity: 0.7 },
  checkInBtnLocked: { opacity: 0.5 },
  checkInBtnGrad: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 14, gap: 8 },
  checkInBtnText: { fontFamily: Font.black, fontSize: 12, color: '#FFF', letterSpacing: 2 },
});
