import { Colors, Font, Radius, Shadow } from "@/constants/theme";
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from "react-native";
import { FontAwesome5 } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/hooks/useAuth";
import { BlurView } from "expo-blur";
import { LinearGradient } from "expo-linear-gradient";
import Animated, { FadeInUp, FadeInDown } from "react-native-reanimated";

type LeaderboardUser = {
  id: string;
  name: string;
  steps: number;
  rank: number;
};

export default function Leaderboard() {
  const { user } = useAuth();
  const [leaderboard, setLeaderboard] = useState<LeaderboardUser[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [boardType, setBoardType] = useState<'global' | 'friends'>('global');

  useEffect(() => {
    const fetchLeaderboard = async () => {
      setIsLoading(true);

      let friendIds: string[] = [];
      if (boardType === 'friends' && user) {
        // Find accepted friends
        const { data: outFriends } = await supabase.from('friendships').select('friend_id').eq('user_id', user.id).eq('status', 'accepted');
        const { data: inFriends } = await supabase.from('friendships').select('user_id').eq('friend_id', user.id).eq('status', 'accepted');
        
        friendIds = [
          user.id, // always include the user themselves in their own friends leaderboard
          ...(outFriends || []).map((f: any) => f.friend_id),
          ...(inFriends || []).map((f: any) => f.user_id)
        ];
      }

      // Find active daily challenge
      const { data: activeChallenge } = await supabase
        .from('challenges')
        .select('id')
        .eq('status', 'active')
        .eq('type', 'daily')
        .order('start_date', { ascending: false })
        .limit(1)
        .single();

      if (!activeChallenge) {
        setLeaderboard([]);
        setIsLoading(false);
        return;
      }

      // Pull the users who have joined the Daily Contest
      let query = supabase
        .from('challenge_participants')
        .select(`
          user_id,
          current_steps,
          profiles!inner(id, display_name)
        `)
        .eq('challenge_id', activeChallenge.id)
        .order('current_steps', { ascending: false })
        .limit(20);

      if (boardType === 'friends' && friendIds.length > 0) {
        query = query.in('user_id', friendIds);
      }

      const { data, error } = await query;

      if (!error && data) {
        const formatted = data.map((item: any, index: number) => ({
          id: item.profiles.id,
          name: item.profiles.display_name || 'Walker',
          steps: item.current_steps || 0,
          rank: index + 1
        }));
        setLeaderboard(formatted);
      }
      setIsLoading(false);
    };

    fetchLeaderboard();
  }, [boardType, user]);

  const topThree = leaderboard.slice(0, 3);
  const others = leaderboard.slice(3);

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Leaderboard</Text>
        <Text style={styles.subtitle}>{boardType === 'global' ? 'Global Contest Ranking' : 'Friends Ranking'}</Text>
      </View>

      <View style={styles.toggleRow}>
        <TouchableOpacity style={[styles.toggleBtn, boardType === 'global' && styles.toggleBtnActive]} onPress={() => setBoardType('global')}>
          <Text style={[styles.toggleText, boardType === 'global' && styles.toggleTextActive]}>🌍 Global</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.toggleBtn, boardType === 'friends' && styles.toggleBtnActive]} onPress={() => setBoardType('friends')}>
          <Text style={[styles.toggleText, boardType === 'friends' && styles.toggleTextActive]}>👥 Friends</Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        
        {isLoading ? (
          <Text style={{color: Colors.whiteLow, textAlign: 'center'}}>Loading Leaderboard...</Text>
        ) : leaderboard.length === 0 ? (
          <Text style={{color: Colors.whiteLow, textAlign: 'center'}}>No steps recorded today yet.</Text>
        ) : (
          <>
            {/* Podium for Top 3 */}
            {topThree.length > 0 && (
              <Animated.View entering={FadeInUp.delay(100).duration(700)} style={styles.podiumContainer}>
                {/* Rank 2 */}
                {topThree[1] && (
                  <View style={[styles.podiumItem, styles.podiumRank2]}>
                    <View style={styles.podiumAvatar}>
                       <FontAwesome5 name="user-astronaut" size={28} color={Colors.teal} />
                    </View>
                    <View style={styles.rankBadge2}><Text style={styles.rankBadgeText}>2</Text></View>
                    <Text style={styles.podiumName} numberOfLines={1}>{topThree[1].name.split(' ')[0]}</Text>
                    <Text style={styles.podiumSteps}>{topThree[1].steps.toLocaleString()}</Text>
                  </View>
                )}
                
                {/* Rank 1 */}
                {topThree[0] && (
                  <View style={[styles.podiumItem, styles.podiumRank1]}>
                    <View style={[styles.podiumAvatar, styles.avatarLarge]}>
                       <FontAwesome5 name="crown" size={32} color={Colors.amber} />
                    </View>
                    <View style={styles.rankBadge1}><Text style={styles.rankBadgeText}>1</Text></View>
                    <Text style={styles.podiumName} numberOfLines={1}>{topThree[0].name.split(' ')[0]}</Text>
                    <Text style={[styles.podiumSteps, { color: Colors.mint }]}>{topThree[0].steps.toLocaleString()}</Text>
                  </View>
                )}

                {/* Rank 3 */}
                {topThree[2] && (
                  <View style={[styles.podiumItem, styles.podiumRank3]}>
                    <View style={styles.podiumAvatar}>
                       <FontAwesome5 name="user-ninja" size={28} color={Colors.whiteLow} />
                    </View>
                    <View style={styles.rankBadge3}><Text style={styles.rankBadgeText}>3</Text></View>
                    <Text style={styles.podiumName} numberOfLines={1}>{topThree[2].name.split(' ')[0]}</Text>
                    <Text style={styles.podiumSteps}>{topThree[2].steps.toLocaleString()}</Text>
                  </View>
                )}
              </Animated.View>
            )}

            {/* List with progress bars */}
            {others.length > 0 && (
              <View style={styles.listContainer}>
                {others.map((usr, idx) => {
                  const topSteps = topThree[0]?.steps || 10000;
                  const progressPct = Math.min((usr.steps / topSteps) * 100, 100);
                  return (
                    <Animated.View key={usr.id} entering={FadeInDown.delay(100 + idx * 60).duration(500)}>
                      <BlurView intensity={15} tint="light" style={[styles.rowWrapper, usr.id === user?.id && styles.userRowWrapper]}>
                        <View style={[styles.row, usr.id === user?.id && styles.userRow]}>
                          <Text style={styles.rankNumber}>{usr.rank}</Text>
                          <View style={styles.rowAvatar}>
                            <FontAwesome5 name="user" size={16} color={usr.id === user?.id ? Colors.teal : Colors.whiteLow} />
                          </View>
                          <View style={styles.rowInfo}>
                            <Text style={styles.rowName}>{usr.name}</Text>
                            <View style={styles.progressBarBg}>
                              <LinearGradient colors={[Colors.mint, Colors.emerald]} style={[styles.progressBarFill, { width: `${progressPct}%` as any }]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} />
                            </View>
                          </View>
                          <View style={styles.rowStats}>
                            <Text style={styles.rowSteps}>{usr.steps.toLocaleString()}</Text>
                            <Text style={styles.rowStepsLabel}>steps</Text>
                          </View>
                        </View>
                      </BlurView>
                    </Animated.View>
                  );
                })}
              </View>
            )}
          </>
        )}

      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: 'transparent' },
  header: { paddingHorizontal: 24, paddingTop: 20, paddingBottom: 16, alignItems: 'center' },
  title: { fontFamily: Font.black, fontSize: 24, color: Colors.white, letterSpacing: 0.5 },
  subtitle: { fontFamily: Font.regular, fontSize: 14, color: Colors.tealDim, marginTop: 4 },
  
  toggleRow: { flexDirection: 'row', backgroundColor: 'rgba(255,255,255,0.11)', borderRadius: Radius.full, marginHorizontal: 24, marginBottom: 20, padding: 4 },
  toggleBtn: { flex: 1, paddingVertical: 10, alignItems: 'center', borderRadius: Radius.full },
  toggleBtnActive: { backgroundColor: Colors.teal },
  toggleText: { fontFamily: Font.bold, fontSize: 14, color: Colors.whiteLow },
  toggleTextActive: { color: Colors.black },

  scrollContent: { paddingBottom: 40 },
  podiumContainer: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', gap: 16, height: 180, marginBottom: 40, paddingHorizontal: 20 },
  podiumItem: { alignItems: 'center', width: 90 },
  podiumRank1: { marginBottom: 20 },
  podiumRank2: { marginBottom: 0 },
  podiumRank3: { marginBottom: -10 },
  podiumAvatar: { width: 64, height: 64, borderRadius: Radius.full, borderWidth: 2, borderColor: Colors.tealFaint, backgroundColor: 'rgba(255,255,255,0.11)', justifyContent: 'center', alignItems: 'center', marginBottom: 12 },
  avatarLarge: { width: 80, height: 80, borderColor: Colors.amber, borderWidth: 3, backgroundColor: 'rgba(16,185,129,0.1)' },
  rankBadge1: { position: 'absolute', top: 64, backgroundColor: Colors.amber, width: 24, height: 24, borderRadius: 12, justifyContent: 'center', alignItems: 'center', borderWidth: 2, borderColor: 'rgba(255,255,255,0.12)' },
  rankBadge2: { position: 'absolute', top: 48, backgroundColor: Colors.teal, width: 24, height: 24, borderRadius: 12, justifyContent: 'center', alignItems: 'center', borderWidth: 2, borderColor: 'rgba(255,255,255,0.12)' },
  rankBadge3: { position: 'absolute', top: 48, backgroundColor: Colors.danger, width: 24, height: 24, borderRadius: 12, justifyContent: 'center', alignItems: 'center', borderWidth: 2, borderColor: 'rgba(255,255,255,0.12)' },
  rankBadgeText: { fontFamily: Font.black, fontSize: 12, color: Colors.black },
  podiumName: { fontFamily: Font.bold, fontSize: 14, color: Colors.white, marginBottom: 4 },
  podiumSteps: { fontFamily: Font.regular, fontSize: 12, color: Colors.whiteLow },
  listContainer: { paddingHorizontal: 24, gap: 12 },
  rowWrapper: { borderRadius: Radius.lg, overflow: 'hidden', borderWidth: 1, borderColor: Colors.cardBorder },
  userRowWrapper: { borderColor: Colors.tealDim },
  row: { flexDirection: 'row', alignItems: 'center', backgroundColor: Colors.card, padding: 16 },
  userRow: { backgroundColor: 'rgba(16,185,129,0.2)' },
  rankNumber: { fontFamily: Font.black, fontSize: 16, color: Colors.whiteLow, width: 32 },
  rowAvatar: { width: 40, height: 40, borderRadius: Radius.full, backgroundColor: 'rgba(255,255,255,0.11)', justifyContent: 'center', alignItems: 'center', marginRight: 16 },
  rowInfo: { flex: 1 },
  rowName: { fontFamily: Font.bold, fontSize: 16, color: Colors.white, marginBottom: 6 },
  progressBarBg: { height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.10)', overflow: 'hidden' },
  progressBarFill: { height: '100%', borderRadius: 2 },
  rowStats: { alignItems: 'flex-end', marginLeft: 12 },
  rowSteps: { fontFamily: Font.bold, fontSize: 16, color: Colors.teal },
  rowStepsLabel: { fontFamily: Font.regular, fontSize: 10, color: Colors.whiteLow },
});
