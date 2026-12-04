"use client";

import * as React from "react";
import type { AssistantFocus, AssistantReply, QuickAction } from "@/lib/assistant-types";
import type { Locale } from "@/i18n/config";

export interface ChatMessage {
  id: string;
  role: "user" | "assistant" | "error";
  text?: string;
  reply?: AssistantReply;
  /** Animate this message in (typing effect); false for restored history. */
  fresh?: boolean;
  /** Request to repeat when the user taps retry. */
  retry?: { message: string; action?: QuickAction };
  limited?: boolean;
}

export interface Conversation {
  id: string;
  title: string;
  updated: number;
  messages: ChatMessage[];
}

export interface Bookmark {
  href: string;
  title: string;
  kind: string;
  detail: string;
}

const KEY = "km-assistant-v1";
const MAX_CONVERSATIONS = 30;

interface Stored {
  conversations: Conversation[];
  bookmarks: Bookmark[];
}

function load(): Stored {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "null") as Stored | null;
    if (raw && Array.isArray(raw.conversations) && Array.isArray(raw.bookmarks)) return raw;
  } catch {
    /* storage unavailable or corrupt: start fresh */
  }
  return { conversations: [], bookmarks: [] };
}

const uid = () => Math.random().toString(36).slice(2, 10);

export function useAssistant(locale: Locale) {
  const [store, setStore] = React.useState<Stored>({ conversations: [], bookmarks: [] });
  const [ready, setReady] = React.useState(false);
  const [currentId, setCurrentId] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  const focusRef = React.useRef<AssistantFocus>({});
  const abort = React.useRef<AbortController | null>(null);

  React.useEffect(() => {
    setStore(load());
    setReady(true);
  }, []);

  React.useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(KEY, JSON.stringify(store));
    } catch {
      /* quota or private mode: history just will not persist */
    }
  }, [store, ready]);

  const current = store.conversations.find((c) => c.id === currentId) ?? null;

  const patch = React.useCallback((id: string, fn: (c: Conversation) => Conversation) => {
    setStore((s) => ({ ...s, conversations: s.conversations.map((c) => (c.id === id ? fn(c) : c)) }));
  }, []);

  const send = React.useCallback(
    async (message: string, action?: QuickAction, label?: string) => {
      const text = (label ?? message).trim();
      if (busy || (!text && !action)) return;
      let id = currentId;
      const userMsg: ChatMessage = { id: uid(), role: "user", text };
      if (!id) {
        id = uid();
        const created: Conversation = { id, title: text.slice(0, 48), updated: Date.now(), messages: [userMsg] };
        setStore((s) => ({ ...s, conversations: [created, ...s.conversations].slice(0, MAX_CONVERSATIONS) }));
        setCurrentId(id);
        focusRef.current = {};
      } else {
        patch(id, (c) => ({ ...c, updated: Date.now(), messages: [...c.messages.map((m) => ({ ...m, fresh: false })), userMsg] }));
      }
      setBusy(true);
      abort.current?.abort();
      const ctl = (abort.current = new AbortController());
      const convo = id;
      const started = Date.now();
      try {
        const res = await fetch("/api/assistant", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ locale, message: action ? "" : message, action, focus: focusRef.current }),
          signal: ctl.signal,
        });
        if (!res.ok) throw Object.assign(new Error("http"), { status: res.status });
        const reply = (await res.json()) as AssistantReply;
        // A short minimum delay keeps the typing indicator from flashing and feels more natural.
        const wait = 650 - (Date.now() - started);
        if (wait > 0) await new Promise((r) => setTimeout(r, wait));
        focusRef.current = { ...focusRef.current, ...reply.focus };
        patch(convo, (c) => ({ ...c, updated: Date.now(), messages: [...c.messages, { id: reply.id, role: "assistant", reply, fresh: true }] }));
      } catch (e) {
        if ((e as Error).name === "AbortError") return;
        const limited = (e as { status?: number }).status === 429;
        patch(convo, (c) => ({
          ...c,
          messages: [...c.messages, { id: uid(), role: "error", limited, retry: { message, action } }],
        }));
      } finally {
        setBusy(false);
      }
    },
    [busy, currentId, locale, patch],
  );

  const open = React.useCallback((id: string | null) => {
    abort.current?.abort();
    setBusy(false);
    setCurrentId(id);
    focusRef.current = {};
    const last = [...(store.conversations.find((c) => c.id === id)?.messages ?? [])].reverse().find((m) => m.reply);
    if (last?.reply) focusRef.current = last.reply.focus;
  }, [store.conversations]);

  const remove = React.useCallback((id: string) => {
    setStore((s) => ({ ...s, conversations: s.conversations.filter((c) => c.id !== id) }));
    setCurrentId((cur) => (cur === id ? null : cur));
  }, []);

  const clearAll = React.useCallback(() => {
    setStore((s) => ({ ...s, conversations: [] }));
    setCurrentId(null);
  }, []);

  const toggleBookmark = React.useCallback((b: Bookmark) => {
    setStore((s) => ({
      ...s,
      bookmarks: s.bookmarks.some((x) => x.href === b.href) ? s.bookmarks.filter((x) => x.href !== b.href) : [b, ...s.bookmarks],
    }));
  }, []);

  return { ready, conversations: store.conversations, bookmarks: store.bookmarks, current, busy, send, open, remove, clearAll, toggleBookmark };
}
