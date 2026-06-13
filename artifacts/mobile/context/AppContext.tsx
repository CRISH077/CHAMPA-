import AsyncStorage from "@react-native-async-storage/async-storage";
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";

export type TaskStatus =
  | "in_progress"
  | "paused"
  | "waiting_captcha"
  | "completed"
  | "failed";

export interface Task {
  id: string;
  title: string;
  status: TaskStatus;
  agent: string;
  createdAt: number;
}

export interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  steps?: string[];
  imageUrl?: string;
  timestamp: number;
}

export interface MemorySnippet {
  id: string;
  text: string;
}

interface AppState {
  tasks: Task[];
  messages: Message[];
  memories: MemorySnippet[];
  activeSession: string | null;
  addTask: (task: Omit<Task, "id" | "createdAt">) => void;
  updateTaskStatus: (id: string, status: TaskStatus) => void;
  removeTask: (id: string) => void;
  addMessage: (msg: Omit<Message, "id" | "timestamp">) => void;
  clearChat: () => void;
  addMemory: (text: string) => void;
  removeMemory: (id: string) => void;
  setActiveSession: (session: string | null) => void;
}

const AppContext = createContext<AppState | null>(null);

const DEFAULT_TASKS: Task[] = [
  {
    id: "1",
    title: "Generate anime style image",
    status: "in_progress",
    agent: "Image Agent",
    createdAt: Date.now() - 60000,
  },
  {
    id: "2",
    title: "Research about Quantum Physics",
    status: "paused",
    agent: "Research Agent",
    createdAt: Date.now() - 120000,
  },
  {
    id: "3",
    title: "Find internship for me",
    status: "waiting_captcha",
    agent: "Browser Agent",
    createdAt: Date.now() - 180000,
  },
];

const DEFAULT_MEMORIES: MemorySnippet[] = [
  { id: "1", text: "You like lo-fi music, anime and coding." },
  { id: "2", text: "You are preparing for JEE — Vector chapter." },
  { id: "3", text: "Favourite stack: React Native + Express." },
];

const DEFAULT_MESSAGES: Message[] = [
  {
    id: "1",
    role: "user",
    content: "Anime style image banao — sunset ke saath mountains pe ek boy ka.",
    timestamp: Date.now() - 300000,
  },
  {
    id: "2",
    role: "assistant",
    content: "Here is your image.",
    steps: [
      "Finding best AI service...",
      "Opening Leonardo.AI",
      "Writing optimized prompt...",
      "Generating image...",
      "Almost done...",
    ],
    timestamp: Date.now() - 240000,
  },
];

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [tasks, setTasks] = useState<Task[]>(DEFAULT_TASKS);
  const [messages, setMessages] = useState<Message[]>(DEFAULT_MESSAGES);
  const [memories, setMemories] = useState<MemorySnippet[]>(DEFAULT_MEMORIES);
  const [activeSession, setActiveSession] = useState<string | null>(
    "youtube.com — Lo-fi hip hop radio"
  );

  useEffect(() => {
    loadState();
  }, []);

  const loadState = async () => {
    try {
      const [t, m, mem] = await Promise.all([
        AsyncStorage.getItem("champa_tasks"),
        AsyncStorage.getItem("champa_messages"),
        AsyncStorage.getItem("champa_memories"),
      ]);
      if (t) setTasks(JSON.parse(t));
      if (m) setMessages(JSON.parse(m));
      if (mem) setMemories(JSON.parse(mem));
    } catch {}
  };

  const saveTasks = useCallback(async (t: Task[]) => {
    await AsyncStorage.setItem("champa_tasks", JSON.stringify(t));
  }, []);

  const saveMessages = useCallback(async (m: Message[]) => {
    await AsyncStorage.setItem("champa_messages", JSON.stringify(m));
  }, []);

  const saveMemories = useCallback(async (m: MemorySnippet[]) => {
    await AsyncStorage.setItem("champa_memories", JSON.stringify(m));
  }, []);

  const addTask = useCallback(
    (task: Omit<Task, "id" | "createdAt">) => {
      const newTask: Task = {
        ...task,
        id: Date.now().toString() + Math.random().toString(36).substr(2, 5),
        createdAt: Date.now(),
      };
      setTasks((prev) => {
        const next = [newTask, ...prev];
        saveTasks(next);
        return next;
      });
    },
    [saveTasks]
  );

  const updateTaskStatus = useCallback(
    (id: string, status: TaskStatus) => {
      setTasks((prev) => {
        const next = prev.map((t) => (t.id === id ? { ...t, status } : t));
        saveTasks(next);
        return next;
      });
    },
    [saveTasks]
  );

  const removeTask = useCallback(
    (id: string) => {
      setTasks((prev) => {
        const next = prev.filter((t) => t.id !== id);
        saveTasks(next);
        return next;
      });
    },
    [saveTasks]
  );

  const addMessage = useCallback(
    (msg: Omit<Message, "id" | "timestamp">) => {
      const newMsg: Message = {
        ...msg,
        id: Date.now().toString() + Math.random().toString(36).substr(2, 5),
        timestamp: Date.now(),
      };
      setMessages((prev) => {
        const next = [...prev, newMsg];
        saveMessages(next);
        return next;
      });
    },
    [saveMessages]
  );

  const clearChat = useCallback(() => {
    setMessages([]);
    AsyncStorage.removeItem("champa_messages");
  }, []);

  const addMemory = useCallback(
    (text: string) => {
      const newMem: MemorySnippet = {
        id: Date.now().toString() + Math.random().toString(36).substr(2, 5),
        text,
      };
      setMemories((prev) => {
        const next = [newMem, ...prev];
        saveMemories(next);
        return next;
      });
    },
    [saveMemories]
  );

  const removeMemory = useCallback(
    (id: string) => {
      setMemories((prev) => {
        const next = prev.filter((m) => m.id !== id);
        saveMemories(next);
        return next;
      });
    },
    [saveMemories]
  );

  return (
    <AppContext.Provider
      value={{
        tasks,
        messages,
        memories,
        activeSession,
        addTask,
        updateTaskStatus,
        removeTask,
        addMessage,
        clearChat,
        addMemory,
        removeMemory,
        setActiveSession,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used within AppProvider");
  return ctx;
}
