import { Colors, Font, Radius } from "@/constants/theme";
import { View, Text, StyleSheet, ScrollView, TextInput, TouchableOpacity, ActivityIndicator } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { FontAwesome5, Ionicons, Feather } from "@expo/vector-icons";
import { BlurView } from "expo-blur";
import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/hooks/useAuth";
import { useRouter } from "expo-router";
import { useAlert } from "@/components/GlassAlert";
import * as Haptics from "expo-haptics";

type Profile = { id: string; display_name: string; total_steps: number; email: string; };
type Friendship = { id: string; user_id: string; friend_id: string; status: string; profiles: Profile; };

export default function FriendsScreen() {
  const { user } = useAuth();
  const router = useRouter();
  const { showAlert, showSuccess, showError, showInfo } = useAlert();
  const [activeTab, setActiveTab] = useState<'friends' | 'pending' | 'search'>('friends');
  
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<Profile[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  
  const [friends, setFriends] = useState<Friendship[]>([]);
  const [pending, setPending] = useState<Friendship[]>([]);
  const [sentRequests, setSentRequests] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (user) fetchFriendsData();
  }, [user, activeTab]);

  const fetchFriendsData = async () => {
    if (!user) return;
    setIsLoading(true);

    // Fetch accepted incoming and outgoing friendships
    const { data: acceptedData } = await supabase
      .from('friendships')
      .select('id, user_id, friend_id, status, profiles!friendships_friend_id_fkey(id, display_name, total_steps, email)')
      .eq('user_id', user.id)
      .eq('status', 'accepted');

    const { data: acceptedReverseData } = await supabase
      .from('friendships')
      .select('id, user_id, friend_id, status, profiles!friendships_user_id_fkey(id, display_name, total_steps, email)')
      .eq('friend_id', user.id)
      .eq('status', 'accepted');

    const combinedFriends = [
      ...(acceptedData || []),
      ...(acceptedReverseData || [])
    ].map((f: any) => ({
      ...f,
      profiles: Array.isArray(f.profiles) ? f.profiles[0] : f.profiles
    }));
    setFriends(combinedFriends);

    // Fetch pending incoming requests
    const { data: pendingData } = await supabase
      .from('friendships')
      .select('id, user_id, friend_id, status, profiles!friendships_user_id_fkey(id, display_name, total_steps, email)')
      .eq('friend_id', user.id)
      .eq('status', 'pending');
      
    setPending((pendingData || []).map((f: any) => ({
      ...f,
      profiles: Array.isArray(f.profiles) ? f.profiles[0] : f.profiles
    })));

    // Fetch pending outgoing requests
    const { data: outgoingData } = await supabase
      .from('friendships')
      .select('friend_id')
      .eq('user_id', user.id)
      .eq('status', 'pending');
      
    if (outgoingData) {
      setSentRequests(outgoingData.map(f => f.friend_id));
    }

    setIsLoading(false);
  };

  const handleSearch = async () => {
    if (!searchQuery.trim() || !user) return;
    setIsSearching(true);
    const { data, error } = await supabase
      .from('profiles')
      .select('id, display_name, total_steps, email')
      .neq('id', user.id)
      .ilike('display_name', `%${searchQuery.trim()}%`)
      .limit(20);
      
    if (!error && data) setSearchResults(data);
    setIsSearching(false);
  };

  const sendRequest = async (friendId: string) => {
    // Check if reverse request exists
    const { data: existing } = await supabase.from('friendships')
      .select('*')
      .or(`and(user_id.eq.${user!.id},friend_id.eq.${friendId}),and(user_id.eq.${friendId},friend_id.eq.${user!.id})`)
      .single();

    if (existing) {
      if (existing.status === 'accepted') showInfo('Already Friends', 'You are already friends with this user.');
      else if (existing.status === 'pending') showInfo('Pending Request', 'A request already exists between you and this user.');
      return;
    }

    const { error } = await supabase.from('friendships').insert({
      user_id: user!.id,
      friend_id: friendId,
      status: 'pending'
    });
    
    if (error) {
      if (error.code === '23505') showError('Already Sent', 'You have already sent a request or are friends.');
      else showError('Error', error.message);
    } else {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setSentRequests(prev => [...prev, friendId]);
      showSuccess('Request Sent! 🌿', 'Your friend request is on its way.');

      // Send push notification to the target user
      try {
        const { data: targetProfile } = await supabase
          .from('profiles')
          .select('expo_push_token, display_name')
          .eq('id', friendId)
          .single();

        if (targetProfile?.expo_push_token) {
          const senderName = (await supabase.from('profiles').select('display_name').eq('id', user!.id).single()).data?.display_name || 'Someone';
          await supabase.functions.invoke('push-notification', {
            body: {
              token: targetProfile.expo_push_token,
              title: 'New Friend Request 🌿',
              body: `${senderName} wants to connect with you!`,
            },
          });
        }
      } catch (e) {
        // Silent fail — notification is nice-to-have
        console.log('Push notification failed:', e);
      }
    }
  };

  const handleRequest = async (id: string, action: 'accepted' | 'rejected') => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (action === 'rejected') {
      await supabase.from('friendships').delete().eq('id', id);
    } else {
      await supabase.from('friendships').update({ status: action }).eq('id', id);
    }
    fetchFriendsData();
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={24} color={Colors.white} />
        </TouchableOpacity>
        <Text style={styles.title}>Social</Text>
      </View>

      <View style={styles.tabsRow}>
        <TouchableOpacity style={[styles.tab, activeTab === 'friends' && styles.activeTab]} onPress={() => setActiveTab('friends')}>
          <Text style={[styles.tabText, activeTab === 'friends' && styles.activeTabText]}>Friends</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.tab, activeTab === 'pending' && styles.activeTab]} onPress={() => setActiveTab('pending')}>
          <Text style={[styles.tabText, activeTab === 'pending' && styles.activeTabText]}>Requests ({pending.length})</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.tab, activeTab === 'search' && styles.activeTab]} onPress={() => setActiveTab('search')}>
          <Text style={[styles.tabText, activeTab === 'search' && styles.activeTabText]}>Find Users</Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {activeTab === 'search' && (
          <View style={styles.searchSection}>
            <View style={styles.searchBox}>
              <Ionicons name="search" size={20} color={Colors.whiteLow} />
              <TextInput 
                style={styles.searchInput}
                placeholder="Search usernames..."
                placeholderTextColor={Colors.whiteLow}
                value={searchQuery}
                onChangeText={setSearchQuery}
                onSubmitEditing={handleSearch}
                returnKeyType="search"
              />
            </View>
            
            {isSearching ? <ActivityIndicator color={Colors.teal} style={{marginTop: 40}} /> : 
              searchResults.map(res => {
                const isFriend = friends.some(f => f.user_id === res.id || f.friend_id === res.id);
                const isIncoming = pending.some(f => f.user_id === res.id || f.friend_id === res.id);
                const isOutgoing = sentRequests.includes(res.id);

                return (
                  <BlurView key={res.id} intensity={15} tint="light" style={styles.userCard}>
                     <View style={styles.avatar}><FontAwesome5 name="user" size={16} color={Colors.whiteLow}/></View>
                     <View style={styles.info}>
                       <Text style={styles.name}>{res.display_name}</Text>
                       <Text style={styles.subtext}>{res.total_steps.toLocaleString()} lifetime steps</Text>
                     </View>
                     
                     {isFriend ? (
                       <View style={[styles.actionBtn, {backgroundColor: 'transparent', borderWidth: 1, borderColor: Colors.teal}]}>
                         <FontAwesome5 name="user-check" size={12} color={Colors.teal} />
                       </View>
                     ) : isIncoming ? (
                       <TouchableOpacity style={[styles.actionBtn, {backgroundColor: Colors.amber}]} onPress={() => setActiveTab('pending')}>
                         <Ionicons name="alert" size={18} color={Colors.black} />
                       </TouchableOpacity>
                     ) : isOutgoing ? (
                       <View style={[styles.actionBtn, {backgroundColor: 'rgba(255,255,255,0.12)'}]}>
                         <Ionicons name="checkmark" size={18} color={Colors.whiteLow} />
                       </View>
                     ) : (
                       <TouchableOpacity style={styles.actionBtn} onPress={() => sendRequest(res.id)}>
                         <Ionicons name="person-add" size={18} color={Colors.black} />
                       </TouchableOpacity>
                     )}
                  </BlurView>
                );
              })
            }
          </View>
        )}

        {activeTab === 'pending' && (
          <View style={styles.listSection}>
            {pending.length === 0 ? <Text style={styles.emptyText}>No pending requests</Text> : 
              pending.map(req => (
                <BlurView key={req.id} intensity={15} tint="light" style={styles.userCard}>
                   <View style={styles.avatar}><FontAwesome5 name="user" size={16} color={Colors.whiteLow}/></View>
                   <View style={styles.info}>
                     <Text style={styles.name}>{req.profiles?.display_name}</Text>
                     <Text style={styles.subtext}>wants to be friends</Text>
                   </View>
                   <View style={{flexDirection: 'row', gap: 8}}>
                     <TouchableOpacity style={[styles.actionBtn, {backgroundColor: Colors.danger}]} onPress={() => handleRequest(req.id, 'rejected')}>
                       <Ionicons name="close" size={18} color={Colors.white} />
                     </TouchableOpacity>
                     <TouchableOpacity style={[styles.actionBtn, {backgroundColor: Colors.teal}]} onPress={() => handleRequest(req.id, 'accepted')}>
                       <Ionicons name="checkmark" size={18} color={Colors.black} />
                     </TouchableOpacity>
                   </View>
                </BlurView>
              ))
            }
          </View>
        )}

        {activeTab === 'friends' && (
          <View style={styles.listSection}>
            {isLoading ? <ActivityIndicator color={Colors.teal} /> : friends.length === 0 ? <Text style={styles.emptyText}>You haven't added any friends yet.</Text> : 
              friends.map(f => {
                const partnerId = f.user_id === user?.id ? f.friend_id : f.user_id;
                return (
                  <BlurView key={f.id} intensity={15} tint="light" style={styles.userCard}>
                     <View style={styles.avatar}><FontAwesome5 name="user-check" size={14} color={Colors.teal}/></View>
                     <View style={styles.info}>
                       <Text style={styles.name}>{f.profiles?.display_name}</Text>
                       <Text style={styles.subtext}>{f.profiles?.total_steps?.toLocaleString() || 0} lifetime steps</Text>
                     </View>
                     <TouchableOpacity 
                       style={[styles.actionBtn, {backgroundColor: 'transparent', borderWidth: 1, borderColor: Colors.teal}]}
                       onPress={() => router.push(`/chat/${partnerId}` as any)}
                     >
                       <Feather name="message-circle" size={18} color={Colors.teal} />
                     </TouchableOpacity>
                  </BlurView>
                );
              })
            }
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: 'transparent' },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 24, paddingTop: 20, paddingBottom: 16 },
  backBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.12)', justifyContent: 'center', alignItems: 'center', marginRight: 16 },
  title: { fontFamily: Font.bold, fontSize: 24, color: Colors.white },
  tabsRow: { flexDirection: 'row', paddingHorizontal: 24, marginBottom: 16 },
  tab: { flex: 1, paddingVertical: 12, alignItems: 'center', borderBottomWidth: 2, borderBottomColor: 'transparent' },
  activeTab: { borderBottomColor: Colors.teal },
  tabText: { fontFamily: Font.bold, fontSize: 14, color: Colors.whiteLow },
  activeTabText: { color: Colors.teal },
  scrollContent: { paddingHorizontal: 24, paddingBottom: 40 },
  searchBox: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.11)', borderRadius: Radius.lg, paddingHorizontal: 16, height: 50, marginBottom: 20, borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)' },
  searchInput: { flex: 1, marginLeft: 12, fontFamily: Font.regular, fontSize: 16, color: Colors.white },
  searchSection: { gap: 12 },
  listSection: { gap: 12 },
  userCard: { flexDirection: 'row', alignItems: 'center', padding: 16, borderRadius: Radius.lg, overflow: 'hidden', borderWidth: 1, borderColor: Colors.cardBorder },
  avatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.11)', justifyContent: 'center', alignItems: 'center', marginRight: 16 },
  info: { flex: 1 },
  name: { fontFamily: Font.bold, fontSize: 16, color: Colors.white, marginBottom: 4 },
  subtext: { fontFamily: Font.regular, fontSize: 12, color: Colors.tealDim },
  actionBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: Colors.teal, justifyContent: 'center', alignItems: 'center' },
  emptyText: { textAlign: 'center', color: Colors.whiteLow, marginTop: 40, fontFamily: Font.regular }
});
