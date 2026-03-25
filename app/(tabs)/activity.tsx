import { Colors, Font, Radius } from "@/constants/theme";
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, Modal, KeyboardAvoidingView, Platform, Keyboard, TouchableWithoutFeedback, ActivityIndicator } from "react-native";
import * as ImagePicker from 'expo-image-picker';
import { Ionicons, Feather, FontAwesome5 } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import { BlurView } from "expo-blur";
import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/hooks/useAuth";
import { useStepCounter } from "@/hooks/useStepCounter";
import Svg, { Circle } from "react-native-svg";
import { useAlert } from "@/components/GlassAlert";
import * as Haptics from "expo-haptics";

const EXERCISES = [
  { type: 'Running', icon: 'running' as const, calPerMin: 11, color: '#FF6B6B' },
  { type: 'Walking', icon: 'walking' as const, calPerMin: 5, color: Colors.teal },
  { type: 'Cycling', icon: 'biking' as const, calPerMin: 8, color: '#4ECDC4' },
  { type: 'Yoga', icon: 'spa' as const, calPerMin: 4, color: '#A78BFA' },
  { type: 'Strength', icon: 'dumbbell' as const, calPerMin: 7, color: Colors.amber },
  { type: 'HIIT', icon: 'fire-alt' as const, calPerMin: 14, color: '#FF4D4D' },
];

const WATER_GOAL = 8;
const CALS_PER_STEP = 0.04;

type ExerciseLog = { id: string; exercise_type: string; duration_minutes: number; calories_burned: number; };
type MealLog = { id: string; meal_name: string; calories: number; };

export default function Activity() {
  const { user } = useAuth();
  const { currentStepCount } = useStepCounter();
  const { showSuccess, showError, showInfo } = useAlert();

  // State
  const [exerciseLogs, setExerciseLogs] = useState<ExerciseLog[]>([]);
  const [mealLogs, setMealLogs] = useState<MealLog[]>([]);
  const [waterCount, setWaterCount] = useState(0);

  // Modal state
  const [exerciseModal, setExerciseModal] = useState(false);
  const [mealModal, setMealModal] = useState(false);
  const [selectedExercise, setSelectedExercise] = useState(EXERCISES[0]);
  const [duration, setDuration] = useState('');
  const [mealName, setMealName] = useState('');
  const [mealCals, setMealCals] = useState('');
  const [isScanning, setIsScanning] = useState(false);

  const today = new Date().toISOString().split('T')[0];

  useEffect(() => {
    if (user) fetchTodayData();
  }, [user]);

  const fetchTodayData = async () => {
    if (!user) return;

    const [exercises, meals, water] = await Promise.all([
      supabase.from('exercise_logs').select('*').eq('user_id', user.id).eq('date', today),
      supabase.from('meal_logs').select('*').eq('user_id', user.id).eq('date', today),
      supabase.from('water_logs').select('glasses').eq('user_id', user.id).eq('date', today),
    ]);

    setExerciseLogs(exercises.data || []);
    setMealLogs(meals.data || []);
    const totalGlasses = (water.data || []).reduce((sum: number, r: any) => sum + (r.glasses || 0), 0);
    setWaterCount(totalGlasses);
  };

  // Derived values
  const stepCalories = Math.round(currentStepCount * CALS_PER_STEP);
  const exerciseCalories = exerciseLogs.reduce((s, e) => s + e.calories_burned, 0);
  const totalBurned = stepCalories + exerciseCalories;
  const totalConsumed = mealLogs.reduce((s, m) => s + m.calories, 0);
  const totalExerciseMins = exerciseLogs.reduce((s, e) => s + e.duration_minutes, 0);
  const waterProgress = Math.min(waterCount / WATER_GOAL, 1);
  const waterDash = 188 - (188 * waterProgress);

  // Actions
  const logExercise = async () => {
    const mins = parseInt(duration);
    if (!mins || mins <= 0) { showError('Invalid Input', 'Enter a valid duration.'); return; }

    const cals = mins * selectedExercise.calPerMin;
    const { error } = await supabase.from('exercise_logs').insert({
      user_id: user!.id, exercise_type: selectedExercise.type,
      duration_minutes: mins, calories_burned: cals, date: today,
    });

    if (error) {
      console.error('Exercise log error:', error);
      showError('Error', error.message || 'Failed to log exercise.');
      return;
    }

    setExerciseModal(false);
    setDuration('');
    await fetchTodayData();
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    showSuccess('Exercise Logged! 💪', `${selectedExercise.type} — ${mins}min, ${cals} cal burned`);
  };

  const logMeal = async () => {
    const cals = parseInt(mealCals);
    if (!mealName.trim() || !cals || cals <= 0) { showError('Invalid Input', 'Enter a valid meal name and calories.'); return; }

    const { error } = await supabase.from('meal_logs').insert({
      user_id: user!.id, meal_name: mealName.trim(), calories: cals, date: today,
    });

    if (error) {
      console.error('Meal log error:', error);
      showError('Error', error.message || 'Failed to log meal.');
      return;
    }

    setMealModal(false);
    setMealName('');
    setMealCals('');
    await fetchTodayData();
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    showSuccess('Meal Logged! 🍽️', `${mealName.trim()} — ${cals} cal`);
  };

  const scanMeal = async () => {
    try {
      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      if (status !== 'granted') {
        showInfo('Permission Required', 'Camera access is needed to scan food.');
        return;
      }

      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        quality: 0.5,
        base64: true,
      });

      if (result.canceled || !result.assets || result.assets.length === 0) return;

      setIsScanning(true);
      const base64 = result.assets[0].base64;

      const groqKey = process.env.EXPO_PUBLIC_GROQ_API_KEY;
      if (!groqKey) throw new Error("Missing Groq API key in .env");

      // AI Vision v2: Multi-food detection
      const prompt = `You are a nutrition AI. Analyze this food image and identify ALL distinct food items visible.
Respond with ONLY a valid JSON array. Each element must have:
  - "meal_name": short name of the food item (string)
  - "calories": estimated calories as an integer

Example for a plate with rice and chicken:
[{"meal_name":"Steamed Rice","calories":200},{"meal_name":"Grilled Chicken","calories":165}]

Do not include markdown, text, or any extra commentary. Return ONLY the JSON array.`;

      const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${groqKey}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          model: "meta-llama/llama-4-scout-17b-16e-instruct",
          messages: [
            {
              role: "user",
              content: [
                { type: "text", text: prompt },
                { type: "image_url", image_url: { url: `data:image/jpeg;base64,${base64}` } }
              ]
            }
          ],
          temperature: 0.1,
        })
      });

      const data = await response.json();
      if (data.error) throw new Error(data.error.message);

      const aiText = data.choices[0].message.content;

      // Extract the JSON array — strip any accidental markdown fencing
      const jsonMatch = aiText.match(/\[.*\]/s);
      if (!jsonMatch) throw new Error("AI did not return a valid food list.");

      const aiItems: { meal_name: string; calories: number }[] = JSON.parse(jsonMatch[0]);
      if (!Array.isArray(aiItems) || aiItems.length === 0) throw new Error("No food items detected.");

      // Bulk insert all detected food items
      const insertRows = aiItems.map(item => ({
        user_id: user!.id,
        meal_name: item.meal_name,
        calories: parseInt(String(item.calories)) || 0,
        date: today,
      }));

      const { error } = await supabase.from('meal_logs').insert(insertRows);
      if (error) throw error;

      const totalCals = aiItems.reduce((s, i) => s + (parseInt(String(i.calories)) || 0), 0);
      const itemNames = aiItems.map(i => i.meal_name).join(', ');

      await fetchTodayData();
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      showSuccess(
        `AI Scan: ${aiItems.length} item${aiItems.length > 1 ? 's' : ''} detected! 📸`,
        `${itemNames}\n~${totalCals} total calories`
      );
    } catch (err: any) {
      console.error('Scan error:', err);
      showError('Scan Failed', err.message || 'Could not analyze image.');
    } finally {
      setIsScanning(false);
    }
  };

  const addWater = async () => {
    if (waterCount >= WATER_GOAL * 2) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const { error } = await supabase.from('water_logs').insert({ user_id: user!.id, glasses: 1, date: today });
    if (error) {
      console.error('Water log error:', error);
      showError('Error', error.message || 'Failed to log water.');
      return;
    }
    setWaterCount(prev => prev + 1);
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Activity</Text>
        <Text style={styles.subtitle}>{new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })}</Text>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        
        {/* ─── CALORIE SUMMARY ─── */}
        <BlurView intensity={20} tint="light" style={styles.cardWrapper}>
          <View style={styles.card}>
            <Text style={styles.cardTitle}>🔥 Calorie Balance</Text>
            <View style={styles.calorieRow}>
              <View style={styles.calBox}>
                <Text style={styles.calValue}>{totalBurned}</Text>
                <Text style={styles.calLabel}>Burned</Text>
              </View>
              <View style={styles.calDivider} />
              <View style={styles.calBox}>
                <Text style={[styles.calValue, {color: Colors.amber}]}>{totalConsumed}</Text>
                <Text style={styles.calLabel}>Consumed</Text>
              </View>
              <View style={styles.calDivider} />
              <View style={styles.calBox}>
                <Text style={[styles.calValue, totalBurned - totalConsumed >= 0 ? {color: Colors.teal} : {color: Colors.danger}]}>
                  {totalBurned - totalConsumed >= 0 ? '-' : '+'}{Math.abs(totalBurned - totalConsumed)}
                </Text>
                <Text style={styles.calLabel}>Net</Text>
              </View>
            </View>
            <View style={styles.calBarBg}>
              <View style={[styles.calBarFill, { width: `${Math.min((totalBurned / Math.max(totalConsumed, 1)) * 100, 100)}%` }]} />
            </View>
            <View style={{flexDirection: 'row', gap: 12, marginTop: 4}}>
              <TouchableOpacity style={[styles.addMealBtn, {flex: 1}]} onPress={() => setMealModal(true)}>
                <Feather name="plus" size={16} color={Colors.black} />
                <Text style={styles.addMealBtnText}>Log Meal</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.addMealBtn, {flex: 1, backgroundColor: 'rgba(52,211,153,0.20)', borderWidth: 1, borderColor: 'rgba(16,185,129,0.3)'}]} onPress={scanMeal} disabled={isScanning}>
                {isScanning ? <ActivityIndicator size="small" color={Colors.teal} /> : (
                  <>
                    <Ionicons name="camera" size={16} color={Colors.teal} />
                    <Text style={[styles.addMealBtnText, {color: Colors.teal}]}>Scan Food</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </BlurView>

        {/* ─── WATER INTAKE ─── */}
        <BlurView intensity={15} tint="light" style={styles.cardWrapper}>
          <View style={styles.card}>
            <View style={styles.waterHeader}>
              <Text style={styles.cardTitle}>💧 Water Intake</Text>
              <Text style={styles.waterCount}>{waterCount}/{WATER_GOAL}</Text>
            </View>
            <View style={styles.waterBody}>
              <Svg width="70" height="70" viewBox="0 0 70 70">
                <Circle cx="35" cy="35" r="30" stroke="rgba(255,255,255,0.11)" strokeWidth="8" fill="transparent" />
                <Circle cx="35" cy="35" r="30" stroke="#60A5FA" strokeWidth="8" fill="transparent"
                  strokeDasharray="188" strokeDashoffset={waterDash} strokeLinecap="round"
                  transform="rotate(-90 35 35)" />
              </Svg>
              <TouchableOpacity style={styles.waterAddBtn} onPress={addWater}>
                <Feather name="plus" size={22} color={Colors.white} />
              </TouchableOpacity>
              <View style={styles.waterGlasses}>
                {Array.from({length: WATER_GOAL}).map((_, i) => (
                  <View key={i} style={[styles.glassIcon, i < waterCount && styles.glassIconFilled]}>
                    <Ionicons name="water" size={16} color={i < waterCount ? '#60A5FA' : Colors.whiteLow} />
                  </View>
                ))}
              </View>
            </View>
          </View>
        </BlurView>

        {/* ─── EXERCISE LOG ─── */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>🏋️ Exercises</Text>
          <Text style={styles.sectionSub}>{totalExerciseMins} min today</Text>
        </View>

        <View style={styles.exerciseGrid}>
          {EXERCISES.map((ex) => (
            <TouchableOpacity
              key={ex.type}
              style={styles.exerciseChip}
              onPress={() => { setSelectedExercise(ex); setExerciseModal(true); }}
            >
              <BlurView intensity={15} tint="light" style={styles.exerciseChipInner}>
                <View style={[styles.exerciseIconWrap, { backgroundColor: ex.color + '22' }]}>
                  <FontAwesome5 name={ex.icon} size={20} color={ex.color} />
                </View>
                <Text style={styles.exerciseChipText}>{ex.type}</Text>
                <Text style={styles.exerciseChipCal}>{ex.calPerMin} cal/min</Text>
              </BlurView>
            </TouchableOpacity>
          ))}
        </View>

        {/* Today's exercise logs */}
        {exerciseLogs.length > 0 && (
          <BlurView intensity={15} tint="light" style={[styles.cardWrapper, {marginTop: 16}]}>
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Today's Log</Text>
              {exerciseLogs.map((log) => (
                <View key={log.id} style={styles.logRow}>
                  <Text style={styles.logType}>{log.exercise_type}</Text>
                  <Text style={styles.logDetail}>{log.duration_minutes}min • {log.calories_burned} cal</Text>
                </View>
              ))}
            </View>
          </BlurView>
        )}

        {/* Today's meal logs */}
        {mealLogs.length > 0 && (
          <BlurView intensity={15} tint="light" style={[styles.cardWrapper, {marginTop: 16}]}>
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Meals Logged</Text>
              {mealLogs.map((log) => (
                <View key={log.id} style={styles.logRow}>
                  <Text style={styles.logType}>{log.meal_name}</Text>
                  <Text style={styles.logDetail}>{log.calories} cal</Text>
                </View>
              ))}
            </View>
          </BlurView>
        )}

      </ScrollView>

      {/* ─── EXERCISE MODAL ─── */}
      <Modal visible={exerciseModal} transparent animationType="slide" onRequestClose={() => setExerciseModal(false)}>
        <BlurView intensity={30} tint="light" style={styles.modalBackdrop}>
          <KeyboardAvoidingView 
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            style={{ width: '100%', justifyContent: 'flex-end' }}
          >
            <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
              <View style={styles.modalContent}>
                <View style={styles.modalHeader}>
                  <Text style={styles.modalTitle}>Log {selectedExercise.type}</Text>
                  <TouchableOpacity onPress={() => setExerciseModal(false)}><Feather name="x" size={24} color={Colors.whiteLow} /></TouchableOpacity>
                </View>
                <View style={[styles.modalIconWrap, {backgroundColor: selectedExercise.color + '22'}]}>
                  <FontAwesome5 name={selectedExercise.icon} size={40} color={selectedExercise.color} />
                </View>
                <Text style={styles.modalLabel}>Duration (minutes)</Text>
                <TextInput
                  style={styles.modalInput}
                  keyboardType="number-pad"
                  placeholder="e.g. 30"
                  placeholderTextColor={Colors.whiteLow}
                  value={duration}
                  onChangeText={setDuration}
                />
                {duration ? (
                  <Text style={styles.modalCalPreview}>
                    Est. burn: <Text style={{color: Colors.teal}}>{parseInt(duration || '0') * selectedExercise.calPerMin} cal</Text>
                  </Text>
                ) : null}
                <TouchableOpacity style={styles.modalSubmitBtn} onPress={logExercise}>
                  <Text style={styles.modalSubmitText}>Log Exercise</Text>
                </TouchableOpacity>
              </View>
            </TouchableWithoutFeedback>
          </KeyboardAvoidingView>
        </BlurView>
      </Modal>

      {/* ─── MEAL MODAL ─── */}
      <Modal visible={mealModal} transparent animationType="slide" onRequestClose={() => setMealModal(false)}>
        <BlurView intensity={30} tint="light" style={styles.modalBackdrop}>
          <KeyboardAvoidingView 
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            style={{ width: '100%', justifyContent: 'flex-end' }}
          >
            <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
              <View style={styles.modalContent}>
                <View style={styles.modalHeader}>
                  <Text style={styles.modalTitle}>Log Meal</Text>
                  <TouchableOpacity onPress={() => setMealModal(false)}><Feather name="x" size={24} color={Colors.whiteLow} /></TouchableOpacity>
                </View>
                <View style={[styles.modalIconWrap, {backgroundColor: 'rgba(52,211,153,0.20)'}]}>
                  <Ionicons name="restaurant" size={40} color={Colors.amber} />
                </View>
                <Text style={styles.modalLabel}>Meal Name</Text>
                <TextInput
                  style={styles.modalInput}
                  placeholder="e.g. Grilled Chicken Salad"
                  placeholderTextColor={Colors.whiteLow}
                  value={mealName}
                  onChangeText={setMealName}
                />
                <Text style={styles.modalLabel}>Calories</Text>
                <TextInput
                  style={styles.modalInput}
                  keyboardType="number-pad"
                  placeholder="e.g. 450"
                  placeholderTextColor={Colors.whiteLow}
                  value={mealCals}
                  onChangeText={setMealCals}
                />
                <TouchableOpacity style={styles.modalSubmitBtn} onPress={logMeal}>
                  <Text style={styles.modalSubmitText}>Log Meal</Text>
                </TouchableOpacity>
              </View>
            </TouchableWithoutFeedback>
          </KeyboardAvoidingView>
        </BlurView>
      </Modal>

    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: 'transparent' },
  header: { paddingHorizontal: 24, paddingTop: 20, paddingBottom: 16 },
  title: { fontFamily: Font.black, fontSize: 28, color: Colors.white, letterSpacing: -0.5 },
  subtitle: { fontFamily: Font.regular, fontSize: 14, color: Colors.whiteMid, marginTop: 4 },
  scrollContent: { padding: 24, paddingBottom: 100 },

  // Cards
  cardWrapper: { borderRadius: Radius.lg, overflow: 'hidden', borderWidth: 1, borderColor: Colors.cardBorder, marginBottom: 20 },
  card: { backgroundColor: Colors.card, padding: 20 },
  cardTitle: { fontFamily: Font.bold, fontSize: 16, color: Colors.white, marginBottom: 16 },

  // Calorie section
  calorieRow: { flexDirection: 'row', marginBottom: 16 },
  calBox: { flex: 1, alignItems: 'center' },
  calValue: { fontFamily: Font.black, fontSize: 24, color: Colors.white, marginBottom: 4 },
  calLabel: { fontFamily: Font.regular, fontSize: 11, color: Colors.whiteLow },
  calDivider: { width: 1, backgroundColor: Colors.border, marginHorizontal: 8 },
  calBarBg: { height: 6, backgroundColor: 'rgba(255,255,255,0.11)', borderRadius: 3, marginBottom: 16, overflow: 'hidden' },
  calBarFill: { height: '100%', backgroundColor: Colors.teal, borderRadius: 3 },
  addMealBtn: { flexDirection: 'row', alignSelf: 'center', backgroundColor: Colors.amber, paddingHorizontal: 16, paddingVertical: 10, borderRadius: Radius.md, gap: 6, alignItems: 'center' },
  addMealBtnText: { fontFamily: Font.bold, fontSize: 14, color: Colors.black },

  // Water
  waterHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  waterCount: { fontFamily: Font.bold, fontSize: 14, color: '#60A5FA' },
  waterBody: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  waterAddBtn: { width: 44, height: 44, backgroundColor: 'rgba(96,165,250,0.2)', borderRadius: Radius.full, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: 'rgba(96,165,250,0.3)' },
  waterGlasses: { flexDirection: 'row', flexWrap: 'wrap', flex: 1, gap: 6 },
  glassIcon: { width: 32, height: 32, borderRadius: 8, backgroundColor: 'rgba(255,255,255,0.12)', justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.11)' },
  glassIconFilled: { backgroundColor: 'rgba(96,165,250,0.15)', borderColor: 'rgba(96,165,250,0.3)' },

  // Exercise section
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  sectionTitle: { fontFamily: Font.bold, fontSize: 18, color: Colors.white },
  sectionSub: { fontFamily: Font.regular, fontSize: 13, color: Colors.tealDim },
  exerciseGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  exerciseChip: { width: '47%', flexGrow: 1 },
  exerciseChipInner: { borderRadius: Radius.md, overflow: 'hidden', borderWidth: 1, borderColor: Colors.cardBorder, padding: 16, alignItems: 'center', backgroundColor: Colors.card },
  exerciseIconWrap: { width: 48, height: 48, borderRadius: Radius.md, justifyContent: 'center', alignItems: 'center', marginBottom: 10 },
  exerciseChipText: { fontFamily: Font.bold, fontSize: 14, color: Colors.white, marginBottom: 2 },
  exerciseChipCal: { fontFamily: Font.regular, fontSize: 11, color: Colors.whiteLow },

  // Logs  
  logRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: Colors.border },
  logType: { fontFamily: Font.bold, fontSize: 14, color: Colors.white },
  logDetail: { fontFamily: Font.regular, fontSize: 13, color: Colors.whiteMid },

  // Modals
  modalBackdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.4)' },
  modalContent: { backgroundColor: Colors.black, borderTopLeftRadius: Radius.xl, borderTopRightRadius: Radius.xl, padding: 24, paddingBottom: 48, borderWidth: 1, borderColor: '#333' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 },
  modalTitle: { fontFamily: Font.black, fontSize: 20, color: Colors.white },
  modalIconWrap: { width: 80, height: 80, borderRadius: 40, justifyContent: 'center', alignItems: 'center', alignSelf: 'center', marginBottom: 24 },
  modalLabel: { fontFamily: Font.bold, fontSize: 13, color: Colors.whiteLow, marginBottom: 8, textTransform: 'uppercase', letterSpacing: 1 },
  modalInput: { backgroundColor: 'rgba(255,255,255,0.05)', borderWidth: 1, borderColor: Colors.cardBorder, borderRadius: Radius.md, height: 52, paddingHorizontal: 16, fontFamily: Font.regular, fontSize: 16, color: Colors.white, marginBottom: 16 },
  modalCalPreview: { fontFamily: Font.regular, fontSize: 14, color: Colors.whiteMid, textAlign: 'center', marginBottom: 20 },
  modalSubmitBtn: { backgroundColor: Colors.teal, height: 52, borderRadius: Radius.md, justifyContent: 'center', alignItems: 'center' },
  modalSubmitText: { fontFamily: Font.bold, fontSize: 16, color: Colors.black },
});
