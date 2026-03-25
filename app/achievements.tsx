import { Colors, Font, Radius } from "@/constants/theme";
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, Alert, Modal } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Feather, Ionicons } from "@expo/vector-icons";
import { BlurView } from "expo-blur";
import { useState, useEffect, useMemo } from "react";
import { useRouter } from "expo-router";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/lib/supabase";
import Svg, { Circle } from "react-native-svg";

// Badge definitions
const BADGES = [
  { id: 'first_steps', name: 'First Steps', icon: 'footsteps', desc: 'Log your first day of steps', check: (s: any) => s.totalDays >= 1 },
  { id: 'week_warrior', name: 'Week Warrior', icon: 'calendar', desc: '7-day streak', check: (s: any) => s.streak >= 7 },
  { id: 'step_master', name: '10K Club', icon: 'trophy', desc: 'Hit 10,000 steps in a day', check: (s: any) => s.bestSteps >= 10000 },
  { id: 'hydration', name: 'Hydration Hero', icon: 'water', desc: 'Drink 8+ glasses in a day', check: (s: any) => s.maxWater >= 8 },
  { id: 'gym_rat', name: 'Gym Rat', icon: 'barbell', desc: 'Log 10 workouts', check: (s: any) => s.totalWorkouts >= 10 },
  { id: 'marathon', name: 'Marathon Runner', icon: 'walk', desc: 'Walk 100,000 total steps', check: (s: any) => s.totalSteps >= 100000 },
  { id: 'goal_crusher', name: 'Goal Crusher', icon: 'checkmark-circle', desc: 'Hit your step goal 10 times', check: (s: any) => s.goalsHit >= 10 },
  { id: 'iron_will', name: 'Iron Will', icon: 'flame', desc: '30-day streak', check: (s: any) => s.streak >= 30 },
];

export default function Achievements() {
  const router = useRouter();
  const { user, profile } = useAuth();

  const [streak, setStreak] = useState(0);
  const [bestSteps, setBestSteps] = useState(0);
  const [totalDays, setTotalDays] = useState(0);
  const [goalsHit, setGoalsHit] = useState(0);
  const [totalWorkouts, setTotalWorkouts] = useState(0);
  const [maxWater, setMaxWater] = useState(0);

  useEffect(() => {
    if (!user) return;
    const fetch = async () => {
      // Get all daily_steps sorted by date
      const { data: days } = await supabase
        .from('daily_steps')
        .select('date, step_count, goal_met')
        .eq('user_id', user.id)
        .order('date', { ascending: false });

      if (days && days.length > 0) {
        setTotalDays(days.length);
        setBestSteps(Math.max(...days.map(d => d.step_count)));
        setGoalsHit(days.filter(d => d.goal_met).length);

        // Calculate streak
        let s = 0;
        const today = new Date().toISOString().split('T')[0];
        let checkDate = new Date();
        for (const day of days) {
          const expected = checkDate.toISOString().split('T')[0];
          if (day.date === expected) {
            s++;
            checkDate.setDate(checkDate.getDate() - 1);
          } else {
            break;
          }
        }
        setStreak(s);
      }

      // Workouts count
      const { count: workoutCount } = await supabase
        .from('exercise_logs')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', user.id);
      setTotalWorkouts(workoutCount || 0);

      // Max water in a day
      const { data: waterDays } = await supabase
        .from('water_logs')
        .select('date, glasses')
        .eq('user_id', user.id);
      if (waterDays) {
        const byDate: Record<string, number> = {};
        waterDays.forEach(w => { byDate[w.date] = (byDate[w.date] || 0) + w.glasses; });
        setMaxWater(Math.max(0, ...Object.values(byDate)));
      }
    };
    fetch();
  }, [user]);

  const stats = useMemo(() => ({
    streak, bestSteps, totalDays, goalsHit, totalWorkouts, maxWater,
    totalSteps: profile?.total_steps || 0,
  }), [streak, bestSteps, totalDays, goalsHit, totalWorkouts, maxWater, profile]);

  const streakDash = 188 - (188 * Math.min(streak / 30, 1));

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Feather name="arrow-left" size={24} color={Colors.white} />
        </TouchableOpacity>
        <Text style={styles.title}>Achievements</Text>
        <View style={{ width: 44 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>

        {/* Streak Card */}
        <BlurView intensity={20} tint="light" style={styles.cardWrapper}>
          <View style={styles.streakCard}>
            <View style={styles.ringContainer}>
              <Svg width="120" height="120" viewBox="0 0 120 120">
                <Circle cx="60" cy="60" r="48" stroke="rgba(255,255,255,0.11)" strokeWidth="10" fill="transparent" />
                <Circle cx="60" cy="60" r="48" stroke="#FF6B6B" strokeWidth="10" fill="transparent"
                  strokeDasharray="301" strokeDashoffset={301 - (301 * Math.min(streak / 30, 1))} strokeLinecap="round"
                  transform="rotate(-90 60 60)" />
              </Svg>
              <View style={styles.streakInner}>
                <Text style={styles.streakNum}>{streak}</Text>
                <Text style={styles.streakLabel}>days</Text>
              </View>
            </View>
            <Text style={styles.streakTitle}>🔥 Current Streak</Text>
            <Text style={styles.streakDesc}>
              {streak === 0 ? "Start logging steps to build your streak!" :
               streak < 7 ? "Keep going! 7 days earns Week Warrior badge." :
               streak < 30 ? "Amazing! 30 days earns Iron Will badge!" : "Legendary! You have Iron Will! 💪"}
            </Text>
          </View>
        </BlurView>

        {/* Badges Grid */}
        <Text style={styles.sectionTitle}>Badges</Text>
        <View style={styles.badgeGrid}>
          {BADGES.map((badge) => {
            const earned = badge.check(stats);
            return (
              <View key={badge.id} style={styles.badgeSlot}>
                <BlurView intensity={10} tint="light" style={[styles.badgeWrapper, earned && styles.badgeEarned]}>
                  <View style={styles.badgeCard}>
                    <View style={[styles.badgeIconWrap, earned && {backgroundColor: 'rgba(52,211,153,0.20)'}]}>
                      <Ionicons name={badge.icon as any} size={26} color={earned ? Colors.teal : Colors.whiteLow} />
                    </View>
                    <Text style={[styles.badgeName, !earned && {color: Colors.whiteLow}]}>{badge.name}</Text>
                    <Text style={styles.badgeDesc}>{badge.desc}</Text>
                    {earned && <View style={styles.earnedBadge}><Text style={styles.earnedText}>✓</Text></View>}
                  </View>
                </BlurView>
              </View>
            );
          })}
        </View>

      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: 'transparent' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingTop: 10, paddingBottom: 20, borderBottomWidth: 1, borderBottomColor: Colors.border },
  backBtn: { width: 44, height: 44, justifyContent: 'center', alignItems: 'center' },
  title: { fontFamily: Font.bold, fontSize: 18, color: Colors.white },
  scrollContent: { padding: 24, paddingBottom: 40 },

  // Streak
  cardWrapper: { borderRadius: Radius.xl, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,107,107,0.3)', marginBottom: 32 },
  streakCard: { backgroundColor: Colors.card, padding: 24, alignItems: 'center' },
  ringContainer: { width: 120, height: 120, justifyContent: 'center', alignItems: 'center', marginBottom: 16 },
  streakInner: { position: 'absolute', alignItems: 'center' },
  streakNum: { fontFamily: Font.black, fontSize: 36, color: '#FF6B6B' },
  streakLabel: { fontFamily: Font.regular, fontSize: 11, color: Colors.whiteLow, marginTop: -2 },
  streakTitle: { fontFamily: Font.bold, fontSize: 18, color: Colors.white, marginBottom: 8 },
  streakDesc: { fontFamily: Font.regular, fontSize: 13, color: Colors.whiteMid, lineHeight: 18, textAlign: 'center', paddingHorizontal: 16 },

  // Badges
  sectionTitle: { fontFamily: Font.bold, fontSize: 18, color: Colors.white, marginBottom: 16 },
  badgeGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  badgeSlot: { width: '48%', marginBottom: 12 },
  badgeWrapper: { borderRadius: Radius.md, overflow: 'hidden', borderWidth: 1, borderColor: Colors.cardBorder },
  badgeEarned: { borderColor: 'rgba(16,185,129,0.3)' },
  badgeCard: { backgroundColor: Colors.card, padding: 16, alignItems: 'center', minHeight: 140 },
  badgeIconWrap: { width: 52, height: 52, borderRadius: 26, backgroundColor: 'rgba(255,255,255,0.12)', justifyContent: 'center', alignItems: 'center', marginBottom: 10 },
  badgeName: { fontFamily: Font.bold, fontSize: 13, color: Colors.white, textAlign: 'center', marginBottom: 4 },
  badgeDesc: { fontFamily: Font.regular, fontSize: 10, color: Colors.whiteLow, textAlign: 'center' },
  earnedBadge: { position: 'absolute', top: 8, right: 8, width: 22, height: 22, borderRadius: 11, backgroundColor: Colors.teal, justifyContent: 'center', alignItems: 'center' },
  earnedText: { fontFamily: Font.bold, fontSize: 12, color: Colors.black },
});
