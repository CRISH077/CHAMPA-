import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import React, { useRef, useState } from "react";
import {
  Alert,
  Animated,
  FlatList,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useApp, Task, TaskStatus } from "@/context/AppContext";
import { useColors } from "@/hooks/useColors";

const AGENTS = ["Browser Agent", "Research Agent", "Image Agent", "Code Agent", "AI Agent"];

function TaskCard({ task, onStatusChange, onDelete }: {
  task: Task;
  onStatusChange: (id: string, status: TaskStatus) => void;
  onDelete: (id: string) => void;
}) {
  const colors = useColors();
  const scale = useRef(new Animated.Value(1)).current;

  const statusColor =
    task.status === "in_progress"
      ? "#00ff88"
      : task.status === "paused"
      ? "#ffaa00"
      : task.status === "waiting_captcha"
      ? "#ff4488"
      : task.status === "completed"
      ? "#00ff88"
      : "#666666";

  const statusLabel =
    task.status === "in_progress"
      ? "In Progress"
      : task.status === "paused"
      ? "Paused"
      : task.status === "waiting_captcha"
      ? "Waiting for CAPTCHA"
      : task.status === "completed"
      ? "Completed"
      : "Failed";

  const handlePress = () => {
    Animated.sequence([
      Animated.timing(scale, { toValue: 0.97, duration: 80, useNativeDriver: true }),
      Animated.timing(scale, { toValue: 1, duration: 80, useNativeDriver: true }),
    ]).start();

    const nextMap: Partial<Record<TaskStatus, TaskStatus>> = {
      in_progress: "paused",
      paused: "in_progress",
      waiting_captcha: "in_progress",
    };
    const next = nextMap[task.status];
    if (next) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      onStatusChange(task.id, next);
    }
  };

  return (
    <Animated.View style={{ transform: [{ scale }] }}>
      <Pressable
        style={[styles.taskCard, { backgroundColor: colors.card, borderColor: colors.border }]}
        onPress={handlePress}
        onLongPress={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
          onDelete(task.id);
        }}
      >
        <View style={styles.taskTop}>
          <View style={[styles.statusBadge, { borderColor: statusColor }]}>
            <View style={[styles.statusDot, { backgroundColor: statusColor }]} />
            <Text style={[styles.statusText, { color: statusColor }]}>{statusLabel.toUpperCase()}</Text>
          </View>
          <Text style={[styles.agentBadge, { color: colors.mutedForeground }]}>
            {task.agent.toUpperCase()}
          </Text>
        </View>

        <Text style={[styles.taskTitle, { color: colors.foreground }]}>{task.title}</Text>

        {task.status === "waiting_captcha" && (
          <View style={[styles.captchaAlert, { borderColor: "#ff4488" }]}>
            <Feather name="alert-triangle" size={12} color="#ff4488" />
            <Text style={styles.captchaText}>CAPTCHA solution required</Text>
          </View>
        )}

        <View style={styles.taskBottom}>
          <Text style={[styles.timeText, { color: colors.mutedForeground }]}>
            {Math.round((Date.now() - task.createdAt) / 60000)}m ago
          </Text>
          {task.status !== "completed" && task.status !== "failed" && (
            <Pressable
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                onStatusChange(task.id, "completed");
              }}
              style={[styles.completeBtn, { borderColor: colors.border }]}
            >
              <Feather name="check" size={12} color={colors.mutedForeground} />
              <Text style={[styles.completeBtnText, { color: colors.mutedForeground }]}>
                DONE
              </Text>
            </Pressable>
          )}
        </View>
      </Pressable>
    </Animated.View>
  );
}

const AGENT_ICONS: Record<string, "globe" | "book-open" | "image" | "code" | "cpu"> = {
  "Browser Agent": "globe",
  "Research Agent": "book-open",
  "Image Agent": "image",
  "Code Agent": "code",
  "AI Agent": "cpu",
};

export default function TasksScreen() {
  const insets = useSafeAreaInsets();
  const colors = useColors();
  const { tasks, addTask, updateTaskStatus, removeTask } = useApp();
  const [newTaskText, setNewTaskText] = useState("");
  const [selectedAgent, setSelectedAgent] = useState("AI Agent");
  const isWeb = Platform.OS === "web";
  const topPad = isWeb ? 67 : insets.top;

  const active = tasks.filter((t) => t.status !== "completed" && t.status !== "failed");
  const done = tasks.filter((t) => t.status === "completed" || t.status === "failed");

  const handleAdd = () => {
    if (!newTaskText.trim()) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    addTask({ title: newTaskText.trim(), status: "in_progress", agent: selectedAgent });
    setNewTaskText("");
  };

  const handleDelete = (id: string) => {
    Alert.alert("Remove Task", "Is task ko remove karein?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Remove",
        style: "destructive",
        onPress: () => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
          removeTask(id);
        },
      },
    ]);
  };

  const sections = [
    ...(active.length > 0 ? [{ type: "header" as const, label: "RUNNING AGENTS", count: active.length }] : []),
    ...active.map((t) => ({ type: "task" as const, task: t })),
    ...(done.length > 0 ? [{ type: "header" as const, label: "COMPLETED", count: done.length }] : []),
    ...done.map((t) => ({ type: "task" as const, task: t })),
  ];

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topPad + 12, borderBottomColor: colors.border }]}>
        <Text style={[styles.logo, { color: colors.foreground }]}>AGENTS</Text>
        <Text style={[styles.countBadge, { color: colors.mutedForeground }]}>
          {active.length} active
        </Text>
      </View>

      {/* Agent selector */}
      <View style={[styles.agentSelector, { borderBottomColor: colors.border }]}>
        {AGENTS.map((agent) => (
          <Pressable
            key={agent}
            onPress={() => setSelectedAgent(agent)}
            style={[
              styles.agentChip,
              {
                backgroundColor: selectedAgent === agent ? colors.primary : colors.card,
                borderColor: colors.border,
              },
            ]}
          >
            <Feather
              name={AGENT_ICONS[agent] ?? "cpu"}
              size={11}
              color={selectedAgent === agent ? colors.primaryForeground : colors.mutedForeground}
            />
          </Pressable>
        ))}
      </View>

      <FlatList
        data={sections}
        keyExtractor={(item, idx) =>
          item.type === "header" ? `header-${idx}` : item.task.id
        }
        renderItem={({ item }) => {
          if (item.type === "header") {
            return (
              <View style={styles.sectionHeader}>
                <Text style={[styles.sectionLabel, { color: colors.mutedForeground }]}>
                  {item.label}
                </Text>
                <Text style={[styles.sectionCount, { color: colors.mutedForeground }]}>
                  {item.count}
                </Text>
              </View>
            );
          }
          return (
            <TaskCard
              task={item.task}
              onStatusChange={updateTaskStatus}
              onDelete={handleDelete}
            />
          );
        }}
        contentContainerStyle={[
          styles.listContent,
          { paddingBottom: isWeb ? 34 + 100 : insets.bottom + 80 },
        ]}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Feather name="cpu" size={32} color={colors.mutedForeground} />
            <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>
              No tasks running
            </Text>
          </View>
        }
      />

      {/* Add Task Input */}
      <View
        style={[
          styles.addContainer,
          {
            borderTopColor: colors.border,
            backgroundColor: colors.background,
            paddingBottom: isWeb ? 34 + 60 : insets.bottom + 60,
          },
        ]}
      >
        <TextInput
          style={[styles.addInput, { backgroundColor: colors.card, color: colors.foreground, borderColor: colors.border }]}
          value={newTaskText}
          onChangeText={setNewTaskText}
          placeholder="New task..."
          placeholderTextColor={colors.mutedForeground}
          returnKeyType="done"
          onSubmitEditing={handleAdd}
        />
        <Pressable
          style={({ pressed }) => [
            styles.addBtn,
            { backgroundColor: newTaskText.trim() ? colors.primary : colors.muted },
            pressed && { opacity: 0.7 },
          ]}
          onPress={handleAdd}
          disabled={!newTaskText.trim()}
        >
          <Feather name="plus" size={18} color={newTaskText.trim() ? colors.primaryForeground : colors.mutedForeground} />
        </Pressable>
      </View>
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
  countBadge: { fontSize: 11, fontFamily: "Inter_400Regular", letterSpacing: 1 },
  agentSelector: {
    flexDirection: "row",
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  agentChip: {
    width: 36,
    height: 28,
    borderRadius: 4,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  listContent: { paddingHorizontal: 16, paddingTop: 8 },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 12,
  },
  sectionLabel: { fontSize: 10, fontFamily: "Inter_500Medium", letterSpacing: 3 },
  sectionCount: { fontSize: 10, fontFamily: "Inter_400Regular" },
  taskCard: {
    borderWidth: 1,
    borderRadius: 4,
    padding: 14,
    marginBottom: 10,
    gap: 8,
  },
  taskTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  statusBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    borderWidth: 1,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 2,
  },
  statusDot: { width: 4, height: 4, borderRadius: 2 },
  statusText: { fontSize: 8, fontFamily: "Inter_700Bold", letterSpacing: 1.5 },
  agentBadge: { fontSize: 9, fontFamily: "Inter_400Regular", letterSpacing: 1.5 },
  taskTitle: { fontSize: 14, fontFamily: "Inter_500Medium", lineHeight: 20 },
  captchaAlert: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderWidth: 1,
    borderRadius: 3,
    padding: 8,
  },
  captchaText: { fontSize: 11, fontFamily: "Inter_400Regular", color: "#ff4488", flex: 1 },
  taskBottom: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 4,
  },
  timeText: { fontSize: 10, fontFamily: "Inter_400Regular" },
  completeBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    borderWidth: 1,
    borderRadius: 3,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  completeBtnText: { fontSize: 9, fontFamily: "Inter_500Medium", letterSpacing: 1 },
  emptyState: { alignItems: "center", justifyContent: "center", gap: 12, paddingTop: 80 },
  emptyText: { fontSize: 13, fontFamily: "Inter_400Regular", letterSpacing: 1 },
  addContainer: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 16,
    paddingTop: 12,
    borderTopWidth: 1,
  },
  addInput: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 4,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 14,
    fontFamily: "Inter_400Regular",
  },
  addBtn: {
    width: 42,
    height: 42,
    borderRadius: 4,
    alignItems: "center",
    justifyContent: "center",
  },
});
