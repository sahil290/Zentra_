import { Colors, Font, Radius } from "@/constants/theme";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/lib/supabase";
import { Feather, FontAwesome5, Ionicons } from "@expo/vector-icons";
import { BlurView } from "expo-blur";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

type Message = {
  id: string;
  sender_id: string;
  receiver_id: string;
  content: string;
  created_at: string;
  is_read?: boolean;
};

type Profile = {
  id: string;
  display_name: string;
};

export default function ChatScreen() {
  const { id: friendId } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { user, profile } = useAuth();
  const scrollRef = useRef<ScrollView>(null);

  // Premium Gate for Chat
  if (!profile?.is_subscribed) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
            <Feather name="arrow-left" size={24} color={Colors.white} />
          </TouchableOpacity>
          <View style={styles.headerCenter}>
            <View style={styles.avatar}>
              <Feather name="user" size={18} color={Colors.whiteLow} />
            </View>
            <View>
              <Text style={styles.headerTitle}>Chat</Text>
              <Text style={styles.headerSub}>Premium Feature</Text>
            </View>
          </View>
          <View style={{ width: 44 }} />
        </View>
        <View style={styles.lockedContainer}>
          <View style={styles.lockedIconWrap}>
            <Ionicons name="chatbubbles" size={44} color={Colors.mint} />
          </View>
          <Text style={styles.lockedTitle}>Chat is Premium Only</Text>
          <Text style={styles.lockedDesc}>Upgrade to Zentra Premium to chat with friends. Free users can add friends and track steps together.</Text>
          <TouchableOpacity style={styles.upgradeBtn} onPress={() => router.push('/premium' as any)} activeOpacity={0.88}>
            <LinearGradient colors={[Colors.mint, Colors.emerald]} start={{x:0,y:0}} end={{x:1,y:0}} style={styles.upgradeBtnGrad}>
              <FontAwesome5 name="crown" size={14} color="#FFF" />
              <Text style={styles.upgradeBtnText}>UPGRADE TO PREMIUM</Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [friendProfile, setFriendProfile] = useState<Profile | null>(null);

  useEffect(() => {
    if (!user || !friendId) return;

    // Fetch friend profile
    supabase.from('profiles').select('id, display_name').eq('id', friendId).single().then(({ data }) => {
      if (data) setFriendProfile(data);
    });

    // Fetch message history
    const fetchHistory = async () => {
      const { data } = await supabase
        .from('messages')
        .select('*')
        .or(`and(sender_id.eq.${user.id},receiver_id.eq.${friendId}),and(sender_id.eq.${friendId},receiver_id.eq.${user.id})`)
        .order('created_at', { ascending: true });

      if (data) setMessages(data);
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 100);

      // Mark unread incoming messages as read
      supabase.from('messages')
        .update({ is_read: true })
        .eq('receiver_id', user.id)
        .eq('sender_id', friendId)
        .eq('is_read', false)
        .then();
    };
    fetchHistory();

    // Subscribe to realtime messages (INSERT and UPDATE)
    const channel = supabase.channel(`chat_${user.id}_${friendId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'messages' },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            const newMsg = payload.new as Message;
            if (
              (newMsg.sender_id === user.id && newMsg.receiver_id === friendId) ||
              (newMsg.sender_id === friendId && newMsg.receiver_id === user.id)
            ) {
              setMessages(prev => {
                if (prev.find(m => m.id === newMsg.id)) return prev;
                return [...prev, newMsg];
              });
              setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 100);

              // If it's an incoming message, mark it as read immediately while we're in the chat
              if (newMsg.receiver_id === user.id) {
                supabase.from('messages').update({ is_read: true }).eq('id', newMsg.id).then();
              }
            }
          } else if (payload.eventType === 'UPDATE') {
            const updatedMsg = payload.new as Message;
            setMessages(prev => prev.map(m => m.id === updatedMsg.id ? { ...m, is_read: updatedMsg.is_read } : m));
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user, friendId]);

  const sendMessage = async () => {
    if (!input.trim() || isSending || !user) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    const text = input.trim();
    setInput('');
    setIsSending(true);

    // Optimistic UI update
    const optimisticMsg: Message = {
      id: Date.now().toString(),
      sender_id: user.id,
      receiver_id: friendId!,
      content: text,
      created_at: new Date().toISOString(),
    };
    setMessages(prev => [...prev, optimisticMsg]);
    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 100);

    const { error } = await supabase.from('messages').insert({
      sender_id: user.id,
      receiver_id: friendId,
      content: text
    });

    if (error) {
      console.error('Send message error:', error);
      // Remove optimistic message on fail
      setMessages(prev => prev.filter(m => m.id !== optimisticMsg.id));
    }

    setIsSending(false);
  };

  const formatTime = (isoString: string) => {
    return new Date(isoString).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Feather name="arrow-left" size={24} color={Colors.white} />
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <View style={styles.avatar}>
            <Feather name="user" size={18} color={Colors.whiteLow} />
          </View>
          <View>
            <Text style={styles.headerTitle}>{friendProfile?.display_name || 'Friend'}</Text>
            <Text style={styles.headerSub}>Zentra Runner</Text>
          </View>
        </View>
        <View style={{ width: 44 }} />
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}
      >
        {/* Messages */}
        <ScrollView
          ref={scrollRef}
          contentContainerStyle={styles.messagesContainer}
          showsVerticalScrollIndicator={false}
          onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: true })}
        >
          {messages.length === 0 && (
            <Text style={styles.emptyText}>Send a message to start chatting! 🌿</Text>
          )}

          {messages.map((msg) => {
            const isMe = msg.sender_id === user?.id;
            return (
              <View key={msg.id} style={[styles.bubbleWrap, isMe ? styles.bubbleWrapMe : styles.bubbleWrapThem]}>
                <View style={[styles.bubble, isMe ? styles.userBubble : styles.friendBubble]}>
                  <Text style={[styles.bubbleText, isMe && styles.userBubbleText]}>{msg.content}</Text>
                </View>
                <View style={styles.timeRow}>
                  <Text style={styles.timeText}>{formatTime(msg.created_at)}</Text>
                  {isMe && (
                    <Ionicons
                      name={msg.is_read ? "checkmark-done" : "checkmark"}
                      size={14}
                      color={msg.is_read ? Colors.teal : Colors.whiteLow}
                      style={{ marginLeft: 4, marginTop: 4 }}
                    />
                  )}
                </View>
              </View>
            );
          })}
        </ScrollView>

        {/* Input */}
        <BlurView intensity={25} tint="light" style={styles.inputBarWrapper}>
          <View style={styles.inputBar}>
            <TextInput
              style={styles.input}
              placeholder="Message..."
              placeholderTextColor={Colors.whiteLow}
              value={input}
              onChangeText={setInput}
              multiline
              maxLength={500}
            />
            <TouchableOpacity
              style={[styles.sendBtn, !input.trim() && styles.sendBtnDisabled]}
              onPress={sendMessage}
              disabled={!input.trim()}
            >
              {input.trim() ? (
                <LinearGradient colors={[Colors.mint, Colors.emerald]} style={styles.sendBtnGrad}>
                  <Ionicons name="send" size={18} color="#FFF" />
                </LinearGradient>
              ) : (
                <Ionicons name="send" size={18} color={Colors.whiteLow} />
              )}
            </TouchableOpacity>
          </View>
        </BlurView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: 'transparent' },

  // Header
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: Colors.border },
  backBtn: { width: 44, height: 44, justifyContent: 'center', alignItems: 'center' },
  headerCenter: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: { width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.1)', justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: Colors.cardBorder },
  headerTitle: { fontFamily: Font.bold, fontSize: 16, color: Colors.white },
  headerSub: { fontFamily: Font.regular, fontSize: 11, color: Colors.tealDim },

  // Messages
  messagesContainer: { padding: 20, paddingBottom: 100 },
  emptyText: { fontFamily: Font.regular, fontSize: 14, color: Colors.whiteLow, textAlign: 'center', marginTop: 40 },

  bubbleWrap: { maxWidth: '85%', marginBottom: 16 },
  bubbleWrapMe: { alignSelf: 'flex-end', alignItems: 'flex-end' },
  bubbleWrapThem: { alignSelf: 'flex-start', alignItems: 'flex-start' },

  bubble: { paddingHorizontal: 16, paddingVertical: 12, borderRadius: Radius.lg },
  userBubble: { backgroundColor: Colors.teal, borderBottomRightRadius: 4 },
  friendBubble: { backgroundColor: 'rgba(255,255,255,0.08)', borderBottomLeftRadius: 4, borderWidth: 1, borderColor: Colors.cardBorder },

  bubbleText: { fontFamily: Font.regular, fontSize: 15, color: Colors.white, lineHeight: 22 },
  userBubbleText: { color: Colors.black },
  timeRow: { flexDirection: 'row', alignItems: 'center' },
  timeText: { fontFamily: Font.regular, fontSize: 10, color: Colors.whiteLow, marginTop: 4, paddingHorizontal: 4 },

  // Input
  inputBarWrapper: { position: 'absolute', bottom: 0, left: 0, right: 0, borderTopWidth: 1, borderTopColor: Colors.border },
  inputBar: { flexDirection: 'row', alignItems: 'flex-end', paddingHorizontal: 16, paddingVertical: 12, paddingBottom: Platform.OS === 'ios' ? 32 : 16, gap: 10, backgroundColor: 'rgba(0,0,0,0.15)' },
  input: { flex: 1, backgroundColor: 'rgba(255,255,255,0.06)', borderWidth: 1, borderColor: Colors.cardBorder, borderRadius: Radius.lg, paddingHorizontal: 16, paddingVertical: 12, fontFamily: Font.regular, fontSize: 15, color: Colors.white, maxHeight: 100, minHeight: 44 },
  sendBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.08)', justifyContent: 'center', alignItems: 'center', overflow: 'hidden' },
  sendBtnGrad: { width: '100%', height: '100%', justifyContent: 'center', alignItems: 'center' },
  sendBtnDisabled: { opacity: 0.5 },

  // Premium Lock
  lockedContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 40 },
  lockedIconWrap: { width: 100, height: 100, borderRadius: 50, backgroundColor: 'rgba(52,211,153,0.1)', justifyContent: 'center', alignItems: 'center', marginBottom: 24, borderWidth: 1, borderColor: 'rgba(52,211,153,0.2)' },
  lockedTitle: { fontFamily: Font.black, fontSize: 22, color: Colors.white, marginBottom: 12 },
  lockedDesc: { fontFamily: Font.regular, fontSize: 14, color: Colors.textSecondary, textAlign: 'center', lineHeight: 22, marginBottom: 32 },
  upgradeBtn: { borderRadius: Radius.full, overflow: 'hidden' as const },
  upgradeBtnGrad: { flexDirection: 'row' as const, paddingVertical: 16, paddingHorizontal: 32, alignItems: 'center' as const, gap: 10 },
  upgradeBtnText: { fontFamily: Font.black, fontSize: 13, color: '#FFF', letterSpacing: 2 },
});
