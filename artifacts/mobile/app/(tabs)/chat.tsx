import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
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
import { useBrowser } from "@/context/BrowserContext";
import { useColors } from "@/hooks/useColors";
import { Message } from "@/context/AppContext";
import { streamChampaResponse, ChatMessage } from "@/services/ai";
import {
  speakText,
  stopSpeaking,
  startListening,
  stopListening,
  parseBrowserCommands,
  generateBrowserJS,
} from "@/services/voice";

const THINKING_STEPS = [
  "Request samjha...",
  "Soch raha hoon...",
  "Processing...",
  "Taiyaar ho raha hoon...",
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
        {!isUser && msg.steps && msg.steps.length > 0 && <StepsList steps={msg.steps} />}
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
  const { setUrl, injectJS } = useBrowser();
  const [input, setInput] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamText, setStreamText] = useState("");
  const [thinkingSteps, setThinkingSteps] = useState<string[]>([]);
  const [isListening, setIsListening] = useState(false);
  const [interimText, setInterimText] = useState("");
  const [voiceEnabled, setVoiceEnabled] = useState(true);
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
    }, 700);
  };

  const handleBrowserCommands = (text: string) => {
    const commands = parseBrowserCommands(text);
    let navigated = false;
    for (const cmd of commands) {
      if (cmd.type === "open" && cmd.url && !navigated) {
        setUrl(cmd.url);
        navigated = true;
        setTimeout(() => router.push("/(tabs)/browser"), 800);
      } else {
        const js = generateBrowserJS(cmd);
        if (js) injectJS(js);
      }
    }
    return navigated;
  };

  const sendMessage = async (text: string) => {
    const msg = text.trim();
    if (!msg || isStreaming) return;
    setInput("");
    setInterimText("");
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    addMessage({ role: "user", content: msg });
    scrollToBottom();

    setIsStreaming(true);
    setStreamText("");
    startThinkingSteps();

    const history: ChatMessage[] = [
      ...messages.map((m) => ({ role: m.role, content: m.content })),
      { role: "user", content: msg },
    ];

    let fullText = "";
    const capturedSteps = [...THINKING_STEPS];

    await streamChampaResponse(
      history,
      (chunk) => {
        if (stepTimerRef.current) { clearInterval(stepTimerRef.current); stepTimerRef.current = null; }
        fullText += chunk;
        setStreamText(fullText);
        scrollToBottom();
      },
      () => {
        if (stepTimerRef.current) { clearInterval(stepTimerRef.current); stepTimerRef.current = null; }
        setIsStreaming(false);
        setStreamText("");
        setThinkingSteps([]);

        const reply = fullText || "Kuch problem aa gayi. Dobara try karo.";
        addMessage({ role: "assistant", content: reply, steps: capturedSteps.slice(0, 3) });

        // Handle browser commands from AI response
        handleBrowserCommands(reply);

        // Speak the response
        if (voiceEnabled) {
          speakText(reply);
        }

        addTask({
          title: msg.slice(0, 45) + (msg.length > 45 ? "..." : ""),
          status: "completed",
          agent: "AI Agent",
        });
        scrollToBottom();
      },
      (err) => {
        if (stepTimerRef.current) { clearInterval(stepTimerRef.current); stepTimerRef.current = null; }
        setIsStreaming(false);
        setStreamText("");
        setThinkingSteps([]);
        const errMsg = `Error: ${err}`;
        addMessage({ role: "assistant", content: errMsg });
        scrollToBottom();
      }
    );
  };

  const toggleVoiceInput = () => {
    if (isListening) {
      stopListening();
      setIsListening(false);
      setInterimText("");
      return;
    }

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const started = startListening({
      onResult: (text, isFinal) => {
        if (isFinal) {
          setIsListening(false);
          setInterimText("");
          sendMessage(text);
        } else {
          setInterimText(text);
        }
      },
      onEnd: () => {
        setIsListening(false);
        setInterimText("");
      },
      onError: (err) => {
        setIsListening(false);
        setInterimText("");
        addMessage({ role: "assistant", content: `🎤 ${err}` });
      },
    });
    if (started) setIsListening(true);
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: topPad + 12, borderBottomColor: colors.border, backgroundColor: colors.background }]}>
        <View>
          <Text style={[styles.logo, { color: colors.foreground }]}>CHAMPA</Text>
          <View style={styles.onlineRow}>
            <View style={[styles.onlineDot, { backgroundColor: isListening ? "#ff4488" : isStreaming ? "#ffaa00" : "#00ff88" }]} />
            <Text style={[styles.onlineLabel, { color: colors.mutedForeground }]}>
              {isListening ? "SUN RAHA HOON..." : isStreaming ? "THINKING..." : "ONLINE"}
            </Text>
          </View>
        </View>
        <View style={styles.headerActions}>
          {/* Voice output toggle */}
          <Pressable
            style={[styles.iconBtn, { borderColor: voiceEnabled ? "#00ff88" : colors.border }]}
            onPress={() => {
              if (voiceEnabled) stopSpeaking();
              setVoiceEnabled((v) => !v);
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            }}
          >
            <Feather name={voiceEnabled ? "volume-2" : "volume-x"} size={14} color={voiceEnabled ? "#00ff88" : colors.mutedForeground} />
          </Pressable>
          <View style={[styles.modelBadge, { borderColor: colors.border }]}>
            <Text style={[styles.modelText, { color: colors.mutedForeground }]}>Gemma 4 31B</Text>
            <View style={styles.freeBadge}>
              <Text style={styles.freeText}>FREE</Text>
            </View>
          </View>
        </View>
      </View>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={isIOS ? "padding" : "height"} keyboardVerticalOffset={0}>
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
              <Text style={[styles.emptyTagline, { color: colors.mutedForeground }]}>Bol do, Champa kar dega. 🌼</Text>
              <View style={styles.suggestionsGrid}>
                {[
                  "YouTube kholo 🎬",
                  "Python code do 💻",
                  "Volume 30% karo 🔊",
                  "Quantum physics batao 🔬",
                ].map((s) => (
                  <Pressable
                    key={s}
                    style={[styles.suggestionChip, { borderColor: colors.border }]}
                    onPress={() => sendMessage(s.replace(/[^\w\s\u0900-\u097F!?.]/g, "").trim())}
                  >
                    <Text style={[styles.suggestionText, { color: colors.mutedForeground }]}>{s}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
          }
          ListFooterComponent={
            isStreaming ? <StreamingBubble text={streamText} steps={thinkingSteps} /> : null
          }
        />

        {/* Voice interim display */}
        {isListening && interimText ? (
          <View style={[styles.interimBar, { backgroundColor: colors.card, borderTopColor: colors.border }]}>
            <Feather name="mic" size={12} color="#ff4488" />
            <Text style={[styles.interimText, { color: colors.mutedForeground }]} numberOfLines={2}>
              {interimText}
            </Text>
          </View>
        ) : null}

        {/* Input */}
        <View style={[styles.inputContainer, { borderTopColor: colors.border, backgroundColor: colors.background, paddingBottom: bottomInset + 70 }]}>
          {/* Mic button */}
          <Pressable
            style={({ pressed }) => [
              styles.micBtn,
              {
                backgroundColor: isListening ? "#ff4488" : colors.card,
                borderColor: isListening ? "#ff4488" : colors.border,
              },
              pressed && { opacity: 0.7 },
            ]}
            onPress={toggleVoiceInput}
            disabled={isStreaming}
          >
            <Feather name={isListening ? "mic-off" : "mic"} size={16} color={isListening ? "#ffffff" : colors.mutedForeground} />
          </Pressable>

          <TextInput
            style={[styles.input, { backgroundColor: colors.card, color: colors.foreground, borderColor: isListening ? "#ff4488" : colors.border }]}
            value={isListening ? interimText || "" : input}
            onChangeText={isListening ? undefined : setInput}
            placeholder={isListening ? "Bol raha hoon... 🎤" : "Champa ko kuch bolo..."}
            placeholderTextColor={isListening ? "#ff4488" : colors.mutedForeground}
            multiline
            maxLength={2000}
            editable={!isStreaming && !isListening}
          />

          <Pressable
            style={({ pressed }) => [
              styles.sendBtn,
              { backgroundColor: (input.trim() || interimText) && !isStreaming ? colors.primary : colors.muted },
              pressed && { opacity: 0.7 },
            ]}
            onPress={() => sendMessage(isListening ? interimText : input)}
            disabled={(!input.trim() && !interimText) || isStreaming}
          >
            {isStreaming ? (
              <Feather name="loader" size={16} color={colors.mutedForeground} />
            ) : (
              <Feather name="send" size={16} color={input.trim() ? colors.primaryForeground : colors.mutedForeground} />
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
  headerActions: { flexDirection: "row", alignItems: "center", gap: 8 },
  iconBtn: { width: 30, height: 30, borderRadius: 4, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  modelBadge: { flexDirection: "row", alignItems: "center", gap: 6, borderWidth: 1, borderRadius: 3, paddingHorizontal: 8, paddingVertical: 4 },
  modelText: { fontSize: 9, fontFamily: "Inter_400Regular" },
  freeBadge: { backgroundColor: "#00ff88", borderRadius: 2, paddingHorizontal: 4, paddingVertical: 1 },
  freeText: { fontSize: 7, fontFamily: "Inter_700Bold", color: "#000000", letterSpacing: 1 },
  listContent: { paddingHorizontal: 16, paddingTop: 16 },
  emptyState: { alignItems: "center", paddingTop: 60, gap: 12, paddingHorizontal: 20 },
  emptyLogo: { fontSize: 40, fontFamily: "Inter_700Bold", letterSpacing: 12 },
  emptyTagline: { fontSize: 13, fontFamily: "Inter_400Regular" },
  suggestionsGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8, justifyContent: "center", marginTop: 8 },
  suggestionChip: { borderWidth: 1, borderRadius: 4, paddingHorizontal: 12, paddingVertical: 8 },
  suggestionText: { fontSize: 11, fontFamily: "Inter_400Regular" },
  msgWrapper: { flexDirection: "row", marginBottom: 16, gap: 10 },
  msgLeft: { alignItems: "flex-start" },
  msgRight: { justifyContent: "flex-end" },
  botAvatar: { width: 28, height: 28, borderRadius: 14, backgroundColor: "#ffffff", alignItems: "center", justifyContent: "center", flexShrink: 0 },
  botAvatarText: { fontSize: 12, fontFamily: "Inter_700Bold", color: "#000000" },
  stepsContainer: { borderWidth: 1, borderRadius: 4, padding: 12, marginBottom: 8, gap: 6 },
  thinkingLabel: { fontSize: 10, fontFamily: "Inter_500Medium", letterSpacing: 2, marginBottom: 4 },
  stepRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  stepDot: { width: 4, height: 4, borderRadius: 2 },
  stepText: { fontSize: 12, fontFamily: "Inter_400Regular" },
  bubble: { borderRadius: 4, padding: 12 },
  userBubble: {},
  botBubble: { borderWidth: 1 },
  bubbleText: { fontSize: 14, fontFamily: "Inter_400Regular", lineHeight: 22 },
  timestamp: { fontSize: 10, fontFamily: "Inter_400Regular", marginTop: 4 },
  interimBar: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 16, paddingVertical: 8, borderTopWidth: 1 },
  interimText: { fontSize: 13, fontFamily: "Inter_400Regular", flex: 1, fontStyle: "italic" },
  inputContainer: { flexDirection: "row", alignItems: "flex-end", paddingHorizontal: 12, paddingTop: 12, gap: 8, borderTopWidth: 1 },
  micBtn: { width: 40, height: 40, borderRadius: 4, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  input: { flex: 1, borderWidth: 1, borderRadius: 4, paddingHorizontal: 14, paddingVertical: 10, fontSize: 14, fontFamily: "Inter_400Regular", maxHeight: 100 },
  sendBtn: { width: 40, height: 40, borderRadius: 4, alignItems: "center", justifyContent: "center" },
});
