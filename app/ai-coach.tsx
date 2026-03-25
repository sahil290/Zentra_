import { Colors, Font, Radius } from "@/constants/theme";
import { useAuth } from "@/hooks/useAuth";
import { useStepCounter } from "@/hooks/useStepCounter";
import { ChatMessage, chatWithCoach } from "@/lib/groq";
import { supabase } from "@/lib/supabase";
import { Feather, FontAwesome5, Ionicons } from "@expo/vector-icons";
import { BlurView } from "expo-blur";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import Animated, { FadeIn, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";

type UIMessage = {
  id: string;
  role: 'user' | 'assistant';
  content: string;
};

const SUGGESTIONS = [
  { text: "How can I hit my step goal today?", icon: "footsteps" },
  { text: "Suggest a quick workout for me", icon: "barbell" },
  { text: "What should I eat to stay under 500 cal?", icon: "restaurant" },
  { text: "How much water should I drink?", icon: "water" },
];

function TypingDots() {
  const dot1 = useSharedValue(0);
  const dot2 = useSharedValue(0);
  const dot3 = useSharedValue(0);

  useEffect(() => {
    const bounce = (sv: any, delay: number) => {
      sv.value = withRepeat(
        withDelay(delay, withSequence(
          withTiming(-6, { duration: 300 }),
          withTiming(0, { duration: 300 }),
        )),
        -1, false
      );
    };
    bounce(dot1, 0);
    bounce(dot2, 150);
    bounce(dot3, 300);
  }, []);

  const s1 = useAnimatedStyle(() => ({ transform: [{ translateY: dot1.value }] }));
  const s2 = useAnimatedStyle(() => ({ transform: [{ translateY: dot2.value }] }));
  const s3 = useAnimatedStyle(() => ({ transform: [{ translateY: dot3.value }] }));

  return (
    <View style={{ flexDirection: 'row', gap: 5, paddingVertical: 8, paddingHorizontal: 4 }}>
      {[s1, s2, s3].map((s, i) => (
        <Animated.View key={i} style={[{ width: 8, height: 8, borderRadius: 4, backgroundColor: Colors.emerald }, s]} />
      ))}
    </View>
  );
}

export default function AICoach() {
  const router = useRouter();
  const { user, profile } = useAuth();
  const { currentStepCount } = useStepCounter();
  const scrollRef = useRef<ScrollView>(null);

  const [messages, setMessages] = useState<UIMessage[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [userContext, setUserContext] = useState('');

  const today = new Date().toISOString().split('T')[0];

  // Premium Gate
  if (!profile?.is_subscribed) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
            <Feather name="arrow-left" size={24} color={Colors.white} />
          </TouchableOpacity>
          <View style={styles.headerCenter}>
            <View style={styles.aiAvatar}>
              <Ionicons name="sparkles" size={18} color={Colors.teal} />
            </View>
            <View>
              <Text style={styles.headerTitle}>Zentra AI</Text>
              <Text style={styles.headerSub}>Your Health Coach</Text>
            </View>
          </View>
          <View style={{ width: 44 }} />
        </View>
        <View style={styles.lockedContainer}>
          <View style={styles.lockedIconWrap}>
            <Ionicons name="sparkles" size={44} color={Colors.mint} />
          </View>
          <Text style={styles.lockedTitle}>AI Coach is Premium</Text>
          <Text style={styles.lockedDesc}>Upgrade to Zentra Premium to unlock personalized AI coaching, meal scanning, and real-time fitness advice.</Text>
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

  // Fetch user's fitness context and history on mount
  useEffect(() => {
    if (!user) return;

    const fetchAll = async () => {
      // 1. Fetch Context (Exercises, Meals, Water)
      const [exercises, meals, water, history] = await Promise.all([
        supabase.from('exercise_logs').select('exercise_type, duration_minutes, calories_burned').eq('user_id', user.id).eq('date', today),
        supabase.from('meal_logs').select('meal_name, calories').eq('user_id', user.id).eq('date', today),
        supabase.from('water_logs').select('glasses').eq('user_id', user.id).eq('date', today),
        supabase.from('coach_messages').select('*').eq('user_id', user.id).order('created_at', { ascending: true }).limit(50),
      ]);

      const totalWater = (water.data || []).reduce((s: number, r: any) => s + (r.glasses || 0), 0);
      const exerciseList = (exercises.data || []).map((e: any) => `${e.exercise_type} (${e.duration_minutes}min, ${e.calories_burned}cal)`).join(', ');
      const mealList = (meals.data || []).map((m: any) => `${m.meal_name} (${m.calories}cal)`).join(', ');

      const ctx = [
        `User: ${profile?.display_name || 'Anonymous'}`,
        `Today's steps: ${currentStepCount} / 10,000 goal`,
        `Wallet balance: $${profile?.wallet_balance?.toFixed(2) || '0.00'}`,
        `Total lifetime steps: ${profile?.total_steps || 0}`,
        exerciseList ? `Today's exercises: ${exerciseList}` : 'No exercises logged today',
        mealList ? `Today's meals: ${mealList}` : 'No meals logged today',
        `Water: ${totalWater} / 8 glasses`,
      ].join('\n');

      setUserContext(ctx);

      // 2. Set Message History
      if (history.data && history.data.length > 0) {
        setMessages(history.data.map((m: any) => ({
          id: m.id,
          role: m.role,
          content: m.content
        })));
      }
    };

    fetchAll();
  }, [user, currentStepCount]);

  const sendMessage = async (text: string) => {
    if (!text.trim() || isLoading) return;

    const userMsg: UIMessage = { id: Date.now().toString(), role: 'user', content: text.trim() };
    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setIsLoading(true);

    try {
      // 1. Save user msg to DB
      const { data: userDbMsg, error: userError } = await supabase
        .from('coach_messages')
        .insert({ user_id: user!.id, role: 'user', content: text.trim() })
        .select()
        .single();

      if (userError) throw userError;

      const systemPrompt: ChatMessage = {
        role: 'system',
        content: `You are Zentra AI — a friendly, encouraging fitness & wellness coach inside the Zentra health app. You have access to the user's real-time fitness data:\n\n${userContext}\n\nRules:\n- Be concise (2-4 sentences max unless they ask for detail)\n- Use their actual data to give personalized advice\n- Be motivating and positive\n- Use emojis sparingly but effectively\n- If they ask about food, suggest healthy options with calorie estimates\n- If they ask about workouts, suggest specific exercises with duration\n- Never say you're an AI or that you don't have access to their data — you DO have it`,
      };

      const history: ChatMessage[] = [
        systemPrompt,
        ...messages.map(m => ({ role: m.role as 'user' | 'assistant', content: m.content })),
        { role: 'user' as const, content: text.trim() },
      ];

      const response = await chatWithCoach(history);

      // 2. Save assistant msg to DB
      const { data: aiDbMsg, error: aiError } = await supabase
        .from('coach_messages')
        .insert({ user_id: user!.id, role: 'assistant', content: response })
        .select()
        .single();

      if (aiError) throw aiError;

      const assistantMsg: UIMessage = { id: aiDbMsg.id, role: 'assistant', content: response };
      setMessages(prev => [...prev, assistantMsg]);
    } catch (error: any) {
      const errMsg: UIMessage = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: `⚠️ ${error.message || 'Something went wrong. Please try again.'}`,
      };
      setMessages(prev => [...prev, errMsg]);
    } finally {
      setIsLoading(false);
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 100);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Feather name="arrow-left" size={24} color={Colors.white} />
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <View style={styles.aiAvatar}>
            <Ionicons name="sparkles" size={18} color={Colors.teal} />
          </View>
          <View>
            <Text style={styles.headerTitle}>Zentra AI</Text>
            <Text style={styles.headerSub}>Your Health Coach</Text>
          </View>
        </View>
        <View style={{ width: 44 }} />
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={0}
      >
        {/* Messages */}
        <ScrollView
          ref={scrollRef}
          contentContainerStyle={styles.messagesContainer}
          showsVerticalScrollIndicator={false}
          onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: true })}
        >
          {/* Welcome */}
          {messages.length === 0 && (
            <View style={styles.welcomeSection}>
              <View style={styles.welcomeIconWrap}>
                <Ionicons name="sparkles" size={40} color={Colors.teal} />
              </View>
              <Text style={styles.welcomeTitle}>Hey {profile?.display_name || 'there'}! 👋</Text>
              <Text style={styles.welcomeDesc}>
                I'm your personal fitness coach. Ask me anything about workouts, nutrition, or your daily goals!
              </Text>

              <View style={styles.suggestions}>
                {SUGGESTIONS.map((s, i) => (
                  <TouchableOpacity key={i} style={styles.suggestionChip} onPress={() => sendMessage(s.text)}>
                    <Ionicons name={s.icon as any} size={16} color={Colors.mint} />
                    <Text style={styles.suggestionText}>{s.text}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          )}

          {/* Chat bubbles */}
          {messages.map((msg) => (
            <View
              key={msg.id}
              style={[styles.bubble, msg.role === 'user' ? styles.userBubble : styles.aiBubble]}
            >
              {msg.role === 'assistant' && (
                <View style={styles.aiBubbleIcon}>
                  <Ionicons name="sparkles" size={12} color={Colors.teal} />
                </View>
              )}
              <Text style={[styles.bubbleText, msg.role === 'user' && styles.userBubbleText]}>{msg.content}</Text>
            </View>
          ))}

          {isLoading && (
            <Animated.View entering={FadeIn.duration(300)} style={[styles.bubble, styles.aiBubble, { paddingVertical: 12 }]}>
              <TypingDots />
            </Animated.View>
          )}
        </ScrollView>

        {/* Input */}
        <BlurView intensity={25} tint="light" style={styles.inputBarWrapper}>
          <View style={styles.inputBar}>
            <TextInput
              style={styles.input}
              placeholder="Ask your coach..."
              placeholderTextColor={Colors.whiteLow}
              value={input}
              onChangeText={setInput}
              multiline
              maxLength={500}
              onSubmitEditing={() => sendMessage(input)}
              returnKeyType="send"
            />
            <TouchableOpacity
              style={[styles.sendBtn, (!input.trim() || isLoading) && styles.sendBtnDisabled]}
              onPress={() => sendMessage(input)}
              disabled={!input.trim() || isLoading}
            >
              {input.trim() && !isLoading ? (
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
  aiAvatar: { width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(52,211,153,0.20)', justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: Colors.tealFaint },
  headerTitle: { fontFamily: Font.bold, fontSize: 16, color: Colors.white },
  headerSub: { fontFamily: Font.regular, fontSize: 11, color: Colors.tealDim },

  // Messages
  messagesContainer: { padding: 20, paddingBottom: 100 },

  // Welcome
  welcomeSection: { alignItems: 'center', marginBottom: 24, marginTop: 40 },
  welcomeIconWrap: { width: 80, height: 80, borderRadius: 40, backgroundColor: 'rgba(16,185,129,0.12)', justifyContent: 'center', alignItems: 'center', borderWidth: 2, borderColor: Colors.tealFaint, marginBottom: 20 },
  welcomeTitle: { fontFamily: Font.black, fontSize: 24, color: Colors.white, marginBottom: 8 },
  welcomeDesc: { fontFamily: Font.regular, fontSize: 14, color: Colors.whiteMid, textAlign: 'center', lineHeight: 20, marginBottom: 24, paddingHorizontal: 20 },
  suggestions: { gap: 10, width: '100%' },
  suggestionChip: { backgroundColor: 'rgba(255,255,255,0.06)', borderWidth: 1, borderColor: Colors.glassBorder, borderRadius: Radius.lg, paddingHorizontal: 16, paddingVertical: 14, flexDirection: 'row', alignItems: 'center', gap: 12 },
  suggestionText: { fontFamily: Font.regular, fontSize: 14, color: Colors.whiteMid, flex: 1 },

  // Bubbles
  bubble: { maxWidth: '85%', paddingHorizontal: 16, paddingVertical: 12, borderRadius: Radius.lg, marginBottom: 12 },
  userBubble: { alignSelf: 'flex-end', backgroundColor: Colors.teal, borderBottomRightRadius: 4 },
  aiBubble: { alignSelf: 'flex-start', backgroundColor: 'rgba(255,255,255,0.08)', borderBottomLeftRadius: 4, borderWidth: 1, borderColor: Colors.cardBorder },
  aiBubbleIcon: { position: 'absolute', top: -8, left: -4, width: 22, height: 22, borderRadius: 11, backgroundColor: Colors.black, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: Colors.cardBorder },
  bubbleText: { fontFamily: Font.regular, fontSize: 15, color: Colors.white, lineHeight: 22 },
  userBubbleText: { color: Colors.black },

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
