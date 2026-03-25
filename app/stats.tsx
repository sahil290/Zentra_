import { Colors, Font, Radius } from "@/constants/theme";
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator } from "react-native";
import { Feather, Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { useAuth } from "@/hooks/useAuth";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { BlurView } from "expo-blur";
import { LinearGradient } from "expo-linear-gradient";
import Svg, { Rect, Defs, LinearGradient as SvgGradient, Stop, Circle, Path } from "react-native-svg";
import Animated, { FadeInUp } from "react-native-reanimated";

type DailyData = { day: string; steps: number; success: boolean };

export default function Stats() {
  const router = useRouter();
  const { user } = useAuth();
  const [weeklyData, setWeeklyData] = useState<DailyData[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [totalDays, setTotalDays] = useState(0);
  const [avgSteps, setAvgSteps] = useState(0);
  const [goalsHit, setGoalsHit] = useState(0);
  const [totalExercises, setTotalExercises] = useState(0);
  const [totalCalsBurned, setTotalCalsBurned] = useState(0);
  const [totalMeals, setTotalMeals] = useState(0);
  const [totalMealCals, setTotalMealCals] = useState(0);

  useEffect(() => {
    if (!user) return;
    const fetchAll = async () => {
      const today = new Date();
      const last7Days: string[] = [];
      const dayNames = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
      const templateData: DailyData[] = [];

      for (let i = 6; i >= 0; i--) {
        const d = new Date(today);
        d.setDate(today.getDate() - i);
        const isoStr = d.toISOString().split('T')[0];
        last7Days.push(isoStr);
        templateData.push({ day: dayNames[d.getDay()], steps: 0, success: false });
      }

      const { data } = await supabase
        .from('daily_steps').select('date, step_count, goal_met')
        .eq('user_id', user.id).in('date', last7Days);

      if (data) {
        data.forEach(item => {
          const index = last7Days.indexOf(item.date);
          if (index !== -1) {
            templateData[index].steps = item.step_count;
            templateData[index].success = item.goal_met || false;
          }
        });
      }
      setWeeklyData(templateData);

      const { data: allDays } = await supabase
        .from('daily_steps').select('step_count, goal_met').eq('user_id', user.id);

      if (allDays && allDays.length > 0) {
        setTotalDays(allDays.length);
        const sum = allDays.reduce((s, d) => s + (d.step_count || 0), 0);
        setAvgSteps(Math.round(sum / allDays.length));
        setGoalsHit(allDays.filter(d => d.goal_met).length);
      }

      const { data: exData } = await supabase
        .from('exercise_logs').select('calories_burned').eq('user_id', user.id);
      if (exData) {
        setTotalExercises(exData.length);
        setTotalCalsBurned(exData.reduce((s, e) => s + (e.calories_burned || 0), 0));
      }

      const { data: mealData } = await supabase
        .from('meal_logs').select('calories').eq('user_id', user.id);
      if (mealData) {
        setTotalMeals(mealData.length);
        setTotalMealCals(mealData.reduce((s, m) => s + (m.calories || 0), 0));
      }

      setIsLoading(false);
    };
    fetchAll();
  }, [user]);

  const maxSteps = Math.max(...weeklyData.map(d => d.steps), 8000);
  const barWidth = 28;
  const barGap = 12;
  const chartH = 160;
  const chartW = weeklyData.length * (barWidth + barGap);

  // Calorie donut
  const exerciseRatio = totalCalsBurned > 0 || totalMealCals > 0
    ? totalCalsBurned / (totalCalsBurned + totalMealCals)
    : 0;
  const donutRadius = 50;
  const donutCirc = 2 * Math.PI * donutRadius;

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Feather name="x" size={24} color={Colors.white} />
        </TouchableOpacity>
        <Text style={styles.title}>History & Stats</Text>
        <View style={{ width: 44 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>

        {/* Weekly Step Chart — SVG Bars */}
        <Animated.View entering={FadeInUp.delay(100).duration(600)}>
          <BlurView intensity={20} tint="light" style={styles.cardWrapper}>
            <View style={styles.card}>
              <View style={styles.cardHeader}>
                <Text style={styles.cardTitle}>WEEKLY STEPS</Text>
                <Text style={styles.cardSub}>{avgSteps > 0 ? `Avg ${(avgSteps/1000).toFixed(1)}k/day` : 'No data yet'}</Text>
              </View>

              {isLoading ? (
                <ActivityIndicator color={Colors.emerald} style={{marginVertical: 40}} />
              ) : (
                <View style={{ alignItems: 'center' }}>
                  <Svg width={chartW} height={chartH + 30} viewBox={`0 0 ${chartW} ${chartH + 30}`}>
                    <Defs>
                      <SvgGradient id="barGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                        <Stop offset="0%" stopColor={Colors.mint} />
                        <Stop offset="100%" stopColor={Colors.emerald} />
                      </SvgGradient>
                      <SvgGradient id="barMissed" x1="0%" y1="0%" x2="0%" y2="100%">
                        <Stop offset="0%" stopColor="rgba(255,255,255,0.25)" />
                        <Stop offset="100%" stopColor="rgba(255,255,255,0.08)" />
                      </SvgGradient>
                    </Defs>
                    {weeklyData.map((d, i) => {
                      const barH = Math.max((d.steps / maxSteps) * chartH, 6);
                      const x = i * (barWidth + barGap) + barGap / 2;
                      const y = chartH - barH;
                      return (
                        <Rect key={i} x={x} y={y} width={barWidth} height={barH}
                          rx={barWidth / 2} fill={d.success ? "url(#barGrad)" : "url(#barMissed)"} />
                      );
                    })}
                  </Svg>
                  <View style={styles.chartLabels}>
                    {weeklyData.map((d, i) => (
                      <View key={i} style={[styles.chartLabelCol, { width: barWidth + barGap }]}>
                        <Text style={styles.dayLabel}>{d.day}</Text>
                        <Text style={[styles.stepCount, d.success && { color: Colors.mint }]}>
                          {d.steps > 0 ? (d.steps >= 1000 ? `${(d.steps/1000).toFixed(1)}k` : d.steps) : '-'}
                        </Text>
                      </View>
                    ))}
                  </View>
                </View>
              )}

              <View style={styles.chartLegend}>
                <View style={styles.legendItem}>
                  <LinearGradient colors={[Colors.mint, Colors.emerald]} style={styles.legendDot} />
                  <Text style={styles.legendText}>Goal Met</Text>
                </View>
                <View style={styles.legendItem}>
                  <View style={[styles.legendDot, { backgroundColor: 'rgba(255,255,255,0.20)' }]} />
                  <Text style={styles.legendText}>Missed</Text>
                </View>
              </View>
            </View>
          </BlurView>
        </Animated.View>

        {/* Calorie Donut */}
        <Animated.View entering={FadeInUp.delay(250).duration(600)}>
          <BlurView intensity={20} tint="light" style={styles.cardWrapper}>
            <View style={[styles.card, { alignItems: 'center' }]}>
              <Text style={[styles.cardTitle, { alignSelf: 'flex-start' }]}>CALORIE OVERVIEW</Text>
              <View style={styles.donutContainer}>
                <Svg width={140} height={140} viewBox="0 0 140 140">
                  <Circle cx={70} cy={70} r={donutRadius} fill="none" stroke="rgba(255,255,255,0.10)" strokeWidth={14} />
                  <Circle cx={70} cy={70} r={donutRadius} fill="none" stroke={Colors.emerald} strokeWidth={14}
                    strokeDasharray={`${exerciseRatio * donutCirc} ${donutCirc}`}
                    strokeLinecap="round" transform="rotate(-90 70 70)" />
                </Svg>
                <View style={styles.donutCenter}>
                  <Text style={styles.donutValue}>{totalCalsBurned + totalMealCals > 0 ? `${((totalCalsBurned + totalMealCals) / 1000).toFixed(1)}k` : '--'}</Text>
                  <Text style={styles.donutLabel}>TOTAL CAL</Text>
                </View>
              </View>
              <View style={styles.donutLegendRow}>
                <View style={styles.donutLegendItem}>
                  <View style={[styles.legendDot, { backgroundColor: Colors.emerald }]} />
                  <View>
                    <Text style={styles.donutLegendVal}>{totalCalsBurned > 0 ? `${(totalCalsBurned/1000).toFixed(1)}k` : '--'}</Text>
                    <Text style={styles.donutLegendLabel}>Burned</Text>
                  </View>
                </View>
                <View style={styles.donutLegendItem}>
                  <View style={[styles.legendDot, { backgroundColor: 'rgba(255,255,255,0.20)' }]} />
                  <View>
                    <Text style={styles.donutLegendVal}>{totalMealCals > 0 ? `${(totalMealCals/1000).toFixed(1)}k` : '--'}</Text>
                    <Text style={styles.donutLegendLabel}>Consumed</Text>
                  </View>
                </View>
              </View>
            </View>
          </BlurView>
        </Animated.View>

        {/* Summary Stats Grid */}
        <Text style={styles.sectionTitle}>ALL-TIME SUMMARY</Text>
        <Animated.View entering={FadeInUp.delay(400).duration(600)}>
          <View style={styles.summaryGrid}>
            {[
              { icon: 'calendar', color: Colors.emerald, value: totalDays, label: 'Active Days' },
              { icon: 'analytics', color: '#60A5FA', value: avgSteps > 0 ? (avgSteps >= 1000 ? `${(avgSteps/1000).toFixed(1)}k` : avgSteps) : '--', label: 'Avg Steps' },
              { icon: 'checkmark-circle', color: Colors.mint, value: goalsHit, label: 'Goals Hit' },
              { icon: 'barbell', color: '#A78BFA', value: totalExercises, label: 'Workouts' },
              { icon: 'flame', color: '#FF6B6B', value: totalCalsBurned > 0 ? (totalCalsBurned >= 1000 ? `${(totalCalsBurned/1000).toFixed(1)}k` : totalCalsBurned) : '--', label: 'Cals Burned' },
              { icon: 'trophy', color: Colors.amber, value: goalsHit > 0 ? `${Math.round((goalsHit / Math.max(totalDays, 1)) * 100)}%` : '--', label: 'Success Rate' },
            ].map((stat, i) => (
              <BlurView key={i} intensity={15} tint="light" style={styles.summaryCardWrapper}>
                <View style={styles.summaryCard}>
                  <View style={[styles.summaryIcon, { backgroundColor: `${stat.color}20` }]}>
                    <Ionicons name={stat.icon as any} size={20} color={stat.color} />
                  </View>
                  <Text style={styles.summaryValue}>{stat.value}</Text>
                  <Text style={styles.summaryLabel}>{stat.label}</Text>
                </View>
              </BlurView>
            ))}
          </View>
        </Animated.View>

      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: 'transparent' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingTop: 10, paddingBottom: 20, borderBottomWidth: 1, borderBottomColor: Colors.border },
  backBtn: { width: 44, height: 44, justifyContent: 'center', alignItems: 'center' },
  title: { fontFamily: Font.bold, fontSize: 18, color: Colors.white },
  scrollContent: { padding: 20, paddingBottom: 40 },

  cardWrapper: { borderRadius: Radius.xl, overflow: 'hidden', borderWidth: 1, borderColor: Colors.glassBorder, marginBottom: 24 },
  card: { backgroundColor: 'rgba(255,255,255,0.04)', padding: 24 },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  cardTitle: { fontFamily: Font.black, fontSize: 13, color: Colors.white, letterSpacing: 2 },
  cardSub: { fontFamily: Font.regular, fontSize: 12, color: Colors.textMuted },

  chartLabels: { flexDirection: 'row', marginTop: 8 },
  chartLabelCol: { alignItems: 'center' },
  dayLabel: { fontFamily: Font.regular, fontSize: 11, color: Colors.textMuted },
  stepCount: { fontFamily: Font.bold, fontSize: 10, color: Colors.textMuted, marginTop: 2 },

  chartLegend: { flexDirection: 'row', justifyContent: 'center', gap: 24, borderTopWidth: 1, borderTopColor: Colors.border, paddingTop: 16, marginTop: 12 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  legendDot: { width: 10, height: 10, borderRadius: 5, overflow: 'hidden' },
  legendText: { fontFamily: Font.regular, fontSize: 12, color: Colors.textMuted },

  donutContainer: { position: 'relative', width: 140, height: 140, justifyContent: 'center', alignItems: 'center', marginVertical: 20 },
  donutCenter: { position: 'absolute', alignItems: 'center' },
  donutValue: { fontFamily: Font.black, fontSize: 24, color: Colors.white },
  donutLabel: { fontFamily: Font.light, fontSize: 9, color: Colors.textMuted, letterSpacing: 2, marginTop: 2 },
  donutLegendRow: { flexDirection: 'row', gap: 32, marginTop: 8 },
  donutLegendItem: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  donutLegendVal: { fontFamily: Font.bold, fontSize: 15, color: Colors.white },
  donutLegendLabel: { fontFamily: Font.regular, fontSize: 11, color: Colors.textMuted },

  sectionTitle: { fontFamily: Font.black, fontSize: 13, color: Colors.white, letterSpacing: 2, marginBottom: 16, marginTop: 8 },
  summaryGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  summaryCardWrapper: { width: '47%', flexGrow: 1, borderRadius: Radius.lg, overflow: 'hidden', borderWidth: 1, borderColor: Colors.glassBorder },
  summaryCard: { backgroundColor: 'rgba(255,255,255,0.04)', padding: 18, alignItems: 'center', gap: 6 },
  summaryIcon: { width: 40, height: 40, borderRadius: 20, justifyContent: 'center', alignItems: 'center' },
  summaryValue: { fontFamily: Font.black, fontSize: 22, color: Colors.white },
  summaryLabel: { fontFamily: Font.regular, fontSize: 11, color: Colors.textMuted, letterSpacing: 0.5 },
});
