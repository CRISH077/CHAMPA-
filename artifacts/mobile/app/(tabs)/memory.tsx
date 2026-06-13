import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import React, { useState } from "react";
import {
  Alert,
  FlatList,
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

const MEMORY_CATEGORIES = [
  { label: "Interests", icon: "heart" as const },
  { label: "Goals", icon: "target" as const },
  { label: "Projects", icon: "layers" as const },
  { label: "Habits", icon: "activity" as const },
];

export default function MemoryScreen() {
  const insets = useSafeAreaInsets();
  const colors = useColors();
  const { memories, addMemory, removeMemory } = useApp();
  const [newText, setNewText] = useState("");
  const [activeCategory, setActiveCategory] = useState("Interests");
  const isWeb = Platform.OS === "web";
  const topPad = isWeb ? 67 : insets.top;
  const bottomPad = isWeb ? 34 : insets.bottom;

  const handleAdd = () => {
    if (!newText.trim()) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    addMemory(newText.trim());
    setNewText("");
  };

  const handleDelete = (id: string) => {
    Alert.alert("Forget this?", "Champa isko bhool jaayega.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Forget",
        style: "destructive",
        onPress: () => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
          removeMemory(id);
        },
      },
    ]);
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View
        style={[
          styles.header,
          { paddingTop: topPad + 12, borderBottomColor: colors.border },
        ]}
      >
        <Text style={[styles.logo, { color: colors.foreground }]}>MEMORY</Text>
        <View style={[styles.countBadge, { borderColor: colors.border }]}>
          <Text style={[styles.countText, { color: colors.mutedForeground }]}>
            {memories.length} stored
          </Text>
        </View>
      </View>

      {/* Category Filter */}
      <View style={[styles.categories, { borderBottomColor: colors.border }]}>
        {MEMORY_CATEGORIES.map((cat) => {
          const isActive = activeCategory === cat.label;
          return (
            <Pressable
              key={cat.label}
              onPress={() => setActiveCategory(cat.label)}
              style={[
                styles.catChip,
                {
                  backgroundColor: isActive ? colors.primary : colors.card,
                  borderColor: colors.border,
                },
              ]}
            >
              <Feather
                name={cat.icon}
                size={11}
                color={isActive ? colors.primaryForeground : colors.mutedForeground}
              />
              <Text
                style={[
                  styles.catLabel,
                  { color: isActive ? colors.primaryForeground : colors.mutedForeground },
                ]}
              >
                {cat.label.toUpperCase()}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* Memory list */}
      <FlatList
        data={memories}
        keyExtractor={(m) => m.id}
        contentContainerStyle={[
          styles.listContent,
          { paddingBottom: bottomPad + 120 },
        ]}
        showsVerticalScrollIndicator={false}
        renderItem={({ item, index }) => (
          <View
            style={[
              styles.memoryCard,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <View style={styles.memoryIndex}>
              <Text style={[styles.indexNum, { color: colors.mutedForeground }]}>
                {String(index + 1).padStart(2, "0")}
              </Text>
            </View>
            <Text style={[styles.memoryText, { color: colors.foreground }]}>{item.text}</Text>
            <Pressable
              onPress={() => handleDelete(item.id)}
              style={({ pressed }) => [styles.deleteBtn, pressed && { opacity: 0.5 }]}
            >
              <Feather name="x" size={14} color={colors.mutedForeground} />
            </Pressable>
          </View>
        )}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Feather name="database" size={32} color={colors.mutedForeground} />
            <Text style={[styles.emptyTitle, { color: colors.foreground }]}>No memories yet</Text>
            <Text style={[styles.emptySubtitle, { color: colors.mutedForeground }]}>
              Champa abhi kuch nahi jaanta tumhare baare mein.
            </Text>
          </View>
        }
        ListHeaderComponent={
          memories.length > 0 ? (
            <View style={styles.statsRow}>
              <View style={[styles.statCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <Text style={[styles.statNum, { color: colors.foreground }]}>{memories.length}</Text>
                <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>TOTAL</Text>
              </View>
              <View style={[styles.statCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <Text style={[styles.statNum, { color: "#00ff88" }]}>ACTIVE</Text>
                <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>STATUS</Text>
              </View>
              <View style={[styles.statCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <Text style={[styles.statNum, { color: colors.foreground }]}>v2</Text>
                <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>MODEL</Text>
              </View>
            </View>
          ) : null
        }
      />

      {/* Add Memory */}
      <View
        style={[
          styles.addContainer,
          {
            borderTopColor: colors.border,
            backgroundColor: colors.background,
            paddingBottom: bottomPad + 60,
          },
        ]}
      >
        <TextInput
          style={[
            styles.addInput,
            { backgroundColor: colors.card, color: colors.foreground, borderColor: colors.border },
          ]}
          value={newText}
          onChangeText={setNewText}
          placeholder="Champa ko kuch yaad karao..."
          placeholderTextColor={colors.mutedForeground}
          returnKeyType="done"
          onSubmitEditing={handleAdd}
          maxLength={200}
        />
        <Pressable
          style={({ pressed }) => [
            styles.addBtn,
            { backgroundColor: newText.trim() ? colors.primary : colors.muted },
            pressed && { opacity: 0.7 },
          ]}
          onPress={handleAdd}
          disabled={!newText.trim()}
        >
          <Feather
            name="plus"
            size={18}
            color={newText.trim() ? colors.primaryForeground : colors.mutedForeground}
          />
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
  countBadge: { borderWidth: 1, borderRadius: 3, paddingHorizontal: 8, paddingVertical: 3 },
  countText: { fontSize: 10, fontFamily: "Inter_400Regular", letterSpacing: 1 },
  categories: {
    flexDirection: "row",
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  catChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    borderWidth: 1,
    borderRadius: 3,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  catLabel: { fontSize: 9, fontFamily: "Inter_500Medium", letterSpacing: 1 },
  listContent: { paddingHorizontal: 16, paddingTop: 12 },
  statsRow: { flexDirection: "row", gap: 8, marginBottom: 16 },
  statCard: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 4,
    padding: 12,
    alignItems: "center",
    gap: 4,
  },
  statNum: { fontSize: 18, fontFamily: "Inter_700Bold", letterSpacing: 1 },
  statLabel: { fontSize: 9, fontFamily: "Inter_400Regular", letterSpacing: 2 },
  memoryCard: {
    borderWidth: 1,
    borderRadius: 4,
    padding: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 8,
  },
  memoryIndex: { width: 24 },
  indexNum: { fontSize: 14, fontFamily: "Inter_700Bold" },
  memoryText: { flex: 1, fontSize: 13, fontFamily: "Inter_400Regular", lineHeight: 18 },
  deleteBtn: { padding: 4 },
  emptyState: { alignItems: "center", gap: 10, paddingTop: 80 },
  emptyTitle: { fontSize: 16, fontFamily: "Inter_600SemiBold" },
  emptySubtitle: { fontSize: 13, fontFamily: "Inter_400Regular", textAlign: "center", paddingHorizontal: 40 },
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
