import * as Speech from "expo-speech";
import { Platform } from "react-native";

// ── TTS ───────────────────────────────────────────────────────────────────────

let isSpeaking = false;

export function speakText(text: string, onDone?: () => void) {
  const clean = text
    .replace(/[#*_`~>\-]/g, "")
    .replace(/\n+/g, ". ")
    .trim();
  if (!clean) return;
  Speech.stop();
  isSpeaking = true;
  Speech.speak(clean, {
    language: "hi-IN",
    rate: 1.05,
    pitch: 1.0,
    onDone: () => { isSpeaking = false; onDone?.(); },
    onStopped: () => { isSpeaking = false; },
    onError: () => { isSpeaking = false; onDone?.(); },
  });
}

export function stopSpeaking() { Speech.stop(); isSpeaking = false; }
export function getIsSpeaking() { return isSpeaking; }

// ── STT ───────────────────────────────────────────────────────────────────────

type STTCallbacks = {
  onResult: (text: string, isFinal: boolean) => void;
  onEnd: () => void;
  onError: (err: string) => void;
};

let recognition: SpeechRecognition | null = null;

export function startListening(callbacks: STTCallbacks): boolean {
  if (Platform.OS !== "web") {
    callbacks.onError("Voice input sirf web par available hai abhi.");
    return false;
  }
  const SR =
    (window as unknown as Record<string, unknown>)["SpeechRecognition"] as typeof SpeechRecognition ||
    (window as unknown as Record<string, unknown>)["webkitSpeechRecognition"] as typeof SpeechRecognition;
  if (!SR) { callbacks.onError("Aapka browser voice input support nahi karta."); return false; }
  if (recognition) { recognition.stop(); recognition = null; }
  recognition = new SR();
  recognition.lang = "hi-IN";
  recognition.continuous = false;
  recognition.interimResults = true;
  recognition.maxAlternatives = 1;
  recognition.onresult = (e: SpeechRecognitionEvent) => {
    let interim = "", final = "";
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const r = e.results[i];
      if (!r) continue;
      const t = r[0]?.transcript ?? "";
      if (r.isFinal) final += t; else interim += t;
    }
    if (final) callbacks.onResult(final, true);
    else if (interim) callbacks.onResult(interim, false);
  };
  recognition.onend = () => { recognition = null; callbacks.onEnd(); };
  recognition.onerror = (e: SpeechRecognitionErrorEvent) => {
    recognition = null;
    const msgs: Record<string, string> = {
      "not-allowed": "Microphone permission chahiye.",
      "no-speech": "Kuch sunai nahi diya.",
      network: "Network error.",
    };
    callbacks.onError(msgs[e.error] ?? `Voice error: ${e.error}`);
  };
  recognition.start();
  return true;
}

export function stopListening() { recognition?.stop(); recognition = null; }

// ── Browser Command Parser ────────────────────────────────────────────────────

export interface BrowserCommand {
  type: "open" | "volume" | "speed" | "pause" | "play" | "search";
  url?: string;
  value?: number;
  query?: string;
}

// Keyword → URL map
const SITE_MAP: Record<string, string> = {
  youtube: "https://m.youtube.com",
  google: "https://www.google.com",
  github: "https://github.com",
  wikipedia: "https://www.wikipedia.org",
  instagram: "https://www.instagram.com",
  twitter: "https://www.twitter.com",
  x: "https://www.x.com",
  reddit: "https://www.reddit.com",
  netflix: "https://www.netflix.com",
  spotify: "https://open.spotify.com",
  gmail: "https://mail.google.com",
  maps: "https://maps.google.com",
};

// Open verbs (Hinglish)
const OPEN_VERBS = ["kholo", "khol", "open", "chala", "chalao", "dikha", "dikhao", "start"];

export function detectBrowserCommand(userText: string): BrowserCommand | null {
  const lower = userText.toLowerCase().trim();

  // Direct URL
  const urlMatch = userText.match(/https?:\/\/[^\s)>\]"]+/);
  if (urlMatch?.[0]) return { type: "open", url: urlMatch[0] };

  // Site + open verb
  for (const [site, url] of Object.entries(SITE_MAP)) {
    for (const verb of OPEN_VERBS) {
      if (lower.includes(site) && (lower.includes(verb) || lower.includes("pe jao") || lower.includes("par jao"))) {
        return { type: "open", url };
      }
    }
    // "youtube chala" or "chala youtube"
    if ((lower.startsWith(site) || lower.endsWith(site)) && lower.split(" ").length <= 3) {
      if (Object.values(OPEN_VERBS).some(v => lower.includes(v))) {
        return { type: "open", url };
      }
    }
  }

  // YouTube search: "youtube pe X search karo" or "X youtube mein dhundo"
  const ytSearch = lower.match(/youtube.*?(?:mein|pe|par|se)?\s+"?(.+?)"?\s+(?:search|dhundo|play|chalao)/i)
    || lower.match(/(.+?)\s+(?:youtube|yt)\s*(?:pe|mein|par)?\s*(?:search|dhundo|play|chalao)?/i);
  if (ytSearch?.[1] && ytSearch[1].trim().length > 2 && !Object.keys(SITE_MAP).includes(ytSearch[1].trim())) {
    const q = encodeURIComponent(ytSearch[1].trim());
    return { type: "open", url: `https://m.youtube.com/results?search_query=${q}` };
  }

  // Google search
  const gSearch = lower.match(/(?:google|search)(?:\s+karo|\s+pe)?(?:\s+karo)?\s+"?(.+?)"?(?:\s+dhundo|\s+search)?$/i);
  if (gSearch?.[1] && gSearch[1].trim().length > 2) {
    const q = encodeURIComponent(gSearch[1].trim());
    return { type: "open", url: `https://www.google.com/search?q=${q}` };
  }

  return null;
}

export function detectMediaCommand(userText: string): BrowserCommand | null {
  const lower = userText.toLowerCase();

  // Volume
  const volMatch = lower.match(/volume\s*(\d+)%?/);
  if (volMatch?.[1]) return { type: "volume", value: parseInt(volMatch[1]) / 100 };
  if (/volume\s*(zero|mute|band)/.test(lower)) return { type: "volume", value: 0 };
  if (/volume\s*(zyada|badha|up|full)/.test(lower)) return { type: "volume", value: 1 };
  if (/volume\s*(kam|ghata|down)/.test(lower)) return { type: "volume", value: 0.3 };

  // Speed
  const speedMatch = lower.match(/(?:speed|playback)\s*(\d+(?:\.\d+)?)x?/)
    || lower.match(/(\d+(?:\.\d+)?)x\s*(?:speed|kar|karo|speed\s+kar)/);
  if (speedMatch?.[1]) {
    const v = parseFloat(speedMatch[1]);
    if (v >= 0.25 && v <= 4) return { type: "speed", value: v };
  }

  // Pause / Play
  if (/\b(pause|rok|ruk|band\s+kar)\b/i.test(lower)) return { type: "pause" };
  if (/\b(play|chala|resume|shuru)\b/i.test(lower) && !/youtube|site|open|khol/.test(lower)) return { type: "play" };

  return null;
}

export function generateBrowserJS(command: BrowserCommand): string {
  switch (command.type) {
    case "volume":
      return `(function(){var els=document.querySelectorAll('video,audio');els.forEach(function(e){e.volume=${command.value ?? 0.5};e.muted=${command.value === 0};});})();`;
    case "speed":
      return `(function(){document.querySelectorAll('video,audio').forEach(function(e){e.playbackRate=${command.value ?? 1};});})();`;
    case "pause":
      return `(function(){document.querySelectorAll('video,audio').forEach(function(e){e.pause();});})();`;
    case "play":
      return `(function(){document.querySelectorAll('video,audio').forEach(function(e){e.play();});})();`;
    default:
      return "";
  }
}

// Legacy export for backwards compat
export function parseBrowserCommands(text: string): BrowserCommand[] {
  const results: BrowserCommand[] = [];
  const browser = detectBrowserCommand(text);
  if (browser) results.push(browser);
  const media = detectMediaCommand(text);
  if (media) results.push(media);
  return results;
}
