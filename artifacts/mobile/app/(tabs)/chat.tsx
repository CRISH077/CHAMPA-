import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import React, { useRef, useState } from "react";
import {
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useApp } from "@/context/AppContext";
import { useColors } from "@/hooks/useColors";
import { Message } from "@/context/AppContext";
import { streamChampaResponse, ChatMessage } from "@/services/ai";

const THINKING_STEPS = [
  "Request samjha...",
  "Best approach soch raha hoon...",
  "Processing...",
  "Response taiyaar ho raha hai...",
];

function StepsList({ steps }: { steps: string[] }) {
  const colors = useColors();
  return (
    <View style={[styles.stepsContainer, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <Text style={[styles.thinkingLabel, { color: colors.mutedForeground }]}>Thinking...</Text>
      {steps.map((step, i) => (
        <View key={i} style={styles.stepRow}>
          <View style={[styles.stepDot, { backgroundColor: colors.mutedForeground }]} />
          <Text style={[styles.stepText, { color: colors.mutedForeground }]}>{step}</Text>
        </View>
      ))}
    </View>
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
          <StepsList steps={msg.steps} />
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
            <Text style={[styles.bubbleText, { color: isUser ? colors.primaryForeground : colors.foreground }]}>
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

function StreamingBubble({ text, steps }: { text: string; steps: string[] }) {
  const colors = useColors();
  return (
    <View style={[styles.msgWrapper, styles.msgLeft]}>
      <View style={styles.botAvatar}>
        <Text style={styles.botAvatarText}>C</Text>
      </View>
      <View style={{ flex: 1, maxWidth: "80%" }}>
        {text === "" && <StepsList steps={steps} />}
        {text !== "" && (
          <View style={[styles.bubble, styles.botBubble, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.bubbleText, { color: colors.foreground }]}>
              {text}
              <Text style={{ color: colors.primary }}>▌</Text>
            </Text>
          </View>
        )}
      </View>
    </View>
  );
}

export default function ChatScreen() {
  const insets = useSafeAreaInsets();
  const colors = useColors();
  const { messages, addMessage, addTask } = useApp();
  const [input, setInput] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamText, setStreamText] = useState("");
  const [thinkingSteps, setThinkingSteps] = useState<string[]>([]);
  const flatRef = useRef<FlatList>(null);
  const isWeb = Platform.OS === "web";
  const isIOS = Platform.OS === "ios";
  const topPad = isWeb ? 67 : insets.top;
  const bottomInset = isWeb ? 34 : insets.bottom;
  const stepTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const scrollToBottom = () => {
    setTimeout(() => flatRef.current?.scrollToEnd({ animated: true }), 100);
  };

  const startThinkingSteps = () => {
    let idx = 0;
    setThinkingSteps([THINKING_STEPS[0]!]);
    stepTimerRef.current = setInterval(() => {
      idx++;
      if (idx < THINKING_STEPS.length) {
        setThinkingSteps((prev) => [...prev, THINKING_STEPS[idx]!]);
      } else {
        clearInterval(stepTimerRef.current!);
      }
    }, 600);
  };

  const sendMessage = async () => {
    if (!input.trim() || isStreaming) return;
    const text = input.trim();
    setInput("");
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    addMessage({ role: "user", content: text });
    scrollToBottom();

    setIsStreaming(true);
    setStreamText("");
    startThinkingSteps();

    const history: ChatMessage[] = [
      ...messages.map((m) => ({ role: m.role, content: m.content })),
      { role: "user", content: text },
    ];

    let fullText = "";
    const capturedSteps = [...THINKING_STEPS];

    await streamChampaResponse(
      history,
      (chunk) => {
        if (stepTimerRef.current) {
          clearInterval(stepTimerRef.current);
          stepTimerRef.current = null;
        }
        fullText += chunk;
        setStreamText(fullText);
        scrollToBottom();
      },
      () => {
        if (stepTimerRef.current) {
          clearInterval(stepTimerRef.current);
          stepTimerRef.current = null;
        }
        setIsStreaming(false);
        setStreamText("");
        setThinkingSteps([]);
        addMessage({
          role: "assistant",
          content: fullText || "Kuch problem aa gayi. Dobara try karo.",
          steps: capturedSteps.slice(0, 3),
        });
        addTask({
          title: text.slice(0, 45) + (text.length > 45 ? "..." : ""),
          status: "completed",
          agent: "AI Agent",
        });
        scrollToBottom();
      },
      (err) => {
        if (stepTimerRef.current) {
          clearInterval(stepTimerRef.current);
          stepTimerRef.current = null;
        }
        setIsStreaming(false);
        setStreamText("");
        setThinkingSteps([]);
        addMessage({
          role: "assistant",
          content: `Error: ${err}\n\nAPI server se connect nahi ho pa raha. Thodi der baad try karo.`,
        });
        scrollToBottom();
      }
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View
        style={[
          styles.header,
          { paddingTop: topPad + 12, borderBottomColor: colors.border, backgroundColor: colors.background },
        ]}
      >
        <View>
          <Text style={[styles.logo, { color: colors.foreground }]}>CHAMPA</Text>
          <View style={styles.onlineRow}>
            <View style={[styles.onlineDot, { backgroundColor: isStreaming ? "#ffaa00" : "#00ff88" }]} />
            <Text style={[styles.onlineLabel, { color: colors.mutedForeground }]}>
              {isStreaming ? "THINKING..." : "ONLINE"}
            </Text>
          </View>
        </View>
        <View style={[styles.modelBadge, { borderColor: colors.border }]}>
          <Text style={[styles.modelText, { color: colors.mutedForeground }]}>Gemma 4 31B</Text>
          <View style={styles.freeBadge}>
            <Text style={styles.freeText}>FREE</Text>
          </View>
        </View>
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={isIOS ? "padding" : "height"}
        keyboardVerticalOffset={0}
      >
        <FlatList
          ref={flatRef}
          data={messages}
          keyExtractor={(m) => m.id}
          renderItem={({ item }) => <MessageBubble msg={item} />}
          contentContainerStyle={[styles.listContent, { paddingBottom: 16 }]}
          onContentSizeChange={() => flatRef.current?.scrollToEnd({ animated: true })}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <Text style={[styles.emptyLogo, { color: colors.border }]}>CHAMPA</Text>
              <Text style={[styles.emptyTagline, { color: colors.mutedForeground }]}>
                Bol do, Champa kar dega. 🌼
              </Text>
              <View style={styles.suggestionsGrid}>
                {[
                  "Anime style image banao 🎨",
                  "Python chatbot ka code do 💻",
                  "Quantum physics samjhao 🔬",
                  "Resume improve karo 📄",
                ].map((s) => (
                  <Pressable
                    key={s}
                    style={[styles.suggestionChip, { borderColor: colors.border }]}
                    onPress={() => setInput(s.replace(/[^\w\s\u0900-\u097F]/g, "").trim())}
                  >
                    <Text style={[styles.suggestionText, { color: colors.mutedForeground }]}>{s}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
          }
          ListFooterComponent={
            isStreaming ? (
              <StreamingBubble text={streamText} steps={thinkingSteps} />
            ) : null
          }
        />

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
              { backgroundColor: colors.card, color: colors.foreground, borderColor: colors.border },
            ]}
            value={input}
            onChangeText={setInput}
            placeholder="Champa ko kuch bolo..."
            placeholderTextColor={colors.mutedForeground}
            multiline
            maxLength={2000}
            editable={!isStreaming}
          />
          <Pressable
            style={({ pressed }) => [
              styles.sendBtn,
              {
                backgroundColor:
                  input.trim() && !isStreaming ? colors.primary : colors.muted,
              },
              pressed && { opacity: 0.7 },
            ]}
            onPress={sendMessage}
            disabled={!input.trim() || isStreaming}
          >
            {isStreaming ? (
              <Feather name="loader" size={16} color={colors.mutedForeground} />
            ) : (
              <Feather
                name="send"
                size={16}
                color={input.trim() ? colors.primaryForeground : colors.mutedForeground}
              />
            )}
          </Pressable>
        </View>
      </KeyboardAvoidingView>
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
  logo: { fontSize: 22, fontFamily: "Inter_700Bold", letterSpacing: 6 },
  onlineRow: { flexDirection: "row", alignItems: "center", gap: 5, marginTop: 2 },
  onlineDot: { width: 5, height: 5, borderRadius: 2.5 },
  onlineLabel: { fontSize: 9, fontFamily: "Inter_400Regular", letterSpacing: 2 },
  modelBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderWidth: 1,
    borderRadius: 3,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  modelText: { fontSize: 9, fontFamily: "Inter_400Regular", letterSpacing: 0.5 },
  freeBadge: {
    backgroundColor: "#00ff88",
    borderRadius: 2,
    paddingHorizontal: 4,
    paddingVertical: 1,
  },
  freeText: { fontSize: 7, fontFamily: "Inter_700Bold", color: "#000000", letterSpacing: 1 },
  listContent: { paddingHorizontal: 16, paddingTop: 16 },
  emptyState: { alignItems: "center", paddingTop: 60, gap: 12, paddingHorizontal: 20 },
  emptyLogo: { fontSize: 40, fontFamily: "Inter_700Bold", letterSpacing: 12 },
  emptyTagline: { fontSize: 13, fontFamily: "Inter_400Regular", letterSpacing: 0.5 },
  suggestionsGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8, justifyContent: "center", marginTop: 8 },
  suggestionChip: {
    borderWidth: 1,
    borderRadius: 4,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  suggestionText: { fontSize: 11, fontFamily: "Inter_400Regular" },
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
  thinkingLabel: { fontSize: 10, fontFamily: "Inter_500Medium", letterSpacing: 2, marginBottom: 4 },
  stepRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  stepDot: { width: 4, height: 4, borderRadius: 2 },
  stepText: { fontSize: 12, fontFamily: "Inter_400Regular" },
  bubble: { borderRadius: 4, padding: 12 },
  userBubble: {},
  botBubble: { borderWidth: 1 },
  bubbleText: { fontSize: 14, fontFamily: "Inter_400Regular", lineHeight: 22 },
  timestamp: { fontSize: 10, fontFamily: "Inter_400Regular", marginTop: 4 },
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
