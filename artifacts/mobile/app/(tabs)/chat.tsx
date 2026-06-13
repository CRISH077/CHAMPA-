import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import React, { useRef, useState } from "react";
import {
  Animated,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { KeyboardAvoidingView as RNKBView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useApp } from "@/context/AppContext";
import { useColors } from "@/hooks/useColors";
import { Message } from "@/context/AppContext";

const AGENT_RESPONSES: Array<{ steps: string[]; content: string }> = [
  {
    steps: [
      "Request samjha...",
      "Best tool select kar raha hoon...",
      "Processing...",
      "Almost done...",
    ],
    content: "Main aapka kaam kar raha hoon. Thodi der mein result milega.",
  },
  {
    steps: [
      "Browser open kar raha hoon...",
      "Website visit kar raha hoon...",
      "Data collect kar raha hoon...",
      "Summary bana raha hoon...",
    ],
    content: "Research complete. Yahaan results hain.",
  },
  {
    steps: [
      "Code analyze kar raha hoon...",
      "Solution dhundh raha hoon...",
      "Code likh raha hoon...",
      "Test kar raha hoon...",
    ],
    content: "Code ready hai. Review karein.",
  },
];

function StepItem({ step, delay }: { step: string; delay: number }) {
  const opacity = useRef(new Animated.Value(0)).current;
  const x = useRef(new Animated.Value(-10)).current;
  const colors = useColors();

  React.useEffect(() => {
    const timer = setTimeout(() => {
      Animated.parallel([
        Animated.timing(opacity, { toValue: 1, duration: 300, useNativeDriver: true }),
        Animated.timing(x, { toValue: 0, duration: 300, useNativeDriver: true }),
      ]).start();
    }, delay);
    return () => clearTimeout(timer);
  }, [delay, opacity, x]);

  return (
    <Animated.View style={[styles.stepRow, { opacity, transform: [{ translateX: x }] }]}>
      <View style={[styles.stepDot, { backgroundColor: colors.mutedForeground }]} />
      <Text style={[styles.stepText, { color: colors.mutedForeground }]}>{step}</Text>
    </Animated.View>
  );
}

function MessageBubble({ msg }: { msg: Message }) {
  const colors = useColors();
  const isUser = msg.role === "user";

  return (
    <View style={[styles.msgWrapper, isUser ? styles.msgRight : styles.msgLeft]}>
      {!isUser && (
        <View style={styles.botAvatar}>
          <Text style={styles.botAvatarText}>C</Text>
        </View>
      )}
      <View style={{ flex: 1, maxWidth: "80%" }}>
        {!isUser && msg.steps && msg.steps.length > 0 && (
          <View style={[styles.stepsContainer, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.thinkingLabel, { color: colors.mutedForeground }]}>Thinking...</Text>
            {msg.steps.map((step, i) => (
              <StepItem key={i} step={step} delay={i * 400} />
            ))}
          </View>
        )}
        {msg.content ? (
          <View
            style={[
              styles.bubble,
              isUser
                ? [styles.userBubble, { backgroundColor: colors.primary }]
                : [styles.botBubble, { backgroundColor: colors.card, borderColor: colors.border }],
            ]}
          >
            <Text
              style={[
                styles.bubbleText,
                { color: isUser ? colors.primaryForeground : colors.foreground },
              ]}
            >
              {msg.content}
            </Text>
          </View>
        ) : null}
        <Text style={[styles.timestamp, { color: colors.mutedForeground }]}>
          {new Date(msg.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
        </Text>
      </View>
    </View>
  );
}

export default function ChatScreen() {
  const insets = useSafeAreaInsets();
  const colors = useColors();
  const { messages, addMessage, addTask } = useApp();
  const [input, setInput] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const flatRef = useRef<FlatList>(null);
  const isWeb = Platform.OS === "web";
  const isIOS = Platform.OS === "ios";
  const topPad = isWeb ? 67 : insets.top;
  const bottomInset = isWeb ? 34 : insets.bottom;

  const sendMessage = async () => {
    if (!input.trim()) return;
    const text = input.trim();
    setInput("");
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    addMessage({ role: "user", content: text });

    setIsTyping(true);
    const response = AGENT_RESPONSES[Math.floor(Math.random() * AGENT_RESPONSES.length)];

    const stepDuration = response.steps.length * 500 + 600;

    setTimeout(() => {
      setIsTyping(false);
      addMessage({
        role: "assistant",
        content: response.content,
        steps: response.steps,
      });

      addTask({
        title: text.slice(0, 40) + (text.length > 40 ? "..." : ""),
        status: "in_progress",
        agent: "AI Agent",
      });
    }, stepDuration);
  };

  const KBView = isIOS ? RNKBView : KeyboardAvoidingView;

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View
        style={[
          styles.header,
          { paddingTop: topPad + 12, borderBottomColor: colors.border, backgroundColor: colors.background },
        ]}
      >
        <View>
          <Text style={[styles.logo, { color: colors.foreground }]}>CHAMPA</Text>
          <View style={styles.onlineRow}>
            <View style={styles.onlineDot} />
            <Text style={[styles.onlineLabel, { color: colors.mutedForeground }]}>ONLINE</Text>
          </View>
        </View>
        <Feather name="sliders" size={20} color={colors.mutedForeground} />
      </View>

      {/* Messages */}
      <KBView
        style={{ flex: 1 }}
        behavior={isIOS ? "padding" : "height"}
        keyboardVerticalOffset={0}
      >
        <FlatList
          ref={flatRef}
          data={messages}
          keyExtractor={(m) => m.id}
          renderItem={({ item }) => <MessageBubble msg={item} />}
          contentContainerStyle={[
            styles.listContent,
            { paddingBottom: 16 },
          ]}
          onContentSizeChange={() => flatRef.current?.scrollToEnd({ animated: true })}
          showsVerticalScrollIndicator={false}
          ListFooterComponent={
            isTyping ? (
              <View style={styles.typingContainer}>
                <View style={styles.botAvatar}>
                  <Text style={styles.botAvatarText}>C</Text>
                </View>
                <View style={[styles.typingBubble, { backgroundColor: colors.card, borderColor: colors.border }]}>
                  <Text style={[styles.typingText, { color: colors.mutedForeground }]}>Thinking...</Text>
                </View>
              </View>
            ) : null
          }
        />

        {/* Input */}
        <View
          style={[
            styles.inputContainer,
            {
              borderTopColor: colors.border,
              backgroundColor: colors.background,
              paddingBottom: bottomInset + 70,
            },
          ]}
        >
          <TextInput
            style={[
              styles.input,
              {
                backgroundColor: colors.card,
                color: colors.foreground,
                borderColor: colors.border,
              },
            ]}
            value={input}
            onChangeText={setInput}
            placeholder="Type your message..."
            placeholderTextColor={colors.mutedForeground}
            multiline
            maxLength={500}
            returnKeyType="send"
            onSubmitEditing={sendMessage}
          />
          <Pressable
            style={({ pressed }) => [
              styles.sendBtn,
              { backgroundColor: input.trim() ? colors.primary : colors.muted },
              pressed && { opacity: 0.7 },
            ]}
            onPress={sendMessage}
            disabled={!input.trim()}
          >
            <Feather
              name="send"
              size={16}
              color={input.trim() ? colors.primaryForeground : colors.mutedForeground}
            />
          </Pressable>
        </View>
      </KBView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    paddingHorizontal: 20,
    paddingBottom: 14,
    borderBottomWidth: 1,
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
  },
  logo: {
    fontSize: 22,
    fontFamily: "Inter_700Bold",
    letterSpacing: 6,
  },
  onlineRow: { flexDirection: "row", alignItems: "center", gap: 5, marginTop: 2 },
  onlineDot: { width: 5, height: 5, borderRadius: 2.5, backgroundColor: "#00ff88" },
  onlineLabel: { fontSize: 9, fontFamily: "Inter_400Regular", letterSpacing: 2 },
  listContent: { paddingHorizontal: 16, paddingTop: 16 },
  msgWrapper: { flexDirection: "row", marginBottom: 16, gap: 10 },
  msgLeft: { alignItems: "flex-start" },
  msgRight: { justifyContent: "flex-end" },
  botAvatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "#ffffff",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  botAvatarText: { fontSize: 12, fontFamily: "Inter_700Bold", color: "#000000" },
  stepsContainer: {
    borderWidth: 1,
    borderRadius: 4,
    padding: 12,
    marginBottom: 8,
    gap: 6,
  },
  thinkingLabel: {
    fontSize: 10,
    fontFamily: "Inter_500Medium",
    letterSpacing: 2,
    marginBottom: 4,
  },
  stepRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  stepDot: { width: 4, height: 4, borderRadius: 2 },
  stepText: { fontSize: 12, fontFamily: "Inter_400Regular" },
  bubble: {
    borderRadius: 4,
    padding: 12,
  },
  userBubble: {},
  botBubble: { borderWidth: 1 },
  bubbleText: { fontSize: 14, fontFamily: "Inter_400Regular", lineHeight: 20 },
  timestamp: {
    fontSize: 10,
    fontFamily: "Inter_400Regular",
    marginTop: 4,
    alignSelf: "flex-start",
  },
  typingContainer: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 16 },
  typingBubble: {
    borderWidth: 1,
    borderRadius: 4,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  typingText: { fontSize: 12, fontFamily: "Inter_400Regular", letterSpacing: 1 },
  inputContainer: {
    flexDirection: "row",
    alignItems: "flex-end",
    paddingHorizontal: 16,
    paddingTop: 12,
    gap: 10,
    borderTopWidth: 1,
  },
  input: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 4,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    maxHeight: 100,
  },
  sendBtn: {
    width: 40,
    height: 40,
    borderRadius: 4,
    alignItems: "center",
    justifyContent: "center",
  },
});
