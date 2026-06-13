const BASE_URL = `https://${process.env["EXPO_PUBLIC_DOMAIN"]}/api`;

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

export async function streamChampaResponse(
  messages: ChatMessage[],
  onChunk: (text: string) => void,
  onDone: () => void,
  onError: (err: string) => void
): Promise<void> {
  try {
    const response = await fetch(`${BASE_URL}/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messages }),
    });

    if (!response.ok) {
      onError(`Server error: ${response.status}`);
      return;
    }

    const reader = response.body?.getReader();
    if (!reader) {
      onError("No response stream");
      return;
    }

    const decoder = new TextDecoder();
    let buffer = "";

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";

      for (const line of lines) {
        if (!line.startsWith("data: ")) continue;
        const raw = line.slice(6).trim();
        if (!raw) continue;

        try {
          const parsed = JSON.parse(raw) as {
            content?: string;
            done?: boolean;
            error?: string;
          };

          if (parsed.error) {
            onError(parsed.error);
            return;
          }
          if (parsed.done) {
            onDone();
            return;
          }
          if (parsed.content) {
            onChunk(parsed.content);
          }
        } catch {
        }
      }
    }

    onDone();
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Network error";
    onError(msg);
  }
}
