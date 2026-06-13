import React, { createContext, useContext, useRef, useState } from "react";
import { type WebView } from "react-native-webview";

interface BrowserState {
  url: string;
  setUrl: (url: string) => void;
  webViewRef: React.RefObject<WebView | null>;
  injectJS: (js: string) => void;
  isLoading: boolean;
  setIsLoading: (v: boolean) => void;
  pageTitle: string;
  setPageTitle: (t: string) => void;
  canGoBack: boolean;
  setCanGoBack: (v: boolean) => void;
}

const BrowserContext = createContext<BrowserState | null>(null);

export function BrowserProvider({ children }: { children: React.ReactNode }) {
  const [url, setUrlState] = useState("https://www.google.com");
  const [isLoading, setIsLoading] = useState(false);
  const [pageTitle, setPageTitle] = useState("Google");
  const [canGoBack, setCanGoBack] = useState(false);
  const webViewRef = useRef<WebView | null>(null);

  const setUrl = (newUrl: string) => {
    let resolved = newUrl.trim();
    if (!resolved.startsWith("http")) resolved = "https://" + resolved;
    setUrlState(resolved);
  };

  const injectJS = (js: string) => {
    if (webViewRef.current && js.trim()) {
      webViewRef.current.injectJavaScript(js + "; true;");
    }
  };

  return (
    <BrowserContext.Provider
      value={{ url, setUrl, webViewRef, injectJS, isLoading, setIsLoading, pageTitle, setPageTitle, canGoBack, setCanGoBack }}
    >
      {children}
    </BrowserContext.Provider>
  );
}

export function useBrowser() {
  const ctx = useContext(BrowserContext);
  if (!ctx) throw new Error("useBrowser must be used within BrowserProvider");
  return ctx;
}
