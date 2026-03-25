import { Colors, Font, Radius } from "@/constants/theme";
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Modal, ActivityIndicator } from "react-native";
import { Feather, FontAwesome5, Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "@/hooks/useAuth";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { BlurView } from "expo-blur";
import { useAlert } from "@/components/GlassAlert";
import { useRouter } from "expo-router";
import * as WebBrowser from 'expo-web-browser';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from "expo-linear-gradient";

type Transaction = {
  id: string;
  title: string;
  created_at: string;
  amount: number;
  type: 'add' | 'deduct';
};

export default function Wallet() {
  const { user, profile, refreshProfile } = useAuth();
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const { showInfo, showError, showSuccess } = useAlert();
  const router = useRouter();

  // Withdraw State (can add more if needed later)
  const [isProcessing, setIsProcessing] = useState(false);

  // Show balance in USD
  const balance = profile?.wallet_balance ? `$${Number(profile.wallet_balance).toFixed(2)}` : '$0.00';

  const fetchTransactions = async () => {
    if (user) {
      const { data } = await supabase
        .from('wallet_transactions')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(10);
      setTransactions(data || []);
    }
  };

  useEffect(() => {
    fetchTransactions();
  }, [user]);

  const formatDate = (dateString: string) => {
    const d = new Date(dateString);
    return d.toLocaleDateString() + ' ' + d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };
  
  const handleWithdraw = () => {
    if (Number(profile?.wallet_balance || 0) <= 0) {
      showError('Insufficient Balance', 'You need a positive balance from challenge winnings to withdraw.');
      return;
    }
    showInfo('Withdrawal Request 🌿', 'Withdrawals are currently processed manually. Our team will contact your registered email to settle the transfer.');
  };

  // Premium Gate
  if (!profile?.is_subscribed) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.title}>Wallet</Text>
        </View>
        <View style={styles.lockedContainer}>
          <View style={styles.lockedIconWrap}>
            <FontAwesome5 name="lock" size={40} color={Colors.mint} />
          </View>
          <Text style={styles.lockedTitle}>Premium Feature</Text>
          <Text style={styles.lockedDesc}>Upgrade to Zentra Premium to access your wallet, earn rewards from challenges, and withdraw your winnings.</Text>
          <TouchableOpacity style={styles.upgradeBtn} onPress={() => router.push('/premium' as any)} activeOpacity={0.88}>
            <LinearGradient colors={[Colors.mint, Colors.emerald]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.upgradeBtnGrad}>
              <FontAwesome5 name="crown" size={14} color="#FFF" />
              <Text style={styles.upgradeBtnText}>UPGRADE TO PREMIUM</Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Wallet</Text>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        
        {/* Balance Card */}
        <BlurView intensity={20} tint="light" style={styles.balanceCardWrapper}>
          <View style={styles.balanceCard}>
            <Text style={styles.balanceLabel}>Available Balance</Text>
            <Text style={styles.balanceAmount}>{balance}</Text>
            
            <View style={styles.actionRow}>
              <TouchableOpacity style={styles.actionBtn} onPress={handleWithdraw}>
                <Feather name="arrow-up-right" size={18} color={Colors.black} />
                <Text style={styles.actionBtnText}>Withdraw Funds</Text>
              </TouchableOpacity>
            </View>
          </View>
        </BlurView>

        {/* Transaction History */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Recent Transactions</Text>
        </View>

        <BlurView intensity={15} tint="light" style={styles.historyContainerWrapper}>
          <View style={styles.historyContainer}>
            {transactions.length === 0 ? (
              <View style={{padding: 24, alignItems: 'center'}}>
                <Text style={{color: Colors.whiteLow}}>No transactions yet.</Text>
              </View>
            ) : (
              transactions.map((tx) => (
                <View key={tx.id} style={styles.txRow}>
                  <View style={[styles.txIconWrap, tx.type === 'add' ? styles.txIconAdd : styles.txIconDeduct]}>
                    <Feather 
                      name={tx.type === 'add' ? 'arrow-down-left' : 'arrow-up-right'} 
                      size={20} 
                      color={tx.type === 'add' ? Colors.success : Colors.whiteHigh} 
                    />
                  </View>
                  <View style={styles.txInfo}>
                    <Text style={styles.txTitle}>{tx.title}</Text>
                    <Text style={styles.txDate}>{formatDate(tx.created_at)}</Text>
                  </View>
                  <Text style={[styles.txAmount, tx.type === 'add' ? {color: Colors.success} : {color: Colors.white}]}>
                    {tx.type === 'add' ? '+' : '-'}${Number(tx.amount).toFixed(2)}
                  </Text>
                </View>
              ))
            )}
          </View>
        </BlurView>

      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: 'transparent' },
  header: { paddingHorizontal: 24, paddingTop: 20, paddingBottom: 10 },
  title: { fontFamily: Font.black, fontSize: 28, color: Colors.white, letterSpacing: -0.5 },
  scrollContent: { padding: 24, paddingBottom: 100 },
  balanceCardWrapper: { borderRadius: Radius.lg, overflow: 'hidden', borderWidth: 1, borderColor: Colors.cardBorder, marginBottom: 32 },
  balanceCard: { backgroundColor: Colors.card, padding: 24 },
  balanceLabel: { fontFamily: Font.regular, fontSize: 14, color: Colors.whiteLow, marginBottom: 8 },
  balanceAmount: { fontFamily: Font.black, fontSize: 40, color: Colors.white, letterSpacing: -1, marginBottom: 16 },
  actionRow: { flexDirection: 'row', gap: 12 },
  actionBtn: { flex: 1, flexDirection: 'row', backgroundColor: Colors.teal, paddingVertical: 14, borderRadius: Radius.md, justifyContent: 'center', alignItems: 'center', gap: 8 },
  actionBtnText: { fontFamily: Font.bold, fontSize: 16, color: Colors.black },
  actionBtnOutline: { flex: 1, flexDirection: 'row', backgroundColor: 'transparent', borderWidth: 1, borderColor: Colors.whiteLow, paddingVertical: 14, borderRadius: Radius.md, justifyContent: 'center', alignItems: 'center', gap: 8 },
  actionBtnOutlineText: { fontFamily: Font.bold, fontSize: 16, color: Colors.white },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  sectionTitle: { fontFamily: Font.bold, fontSize: 18, color: Colors.white },
  historyContainerWrapper: { borderRadius: Radius.lg, overflow: 'hidden', borderWidth: 1, borderColor: Colors.cardBorder },
  historyContainer: { backgroundColor: Colors.card, paddingHorizontal: 16 },
  txRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: Colors.border },
  txIconWrap: { width: 44, height: 44, borderRadius: Radius.full, justifyContent: 'center', alignItems: 'center', marginRight: 16 },
  txIconAdd: { backgroundColor: 'rgba(16,185,129,0.2)' },
  txIconDeduct: { backgroundColor: Colors.border },
  txInfo: { flex: 1 },
  txTitle: { fontFamily: Font.bold, fontSize: 16, color: Colors.white, marginBottom: 4 },
  txDate: { fontFamily: Font.regular, fontSize: 12, color: Colors.whiteLow },
  txAmount: { fontFamily: Font.bold, fontSize: 16 },

  // Premium Lock
  lockedContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 40 },
  lockedIconWrap: { width: 100, height: 100, borderRadius: 50, backgroundColor: 'rgba(52,211,153,0.1)', justifyContent: 'center', alignItems: 'center', marginBottom: 24, borderWidth: 1, borderColor: 'rgba(52,211,153,0.2)' },
  lockedTitle: { fontFamily: Font.black, fontSize: 22, color: Colors.white, marginBottom: 12 },
  lockedDesc: { fontFamily: Font.regular, fontSize: 14, color: Colors.textSecondary, textAlign: 'center', lineHeight: 22, marginBottom: 32 },
  upgradeBtn: { borderRadius: Radius.full, overflow: 'hidden' },
  upgradeBtnGrad: { flexDirection: 'row', paddingVertical: 16, paddingHorizontal: 32, alignItems: 'center', gap: 10 },
  upgradeBtnText: { fontFamily: Font.black, fontSize: 13, color: '#FFF', letterSpacing: 2 },
});
