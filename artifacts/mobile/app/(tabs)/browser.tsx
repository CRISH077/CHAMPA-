import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import React, { useRef, useState } from "react";
import {
  ActivityIndicator,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useColors } from "@/hooks/useColors";
import { useBrowser } from "@/context/BrowserContext";

let WebView: React.ComponentType<{
  ref?: React.Ref<unknown>;
  source: { uri: string };
  onLoadStart?: () => void;
  onLoadEnd?: () => void;
  onNavigationStateChange?: (state: {
    title?: string;
    canGoBack?: boolean;
    url?: string;
  }) => void;
  style?: object;
  javaScriptEnabled?: boolean;
  allowsInlineMediaPlayback?: boolean;
  mediaPlaybackRequiresUserAction?: boolean;
}> | null = null;

if (Platform.OS !== "web") {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  WebView = require("react-native-webview").WebView;
}

const QUICK_SITES = [
  { label: "YouTube", url: "https://m.youtube.com", icon: "youtube" as const },
  { label: "Google", url: "https://www.google.com", icon: "search" as const },
  { label: "GitHub", url: "https://github.com", icon: "github" as const },
  { label: "Wiki", url: "https://www.wikipedia.org", icon: "book-open" as const },
  { label: "Reddit", url: "https://www.reddit.com", icon: "hash" as const },
];

const CONTROLS = [
  { label: "Vol 0%", js: `document.querySelectorAll('video,audio').forEach(e=>{e.muted=true;e.volume=0}); true;` },
  { label: "Vol 30%", js: `document.querySelectorAll('video,audio').forEach(e=>{e.muted=false;e.volume=0.3}); true;` },
  { label: "Vol 60%", js: `document.querySelectorAll('video,audio').forEach(e=>{e.muted=false;e.volume=0.6}); true;` },
  { label: "Vol 100%", js: `document.querySelectorAll('video,audio').forEach(e=>{e.muted=false;e.volume=1}); true;` },
  { label: "0.5x", js: `document.querySelectorAll('video,audio').forEach(e=>e.playbackRate=0.5); true;` },
  { label: "1x", js: `document.querySelectorAll('video,audio').forEach(e=>e.playbackRate=1); true;` },
  { label: "1.5x", js: `document.querySelectorAll('video,audio').forEach(e=>e.playbackRate=1.5); true;` },
  { label: "2x", js: `document.querySelectorAll('video,audio').forEach(e=>e.playbackRate=2); true;` },
  { label: "⏸ Pause", js: `document.querySelectorAll('video,audio').forEach(e=>e.pause()); true;` },
  { label: "▶ Play", js: `document.querySelectorAll('video,audio').forEach(e=>e.play()); true;` },
  { label: "Scroll ↑", js: `window.scrollTo({top:0,behavior:'smooth'}); true;` },
  { label: "Scroll ↓", js: `window.scrollTo({top:document.body.scrollHeight,behavior:'smooth'}); true;` },
];

export default function BrowserScreen() {
  const insets = useSafeAreaInsets();
  const colors = useColors();
  const {
    url,
    setUrl,
    webViewRef,
    injectJS,
    isLoading,
    setIsLoading,
    pageTitle,
    setPageTitle,
    canGoBack,
    setCanGoBack,
  } = useBrowser();
  const [addressInput, setAddressInput] = useState(url);
  const [showControls, setShowControls] = useState(false);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const isWeb = Platform.OS === "web";
  const topPad = isWeb ? 67 : insets.top;
  const bottomPad = isWeb ? 34 : insets.bottom;

  const navigate = (target: string) => {
    let resolved = target.trim();
    if (!resolved.startsWith("http")) {
      if (resolved.includes(".") && !resolved.includes(" ")) {
        resolved = "https://" + resolved;
      } else {
        resolved = `https://www.google.com/search?q=${encodeURIComponent(resolved)}`;
      }
    }
    setAddressInput(resolved);
    setUrl(resolved);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  const openExternal = () => {
    Linking.openURL(url).catch(() => {});
  };

  // For web: inject JS via postMessage into iframe
  const webInjectJS = (js: string) => {
    if (iframeRef.current?.contentWindow) {
      try {
        iframeRef.current.contentWindow.eval(js);
      } catch {
        // cross-origin restriction — show message
      }
    }
    injectJS(js);
  };

  const renderWebBrowser = () => (
    <View style={styles.webBrowserContainer}>
      {/* On web, most sites block iframes. Show native-style message + open option */}
      <View style={[styles.webNotice, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <Feather name="smartphone" size={24} color={colors.mutedForeground} />
        <Text style={[styles.webNoticeTitle, { color: colors.foreground }]}>
          Mobile App pe poora kaam karta hai
        </Text>
        <Text style={[styles.webNoticeText, { color: colors.mutedForeground }]}>
          Web browser mein sites iframe block karti hain. Expo Go app se QR scan karo — wahan YouTube, volume, speed sab control hoga.
        </Text>
        <Pressable
          style={({ pressed }) => [
            styles.openExternalBtn,
            { backgroundColor: colors.primary },
            pressed && { opacity: 0.7 },
          ]}
          onPress={openExternal}
        >
          <Feather name="external-link" size={14} color={colors.primaryForeground} />
          <Text style={[styles.openExternalText, { color: colors.primaryForeground }]}>
            {url.length > 40 ? url.slice(0, 40) + "..." : url} — Kholo
          </Text>
        </Pressable>

        <View style={[styles.qrHint, { borderColor: colors.border }]}>
          <Feather name="info" size={12} color={colors.mutedForeground} />
          <Text style={[styles.qrHintText, { color: colors.mutedForeground }]}>
            Expo Go → QR scan → Browser tab → YouTube kholo → Chat mein "volume 30%" bolo
          </Text>
        </View>
      </View>

      {/* URL preview still works */}
      <View style={[styles.urlPreviewCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <Text style={[styles.urlPreviewLabel, { color: colors.mutedForeground }]}>CHAMPA WILL OPEN</Text>
        <Text style={[styles.urlPreviewUrl, { color: colors.foreground }]} numberOfLines={2}>
          {url}
        </Text>
        {showControls && (
          <View style={styles.controlsPreview}>
            <Text style={[styles.controlsPreviewLabel, { color: colors.mutedForeground }]}>
              YE CONTROLS AVAILABLE HONGE:
            </Text>
            <Text style={[styles.controlsPreviewText, { color: colors.foreground }]}>
              Volume 0–100% • Speed 0.5x–2x • Pause/Play • Scroll • Back/Forward
            </Text>
          </View>
        )}
      </View>
    </View>
  );

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View
        style={[
          styles.header,
          {
            paddingTop: topPad + 8,
            backgroundColor: colors.background,
            borderBottomColor: colors.border,
          },
        ]}
      >
        <View style={[styles.addressBar, { backgroundColor: colors.card, borderColor: colors.border }]}>
          {isLoading ? (
            <ActivityIndicator size="small" color={colors.mutedForeground} />
          ) : (
            <Feather name="globe" size={12} color="#00ff88" />
          )}
          <TextInput
            style={[styles.addressInput, { color: colors.foreground }]}
            value={addressInput}
            onChangeText={setAddressInput}
            onSubmitEditing={() => navigate(addressInput)}
            returnKeyType="go"
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
            placeholderTextColor={colors.mutedForeground}
            placeholder="URL ya search karo..."
            selectTextOnFocus
          />
          {addressInput.length > 0 && (
            <Pressable onPress={() => setAddressInput("")}>
              <Feather name="x" size={12} color={colors.mutedForeground} />
            </Pressable>
          )}
        </View>

        <View style={styles.navBtns}>
          {!isWeb && (
            <Pressable
              style={({ pressed }) => [
                styles.navBtn,
                { borderColor: colors.border },
                pressed && { opacity: 0.5 },
              ]}
              onPress={() => {
                if (webViewRef.current) {
                  (webViewRef.current as unknown as { goBack: () => void }).goBack();
                }
              }}
              disabled={!canGoBack}
            >
              <Feather name="chevron-left" size={16} color={canGoBack ? colors.foreground : colors.mutedForeground} />
            </Pressable>
          )}
          <Pressable
            style={({ pressed }) => [styles.navBtn, { borderColor: colors.border }, pressed && { opacity: 0.5 }]}
            onPress={() => navigate(url)}
          >
            <Feather name="refresh-cw" size={14} color={colors.foreground} />
          </Pressable>
          <Pressable
            style={({ pressed }) => [
              styles.navBtn,
              {
                borderColor: showControls ? "#00ff88" : colors.border,
                backgroundColor: showControls ? "#00ff8820" : "transparent",
              },
              pressed && { opacity: 0.5 },
            ]}
            onPress={() => setShowControls((p) => !p)}
          >
            <Feather name="sliders" size={14} color={showControls ? "#00ff88" : colors.foreground} />
          </Pressable>
          <Pressable
            style={({ pressed }) => [styles.navBtn, { borderColor: colors.border }, pressed && { opacity: 0.5 }]}
            onPress={openExternal}
          >
            <Feather name="external-link" size={14} color={colors.foreground} />
          </Pressable>
        </View>
      </View>

      {/* Page title + CHAMPA ACTIVE badge */}
      <View style={[styles.titleBar, { borderBottomColor: colors.border }]}>
        <Text style={[styles.pageTitle, { color: colors.mutedForeground }]} numberOfLines={1}>
          {pageTitle || url}
        </Text>
        <View style={[styles.liveIndicator, { borderColor: "#00ff88" }]}>
          <View style={styles.liveDot} />
          <Text style={styles.liveText}>CHAMPA ACTIVE</Text>
        </View>
      </View>

      {/* Quick sites */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={[styles.quickBar, { borderBottomColor: colors.border }]}
        contentContainerStyle={styles.quickBarContent}
      >
        {QUICK_SITES.map((site) => {
          const isActive = url.includes(site.url.replace("https://", "").replace("www.", "").replace("m.", ""));
          return (
            <Pressable
              key={site.label}
              style={({ pressed }) => [
                styles.quickSiteBtn,
                {
                  borderColor: isActive ? "#00ff88" : colors.border,
                  backgroundColor: isActive ? "#00ff8815" : "transparent",
                },
                pressed && { opacity: 0.6 },
              ]}
              onPress={() => {
                setAddressInput(site.url);
                navigate(site.url);
              }}
            >
              <Feather name={site.icon} size={12} color={isActive ? "#00ff88" : colors.mutedForeground} />
              <Text style={[styles.quickSiteLabel, { color: isActive ? "#00ff88" : colors.mutedForeground }]}>
                {site.label.toUpperCase()}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {/* Controls panel */}
      {showControls && (
        <View style={[styles.controlsBar, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
          <Text style={[styles.controlsLabel, { color: colors.mutedForeground }]}>
            BROWSER CONTROLS — {isWeb ? "Mobile pe kaam karega" : "Tap karo apply karne ke liye"}
          </Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View style={styles.controlsRow}>
              {CONTROLS.map((ctrl) => (
                <Pressable
                  key={ctrl.label}
                  style={({ pressed }) => [
                    styles.controlChip,
                    {
                      borderColor: colors.border,
                      backgroundColor: pressed ? colors.primary : colors.background,
                    },
                  ]}
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                    webInjectJS(ctrl.js);
                  }}
                >
                  <Text style={[styles.controlChipText, { color: colors.foreground }]}>
                    {ctrl.label}
                  </Text>
                </Pressable>
              ))}
            </View>
          </ScrollView>
        </View>
      )}

      {/* Main content */}
      <View style={styles.webContainer}>
        {Platform.OS !== "web" && WebView ? (
          <WebView
            ref={webViewRef as React.Ref<unknown>}
            source={{ uri: url }}
            style={styles.webView}
            javaScriptEnabled
            allowsInlineMediaPlayback
            mediaPlaybackRequiresUserAction={false}
            onLoadStart={() => setIsLoading(true)}
            onLoadEnd={() => setIsLoading(false)}
            onNavigationStateChange={(state) => {
              if (state.title) setPageTitle(state.title);
              if (state.url) setAddressInput(state.url);
              if (state.canGoBack !== undefined) setCanGoBack(state.canGoBack);
            }}
          />
        ) : (
          renderWebBrowser()
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    paddingHorizontal: 12,
    paddingBottom: 10,
    borderBottomWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  addressBar: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderRadius: 4,
    paddingHorizontal: 10,
    height: 36,
    gap: 8,
  },
  addressInput: {
    flex: 1,
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    height: 36,
  },
  navBtns: { flexDirection: "row", gap: 6 },
  navBtn: {
    width: 30,
    height: 30,
    borderRadius: 4,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  titleBar: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderBottomWidth: 1,
    justifyContent: "space-between",
  },
  pageTitle: { fontSize: 10, fontFamily: "Inter_400Regular", flex: 1, letterSpacing: 0.3 },
  liveIndicator: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    borderWidth: 1,
    borderRadius: 2,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  liveDot: { width: 4, height: 4, borderRadius: 2, backgroundColor: "#00ff88" },
  liveText: { fontSize: 7, fontFamily: "Inter_700Bold", color: "#00ff88", letterSpacing: 1.5 },
  quickBar: { borderBottomWidth: 1, maxHeight: 44 },
  quickBarContent: { flexDirection: "row", paddingHorizontal: 12, paddingVertical: 8, gap: 8 },
  quickSiteBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    borderWidth: 1,
    borderRadius: 3,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  quickSiteLabel: { fontSize: 9, fontFamily: "Inter_600SemiBold", letterSpacing: 1 },
  controlsBar: { paddingHorizontal: 12, paddingTop: 8, paddingBottom: 10, borderBottomWidth: 1, gap: 6 },
  controlsLabel: { fontSize: 8, fontFamily: "Inter_500Medium", letterSpacing: 1.5 },
  controlsRow: { flexDirection: "row", gap: 6, paddingVertical: 4 },
  controlChip: { borderWidth: 1, borderRadius: 3, paddingHorizontal: 12, paddingVertical: 6 },
  controlChipText: { fontSize: 11, fontFamily: "Inter_600SemiBold" },
  webContainer: { flex: 1 },
  webView: { flex: 1 },
  webBrowserContainer: { flex: 1, padding: 16, gap: 16 },
  webNotice: {
    borderWidth: 1,
    borderRadius: 6,
    padding: 20,
    alignItems: "center",
    gap: 10,
  },
  webNoticeTitle: { fontSize: 15, fontFamily: "Inter_600SemiBold", textAlign: "center" },
  webNoticeText: { fontSize: 12, fontFamily: "Inter_400Regular", textAlign: "center", lineHeight: 18 },
  openExternalBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 4,
    marginTop: 4,
  },
  openExternalText: { fontSize: 12, fontFamily: "Inter_600SemiBold", flex: 1 },
  qrHint: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 6,
    borderWidth: 1,
    borderRadius: 4,
    padding: 10,
    marginTop: 4,
  },
  qrHintText: { fontSize: 11, fontFamily: "Inter_400Regular", flex: 1, lineHeight: 16 },
  urlPreviewCard: { borderWidth: 1, borderRadius: 6, padding: 14, gap: 8 },
  urlPreviewLabel: { fontSize: 9, fontFamily: "Inter_500Medium", letterSpacing: 2 },
  urlPreviewUrl: { fontSize: 13, fontFamily: "Inter_400Regular", lineHeight: 18 },
  controlsPreview: { gap: 4, marginTop: 4 },
  controlsPreviewLabel: { fontSize: 8, fontFamily: "Inter_500Medium", letterSpacing: 1.5 },
  controlsPreviewText: { fontSize: 11, fontFamily: "Inter_400Regular", lineHeight: 16 },
});
