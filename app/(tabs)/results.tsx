import { Colors, Font, Radius } from "@/constants/theme";
import { supabase } from "@/lib/supabase";
import { Ionicons } from "@expo/vector-icons";
import { BlurView } from "expo-blur";
import { useEffect, useState } from "react";
import { ActivityIndicator, Image, ScrollView, StyleSheet, Text, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";

type PastChallenge = {
  id: string;
  title: string;
  end_date: string;
  prize_pool: number;
  winners: {
    username: string;
    avatar_url: string;
    steps: number;
    prize: number;
  }[];
};

export default function Results() {
  const [loading, setLoading] = useState(true);
  const [pastChallenges, setPastChallenges] = useState<PastChallenge[]>([]);

  const fetchResults = async () => {
    setLoading(true);
    try {
      // 1. Fetch completed challenges
      const { data: challenges, error: cError } = await supabase
        .from('challenges')
        .select('*')
        .eq('status', 'completed')
        .order('end_date', { ascending: false })
        .limit(5);

      if (cError) throw cError;

      const results: PastChallenge[] = [];

      for (const challenge of challenges) {
        // 2. Fetch top 3 participants for each challenge
        const { data: participants } = await supabase
          .from('challenge_participants')
          .select(`
            current_steps,
            profiles (
              username,
              avatar_url
            )
          `)
          .eq('challenge_id', challenge.id)
          .order('current_steps', { ascending: false })
          .limit(3);

        if (participants) {
          results.push({
            id: challenge.id,
            title: challenge.title,
            end_date: challenge.end_date,
            prize_pool: challenge.prize_pool || 0,
            winners: participants.map((p: any, index) => ({
              username: p.profiles?.username || 'Zentra Walker',
              avatar_url: p.profiles?.avatar_url,
              steps: p.current_steps,
              prize: index === 0 ? (challenge.prize_pool * 0.5) : index === 1 ? (challenge.prize_pool * 0.3) : (challenge.prize_pool * 0.2)
            }))
          });
        }
      }

      setPastChallenges(results);
    } catch (e) {
      console.error('Error fetching results:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchResults();
  }, []);

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Winner's Circle</Text>
        <Text style={styles.headerSubtitle}>Celebrating the forest's top guardians</Text>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {loading ? (
          <ActivityIndicator color={Colors.teal} style={{ marginTop: 100 }} />
        ) : pastChallenges.length === 0 ? (
          <View style={styles.emptyState}>
            <Ionicons name="trophy-outline" size={64} color={Colors.whiteLow} />
            <Text style={styles.emptyText}>No completed challenges yet.</Text>
            <Text style={styles.emptySubtext}>Winners will appear here once the countdown ends!</Text>
          </View>
        ) : (
          pastChallenges.map((challenge, idx) => (
            <Animated.View
              key={challenge.id}
              entering={FadeInDown.delay(idx * 150)}
              style={styles.challengeCard}
            >
              <BlurView intensity={20} tint="dark" style={styles.cardBlur}>
                <View style={styles.cardHeader}>
                  <View>
                    <Text style={styles.challengeTitle}>{challenge.title}</Text>
                    <Text style={styles.challengeDate}>{formatDate(challenge.end_date)}</Text>
                  </View>
                  <View style={styles.prizeBadge}>
                    <Text style={styles.prizeLabel}>Total Prize</Text>
                    <Text style={styles.prizeValue}>${challenge.prize_pool.toFixed(2)}</Text>
                  </View>
                </View>

                <View style={styles.winnersList}>
                  {challenge.winners.map((winner, index) => (
                    <View key={index} style={styles.winnerRow}>
                      <View style={styles.rankContainer}>
                        {index === 0 ? (
                          <Ionicons name="medal" size={24} color="#FFD700" />
                        ) : index === 1 ? (
                          <Ionicons name="medal" size={24} color="#C0C0C0" />
                        ) : (
                          <Ionicons name="medal" size={24} color="#CD7F32" />
                        )}
                      </View>

                      <View style={styles.avatarWrap}>
                        {winner.avatar_url ? (
                          <Image source={{ uri: winner.avatar_url }} style={styles.avatar} />
                        ) : (
                          <View style={[styles.avatar, styles.avatarPlaceholder]}>
                            <Text style={styles.avatarInitial}>{winner.username[0]}</Text>
                          </View>
                        )}
                      </View>

                      <View style={styles.winnerInfo}>
                        <Text style={styles.winnerName}>{winner.username}</Text>
                        <Text style={styles.winnerSteps}>{winner.steps.toLocaleString()} steps</Text>
                      </View>

                      <View style={styles.winnerPrize}>
                        <Text style={styles.plusPrize}>+${winner.prize.toFixed(2)}</Text>
                      </View>
                    </View>
                  ))}
                </View>
              </BlurView>
            </Animated.View>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: 'transparent' },
  header: { paddingHorizontal: 24, paddingTop: 20, marginBottom: 24 },
  headerTitle: { fontFamily: Font.black, fontSize: 32, color: Colors.white, letterSpacing: -1 },
  headerSubtitle: { fontFamily: Font.regular, fontSize: 16, color: Colors.whiteLow, marginTop: 4 },
  scrollContent: { padding: 24, paddingBottom: 100 },
  emptyState: { alignItems: 'center', marginTop: 100, opacity: 0.6 },
  emptyText: { fontFamily: Font.bold, fontSize: 20, color: Colors.white, marginTop: 20 },
  emptySubtext: { fontFamily: Font.regular, fontSize: 14, color: Colors.whiteLow, textAlign: 'center', marginTop: 8, paddingHorizontal: 40 },
  challengeCard: { marginBottom: 24, borderRadius: Radius.xl, overflow: 'hidden', borderWidth: 1, borderColor: Colors.cardBorder },
  cardBlur: { padding: 20 },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 24 },
  challengeTitle: { fontFamily: Font.black, fontSize: 20, color: Colors.white },
  challengeDate: { fontFamily: Font.regular, fontSize: 14, color: Colors.whiteLow, marginTop: 2 },
  prizeBadge: { alignItems: 'flex-end' },
  prizeLabel: { fontFamily: Font.bold, fontSize: 10, color: Colors.teal, textTransform: 'uppercase', letterSpacing: 1 },
  prizeValue: { fontFamily: Font.black, fontSize: 24, color: Colors.white },
  winnersList: { gap: 16 },
  winnerRow: { flexDirection: 'row', alignItems: 'center' },
  rankContainer: { width: 32, alignItems: 'center' },
  avatarWrap: { width: 44, height: 44, borderRadius: 22, overflow: 'hidden', marginHorizontal: 12, backgroundColor: Colors.card, borderWidth: 1, borderColor: Colors.cardBorder },
  avatar: { width: '100%', height: '100%' },
  avatarPlaceholder: { justifyContent: 'center', alignItems: 'center' },
  avatarInitial: { fontFamily: Font.bold, fontSize: 18, color: Colors.whiteLow },
  winnerInfo: { flex: 1 },
  winnerName: { fontFamily: Font.bold, fontSize: 16, color: Colors.white },
  winnerSteps: { fontFamily: Font.regular, fontSize: 13, color: Colors.whiteLow },
  winnerPrize: { alignItems: 'flex-end' },
  plusPrize: { fontFamily: Font.black, fontSize: 16, color: Colors.success },
});
