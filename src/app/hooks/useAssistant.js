import { useCallback, useEffect, useRef, useState } from "react";
import {
  chatWithAssistant,
  deleteConversation as deleteConversationRequest,
  getConversation,
  listConversations,
} from "@/api/ai.api";
import { getErrorMessage } from "@/lib/errors";

export const MESSAGE_LIMIT = 1000;

const MESSAGES_KEY = "assistant:messages";
const CONVERSATION_KEY = "assistant:conversation";
const ACTIVE_KEY = "assistant:active";

const readStored = (key, fallback) => {
  try {
    const raw = sessionStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
};

const store = (key, value) => {
  try {
    if (value === null) sessionStorage.removeItem(key);
    else sessionStorage.setItem(key, JSON.stringify(value));
  } catch {
    // A full or blocked session storage only costs the thread, not the chat.
  }
};

let messageId = 0;
const nextId = () => {
  messageId += 1;
  return `m${Date.now()}-${messageId}`;
};

const messageFor = (message) => ({
  id: message.id || nextId(),
  role: message.role,
  content: message.content,
  createdAt: message.createdAt,
});

// 429 and 503 are the two failures a user can act on, so they get their own
// wording instead of the generic server message.
const friendlyMessage = (failure) => {
  const status = failure?.response?.status;
  if (status === 429) {
    return "You reached the hourly limit for the assistant. Try again later.";
  }
  if (status === 503) {
    return "The assistant is busy right now. Try again in a minute.";
  }
  return getErrorMessage(failure);
};

export const useAssistant = () => {
  const [messages, setMessages] = useState(() => readStored(MESSAGES_KEY, []));
  const [conversationUid, setConversationUid] = useState(() =>
    readStored(CONVERSATION_KEY, "")
  );
  const [activeUid, setActiveUid] = useState(() =>
    readStored(ACTIVE_KEY, "")
  );
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [conversations, setConversations] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState("");
  const [hasMore, setHasMore] = useState(false);
  const [cursor, setCursor] = useState(null);
  const lastSent = useRef("");
  const requestId = useRef(0);
  const activeUidRef = useRef(activeUid);

  useEffect(() => {
    activeUidRef.current = activeUid;
  }, [activeUid]);

  useEffect(() => {
    store(MESSAGES_KEY, messages);
  }, [messages]);

  useEffect(() => {
    store(CONVERSATION_KEY, conversationUid || null);
  }, [conversationUid]);

  useEffect(() => {
    store(ACTIVE_KEY, activeUid || null);
  }, [activeUid]);

  const loadHistory = useCallback(async ({ reset = false } = {}) => {
    setHistoryLoading(true);
    setHistoryError("");

    try {
      const result = await listConversations({
        cursor: reset ? undefined : cursor || undefined,
      });
      const rows = result?.conversations || [];
      setConversations((current) => (reset ? rows : [...current, ...rows]));
      setCursor(result?.nextCursor || null);
      setHasMore(Boolean(result?.nextCursor));
    } catch (failure) {
      setHistoryError(friendlyMessage(failure));
    } finally {
      setHistoryLoading(false);
    }
  }, [cursor]);

  const open = useCallback(async (uid) => {
    if (!uid) return;
    const request = ++requestId.current;
    activeUidRef.current = uid;
    setActiveUid(uid);
    setConversationUid(uid);
    setPending(false);
    setError("");
    setMessages([]);

    try {
      const result = await getConversation(uid);
      if (request !== requestId.current || activeUidRef.current !== uid) return;
      setMessages((result?.conversation?.messages || []).map(messageFor));
    } catch (failure) {
      if (request !== requestId.current) return;
      setError(friendlyMessage(failure));
    }
  }, []);

  const remove = useCallback(
    async (uid) => {
      await deleteConversationRequest(uid);
      setConversations((current) => current.filter((row) => row.uid !== uid));
      if (activeUidRef.current === uid) {
        requestId.current += 1;
        activeUidRef.current = "";
        setActiveUid("");
        setConversationUid("");
        setMessages([]);
        setError("");
        setPending(false);
      }
    },
    []
  );

  const ask = useCallback(
    async (text) => {
      const question = String(text || "").trim();
      if (!question || pending) return;

      const request = ++requestId.current;
      const threadAtSend = activeUidRef.current;
      lastSent.current = question;
      setError("");
      setPending(true);
      setMessages((current) => [
        ...current,
        { id: nextId(), role: "user", content: question },
      ]);

      try {
        const answer = await chatWithAssistant(
          question,
          threadAtSend || conversationUid || undefined
        );

        // A reply that arrives after the user opened another thread is stale.
        if (request !== requestId.current || activeUidRef.current !== threadAtSend) {
          return;
        }

        const uid = answer?.conversationUid || answer?.conversationId || "";
        if (uid) {
          setConversationUid(uid);
          setActiveUid(uid);
          activeUidRef.current = uid;
        }
        setMessages((current) => [
          ...current,
          {
            id: nextId(),
            role: "assistant",
            content: answer?.reply?.content || "",
            toolsUsed: answer?.toolsUsed || [],
          },
        ]);
      } catch (failure) {
        if (request !== requestId.current) return;
        setError(friendlyMessage(failure));
        setMessages((current) => [
          ...current,
          { id: nextId(), role: "assistant", content: "", failed: true },
        ]);
      } finally {
        if (request === requestId.current) setPending(false);
      }
    },
    [conversationUid, pending]
  );

  const retry = useCallback(() => {
    if (pending || !lastSent.current) return;
    setMessages((current) => current.filter((message) => !message.failed));
    ask(lastSent.current);
  }, [ask, pending]);

  const reset = useCallback(() => {
    requestId.current += 1;
    activeUidRef.current = "";
    lastSent.current = "";
    setMessages([]);
    setConversationUid("");
    setActiveUid("");
    setError("");
    setPending(false);
  }, []);

  return {
    messages,
    pending,
    error,
    ask,
    retry,
    reset,
    conversationUid,
    activeUid,
    conversations,
    historyLoading,
    historyError,
    hasMore,
    loadHistory,
    open,
    remove,
  };
};
