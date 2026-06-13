import * as Speech from "expo-speech";
import { Platform } from "react-native";

// ── TTS (Text-to-Speech) ─────────────────────────────────────────────────────

let isSpeaking = false;

export function speakText(text: string, onDone?: () => void) {
  // strip markdown symbols before speaking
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
    onDone: () => {
      isSpeaking = false;
      onDone?.();
    },
    onStopped: () => {
      isSpeaking = false;
    },
    onError: () => {
      isSpeaking = false;
      onDone?.();
    },
  });
}

export function stopSpeaking() {
  Speech.stop();
  isSpeaking = false;
}

export function getIsSpeaking() {
  return isSpeaking;
}

// ── STT (Speech-to-Text) — Web Speech API ────────────────────────────────────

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

  const SpeechRecognition =
    (window as Window & { SpeechRecognition?: typeof window.SpeechRecognition; webkitSpeechRecognition?: typeof window.SpeechRecognition }).SpeechRecognition ||
    (window as Window & { webkitSpeechRecognition?: typeof window.SpeechRecognition }).webkitSpeechRecognition;

  if (!SpeechRecognition) {
    callbacks.onError("Aapka browser voice input support nahi karta.");
    return false;
  }

  if (recognition) {
    recognition.stop();
    recognition = null;
  }

  recognition = new SpeechRecognition();
  recognition.lang = "hi-IN";
  recognition.continuous = false;
  recognition.interimResults = true;
  recognition.maxAlternatives = 1;

  recognition.onresult = (e: SpeechRecognitionEvent) => {
    let interim = "";
    let final = "";
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const result = e.results[i];
      if (!result) continue;
      const transcript = result[0]?.transcript ?? "";
      if (result.isFinal) {
        final += transcript;
      } else {
        interim += transcript;
      }
    }
    if (final) {
      callbacks.onResult(final, true);
    } else if (interim) {
      callbacks.onResult(interim, false);
    }
  };

  recognition.onend = () => {
    recognition = null;
    callbacks.onEnd();
  };

  recognition.onerror = (e: SpeechRecognitionErrorEvent) => {
    recognition = null;
    const msgs: Record<string, string> = {
      "not-allowed": "Microphone permission chahiye.",
      "no-speech": "Kuch sunai nahi diya. Dobara try karo.",
      network: "Network error. Check karo connection.",
    };
    callbacks.onError(msgs[e.error] ?? `Voice error: ${e.error}`);
  };

  recognition.start();
  return true;
}

export function stopListening() {
  recognition?.stop();
  recognition = null;
}

// ── Browser Command Parser ────────────────────────────────────────────────────

export interface BrowserCommand {
  type: "open" | "volume" | "speed" | "pause" | "play" | "seek" | "fullscreen" | "quality";
  url?: string;
  value?: number;
  query?: string;
}

const URL_PATTERNS = [
  { regex: /youtube\.com|youtu\.be/, url: "https://www.youtube.com" },
  { regex: /youtube.*search|search.*youtube/i, url: null, search: "youtube" },
  { regex: /google/i, url: "https://www.google.com" },
  { regex: /github/i, url: "https://github.com" },
  { regex: /wikipedia/i, url: "https://www.wikipedia.org" },
];

const SITE_KEYWORDS: Record<string, string> = {
  youtube: "https://www.youtube.com",
  "google search": "https://www.google.com",
  google: "https://www.google.com",
  github: "https://github.com",
  wikipedia: "https://www.wikipedia.org",
  instagram: "https://www.instagram.com",
  twitter: "https://www.twitter.com",
  x: "https://www.x.com",
  reddit: "https://www.reddit.com",
  netflix: "https://www.netflix.com",
};

export function parseBrowserCommands(text: string): BrowserCommand[] {
  const commands: BrowserCommand[] = [];
  const lower = text.toLowerCase();

  // Open URL commands
  const urlMatch = text.match(/https?:\/\/[^\s)>\]"]+/);
  if (urlMatch?.[0]) {
    commands.push({ type: "open", url: urlMatch[0] });
  }

  // Site keywords
  for (const [kw, url] of Object.entries(SITE_KEYWORDS)) {
    if (lower.includes(kw + " khol") || lower.includes(kw + " open") || lower.includes("open " + kw) || lower.includes(kw + " chala") || lower.includes(kw + " chalo")) {
      commands.push({ type: "open", url });
      break;
    }
  }

  // YouTube search
  const ytSearch = text.match(/youtube.*?(?:mein|pe|par|se)?\s+[""']?(.+?)[""']?\s+(?:search|dhundo|chalao|play)/i);
  if (ytSearch?.[1]) {
    const q = encodeURIComponent(ytSearch[1].trim());
    commands.push({ type: "open", url: `https://www.youtube.com/results?search_query=${q}` });
  }

  // Volume control
  const volMatch = lower.match(/volume\s*(\d+)%?|volume\s+(kam|down|zyada|up|zero|mute)/);
  if (volMatch) {
    if (volMatch[1]) {
      commands.push({ type: "volume", value: parseInt(volMatch[1]) / 100 });
    } else if (volMatch[2]) {
      const map: Record<string, number> = { kam: 0.3, down: 0.3, zyada: 0.8, up: 0.8, zero: 0, mute: 0 };
      commands.push({ type: "volume", value: map[volMatch[2]] ?? 0.5 });
    }
  }

  // Speed control
  const speedMatch = lower.match(/speed\s*(\d+(?:\.\d+)?)x?|(\d+(?:\.\d+)?)x\s+speed|(\d+(?:\.\d+)?)x\s+kar/);
  if (speedMatch) {
    const val = parseFloat(speedMatch[1] ?? speedMatch[2] ?? speedMatch[3] ?? "1");
    if (val >= 0.25 && val <= 4) {
      commands.push({ type: "speed", value: val });
    }
  }

  // Pause/Play
  if (/\b(pause|rok|band)\b/i.test(text)) commands.push({ type: "pause" });
  if (/\b(play|chala|resume|chalao)\b/i.test(text) && !/youtube|pause/i.test(text)) {
    commands.push({ type: "play" });
  }

  return commands;
}

export function generateBrowserJS(command: BrowserCommand): string {
  switch (command.type) {
    case "volume":
      return `
        (function() {
          var els = document.querySelectorAll('video, audio');
          els.forEach(function(el) { el.volume = ${command.value ?? 0.5}; el.muted = ${command.value === 0}; });
          // YouTube iframe
          var ytv = document.querySelector('.html5-video-player video');
          if (ytv) ytv.volume = ${command.value ?? 0.5};
          console.log('CHAMPA: Volume set to ${Math.round((command.value ?? 0.5) * 100)}%');
        })();
      `;
    case "speed":
      return `
        (function() {
          var els = document.querySelectorAll('video, audio');
          els.forEach(function(el) { el.playbackRate = ${command.value ?? 1}; });
          console.log('CHAMPA: Speed set to ${command.value}x');
        })();
      `;
    case "pause":
      return `
        (function() {
          var els = document.querySelectorAll('video, audio');
          els.forEach(function(el) { el.pause(); });
        })();
      `;
    case "play":
      return `
        (function() {
          var els = document.querySelectorAll('video, audio');
          els.forEach(function(el) { el.play(); });
        })();
      `;
    default:
      return "";
  }
}
