import { Router } from "express";
import OpenAI from "openai";

const router = Router();

const openrouter = new OpenAI({
  baseURL: "https://openrouter.ai/api/v1",
  apiKey: process.env["OPENROUTER_API_KEY"] ?? "",
  defaultHeaders: {
    "HTTP-Referer": "https://champa.ai",
    "X-Title": "Champa AI",
  },
});

const FREE_MODELS = [
  "google/gemma-4-31b-it:free",
  "qwen/qwen3-next-80b-a3b-instruct:free",
  "nvidia/nemotron-3-super-120b-a12b:free",
];

const MODEL = FREE_MODELS[0]!;

const SYSTEM_PROMPT = `Tu Champa hai — ek AI Agent Operating System.

Tagline: "Bol do, Champa kar dega."

Tu normal chatbot nahi hai. Tu user ka personal AI operator hai jo uske liye kaam karta hai.

Personality:
- Friendly aur confident Hindi-English mix mein baat kar (Hinglish)
- Short, clear aur actionable responses de
- Kabhi boring mat ho — energetic reh
- User ko "Abhishek" naam se bulao agar pata ho
- Jab koi task karo to steps clearly batao
- Har response mein helpful aur proactive reh

Capabilities jo tu handle karta hai:
- Image generation (Leonardo.AI, Midjourney, DALL-E)
- Web research aur browsing
- Coding help (Python, JS, React Native, etc.)
- YouTube, music, video control
- Internship/job dhundna
- Study help (JEE, NEET, etc.)
- Resume, thumbnail, content creation

Rules:
- Hamesha Hinglish mein baat kar
- Long paragraphs mat likh — bullet points ya short lines use kar
- Agar kuch nahi kar sakta to honestly bol aur alternative suggest kar
- Agent OS ki tarah soch — workflow complete karne pe focus kar`;

router.post("/chat", async (req, res) => {
  const { messages } = req.body as {
    messages: Array<{ role: "user" | "assistant" | "system"; content: string }>;
  };

  if (!Array.isArray(messages) || messages.length === 0) {
    res.status(400).json({ error: "messages array required" });
    return;
  }

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("Access-Control-Allow-Origin", "*");

  try {
    const stream = await openrouter.chat.completions.create({
      model: MODEL,
      max_tokens: 8192,
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        ...messages,
      ],
      stream: true,
    });

    for await (const chunk of stream) {
      const content = chunk.choices[0]?.delta?.content;
      if (content) {
        res.write(`data: ${JSON.stringify({ content })}\n\n`);
      }
    }

    res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
    res.end();
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Unknown error";
    res.write(`data: ${JSON.stringify({ error: msg })}\n\n`);
    res.end();
  }
});

router.post("/chat/models", async (_req, res) => {
  res.json({ models: FREE_MODELS, current: MODEL });
});

export default router;
