import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import React from "react";
import {
  Alert,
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

const MENU_ITEMS = [
  { icon: "database" as const, label: "Memory", sub: "Manage what Champa remembers" },
  { icon: "clock" as const, label: "History", sub: "All past conversations" },
  { icon: "link" as const, label: "Connected Accounts", sub: "Google, GitHub, LinkedIn" },
  { icon: "mic" as const, label: "Voice Settings", sub: "Language, speed, wake word" },
  { icon: "star" as const, label: "Subscription", sub: "Premium — Active" },
  { icon: "shield" as const, label: "Privacy", sub: "Data controls & permissions" },
  { icon: "sliders" as const, label: "Appearance", sub: "Dark mode, font size" },
  { icon: "info" as const, label: "About Champa", sub: "Version 1.0 — Build 2026" },
];

const MODES = [
  { key: "assistant", label: "ASSISTANT", icon: "cpu" as const },
  { key: "creator", label: "CREATOR", icon: "image" as const },
  { key: "research", label: "RESEARCH", icon: "book-open" as const },
  { key: "coding", label: "CODING", icon: "code" as const },
  { key: "browser", label: "BROWSER", icon: "globe" as const },
  { key: "study", label: "STUDY", icon: "edit-2" as const },
];

export default function AccountScreen() {
  const insets = useSafeAreaInsets();
  const colors = useColors();
  const { memories, tasks, clearChat } = useApp();
  const [activeMode, setActiveMode] = React.useState("assistant");
  const isWeb = Platform.OS === "web";
  const topPad = isWeb ? 67 : insets.top;
  const bottomPad = isWeb ? 34 : insets.bottom;

  const completedTasks = tasks.filter((t) => t.status === "completed").length;
  const usagePercent = Math.min(Math.round((completedTasks / 10) * 100), 100);

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.background }]}
      contentContainerStyle={[
        styles.content,
        { paddingTop: topPad + 12, paddingBottom: bottomPad + 80 },
      ]}
      showsVerticalScrollIndicator={false}
    >
      {/* Header */}
      <Text style={[styles.logo, { color: colors.foreground }]}>ACCOUNT</Text>

      {/* Profile Card */}
      <View style={[styles.profileCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <View style={[styles.avatar, { borderColor: colors.border }]}>
          <Text style={[styles.avatarText, { color: colors.foreground }]}>A</Text>
        </View>
        <View style={styles.profileInfo}>
          <Text style={[styles.profileName, { color: colors.foreground }]}>Abhishek</Text>
          <Text style={[styles.profileBadge, { color: "#00ff88" }]}>Premium User</Text>
        </View>
        <Feather name="chevron-right" size={16} color={colors.mutedForeground} />
      </View>

      {/* Usage */}
      <View style={[styles.usageCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <View style={styles.usageHeader}>
          <Text style={[styles.usageLabel, { color: colors.mutedForeground }]}>USAGE THIS MONTH</Text>
          <Text style={[styles.usageReset, { color: colors.mutedForeground }]}>Resets on 1st June</Text>
        </View>
        <Text style={[styles.usagePercent, { color: colors.foreground }]}>
          {usagePercent > 0 ? `${usagePercent}%` : "0%"}
        </Text>
        <View style={[styles.progressBar, { backgroundColor: colors.secondary }]}>
          <View
            style={[styles.progressFill, { width: `${usagePercent}%` as any, backgroundColor: colors.primary }]}
          />
        </View>
        <View style={styles.usageStats}>
          <View style={styles.usageStat}>
            <Text style={[styles.usageStatNum, { color: colors.foreground }]}>{tasks.length}</Text>
            <Text style={[styles.usageStatLabel, { color: colors.mutedForeground }]}>Tasks</Text>
          </View>
          <View style={styles.usageStat}>
            <Text style={[styles.usageStatNum, { color: colors.foreground }]}>{memories.length}</Text>
            <Text style={[styles.usageStatLabel, { color: colors.mutedForeground }]}>Memories</Text>
          </View>
          <View style={styles.usageStat}>
            <Text style={[styles.usageStatNum, { color: colors.foreground }]}>{completedTasks}</Text>
            <Text style={[styles.usageStatLabel, { color: colors.mutedForeground }]}>Done</Text>
          </View>
        </View>
      </View>

      {/* Mode Selector */}
      <View style={styles.section}>
        <Text style={[styles.sectionLabel, { color: colors.mutedForeground }]}>ACTIVE MODE</Text>
        <View style={styles.modesGrid}>
          {MODES.map((mode) => {
            const isActive = activeMode === mode.key;
            return (
              <Pressable
                key={mode.key}
                style={({ pressed }) => [
                  styles.modeChip,
                  {
                    backgroundColor: isActive ? colors.primary : colors.card,
                    borderColor: isActive ? colors.primary : colors.border,
                  },
                  pressed && { opacity: 0.7 },
                ]}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  setActiveMode(mode.key);
                }}
              >
                <Feather
                  name={mode.icon}
                  size={14}
                  color={isActive ? colors.primaryForeground : colors.mutedForeground}
                />
                <Text
                  style={[
                    styles.modeLabel,
                    { color: isActive ? colors.primaryForeground : colors.mutedForeground },
                  ]}
                >
                  {mode.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* Menu */}
      <View style={[styles.menuCard, { borderColor: colors.border }]}>
        {MENU_ITEMS.map((item, idx) => (
          <Pressable
            key={item.label}
            style={({ pressed }) => [
              styles.menuItem,
              {
                borderBottomColor: colors.border,
                borderBottomWidth: idx < MENU_ITEMS.length - 1 ? 1 : 0,
              },
              pressed && { backgroundColor: colors.card },
            ]}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            }}
          >
            <View style={[styles.menuIcon, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <Feather name={item.icon} size={14} color={colors.foreground} />
            </View>
            <View style={styles.menuText}>
              <Text style={[styles.menuLabel, { color: colors.foreground }]}>{item.label}</Text>
              <Text style={[styles.menuSub, { color: colors.mutedForeground }]}>{item.sub}</Text>
            </View>
            <Feather name="chevron-right" size={14} color={colors.mutedForeground} />
          </Pressable>
        ))}
      </View>

      {/* Danger Zone */}
      <View style={styles.dangerSection}>
        <Pressable
          style={({ pressed }) => [
            styles.dangerBtn,
            { borderColor: "#ff4444" },
            pressed && { opacity: 0.7 },
          ]}
          onPress={() => {
            Alert.alert("Clear History", "Sab conversations delete ho jaayenge.", [
              { text: "Cancel", style: "cancel" },
              {
                text: "Clear",
                style: "destructive",
                onPress: () => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
                  clearChat();
                },
              },
            ]);
          }}
        >
          <Feather name="trash-2" size={14} color="#ff4444" />
          <Text style={styles.dangerText}>CLEAR ALL HISTORY</Text>
        </Pressable>
      </View>

      {/* Footer */}
      <Text style={[styles.footer, { color: colors.mutedForeground }]}>
        CHAMPA AI — BOL DO, CHAMPA KAR DEGA.
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { paddingHorizontal: 20 },
  logo: { fontSize: 22, fontFamily: "Inter_700Bold", letterSpacing: 6, marginBottom: 20 },
  profileCard: {
    borderWidth: 1,
    borderRadius: 4,
    padding: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    marginBottom: 14,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { fontSize: 18, fontFamily: "Inter_700Bold" },
  profileInfo: { flex: 1 },
  profileName: { fontSize: 16, fontFamily: "Inter_600SemiBold" },
  profileBadge: { fontSize: 11, fontFamily: "Inter_400Regular", letterSpacing: 1, marginTop: 2 },
  usageCard: {
    borderWidth: 1,
    borderRadius: 4,
    padding: 16,
    gap: 10,
    marginBottom: 24,
  },
  usageHeader: { flexDirection: "row", justifyContent: "space-between" },
  usageLabel: { fontSize: 9, fontFamily: "Inter_500Medium", letterSpacing: 2 },
  usageReset: { fontSize: 9, fontFamily: "Inter_400Regular" },
  usagePercent: { fontSize: 32, fontFamily: "Inter_700Bold", letterSpacing: 2 },
  progressBar: { height: 3, borderRadius: 2, overflow: "hidden" },
  progressFill: { height: 3, borderRadius: 2 },
  usageStats: { flexDirection: "row", gap: 20, marginTop: 4 },
  usageStat: { alignItems: "center", gap: 2 },
  usageStatNum: { fontSize: 18, fontFamily: "Inter_700Bold" },
  usageStatLabel: { fontSize: 9, fontFamily: "Inter_400Regular", letterSpacing: 1 },
  section: { marginBottom: 24 },
  sectionLabel: { fontSize: 10, fontFamily: "Inter_500Medium", letterSpacing: 3, marginBottom: 10 },
  modesGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  modeChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderWidth: 1,
    borderRadius: 4,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  modeLabel: { fontSize: 10, fontFamily: "Inter_600SemiBold", letterSpacing: 1 },
  menuCard: { borderWidth: 1, borderRadius: 4, marginBottom: 20, overflow: "hidden" },
  menuItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 14,
  },
  menuIcon: {
    width: 32,
    height: 32,
    borderRadius: 4,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  menuText: { flex: 1 },
  menuLabel: { fontSize: 13, fontFamily: "Inter_500Medium" },
  menuSub: { fontSize: 11, fontFamily: "Inter_400Regular", marginTop: 1 },
  dangerSection: { marginBottom: 24 },
  dangerBtn: {
    borderWidth: 1,
    borderRadius: 4,
    padding: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  dangerText: { fontSize: 11, fontFamily: "Inter_600SemiBold", color: "#ff4444", letterSpacing: 2 },
  footer: { fontSize: 10, fontFamily: "Inter_400Regular", letterSpacing: 2, textAlign: "center", paddingBottom: 8 },
});
