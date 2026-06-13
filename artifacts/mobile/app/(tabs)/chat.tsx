import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Alert,
  Animated,
  FlatList,
  KeyboardAvoidingView,
  Linking,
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
  speakText, stopSpeaking, startListening, stopListening,
  detectBrowserCommand, detectMediaCommand, generateBrowserJS,
} from "@/services/voice";

// ── WebView (native only) ─────────────────────────────────────────────────────
let WebView: React.ComponentType<{
  ref?: React.Ref<unknown>;
  source: { uri: string };
  onLoadStart?: () => void;
  onLoadEnd?: () => void;
  style?: object;
  javaScriptEnabled?: boolean;
  allowsInlineMediaPlayback?: boolean;
  mediaPlaybackRequiresUserAction?: boolean;
}> | null = null;
if (Platform.OS !== "web") {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  WebView = require("react-native-webview").WebView;
}

const BROWSER_COLLAPSED_H = 52;
const BROWSER_EXPANDED_H = 300;

const THINKING_STEPS = ["Request samjha...", "Soch raha hoon...", "Processing...", "Taiyaar..."];

// Proactive suggestions based on time + memory
function getProactiveSuggestion(memories: Array<{ text: string }>, lastMsgTime: number): string | null {
  const now = Date.now();
  const idleMs = now - lastMsgTime;
  const hour = new Date().getHours();

  if (idleMs < 30 * 60 * 1000) return null; // idle < 30 min → skip

  const tips: string[] = [
    memories[0] ? `Ek baar ${memories[0].text.toLowerCase()} ke baare mein baat karein? 🌼` : null,
    hour >= 6 && hour < 10 ? "Subah ka plan kya hai aaj? Koi task batao, Champa set kar deta hai. ☀️" : null,
    hour >= 22 || hour < 5 ? "Raat ko late ho gaye! Koi kaam bacha hai? Batao — Champa complete kar deta hai. 🌙" : null,
    "Koi research topic hai? Main multiple sources padh ke summary de sakta hoon. 🔍",
    "YouTube pe kuch dekhna hai? Bol do, main seedha khol deta hoon. 🎬",
  ].filter((x): x is string => Boolean(x));

  return tips[Math.floor(Math.random() * tips.length)] ?? null;
}

// ── Sub-components ────────────────────────────────────────────────────────────

function ThinkingSteps({ steps }: { steps: string[] }) {
  const colors = useColors();
  return (
    <View style={[styles.stepsBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <Text style={[styles.thinkingLabel, { color: colors.mutedForeground }]}>Thinking...</Text>
      {steps.map((s, i) => (
        <View key={i} style={styles.stepRow}>
          <View style={[styles.stepDot, { backgroundColor: colors.mutedForeground }]} />
          <Text style={[styles.stepText, { color: colors.mutedForeground }]}>{s}</Text>
        </View>
      ))}
    </View>
  );
}

function MessageBubble({
  msg, onEdit,
}: {
  msg: Message;
  onEdit: (msg: Message) => void;
}) {
  const colors = useColors();
  const isUser = msg.role === "user";
  const isProactive = (msg as Message & { proactive?: boolean }).proactive;

  if (isProactive) {
    return (
      <View style={[styles.proactiveCard, { backgroundColor: "#00ff8812", borderColor: "#00ff8840" }]}>
        <View style={styles.proactiveHeader}>
          <View style={styles.proactiveDot} />
          <Text style={[styles.proactiveLabel, { color: "#00ff88" }]}>CHAMPA REMINDER</Text>
        </View>
        <Text style={[styles.proactiveText, { color: colors.foreground }]}>{msg.content}</Text>
      </View>
    );
  }

  return (
    <View style={[styles.msgWrapper, isUser ? styles.msgRight : styles.msgLeft]}>
      {!isUser && (
        <View style={styles.botAvatar}>
          <Text style={styles.botAvatarText}>C</Text>
        </View>
      )}
      <View style={{ flex: 1, maxWidth: "82%" }}>
        {!isUser && msg.steps && msg.steps.length > 0 && <ThinkingSteps steps={msg.steps} />}
        {msg.content ? (
          <Pressable
            onLongPress={() => { if (isUser) { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium); onEdit(msg); } }}
            delayLongPress={400}
          >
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
              {isUser && (
                <Pressable
                  style={styles.editIcon}
                  onPress={() => onEdit(msg)}
                  hitSlop={8}
                >
                  <Feather name="edit-2" size={10} color={colors.primaryForeground + "80"} />
                </Pressable>
              )}
            </View>
          </Pressable>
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
      <View style={{ flex: 1, maxWidth: "82%" }}>
        {text === "" && <ThinkingSteps steps={steps} />}
        {text !== "" && (
          <View style={[styles.bubble, styles.botBubble, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.bubbleText, { color: colors.foreground }]}>
              {text}<Text style={{ color: colors.primary }}>▌</Text>
            </Text>
          </View>
        )}
      </View>
    </View>
  );
}

// ── Browser Mini Panel ────────────────────────────────────────────────────────

function BrowserPanel({ url, expanded, onToggle, onClose, onInjectJS }: {
  url: string;
  expanded: boolean;
  onToggle: () => void;
  onClose: () => void;
  onInjectJS: (js: string) => void;
}) {
  const colors = useColors();
  const webViewRef = useRef<unknown>(null);
  const [loading, setLoading] = useState(true);

  const injectIntoPanel = (js: string) => {
    if (webViewRef.current && Platform.OS !== "web") {
      (webViewRef.current as { injectJavaScript: (js: string) => void }).injectJavaScript(js + " true;");
    }
    onInjectJS(js);
  };

  const MINI_CONTROLS = [
    { label: "Vol 30%", js: `document.querySelectorAll('video,audio').forEach(e=>{e.volume=0.3;e.muted=false;}); true;` },
    { label: "Vol 70%", js: `document.querySelectorAll('video,audio').forEach(e=>{e.volume=0.7;e.muted=false;}); true;` },
    { label: "1x", js: `document.querySelectorAll('video,audio').forEach(e=>e.playbackRate=1); true;` },
    { label: "1.5x", js: `document.querySelectorAll('video,audio').forEach(e=>e.playbackRate=1.5); true;` },
    { label: "2x", js: `document.querySelectorAll('video,audio').forEach(e=>e.playbackRate=2); true;` },
    { label: "⏸", js: `document.querySelectorAll('video,audio').forEach(e=>e.pause()); true;` },
    { label: "▶", js: `document.querySelectorAll('video,audio').forEach(e=>e.play()); true;` },
  ];

  const displayUrl = url.replace(/^https?:\/\/(www\.|m\.)?/, "");

  return (
    <View style={[styles.browserPanel, { backgroundColor: colors.card, borderTopColor: "#00ff88" }]}>
      {/* Handle bar */}
      <Pressable style={styles.browserHandle} onPress={onToggle}>
        <View style={styles.handlePill} />
        <Feather name="globe" size={11} color="#00ff88" />
        <Text style={[styles.browserUrl, { color: colors.foreground }]} numberOfLines={1}>
          {displayUrl}
        </Text>
        <Pressable onPress={() => Linking.openURL(url)} hitSlop={8}>
          <Feather name="external-link" size={12} color={colors.mutedForeground} />
        </Pressable>
        <Pressable onPress={() => onToggle()} hitSlop={8}>
          <Feather name={expanded ? "chevron-down" : "chevron-up"} size={16} color={colors.mutedForeground} />
        </Pressable>
        <Pressable onPress={onClose} hitSlop={8}>
          <Feather name="x" size={14} color={colors.mutedForeground} />
        </Pressable>
      </Pressable>

      {expanded && (
        <>
          {/* Mini controls */}
          <View style={[styles.miniControls, { borderBottomColor: colors.border }]}>
            {MINI_CONTROLS.map((c) => (
              <Pressable
                key={c.label}
                style={({ pressed }) => [
                  styles.miniCtrlChip,
                  { borderColor: colors.border, backgroundColor: pressed ? colors.primary : colors.background },
                ]}
                onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); injectIntoPanel(c.js); }}
              >
                <Text style={[styles.miniCtrlText, { color: colors.foreground }]}>{c.label}</Text>
              </Pressable>
            ))}
          </View>

          {/* Browser content */}
          <View style={styles.browserContent}>
            {Platform.OS !== "web" && WebView ? (
              <WebView
                ref={webViewRef as React.Ref<unknown>}
                source={{ uri: url }}
                style={styles.webViewPanel}
                javaScriptEnabled
                allowsInlineMediaPlayback
                mediaPlaybackRequiresUserAction={false}
                onLoadStart={() => setLoading(true)}
                onLoadEnd={() => setLoading(false)}
              />
            ) : (
              <View style={[styles.webFallback, { backgroundColor: colors.background }]}>
                <Feather name="smartphone" size={20} color={colors.mutedForeground} />
                <Text style={[styles.webFallbackText, { color: colors.mutedForeground }]}>
                  Expo Go app mein full browser kaam karta hai.{"\n"}Abhi URL yahan khulega:
                </Text>
                <Pressable
                  style={[styles.openUrlBtn, { backgroundColor: colors.primary }]}
                  onPress={() => Linking.openURL(url)}
                >
                  <Text style={[styles.openUrlText, { color: colors.primaryForeground }]}>
                    {displayUrl} — Kholo ↗
                  </Text>
                </Pressable>
              </View>
            )}
          </View>
        </>
      )}
    </View>
  );
}

// ── Main Chat Screen ──────────────────────────────────────────────────────────

export default function ChatScreen() {
  const insets = useSafeAreaInsets();
  const colors = useColors();
  const { messages, addMessage, removeTask, addTask, memories } = useApp();
  const { injectJS } = useBrowser();
  const [input, setInput] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamText, setStreamText] = useState("");
  const [thinkingSteps, setThinkingSteps] = useState<string[]>([]);
  const [isListening, setIsListening] = useState(false);
  const [interimText, setInterimText] = useState("");
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [editingMsg, setEditingMsg] = useState<Message | null>(null);
  const [editText, setEditText] = useState("");
  // Browser mini panel
  const [browserUrl, setBrowserUrl] = useState<string | null>(null);
  const [browserExpanded, setBrowserExpanded] = useState(true);

  const flatRef = useRef<FlatList>(null);
  const stepTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const proactiveTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const isWeb = Platform.OS === "web";
  const isIOS = Platform.OS === "ios";
  const topPad = isWeb ? 67 : insets.top;
  const bottomInset = isWeb ? 34 : insets.bottom;

  const scrollToBottom = () => setTimeout(() => flatRef.current?.scrollToEnd({ animated: true }), 120);

  // ── Proactive AI timer ─────────────────────────────────────────────────────
  useEffect(() => {
    proactiveTimerRef.current = setInterval(() => {
      const lastMsg = messages[messages.length - 1];
      const lastTime = lastMsg?.timestamp ?? 0;
      const suggestion = getProactiveSuggestion(memories, lastTime);
      if (suggestion) {
        addMessage({
          role: "assistant",
          content: suggestion,
          // @ts-expect-error custom field
          proactive: true,
        });
        scrollToBottom();
      }
    }, 3 * 60 * 1000); // every 3 min (demo) — production: 30 min
    return () => {
      if (proactiveTimerRef.current) clearInterval(proactiveTimerRef.current);
    };
  }, [messages, memories]);

  // ── Thinking steps ─────────────────────────────────────────────────────────
  const startThinkingSteps = () => {
    let idx = 0;
    setThinkingSteps([THINKING_STEPS[0]!]);
    stepTimerRef.current = setInterval(() => {
      idx++;
      if (idx < THINKING_STEPS.length) setThinkingSteps((p) => [...p, THINKING_STEPS[idx]!]);
      else clearInterval(stepTimerRef.current!);
    }, 700);
  };

  const clearSteps = () => {
    if (stepTimerRef.current) { clearInterval(stepTimerRef.current); stepTimerRef.current = null; }
  };

  // ── Handle browser + media commands from USER input ────────────────────────
  const handleUserCommands = (text: string): boolean => {
    // Browser open
    const browserCmd = detectBrowserCommand(text);
    if (browserCmd?.type === "open" && browserCmd.url) {
      setBrowserUrl(browserCmd.url);
      setBrowserExpanded(true);
      return true;
    }
    // Media control (volume, speed, pause, play)
    const mediaCmd = detectMediaCommand(text);
    if (mediaCmd) {
      const js = generateBrowserJS(mediaCmd);
      if (js) injectJS(js);
      return true;
    }
    return false;
  };

  // ── Send message ───────────────────────────────────────────────────────────
  const sendMessage = useCallback(async (text: string, editedMsgId?: string) => {
    const msg = text.trim();
    if (!msg || isStreaming) return;

    setInput("");
    setInterimText("");
    setEditingMsg(null);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    // Detect & execute browser/media commands immediately
    handleUserCommands(msg);

    // Build history — if editing, truncate after that msg
    let history: ChatMessage[];
    if (editedMsgId) {
      const idx = messages.findIndex((m) => m.id === editedMsgId);
      const base = idx >= 0 ? messages.slice(0, idx) : messages;
      history = [...base.map((m) => ({ role: m.role, content: m.content })), { role: "user" as const, content: msg }];
    } else {
      history = [...messages.map((m) => ({ role: m.role, content: m.content })), { role: "user" as const, content: msg }];
    }

    addMessage({ role: "user", content: msg });
    scrollToBottom();
    setIsStreaming(true);
    setStreamText("");
    startThinkingSteps();

    let fullText = "";
    const capturedSteps = [...THINKING_STEPS];

    await streamChampaResponse(
      history,
      (chunk) => {
        clearSteps();
        fullText += chunk;
        setStreamText(fullText);
        scrollToBottom();
      },
      () => {
        clearSteps();
        setIsStreaming(false);
        setStreamText("");
        setThinkingSteps([]);

        const reply = fullText || "Kuch problem aa gayi. Dobara try karo.";
        addMessage({ role: "assistant", content: reply, steps: capturedSteps.slice(0, 3) });

        // Also detect browser commands from AI response (URLs in response)
        const aiCmd = detectBrowserCommand(reply);
        if (aiCmd?.type === "open" && aiCmd.url && !browserUrl) {
          setBrowserUrl(aiCmd.url);
          setBrowserExpanded(true);
        }

        if (voiceEnabled) speakText(reply);
        addTask({ title: msg.slice(0, 45) + (msg.length > 45 ? "..." : ""), status: "completed", agent: "AI Agent" });
        scrollToBottom();
      },
      (err) => {
        clearSteps();
        setIsStreaming(false);
        setStreamText("");
        setThinkingSteps([]);
        addMessage({ role: "assistant", content: `Error: ${err}` });
        scrollToBottom();
      }
    );
  }, [messages, isStreaming, voiceEnabled, browserUrl]);

  // ── Edit message ───────────────────────────────────────────────────────────
  const handleEditStart = (msg: Message) => {
    setEditingMsg(msg);
    setEditText(msg.content);
    setInput(msg.content);
  };

  // ── Voice input ────────────────────────────────────────────────────────────
  const toggleVoiceInput = () => {
    if (isListening) { stopListening(); setIsListening(false); setInterimText(""); return; }
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const started = startListening({
      onResult: (text, isFinal) => {
        if (isFinal) { setIsListening(false); setInterimText(""); sendMessage(text); }
        else setInterimText(text);
      },
      onEnd: () => { setIsListening(false); setInterimText(""); },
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
      {/* ── Header ── */}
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
        <View style={styles.headerRight}>
          <Pressable
            style={[styles.iconBtn, { borderColor: voiceEnabled ? "#00ff88" : colors.border }]}
            onPress={() => { if (voiceEnabled) stopSpeaking(); setVoiceEnabled((v) => !v); }}
          >
            <Feather name={voiceEnabled ? "volume-2" : "volume-x"} size={14} color={voiceEnabled ? "#00ff88" : colors.mutedForeground} />
          </Pressable>
          <View style={[styles.modelBadge, { borderColor: colors.border }]}>
            <Text style={[styles.modelText, { color: colors.mutedForeground }]}>Gemma 4 31B</Text>
            <View style={styles.freeBadge}><Text style={styles.freeText}>FREE</Text></View>
          </View>
        </View>
      </View>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={isIOS ? "padding" : "height"} keyboardVerticalOffset={0}>
        {/* ── Messages ── */}
        <FlatList
          ref={flatRef}
          data={messages}
          keyExtractor={(m) => m.id}
          renderItem={({ item }) => <MessageBubble msg={item} onEdit={handleEditStart} />}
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
                  "Volume 30% karo 🔊",
                  "Python code do 💻",
                  "JEE Physics samjhao 🔬",
                ].map((s) => (
                  <Pressable
                    key={s}
                    style={[styles.suggestionChip, { borderColor: colors.border }]}
                    onPress={() => sendMessage(s)}
                  >
                    <Text style={[styles.suggestionText, { color: colors.mutedForeground }]}>{s}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
          }
          ListFooterComponent={isStreaming ? <StreamingBubble text={streamText} steps={thinkingSteps} /> : null}
        />

        {/* ── Editing banner ── */}
        {editingMsg && (
          <View style={[styles.editBanner, { backgroundColor: "#ffaa0020", borderColor: "#ffaa00" }]}>
            <Feather name="edit-2" size={12} color="#ffaa00" />
            <Text style={[styles.editBannerText, { color: "#ffaa00" }]} numberOfLines={1}>
              Editing: "{editingMsg.content.slice(0, 40)}{editingMsg.content.length > 40 ? "..." : ""}"
            </Text>
            <Pressable onPress={() => { setEditingMsg(null); setInput(""); }}>
              <Feather name="x" size={14} color="#ffaa00" />
            </Pressable>
          </View>
        )}

        {/* ── Voice interim ── */}
        {isListening && interimText ? (
          <View style={[styles.interimBar, { backgroundColor: colors.card, borderTopColor: colors.border }]}>
            <Feather name="mic" size={12} color="#ff4488" />
            <Text style={[styles.interimText, { color: colors.mutedForeground }]} numberOfLines={2}>{interimText}</Text>
          </View>
        ) : null}

        {/* ── Browser mini panel ── */}
        {browserUrl && (
          <BrowserPanel
            url={browserUrl}
            expanded={browserExpanded}
            onToggle={() => setBrowserExpanded((e) => !e)}
            onClose={() => { setBrowserUrl(null); setBrowserExpanded(false); }}
            onInjectJS={injectJS}
          />
        )}

        {/* ── Input bar ── */}
        <View style={[styles.inputContainer, { borderTopColor: colors.border, backgroundColor: colors.background, paddingBottom: bottomInset + 70 }]}>
          <Pressable
            style={({ pressed }) => [
              styles.micBtn,
              { backgroundColor: isListening ? "#ff4488" : colors.card, borderColor: isListening ? "#ff4488" : colors.border },
              pressed && { opacity: 0.7 },
            ]}
            onPress={toggleVoiceInput}
            disabled={isStreaming}
          >
            <Feather name={isListening ? "mic-off" : "mic"} size={16} color={isListening ? "#fff" : colors.mutedForeground} />
          </Pressable>

          <TextInput
            style={[styles.input, {
              backgroundColor: editingMsg ? "#ffaa0015" : colors.card,
              color: colors.foreground,
              borderColor: editingMsg ? "#ffaa00" : isListening ? "#ff4488" : colors.border,
            }]}
            value={isListening ? interimText || "" : input}
            onChangeText={isListening ? undefined : setInput}
            placeholder={isListening ? "Bol raha hoon... 🎤" : editingMsg ? "Message edit karo..." : "Champa ko kuch bolo..."}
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
            onPress={() => sendMessage(isListening ? interimText : input, editingMsg?.id)}
            disabled={(!input.trim() && !interimText) || isStreaming}
          >
            {isStreaming
              ? <Feather name="loader" size={16} color={colors.mutedForeground} />
              : <Feather name={editingMsg ? "check" : "send"} size={16} color={input.trim() ? colors.primaryForeground : colors.mutedForeground} />
            }
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { paddingHorizontal: 20, paddingBottom: 14, borderBottomWidth: 1, flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between" },
  logo: { fontSize: 22, fontFamily: "Inter_700Bold", letterSpacing: 6 },
  onlineRow: { flexDirection: "row", alignItems: "center", gap: 5, marginTop: 2 },
  onlineDot: { width: 5, height: 5, borderRadius: 2.5 },
  onlineLabel: { fontSize: 9, fontFamily: "Inter_400Regular", letterSpacing: 2 },
  headerRight: { flexDirection: "row", alignItems: "center", gap: 8 },
  iconBtn: { width: 30, height: 30, borderRadius: 4, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  modelBadge: { flexDirection: "row", alignItems: "center", gap: 6, borderWidth: 1, borderRadius: 3, paddingHorizontal: 8, paddingVertical: 4 },
  modelText: { fontSize: 9, fontFamily: "Inter_400Regular" },
  freeBadge: { backgroundColor: "#00ff88", borderRadius: 2, paddingHorizontal: 4, paddingVertical: 1 },
  freeText: { fontSize: 7, fontFamily: "Inter_700Bold", color: "#000", letterSpacing: 1 },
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
  botAvatar: { width: 28, height: 28, borderRadius: 14, backgroundColor: "#fff", alignItems: "center", justifyContent: "center", flexShrink: 0 },
  botAvatarText: { fontSize: 12, fontFamily: "Inter_700Bold", color: "#000" },
  stepsBox: { borderWidth: 1, borderRadius: 4, padding: 12, marginBottom: 8, gap: 6 },
  thinkingLabel: { fontSize: 10, fontFamily: "Inter_500Medium", letterSpacing: 2, marginBottom: 4 },
  stepRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  stepDot: { width: 4, height: 4, borderRadius: 2 },
  stepText: { fontSize: 12, fontFamily: "Inter_400Regular" },
  bubble: { borderRadius: 4, padding: 12 },
  userBubble: {},
  botBubble: { borderWidth: 1 },
  bubbleText: { fontSize: 14, fontFamily: "Inter_400Regular", lineHeight: 22 },
  editIcon: { position: "absolute", top: -6, right: -4, padding: 4 },
  timestamp: { fontSize: 10, fontFamily: "Inter_400Regular", marginTop: 4 },
  proactiveCard: { borderWidth: 1, borderRadius: 6, padding: 14, marginHorizontal: 16, marginBottom: 16, gap: 6 },
  proactiveHeader: { flexDirection: "row", alignItems: "center", gap: 6 },
  proactiveDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: "#00ff88" },
  proactiveLabel: { fontSize: 9, fontFamily: "Inter_700Bold", letterSpacing: 2 },
  proactiveText: { fontSize: 13, fontFamily: "Inter_400Regular", lineHeight: 18 },
  editBanner: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 16, paddingVertical: 8, borderTopWidth: 1 },
  editBannerText: { flex: 1, fontSize: 11, fontFamily: "Inter_400Regular" },
  interimBar: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 16, paddingVertical: 8, borderTopWidth: 1 },
  interimText: { flex: 1, fontSize: 13, fontFamily: "Inter_400Regular", fontStyle: "italic" },
  inputContainer: { flexDirection: "row", alignItems: "flex-end", paddingHorizontal: 12, paddingTop: 12, gap: 8, borderTopWidth: 1 },
  micBtn: { width: 40, height: 40, borderRadius: 4, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  input: { flex: 1, borderWidth: 1, borderRadius: 4, paddingHorizontal: 14, paddingVertical: 10, fontSize: 14, fontFamily: "Inter_400Regular", maxHeight: 100 },
  sendBtn: { width: 40, height: 40, borderRadius: 4, alignItems: "center", justifyContent: "center" },
  // Browser panel
  browserPanel: { borderTopWidth: 2 },
  browserHandle: { flexDirection: "row", alignItems: "center", paddingHorizontal: 12, paddingVertical: 10, gap: 8 },
  handlePill: { width: 28, height: 3, borderRadius: 2, backgroundColor: "#444", position: "absolute", top: 6, left: "50%", marginLeft: -14 },
  browserUrl: { flex: 1, fontSize: 11, fontFamily: "Inter_400Regular" },
  miniControls: { flexDirection: "row", paddingHorizontal: 12, paddingVertical: 8, gap: 6, borderBottomWidth: 1, flexWrap: "wrap" },
  miniCtrlChip: { borderWidth: 1, borderRadius: 3, paddingHorizontal: 10, paddingVertical: 5 },
  miniCtrlText: { fontSize: 10, fontFamily: "Inter_600SemiBold" },
  browserContent: { height: BROWSER_EXPANDED_H - BROWSER_COLLAPSED_H - 40 },
  webViewPanel: { flex: 1 },
  webFallback: { flex: 1, alignItems: "center", justifyContent: "center", gap: 10, padding: 16 },
  webFallbackText: { fontSize: 12, fontFamily: "Inter_400Regular", textAlign: "center", lineHeight: 18 },
  openUrlBtn: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 4 },
  openUrlText: { fontSize: 12, fontFamily: "Inter_600SemiBold" },
});

