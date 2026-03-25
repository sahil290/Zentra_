import { Colors, Font, Radius } from "@/constants/theme";
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Feather, Ionicons } from "@expo/vector-icons";
import { BlurView } from "expo-blur";
import { useState } from "react";
import { useRouter } from "expo-router";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/lib/supabase";
import { useAlert } from "@/components/GlassAlert";

export default function BMICalculator() {
  const router = useRouter();
  const { user, profile, refreshProfile } = useAuth();
  const { showError } = useAlert();

  const [height, setHeight] = useState(profile?.height_cm?.toString() || '');
  const [weight, setWeight] = useState(profile?.weight_kg?.toString() || '');
  const [bmi, setBmi] = useState<number | null>(null);

  const calculate = async () => {
    const h = parseFloat(height);
    const w = parseFloat(weight);
    if (!h || !w || h <= 0 || w <= 0) { showError('Invalid Input', 'Enter valid height and weight.'); return; }

    const bmiVal = w / ((h / 100) ** 2);
    setBmi(Math.round(bmiVal * 10) / 10);

    // Save to profile
    if (user) {
      await supabase.from('profiles').update({ height_cm: h, weight_kg: w }).eq('id', user.id);
      refreshProfile();
    }
  };

  const getCategory = (bmi: number) => {
    if (bmi < 18.5) return { label: 'Underweight', color: '#60A5FA', tip: 'Consider increasing calorie intake with nutritious foods.' };
    if (bmi < 25) return { label: 'Normal', color: Colors.teal, tip: 'Great job! Keep maintaining your healthy lifestyle.' };
    if (bmi < 30) return { label: 'Overweight', color: Colors.amber, tip: 'Regular exercise and balanced diet can help reach a healthy weight.' };
    return { label: 'Obese', color: '#FF4D4D', tip: 'Consider consulting a healthcare professional for a personalized plan.' };
  };

  const category = bmi ? getCategory(bmi) : null;

  // BMI scale position (15-40 range)
  const scalePos = bmi ? Math.min(Math.max(((bmi - 15) / 25) * 100, 0), 100) : 0;

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Feather name="arrow-left" size={24} color={Colors.white} />
        </TouchableOpacity>
        <Text style={styles.title}>BMI Calculator</Text>
        <View style={{ width: 44 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>

        <BlurView intensity={20} tint="light" style={styles.cardWrapper}>
          <View style={styles.card}>
            <View style={styles.iconWrap}>
              <Ionicons name="body" size={40} color={Colors.teal} />
            </View>

            <Text style={styles.label}>Height (cm)</Text>
            <TextInput
              style={styles.input}
              keyboardType="decimal-pad"
              placeholder="e.g. 175"
              placeholderTextColor={Colors.whiteLow}
              value={height}
              onChangeText={setHeight}
            />

            <Text style={styles.label}>Weight (kg)</Text>
            <TextInput
              style={styles.input}
              keyboardType="decimal-pad"
              placeholder="e.g. 70"
              placeholderTextColor={Colors.whiteLow}
              value={weight}
              onChangeText={setWeight}
            />

            <TouchableOpacity style={styles.calcBtn} onPress={calculate}>
              <Text style={styles.calcBtnText}>Calculate BMI</Text>
            </TouchableOpacity>
          </View>
        </BlurView>

        {bmi && category && (
          <BlurView intensity={15} tint="light" style={styles.resultWrapper}>
            <View style={styles.resultCard}>
              <Text style={styles.bmiValue}>{bmi}</Text>
              <Text style={[styles.bmiCategory, {color: category.color}]}>{category.label}</Text>

              {/* Scale bar */}
              <View style={styles.scaleBar}>
                <View style={[styles.scaleSection, {flex: 1, backgroundColor: 'rgba(96,165,250,0.3)'}]} />
                <View style={[styles.scaleSection, {flex: 2, backgroundColor: 'rgba(16,185,129,0.3)'}]} />
                <View style={[styles.scaleSection, {flex: 1.5, backgroundColor: 'rgba(16,185,129,0.3)'}]} />
                <View style={[styles.scaleSection, {flex: 1.5, backgroundColor: 'rgba(255,77,77,0.3)'}]} />
                <View style={[styles.scalePointer, {left: `${scalePos}%`}]} />
              </View>
              <View style={styles.scaleLabels}>
                <Text style={styles.scaleLblText}>15</Text>
                <Text style={styles.scaleLblText}>18.5</Text>
                <Text style={styles.scaleLblText}>25</Text>
                <Text style={styles.scaleLblText}>30</Text>
                <Text style={styles.scaleLblText}>40</Text>
              </View>

              <View style={[styles.tipBox, {borderColor: category.color + '44'}]}>
                <Ionicons name="information-circle" size={18} color={category.color} />
                <Text style={styles.tipText}>{category.tip}</Text>
              </View>
            </View>
          </BlurView>
        )}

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

  cardWrapper: { borderRadius: Radius.xl, overflow: 'hidden', borderWidth: 1, borderColor: Colors.cardBorder, marginBottom: 24 },
  card: { backgroundColor: Colors.card, padding: 24, alignItems: 'center' },
  iconWrap: { width: 80, height: 80, borderRadius: 40, backgroundColor: 'rgba(16,185,129,0.12)', justifyContent: 'center', alignItems: 'center', borderWidth: 2, borderColor: Colors.tealFaint, marginBottom: 24 },
  label: { fontFamily: Font.bold, fontSize: 13, color: Colors.whiteMid, marginBottom: 8, textTransform: 'uppercase', letterSpacing: 1, alignSelf: 'flex-start' },
  input: { backgroundColor: 'rgba(255,255,255,0.11)', borderWidth: 1, borderColor: Colors.cardBorder, borderRadius: Radius.md, height: 52, paddingHorizontal: 16, fontFamily: Font.regular, fontSize: 16, color: Colors.white, marginBottom: 20, width: '100%' },
  calcBtn: { backgroundColor: Colors.teal, height: 52, borderRadius: Radius.md, justifyContent: 'center', alignItems: 'center', width: '100%' },
  calcBtnText: { fontFamily: Font.bold, fontSize: 16, color: Colors.black },

  resultWrapper: { borderRadius: Radius.xl, overflow: 'hidden', borderWidth: 1, borderColor: Colors.cardBorder },
  resultCard: { backgroundColor: Colors.card, padding: 24, alignItems: 'center' },
  bmiValue: { fontFamily: Font.black, fontSize: 56, color: Colors.white, marginBottom: 4 },
  bmiCategory: { fontFamily: Font.bold, fontSize: 20, marginBottom: 24 },
  scaleBar: { flexDirection: 'row', height: 12, borderRadius: 6, overflow: 'hidden', width: '100%', position: 'relative', marginBottom: 8 },
  scaleSection: { height: '100%' },
  scalePointer: { position: 'absolute', top: -4, width: 4, height: 20, backgroundColor: Colors.white, borderRadius: 2, marginLeft: -2 },
  scaleLabels: { flexDirection: 'row', justifyContent: 'space-between', width: '100%', marginBottom: 24 },
  scaleLblText: { fontFamily: Font.regular, fontSize: 10, color: Colors.whiteLow },
  tipBox: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, borderRadius: Radius.md, borderWidth: 1, backgroundColor: 'rgba(255,255,255,0.12)', width: '100%' },
  tipText: { flex: 1, fontFamily: Font.regular, fontSize: 13, color: Colors.whiteMid, lineHeight: 18 },
});
