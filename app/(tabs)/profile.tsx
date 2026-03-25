import { Colors, Font, Radius } from "@/constants/theme";
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Modal, TextInput } from "react-native";
import { Feather, FontAwesome5, Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "@/hooks/useAuth";
import { BlurView } from "expo-blur";
import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { useRouter } from "expo-router";
import { useAlert } from "@/components/GlassAlert";

export default function Profile() {
  const router = useRouter();
  const { user, profile, signOut, refreshProfile } = useAuth();
  const { showAlert, showSuccess, showError, showInfo } = useAlert();

  const [editModal, setEditModal] = useState(false);
  const [goalModal, setGoalModal] = useState(false);
  const [newName, setNewName] = useState('');
  const [challengesWon, setChallengesWon] = useState(0);

  // Goal editing state
  const [stepGoal, setStepGoal] = useState('');
  const [calorieGoal, setCalorieGoal] = useState('');
  const [waterGoal, setWaterGoal] = useState('');
  const [exerciseGoal, setExerciseGoal] = useState('');

  const userName = profile?.display_name || user?.email?.split('@')[0] || "Walker";
  const totalEarned = profile?.total_earned ? `$${profile.total_earned.toFixed(2)}` : '$0.00';
  const totalSteps = profile?.total_steps ? (profile.total_steps > 1000 ? `${(profile.total_steps / 1000).toFixed(1)}k` : profile.total_steps) : '0';

  useEffect(() => {
    if (!user) return;
    const fetchWins = async () => {
      const { count } = await supabase
        .from('challenge_participants')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', user.id)
        .eq('status', 'won');
      setChallengesWon(count || 0);
    };
    fetchWins();
  }, [user]);

  const memberSince = user?.created_at
    ? new Date(user.created_at).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
    : '';

  const handleSaveName = async () => {
    if (!newName.trim()) { showError('Invalid', 'Name cannot be empty.'); return; }
    const { error } = await supabase.from('profiles').update({ display_name: newName.trim() }).eq('id', user!.id);
    if (error) { showError('Error', 'Could not update name.'); return; }
    await refreshProfile();
    setEditModal(false);
    showSuccess('Updated! 🌿', 'Display name changed successfully.');
  };

  const openGoalModal = () => {
    setStepGoal((profile?.step_goal || 10000).toString());
    setCalorieGoal((profile?.calorie_goal || 500).toString());
    setWaterGoal((profile?.water_goal || 8).toString());
    setExerciseGoal((profile?.exercise_goal || 30).toString());
    setGoalModal(true);
  };

  const handleSaveGoals = async () => {
    const updates: any = {};
    const sg = parseInt(stepGoal); if (sg > 0) updates.step_goal = sg;
    const cg = parseInt(calorieGoal); if (cg > 0) updates.calorie_goal = cg;
    const wg = parseInt(waterGoal); if (wg > 0) updates.water_goal = wg;
    const eg = parseInt(exerciseGoal); if (eg > 0) updates.exercise_goal = eg;

    const { error } = await supabase.from('profiles').update(updates).eq('id', user!.id);
    if (error) { showError('Error', 'Could not save goals.'); return; }
    await refreshProfile();
    setGoalModal(false);
    showSuccess('Goals Updated! 🎯', 'Your daily targets have been saved.');
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent}>

        {/* Header */}
        <View style={styles.header}>
          <View style={styles.avatarWrap}>
            <View style={styles.avatarPlaceholder}>
              <FontAwesome5 name="user-ninja" size={40} color={Colors.teal} />
            </View>
            <TouchableOpacity style={styles.editBadge} onPress={() => { setNewName(userName); setEditModal(true); }}>
              <Feather name="edit-2" size={14} color={Colors.white} />
            </TouchableOpacity>
          </View>
          <Text style={styles.name}>{userName}</Text>
          <Text style={styles.handle}>@{userName.toLowerCase().replace(/\s+/g, '')}</Text>
          {profile?.is_subscribed && (
            <View style={styles.premiumBadge}>
              <FontAwesome5 name="crown" size={10} color="#000" />
              <Text style={styles.premiumBadgeText}>PREMIUM MEMBER</Text>
            </View>
          )}
          {memberSince ? <Text style={styles.memberSince}>Member since {memberSince}</Text> : null}
        </View>

        {/* Stats Row */}
        <BlurView intensity={20} tint="light" style={styles.statsRowWrapper}>
          <View style={styles.statsRow}>
            <View style={styles.statBox}>
              <Text style={styles.statValue}>{challengesWon}</Text>
              <Text style={styles.statLabel}>Challenges Won</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statBox}>
              <Text style={styles.statValue}>{totalSteps}</Text>
              <Text style={styles.statLabel}>Total Steps</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statBox}>
              <Text style={styles.statValue}>{totalEarned}</Text>
              <Text style={styles.statLabel}>Total Earned</Text>
            </View>
          </View>
        </BlurView>

        {/* Quick Links */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Quick Access</Text>
          <BlurView intensity={15} tint="light" style={styles.sectionMenuWrapper}>
            <View style={styles.sectionMenu}>
              <TouchableOpacity style={styles.menuItem} onPress={() => router.push('/friends')}>
                <View style={[styles.menuIconWrap, {backgroundColor: 'rgba(167,139,250,0.15)'}]}>
                  <Ionicons name="people" size={20} color="#A78BFA" />
                </View>
                <Text style={styles.menuText}>Friends & Social</Text>
                <Feather name="chevron-right" size={20} color={Colors.whiteLow} />
              </TouchableOpacity>
              <View style={styles.menuDivider} />
              
              <TouchableOpacity style={styles.menuItem} onPress={() => router.push('/achievements')}>
                <View style={[styles.menuIconWrap, {backgroundColor: 'rgba(255,107,107,0.15)'}]}>
                  <Ionicons name="trophy" size={20} color="#FF6B6B" />
                </View>
                <Text style={styles.menuText}>Achievements & Streaks</Text>
                <Feather name="chevron-right" size={20} color={Colors.whiteLow} />
              </TouchableOpacity>
              <View style={styles.menuDivider} />
              
              <TouchableOpacity style={styles.menuItem} onPress={() => router.push('/bmi')}>
                <View style={[styles.menuIconWrap, {backgroundColor: 'rgba(52,211,153,0.20)'}]}>
                  <Ionicons name="body" size={20} color={Colors.teal} />
                </View>
                <Text style={styles.menuText}>BMI Calculator</Text>
                <Feather name="chevron-right" size={20} color={Colors.whiteLow} />
              </TouchableOpacity>
              <View style={styles.menuDivider} />
              <TouchableOpacity style={styles.menuItem} onPress={() => router.push('/stats')}>
                <View style={[styles.menuIconWrap, {backgroundColor: 'rgba(96,165,250,0.15)'}]}>
                  <Ionicons name="stats-chart" size={20} color="#60A5FA" />
                </View>
                <Text style={styles.menuText}>History & Stats</Text>
                <Feather name="chevron-right" size={20} color={Colors.whiteLow} />
              </TouchableOpacity>
            </View>
          </BlurView>
        </View>

        {/* App Settings */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>App Settings</Text>
          <BlurView intensity={15} tint="light" style={styles.sectionMenuWrapper}>
            <View style={styles.sectionMenu}>
              <TouchableOpacity style={styles.menuItem} onPress={openGoalModal}>
                <View style={[styles.menuIconWrap, {backgroundColor: 'rgba(167,139,250,0.15)'}]}>
                  <Ionicons name="flag" size={20} color="#A78BFA" />
                </View>
                <Text style={styles.menuText}>Daily Goals</Text>
                <Text style={styles.menuSub}>{profile?.step_goal || 10000} steps</Text>
                <Feather name="chevron-right" size={20} color={Colors.whiteLow} />
              </TouchableOpacity>
              <View style={styles.menuDivider} />
              <TouchableOpacity style={styles.menuItem} onPress={() => showInfo('Coming Soon 🌱', 'Smart Notifications will be available soon.')}>
                <View style={styles.menuIconWrap}>
                  <Feather name="bell" size={20} color={Colors.amber} />
                </View>
                <Text style={styles.menuText}>Notifications</Text>
                <Feather name="chevron-right" size={20} color={Colors.whiteLow} />
              </TouchableOpacity>
            </View>
          </BlurView>
        </View>

        {/* Account */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Account</Text>
          <BlurView intensity={15} tint="light" style={styles.sectionMenuWrapper}>
            <View style={styles.sectionMenu}>
              <TouchableOpacity style={styles.menuItem} onPress={() => { setNewName(userName); setEditModal(true); }}>
                <View style={styles.menuIconWrap}><Feather name="user" size={20} color={Colors.white} /></View>
                <Text style={styles.menuText}>Edit Display Name</Text>
                <Feather name="chevron-right" size={20} color={Colors.whiteLow} />
              </TouchableOpacity>
              <View style={styles.menuDivider} />
              <TouchableOpacity style={styles.menuItem} onPress={signOut}>
                <View style={[styles.menuIconWrap, {backgroundColor: 'rgba(255, 77, 77, 0.15)'}]}>
                  <Feather name="log-out" size={20} color={Colors.danger} />
                </View>
                <Text style={[styles.menuText, {color: Colors.danger}]}>Logout</Text>
                <Feather name="chevron-right" size={20} color={Colors.whiteLow} />
              </TouchableOpacity>
            </View>
          </BlurView>
        </View>

      </ScrollView>

      {/* Edit Name Modal */}
      <Modal visible={editModal} transparent animationType="slide" onRequestClose={() => setEditModal(false)}>
        <BlurView intensity={30} tint="light" style={styles.modalBackdrop}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Edit Name</Text>
              <TouchableOpacity onPress={() => setEditModal(false)}><Feather name="x" size={24} color={Colors.whiteLow} /></TouchableOpacity>
            </View>
            <TextInput style={styles.modalInput} value={newName} onChangeText={setNewName} placeholder="Your name" placeholderTextColor={Colors.whiteLow} autoFocus />
            <TouchableOpacity style={styles.modalSubmitBtn} onPress={handleSaveName}>
              <Text style={styles.modalSubmitText}>Save</Text>
            </TouchableOpacity>
          </View>
        </BlurView>
      </Modal>

      {/* Goal Settings Modal */}
      <Modal visible={goalModal} transparent animationType="slide" onRequestClose={() => setGoalModal(false)}>
        <BlurView intensity={30} tint="light" style={styles.modalBackdrop}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Daily Goals</Text>
              <TouchableOpacity onPress={() => setGoalModal(false)}><Feather name="x" size={24} color={Colors.whiteLow} /></TouchableOpacity>
            </View>

            <Text style={styles.goalLabel}>🚶 Step Goal</Text>
            <TextInput style={styles.modalInput} keyboardType="number-pad" value={stepGoal} onChangeText={setStepGoal} />

            <Text style={styles.goalLabel}>🔥 Calorie Burn Goal</Text>
            <TextInput style={styles.modalInput} keyboardType="number-pad" value={calorieGoal} onChangeText={setCalorieGoal} />

            <Text style={styles.goalLabel}>💧 Water Glasses Goal</Text>
            <TextInput style={styles.modalInput} keyboardType="number-pad" value={waterGoal} onChangeText={setWaterGoal} />

            <Text style={styles.goalLabel}>🏋️ Exercise Minutes Goal</Text>
            <TextInput style={styles.modalInput} keyboardType="number-pad" value={exerciseGoal} onChangeText={setExerciseGoal} />

            <TouchableOpacity style={styles.modalSubmitBtn} onPress={handleSaveGoals}>
              <Text style={styles.modalSubmitText}>Save Goals</Text>
            </TouchableOpacity>
          </View>
        </BlurView>
      </Modal>

    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: 'transparent' },
  scrollContent: { padding: 24, paddingBottom: 100 },
  header: { alignItems: 'center', marginBottom: 32, marginTop: 10 },
  avatarWrap: { position: 'relative', marginBottom: 16 },
  avatarPlaceholder: { width: 100, height: 100, borderRadius: Radius.full, borderWidth: 3, borderColor: Colors.tealFaint, backgroundColor: 'rgba(16,185,129,0.12)', justifyContent: 'center', alignItems: 'center' },
  editBadge: { position: 'absolute', bottom: 0, right: 0, backgroundColor: Colors.teal, width: 32, height: 32, borderRadius: Radius.full, justifyContent: 'center', alignItems: 'center', borderWidth: 3, borderColor: 'rgba(0,0,0,0.2)' },
  name: { fontFamily: Font.bold, fontSize: 24, color: Colors.white, marginBottom: 4 },
  handle: { fontFamily: Font.regular, fontSize: 14, color: Colors.tealDim },
  premiumBadge: { flexDirection: 'row', alignItems: 'center', backgroundColor: Colors.mint, paddingHorizontal: 10, paddingVertical: 4, borderRadius: Radius.full, marginTop: 8, gap: 6 },
  premiumBadgeText: { fontFamily: Font.black, fontSize: 10, color: '#000', letterSpacing: 1 },
  memberSince: { fontFamily: Font.regular, fontSize: 12, color: Colors.whiteLow, marginTop: 8 },
  statsRowWrapper: { borderRadius: Radius.lg, overflow: 'hidden', borderWidth: 1, borderColor: Colors.cardBorder, marginBottom: 32 },
  statsRow: { flexDirection: 'row', backgroundColor: Colors.card, paddingVertical: 20 },
  statBox: { flex: 1, alignItems: 'center' },
  statValue: { fontFamily: Font.black, fontSize: 20, color: Colors.white, marginBottom: 4 },
  statLabel: { fontFamily: Font.regular, fontSize: 12, color: Colors.whiteLow },
  statDivider: { width: 1, height: '100%', backgroundColor: Colors.border },
  section: { marginBottom: 24 },
  sectionTitle: { fontFamily: Font.bold, fontSize: 16, color: Colors.white, marginBottom: 12, marginLeft: 8 },
  sectionMenuWrapper: { borderRadius: Radius.lg, overflow: 'hidden', borderWidth: 1, borderColor: Colors.cardBorder },
  sectionMenu: { backgroundColor: Colors.card },
  menuItem: { flexDirection: 'row', alignItems: 'center', padding: 16 },
  menuIconWrap: { width: 40, height: 40, borderRadius: Radius.md, backgroundColor: 'rgba(255,255,255,0.11)', justifyContent: 'center', alignItems: 'center', marginRight: 16 },
  menuText: { flex: 1, fontFamily: Font.bold, fontSize: 15, color: Colors.white },
  menuSub: { fontFamily: Font.regular, fontSize: 12, color: Colors.whiteMid, marginRight: 8 },
  menuDivider: { height: 1, backgroundColor: Colors.border, marginLeft: 72 },

  // Modals
  modalBackdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.2)' },
  modalContent: { backgroundColor: Colors.black, borderTopLeftRadius: Radius.xl, borderTopRightRadius: Radius.xl, padding: 24, paddingBottom: 48, borderWidth: 1, borderColor: Colors.cardBorder },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 },
  modalTitle: { fontFamily: Font.black, fontSize: 20, color: Colors.white },
  modalInput: { backgroundColor: 'rgba(255,255,255,0.11)', borderWidth: 1, borderColor: Colors.cardBorder, borderRadius: Radius.md, height: 52, paddingHorizontal: 16, fontFamily: Font.regular, fontSize: 16, color: Colors.white, marginBottom: 16 },
  goalLabel: { fontFamily: Font.bold, fontSize: 14, color: Colors.whiteMid, marginBottom: 8 },
  modalSubmitBtn: { backgroundColor: Colors.teal, height: 52, borderRadius: Radius.md, justifyContent: 'center', alignItems: 'center', marginTop: 8 },
  modalSubmitText: { fontFamily: Font.bold, fontSize: 16, color: Colors.black },
});
