import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import React, { useEffect, useRef } from "react";
import {
  Animated,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useApp } from "@/context/AppContext";
import { useColors } from "@/hooks/useColors";
import { TaskStatus } from "@/context/AppContext";

function StatusDot({ status }: { status: TaskStatus }) {
  const pulse = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (status === "in_progress") {
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulse, { toValue: 0.3, duration: 800, useNativeDriver: true }),
          Animated.timing(pulse, { toValue: 1, duration: 800, useNativeDriver: true }),
        ])
      ).start();
    }
  }, [status, pulse]);

  const color =
    status === "in_progress"
      ? "#00ff88"
      : status === "paused"
      ? "#ffaa00"
      : status === "waiting_captcha"
      ? "#ff4488"
      : status === "completed"
      ? "#00ff88"
      : "#666666";

  const label =
    status === "in_progress"
      ? "In Progress"
      : status === "paused"
      ? "Paused"
      : status === "waiting_captcha"
      ? "Captcha"
      : status === "completed"
      ? "Done"
      : "Failed";

  return (
    <View style={styles.statusRow}>
      <Animated.View style={[styles.statusDot, { backgroundColor: color, opacity: status === "in_progress" ? pulse : 1 }]} />
      <Text style={[styles.statusLabel, { color }]}>{label}</Text>
    </View>
  );
}

const QUICK_ACTIONS = [
  { icon: "message-circle" as const, label: "Chat" },
  { icon: "globe" as const, label: "Browser" },
  { icon: "search" as const, label: "Search" },
  { icon: "code" as const, label: "Code" },
  { icon: "image" as const, label: "Create" },
];

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const colors = useColors();
  const { tasks, memories, activeSession } = useApp();
  const isWeb = Platform.OS === "web";
  const topPad = isWeb ? 67 : insets.top;
  const bottomPad = isWeb ? 34 : insets.bottom;

  const hour = new Date().getHours();
  const greeting =
    hour < 12 ? "Good Morning" : hour < 17 ? "Good Afternoon" : "Good Evening";

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.background }]}
      contentContainerStyle={[
        styles.content,
        { paddingTop: topPad + 16, paddingBottom: bottomPad + 80 },
      ]}
      showsVerticalScrollIndicator={false}
    >
      {/* Header */}
      <View style={styles.header}>
        <Text style={[styles.logo, { color: colors.foreground }]}>CHAMPA</Text>
        <View style={styles.onlineRow}>
          <View style={styles.onlineDot} />
          <Text style={[styles.onlineText, { color: colors.mutedForeground }]}>ONLINE</Text>
        </View>
      </View>

      <Text style={[styles.greeting, { color: colors.mutedForeground }]}>
        {greeting}, Abhishek
      </Text>

      {/* Active Now */}
      {activeSession && (
        <View style={styles.section}>
          <Text style={[styles.sectionLabel, { color: colors.mutedForeground }]}>
            ACTIVE NOW
          </Text>
          <Pressable
            style={[styles.activeCard, { backgroundColor: colors.card, borderColor: colors.border }]}
            onPress={() => router.push("/(tabs)/tasks")}
          >
            <View style={styles.activeHeader}>
              <Feather name="globe" size={12} color="#00ff88" />
              <Text style={[styles.activeTitle, { color: colors.foreground }]}>
                BROWSER AGENT
              </Text>
              <View style={styles.liveBadge}>
                <View style={styles.liveDot} />
                <Text style={styles.liveText}>LIVE</Text>
              </View>
            </View>
            <Text style={[styles.activeSession, { color: colors.mutedForeground }]}>
              {activeSession}
            </Text>
          </Pressable>
        </View>
      )}

      {/* Tasks */}
      <View style={styles.section}>
        <View style={styles.sectionHeaderRow}>
          <Text style={[styles.sectionLabel, { color: colors.mutedForeground }]}>TASKS</Text>
          <Pressable
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              router.push("/(tabs)/tasks");
            }}
          >
            <Feather name="plus" size={16} color={colors.mutedForeground} />
          </Pressable>
        </View>

        {tasks.slice(0, 3).map((task, idx) => (
          <Pressable
            key={task.id}
            style={[styles.taskCard, { backgroundColor: colors.card, borderColor: colors.border }]}
            onPress={() => router.push("/(tabs)/tasks")}
          >
            <Text style={[styles.taskNumber, { color: colors.mutedForeground }]}>
              {String(idx + 1).padStart(2, "0")}
            </Text>
            <View style={styles.taskInfo}>
              <Text style={[styles.taskTitle, { color: colors.foreground }]} numberOfLines={1}>
                {task.title}
              </Text>
              <StatusDot status={task.status} />
            </View>
            <Feather name="chevron-right" size={14} color={colors.mutedForeground} />
          </Pressable>
        ))}
      </View>

      {/* Memory Snippets */}
      <View style={styles.section}>
        <Text style={[styles.sectionLabel, { color: colors.mutedForeground }]}>
          MEMORY SNIPPETS
        </Text>
        {memories.slice(0, 2).map((mem) => (
          <Pressable
            key={mem.id}
            style={[styles.memoryCard, { backgroundColor: colors.card, borderColor: colors.border }]}
            onPress={() => router.push("/(tabs)/memory")}
          >
            <Feather name="circle" size={6} color={colors.mutedForeground} />
            <Text style={[styles.memoryText, { color: colors.foreground }]}>{mem.text}</Text>
            <Feather name="chevron-right" size={14} color={colors.mutedForeground} />
          </Pressable>
        ))}
      </View>

      {/* Quick Actions */}
      <View style={styles.section}>
        <Text style={[styles.sectionLabel, { color: colors.mutedForeground }]}>
          QUICK ACTIONS
        </Text>
        <View style={styles.quickRow}>
          {QUICK_ACTIONS.map((action) => (
            <Pressable
              key={action.label}
              style={({ pressed }) => [
                styles.quickBtn,
                { backgroundColor: colors.card, borderColor: colors.border },
                pressed && { opacity: 0.6 },
              ]}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                router.push("/(tabs)/chat");
              }}
            >
              <Feather name={action.icon} size={20} color={colors.foreground} />
              <Text style={[styles.quickLabel, { color: colors.mutedForeground }]}>
                {action.label.toUpperCase()}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { paddingHorizontal: 20 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 4,
  },
  logo: {
    fontSize: 28,
    fontFamily: "Inter_700Bold",
    letterSpacing: 8,
  },
  onlineRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  onlineDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#00ff88",
  },
  onlineText: {
    fontSize: 10,
    fontFamily: "Inter_500Medium",
    letterSpacing: 2,
  },
  greeting: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    letterSpacing: 1,
    marginBottom: 28,
  },
  section: { marginBottom: 28 },
  sectionLabel: {
    fontSize: 10,
    fontFamily: "Inter_500Medium",
    letterSpacing: 3,
    marginBottom: 10,
  },
  sectionHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 10,
  },
  activeCard: {
    borderWidth: 1,
    borderRadius: 4,
    padding: 14,
    gap: 6,
  },
  activeHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  activeTitle: {
    fontSize: 11,
    fontFamily: "Inter_600SemiBold",
    letterSpacing: 2,
    flex: 1,
  },
  liveBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    borderWidth: 1,
    borderColor: "#00ff88",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 2,
  },
  liveDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: "#00ff88",
  },
  liveText: {
    fontSize: 8,
    fontFamily: "Inter_700Bold",
    letterSpacing: 2,
    color: "#00ff88",
  },
  activeSession: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    letterSpacing: 0.5,
  },
  taskCard: {
    borderWidth: 1,
    borderRadius: 4,
    padding: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 8,
  },
  taskNumber: {
    fontSize: 18,
    fontFamily: "Inter_700Bold",
    letterSpacing: 1,
    width: 28,
  },
  taskInfo: { flex: 1, gap: 4 },
  taskTitle: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    letterSpacing: 0.3,
  },
  statusRow: { flexDirection: "row", alignItems: "center", gap: 5 },
  statusDot: { width: 5, height: 5, borderRadius: 2.5 },
  statusLabel: {
    fontSize: 10,
    fontFamily: "Inter_400Regular",
    letterSpacing: 1,
  },
  memoryCard: {
    borderWidth: 1,
    borderRadius: 4,
    padding: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 8,
  },
  memoryText: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    flex: 1,
    letterSpacing: 0.2,
  },
  quickRow: {
    flexDirection: "row",
    gap: 8,
  },
  quickBtn: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 4,
    padding: 12,
    alignItems: "center",
    gap: 6,
  },
  quickLabel: {
    fontSize: 8,
    fontFamily: "Inter_500Medium",
    letterSpacing: 1,
  },
});
