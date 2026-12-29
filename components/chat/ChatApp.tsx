"use client";

import {
  FormEvent,
  type MouseEvent as ReactMouseEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useSession } from "next-auth/react";
import {
  ArrowLeft,
  Check,
  CheckCheck,
  Copy,
  CornerUpLeft,
  FileText,
  Forward,
  MessageCircle,
  Paperclip,
  Pencil,
  Pin,
  Plus,
  Search,
  Send,
  Trash2,
  Users,
  UserPlus,
  X,
} from "lucide-react";
import { Role } from "@prisma/client";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm-provider";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { StaffAvatar } from "@/components/ui/staff-avatar";
import { canManageChatGroups } from "@/lib/permissions";
import {
  CHAT_CONVERSATIONS_CACHE_KEY,
  CHAT_LIST_POLL_MS,
  CHAT_MESSAGE_POLL_MS,
  groupSenderNameClass,
  receiptStatusForMessage,
  type ReceiptStatus,
} from "@/lib/chat";
import { notifyChatUnreadUpdated } from "@/lib/chat-events";
import {
  attachmentLabel,
  CHAT_FILE_ACCEPT,
  CHAT_MAX_FILES,
  chatFileError,
  chatFileName,
  formatFileSize,
  messagePreview,
} from "@/lib/chat-file-types";
import { readPageCache, writePageCache } from "@/lib/page-cache";
import { cn } from "@/lib/utils";
import { APP_TIMEZONE, isSameZonedDay, zonedDateParts } from "@/lib/timezone";

type ChatUser = {
  id: string;
  firstName: string;
  username: string;
  role: Role;
  online: boolean;
  lastSeenAt?: string | null;
};

type ChatConversation = {
  id: string;
  type: "DIRECT" | "GROUP";
  name: string;
  groupName: string | null;
  updatedAt: string;
  unreadCount: number;
  lastMessage: {
    id: string;
    body: string;
    preview?: string;
    createdAt: string;
    senderId: string;
    senderName: string;
  } | null;
  peer: ChatUser | null;
  members: ChatUser[];
  memberCount: number;
};

type ReplyPreview = {
  id: string;
  body: string;
  senderId: string;
  senderName: string;
};

type ChatFile = {
  id: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  previewUrl?: string;
};

type PendingAttachment = {
  id: string;
  file: File;
  previewUrl: string | null;
};

type ChatMessage = {
  id: string;
  body: string;
  createdAt: string;
  senderId: string;
  senderName: string;
  senderUsername: string;
  mine: boolean;
  forwarded?: boolean;
  pinned?: boolean;
  pinnedAt?: string | null;
  deleted?: boolean;
  attachments?: ChatFile[];
  replyTo?: ReplyPreview | null;
};

type PeerReadAt = { userId: string; lastReadAt: string | null };

type ContextMenuState = {
  x: number;
  y: number;
  message: ChatMessage;
};

function Avatar({
  name,
  username,
  online,
  size = "md",
  onDark = false,
  isGroup = false,
}: {
  name: string;
  username?: string | null;
  online?: boolean;
  size?: "xs" | "sm" | "md" | "lg";
  onDark?: boolean;
  isGroup?: boolean;
}) {
  return (
    <StaffAvatar
      name={name}
      username={username}
      online={online}
      size={size}
      onDark={onDark}
      isGroup={isGroup}
    />
  );
}

function ReceiptTicks({ status }: { status: ReceiptStatus }) {
  if (status === "pending") {
    return <span className="ml-0.5 text-[8px] text-white/60">·</span>;
  }
  if (status === "read") {
    return (
      <CheckCheck
        className="ml-0.5 inline h-3 w-3 text-white"
        aria-label="Read"
      />
    );
  }
  return (
    <Check className="ml-0.5 inline h-3 w-3 text-white/70" aria-label="Sent" />
  );
}

function MessageFiles({ files, mine }: { files: ChatFile[]; mine: boolean }) {
  if (files.length === 0) return null;
  return (
    <div className="mb-1 flex flex-col gap-1.5">
      {files.map((file) => {
        const src = file.previewUrl || `/api/chat/attachments/${file.id}`;
        if (file.mimeType.startsWith("image/")) {
          return (
            <a
              key={file.id}
              href={src}
              target="_blank"
              rel="noreferrer"
              className="block overflow-hidden rounded-lg"
            >
              <img
                src={src}
                alt={file.fileName}
                className="max-h-56 w-full bg-black/5 object-cover"
              />
            </a>
          );
        }
        return (
          <a
            key={file.id}
            href={src}
            download={file.fileName}
            className={cn(
              "flex items-center gap-2 rounded-lg px-2 py-1.5",
              mine ? "bg-white/15 text-white" : "bg-[#f4f6f8] text-[#344054]",
            )}
          >
            <FileText className="h-4 w-4 shrink-0" />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[12px] font-medium">{file.fileName}</span>
              <span className={cn("block text-[11px]", mine ? "text-white/70" : "text-[#667085]")}>
                {formatFileSize(file.sizeBytes)}
              </span>
            </span>
          </a>
        );
      })}
    </div>
  );
}

function DayDivider({ label }: { label: string }) {
  return (
    <div className="flex items-center gap-2 py-2">
      <div className="h-px flex-1 bg-slate-200/80" />
      <span className="chat-date rounded-full bg-white px-2.5 py-0.5 font-medium text-slate-500 shadow-sm ring-1 ring-slate-200/70">
        {label}
      </span>
      <div className="h-px flex-1 bg-slate-200/80" />
    </div>
  );
}

function formatMessageTime(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: APP_TIMEZONE,
  }).format(date);
}

function formatListTime(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const now = new Date();
  if (isSameZonedDay(date, now)) return formatMessageTime(value);
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    timeZone: APP_TIMEZONE,
  }).format(date);
}

function formatDayLabel(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const now = new Date();
  if (isSameZonedDay(date, now)) return "Today";

  const yesterday = new Date(now.getTime() - 86_400_000);
  if (isSameZonedDay(date, yesterday)) return "Yesterday";

  const chicagoYear = zonedDateParts(date).year !== zonedDateParts(now).year;
  return new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: chicagoYear ? "numeric" : undefined,
    timeZone: APP_TIMEZONE,
  }).format(date);
}

function sameDay(a: string, b: string) {
  return isSameZonedDay(new Date(a), new Date(b));
}

export function ChatApp() {
  const { data: session } = useSession();
  const confirm = useConfirm();
  const canManageGroups =
    !!session?.user?.role && canManageChatGroups(session.user.role);

  const [conversations, setConversations] = useState<ChatConversation[]>(() => {
    if (typeof window === "undefined") return [];
    return (
      readPageCache<{ conversations: ChatConversation[] }>(CHAT_CONVERSATIONS_CACHE_KEY)
        ?.conversations ?? []
    );
  });
  const [users, setUsers] = useState<ChatUser[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [peerReadAts, setPeerReadAts] = useState<PeerReadAt[]>([]);
  const [serverPinned, setServerPinned] = useState<ChatMessage[]>([]);
  const [hasMoreOlder, setHasMoreOlder] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [listSearch, setListSearch] = useState("");
  const [draft, setDraft] = useState("");
  const [pendingFiles, setPendingFiles] = useState<PendingAttachment[]>([]);
  const [sending, setSending] = useState(false);
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  const [loadingList, setLoadingList] = useState(() => {
    if (typeof window === "undefined") return true;
    return !readPageCache(CHAT_CONVERSATIONS_CACHE_KEY);
  });
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [showNewChat, setShowNewChat] = useState(false);
  const [showNewGroup, setShowNewGroup] = useState(false);
  const [showRenameGroup, setShowRenameGroup] = useState(false);
  const [showAddMembers, setShowAddMembers] = useState(false);
  const [showForward, setShowForward] = useState(false);
  const [forwardMessage, setForwardMessage] = useState<ChatMessage | null>(null);
  const [groupName, setGroupName] = useState("");
  const [renameDraft, setRenameDraft] = useState("");
  const [selectedMemberIds, setSelectedMemberIds] = useState<string[]>([]);
  const [userSearch, setUserSearch] = useState("");
  const [error, setError] = useState("");
  const [messagesError, setMessagesError] = useState("");
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);
  const [pollPaused, setPollPaused] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const chatPaneRef = useRef<HTMLElement>(null);
  const selectedIdRef = useRef<string | null>(null);
  const messagesRef = useRef<ChatMessage[]>([]);
  const abortRef = useRef<AbortController | null>(null);
  const unreadSumRef = useRef<number | null>(null);
  const streamEnabledRef = useRef(false);
  const skipScrollRef = useRef(false);
  selectedIdRef.current = selectedId;
  messagesRef.current = messages;

  const selected = useMemo(
    () => conversations.find((c) => c.id === selectedId) ?? null,
    [conversations, selectedId],
  );

  const pinnedMessages = useMemo(() => {
    const map = new Map<string, ChatMessage>();
    for (const pin of serverPinned) {
      if (!pin.deleted) map.set(pin.id, pin);
    }
    for (const message of messages) {
      if (message.pinned && !message.deleted) map.set(message.id, message);
    }
    return [...map.values()].slice(0, 3);
  }, [serverPinned, messages]);

  const loadUsers = useCallback(async (signal?: AbortSignal) => {
    try {
      const res = await fetch("/api/chat/users", { cache: "no-store", signal });
      if (res.ok) setUsers(await res.json());
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      if (signal?.aborted) return;
    }
  }, []);

  const loadConversations = useCallback(async (signal?: AbortSignal) => {
    try {
      const res = await fetch("/api/chat/conversations", {
        cache: "no-store",
        signal,
      });
      if (!res.ok) {
        setLoadingList(false);
        return;
      }
      const data: { conversations: ChatConversation[] } = await res.json();
      setConversations(data.conversations);
      writePageCache(CHAT_CONVERSATIONS_CACHE_KEY, data);
      setLoadingList(false);
      const unreadSum = data.conversations.reduce(
        (sum, chat) => sum + chat.unreadCount,
        0,
      );
      if (unreadSumRef.current !== unreadSum) {
        unreadSumRef.current = unreadSum;
        notifyChatUnreadUpdated();
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      if (signal?.aborted) return;
      setLoadingList(false);
    }
  }, []);

  const loadMessages = useCallback(async (conversationId: string, soft = false) => {
    if (!soft) setLoadingMessages(true);

    try {
      const lastPersisted = soft
        ? [...messagesRef.current].reverse().find((m) => !m.id.startsWith("temp-"))
        : undefined;
      const params = new URLSearchParams();
      if (lastPersisted) {
        params.set("after", lastPersisted.createdAt);
      }
      if (!soft) params.set("markRead", "1");
      const qs = params.toString();
      const res = await fetch(
        `/api/chat/conversations/${conversationId}/messages${qs ? `?${qs}` : ""}`,
        { cache: "no-store", signal: abortRef.current?.signal },
      );

      if (!res.ok) {
        if (!soft) setMessagesError("Could not load messages.");
        return;
      }
      setMessagesError("");
      if (res.ok) {
        const data: {
          messages: ChatMessage[];
          peerReadAts?: PeerReadAt[];
          hasMoreOlder?: boolean;
          pinned?: ChatMessage[];
        } = await res.json();
        if (selectedIdRef.current !== conversationId) {
          if (!soft) setLoadingMessages(false);
          return;
        }

        if (data.peerReadAts) setPeerReadAts(data.peerReadAts);

        if (soft && lastPersisted) {
          if (data.messages.length > 0) {
            setMessages((prev) => {
              const known = new Set(prev.map((m) => m.id));
              const incoming = data.messages.filter((m) => !known.has(m.id));
              if (incoming.length === 0) return prev;
              const incomingBodies = new Set(
                incoming.filter((m) => m.mine).map((m) => m.body),
              );
              const withoutMatchedTemps = prev.filter(
                (m) => !m.id.startsWith("temp-") || !incomingBodies.has(m.body),
              );
              const knownAfter = new Set(withoutMatchedTemps.map((m) => m.id));
              return [
                ...withoutMatchedTemps,
                ...incoming.filter((m) => !knownAfter.has(m.id)),
              ];
            });
          }
        } else {
          setMessages((prev) => {
            const temps = prev.filter((m) => m.id.startsWith("temp-"));
            if (temps.length === 0) return data.messages;
            const bodies = new Set(
              data.messages.filter((m) => m.mine).map((m) => m.body),
            );
            const pendingTemps = temps.filter((t) => !bodies.has(t.body));
            return [...data.messages, ...pendingTemps];
          });
          setHasMoreOlder(data.hasMoreOlder === true);
          if (data.pinned) setServerPinned(data.pinned);
          notifyChatUnreadUpdated();
        }
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      if (abortRef.current?.signal.aborted) return;
    } finally {
      if (!soft) setLoadingMessages(false);
    }
  }, []);

  const mergeIncomingMessages = useCallback((incoming: ChatMessage[]) => {
    if (incoming.length === 0) return;
    setMessages((prev) => {
      const known = new Set(prev.map((m) => m.id));
      const fresh = incoming.filter((m) => !known.has(m.id));
      if (fresh.length === 0) return prev;
      const incomingBodies = new Set(fresh.filter((m) => m.mine).map((m) => m.body));
      const withoutMatchedTemps = prev.filter(
        (m) => !m.id.startsWith("temp-") || !incomingBodies.has(m.body),
      );
      const knownAfter = new Set(withoutMatchedTemps.map((m) => m.id));
      return [
        ...withoutMatchedTemps,
        ...fresh.filter((m) => !knownAfter.has(m.id)),
      ];
    });
  }, []);

  const loadOlderMessages = useCallback(async (conversationId: string) => {
    const oldest = messagesRef.current.find((m) => !m.id.startsWith("temp-"));
    if (!oldest) return;
    setLoadingOlder(true);
    try {
      const params = new URLSearchParams({ before: oldest.createdAt });
      const res = await fetch(
        `/api/chat/conversations/${conversationId}/messages?${params}`,
        { cache: "no-store" },
      );
      if (!res.ok) return;
      const data: { messages: ChatMessage[]; hasMoreOlder?: boolean } = await res.json();
      if (selectedIdRef.current !== conversationId) return;
      setHasMoreOlder(data.hasMoreOlder === true);
      skipScrollRef.current = true;
      setMessages((prev) => {
        const known = new Set(prev.map((m) => m.id));
        const older = data.messages.filter((m) => !known.has(m.id));
        return older.length === 0 ? prev : [...older, ...prev];
      });
    } finally {
      setLoadingOlder(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    abortRef.current = controller;
    void loadConversations(controller.signal);
    return () => {
      controller.abort();
      if (abortRef.current === controller) {
        abortRef.current = null;
      }
    };
  }, [loadConversations]);

  useEffect(() => {
    if (!selectedId) {
      setMessages([]);
      setPeerReadAts([]);
      setServerPinned([]);
      setHasMoreOlder(false);
      setReplyTo(null);
      setLoadingMessages(false);
      return;
    }
    setLoadingMessages(true);
    setMessagesError("");
    setMessages([]);
    setHasMoreOlder(false);
    setServerPinned([]);
    setPendingFiles((current) => {
      current.forEach((file) => {
        if (file.previewUrl) URL.revokeObjectURL(file.previewUrl);
      });
      return [];
    });
    void loadMessages(selectedId);
  }, [selectedId, loadMessages]);

  // Pause chat polling when user navigates away so other page APIs can run.
  useEffect(() => {
    const pause = () => setPollPaused(true);
    const resume = () => {
      if (document.visibilityState === "visible") setPollPaused(false);
    };
    window.addEventListener("navigation-start", pause);
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden") setPollPaused(true);
      else setPollPaused(false);
    });
    window.addEventListener("focus", resume);
    return () => {
      window.removeEventListener("navigation-start", pause);
      window.removeEventListener("focus", resume);
    };
  }, []);

  useEffect(() => {
    if (pollPaused) return;

    let listBusy = false;
    const listPoll = setInterval(() => {
      if (document.visibilityState === "hidden") return;
      if (listBusy) return;
      listBusy = true;
      void loadConversations().finally(() => {
        listBusy = false;
      });
    }, CHAT_LIST_POLL_MS);

    return () => {
      clearInterval(listPoll);
    };
  }, [pollPaused, loadConversations]);

  useEffect(() => {
    if (pollPaused || !selectedId || loadingMessages) {
      streamEnabledRef.current = false;
      return;
    }

    let eventSource: EventSource | null = null;
    let fallbackTimer: ReturnType<typeof setInterval> | undefined;
    let reconnectTimer: ReturnType<typeof setTimeout> | undefined;
    let stopped = false;
    let reconnects = 0;

    function startFallbackPoll() {
      if (fallbackTimer || stopped) return;
      streamEnabledRef.current = false;
      fallbackTimer = setInterval(() => {
        if (document.visibilityState === "hidden") return;
        if (!selectedIdRef.current) return;
        void loadMessages(selectedIdRef.current, true);
      }, CHAT_MESSAGE_POLL_MS);
    }

    function connectStream() {
      if (stopped) return;
      const lastPersisted = [...messagesRef.current]
        .reverse()
        .find((m) => !m.id.startsWith("temp-"));
      const qs = lastPersisted
        ? `?after=${encodeURIComponent(lastPersisted.createdAt)}`
        : "";
      eventSource = new EventSource(
        `/api/chat/conversations/${selectedId}/events${qs}`,
      );
      streamEnabledRef.current = true;

      eventSource.addEventListener("messages", (event) => {
        try {
          const data = JSON.parse((event as MessageEvent).data) as {
            messages?: ChatMessage[];
          };
          if (data.messages) mergeIncomingMessages(data.messages);
        } catch {
          // Ignore malformed events.
        }
      });
      eventSource.addEventListener("receipts", (event) => {
        try {
          const data = JSON.parse((event as MessageEvent).data) as {
            peerReadAts?: PeerReadAt[];
          };
          if (data.peerReadAts) setPeerReadAts(data.peerReadAts);
        } catch {
          // Ignore malformed events.
        }
      });
      eventSource.onerror = () => {
        eventSource?.close();
        eventSource = null;
        streamEnabledRef.current = false;
        if (stopped) return;
        reconnects += 1;
        if (reconnects > 8) {
          startFallbackPoll();
          return;
        }
        reconnectTimer = setTimeout(connectStream, 1000);
      };
    }

    if (typeof EventSource === "undefined") {
      startFallbackPoll();
    } else {
      connectStream();
    }

    return () => {
      stopped = true;
      streamEnabledRef.current = false;
      eventSource?.close();
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (fallbackTimer) clearInterval(fallbackTimer);
    };
  }, [pollPaused, selectedId, loadingMessages, loadMessages, mergeIncomingMessages]);

  useEffect(() => {
    if (loadingOlder) return;
    messagesEndRef.current?.scrollIntoView({ behavior: "auto" });
  }, [selectedId]);

  useEffect(() => {
    if (skipScrollRef.current) {
      skipScrollRef.current = false;
      return;
    }
    if (loadingOlder) return;
    const last = messages[messages.length - 1];
    if (!last) return;
    messagesEndRef.current?.scrollIntoView({ behavior: "auto" });
  }, [messages, loadingOlder]);

  useEffect(() => {
    if (!contextMenu) return;
    const close = () => setContextMenu(null);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("click", close);
    window.addEventListener("scroll", close, true);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("click", close);
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("keydown", onKey);
    };
  }, [contextMenu]);

  const filteredConversations = useMemo(() => {
    const q = listSearch.trim().toLowerCase();
    if (!q) return conversations;
    return conversations.filter((c) => {
      const haystack = [
        c.name,
        c.lastMessage?.body,
        c.peer?.username,
        ...(c.members ?? []).map((m) => m.firstName),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [conversations, listSearch]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        u.firstName.toLowerCase().includes(q) ||
        u.username.toLowerCase().includes(q) ||
        u.role.toLowerCase().includes(q),
    );
  }, [users, userSearch]);

  const peerReadValues = useMemo(
    () => peerReadAts.map((p) => p.lastReadAt),
    [peerReadAts],
  );

  async function startDirectChat(userId: string) {
    setError("");
    const res = await fetch("/api/chat/conversations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "DIRECT", userId }),
    });
    if (!res.ok) {
      setError("Could not start chat.");
      return;
    }
    const data: { id: string } = await res.json();
    setShowNewChat(false);
    setUserSearch("");
    await loadConversations();
    setSelectedId(data.id);
  }

  async function createGroup(e: FormEvent) {
    e.preventDefault();
    if (!groupName.trim() || selectedMemberIds.length === 0) return;
    setError("");
    const res = await fetch("/api/chat/conversations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "GROUP",
        name: groupName.trim(),
        memberIds: selectedMemberIds,
      }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => null);
      setError(
        typeof data?.error === "string" ? data.error : "Could not create group.",
      );
      return;
    }
    const data: { id: string } = await res.json();
    setShowNewGroup(false);
    setGroupName("");
    setSelectedMemberIds([]);
    setUserSearch("");
    await loadConversations();
    setSelectedId(data.id);
  }

  async function addMembers(e: FormEvent) {
    e.preventDefault();
    if (!selectedId || selectedMemberIds.length === 0) return;
    setError("");
    const res = await fetch(`/api/chat/conversations/${selectedId}/members`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ memberIds: selectedMemberIds }),
    });
    if (!res.ok) {
      setError("Could not add members.");
      return;
    }
    setShowAddMembers(false);
    setSelectedMemberIds([]);
    setUserSearch("");
    await loadConversations();
  }

  function openRenameGroup() {
    if (!selected || selected.type !== "GROUP") return;
    setError("");
    setRenameDraft(selected.groupName?.trim() || selected.name);
    setShowRenameGroup(true);
  }

  async function renameGroup(e: FormEvent) {
    e.preventDefault();
    if (!selectedId || !renameDraft.trim()) return;
    const conversationId = selectedId;
    const name = renameDraft.trim();
    setError("");
    const res = await fetch(`/api/chat/conversations/${conversationId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    });
    if (!res.ok) {
      setError("Could not rename group.");
      return;
    }
    setConversations((prev) =>
      prev.map((chat) =>
        chat.id === conversationId
          ? { ...chat, name, groupName: name }
          : chat,
      ),
    );
    setShowRenameGroup(false);
  }

  async function deleteConversation(chat: ChatConversation) {
    const ok = await confirm({
      action: "delete",
      title: `Delete "${chat.name}"?`,
      description:
        chat.type === "GROUP"
          ? "This removes the group and every message for all members."
          : "This removes this chat and every message for both people.",
      confirmLabel: "Delete chat",
    });
    if (!ok) return;
    setError("");
    const res = await fetch(`/api/chat/conversations/${chat.id}`, {
      method: "DELETE",
    });
    if (!res.ok) {
      setError("Could not delete chat.");
      return;
    }
    setConversations((prev) => prev.filter((item) => item.id !== chat.id));
    if (selectedIdRef.current === chat.id) {
      setSelectedId(null);
      setMessages([]);
      setPeerReadAts([]);
      setReplyTo(null);
    }
    notifyChatUnreadUpdated();
  }

  function addFiles(list: File[]) {
    if (list.length === 0) return;
    const room = CHAT_MAX_FILES - pendingFiles.length;
    if (room <= 0) {
      setError(`You can attach up to ${CHAT_MAX_FILES} files.`);
      return;
    }
    const accepted: PendingAttachment[] = [];
    let problem = "";
    for (const file of list.slice(0, room)) {
      const name = chatFileName(file.name, file.type);
      const fileProblem = chatFileError({ name, type: file.type, size: file.size });
      if (fileProblem) {
        problem = fileProblem;
        continue;
      }
      const named =
        file.name === name ? file : new File([file], name, { type: file.type || "image/png" });
      accepted.push({
        id: `file-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        file: named,
        previewUrl: named.type.startsWith("image/") ? URL.createObjectURL(named) : null,
      });
    }
    if (list.length > room) problem = `You can attach up to ${CHAT_MAX_FILES} files.`;
    if (problem) setError(problem);
    else setError("");
    if (accepted.length === 0) return;
    setPendingFiles((current) => [...current, ...accepted].slice(0, CHAT_MAX_FILES));
  }

  function removePendingFile(id: string) {
    setPendingFiles((current) => {
      const target = current.find((file) => file.id === id);
      if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl);
      return current.filter((file) => file.id !== id);
    });
  }

  async function sendMessage(e: FormEvent) {
    e.preventDefault();
    const files = pendingFiles;
    if (!selectedId || sending || (!draft.trim() && files.length === 0)) return;
    const conversationId = selectedId;
    const body = draft.trim();
    const replySnapshot = replyTo;
    const preview = messagePreview(
      body,
      files.map((file) => ({ mimeType: file.file.type, fileName: file.file.name })),
    );
    setDraft("");
    setPendingFiles([]);
    setReplyTo(null);
    setError("");
    setSending(true);

    const optimistic: ChatMessage = {
      id: `temp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      body,
      createdAt: new Date().toISOString(),
      senderId: session?.user?.id ?? "",
      senderName: session?.user?.firstName ?? "You",
      senderUsername: session?.user?.username ?? "",
      mine: true,
      attachments: files.map((file) => ({
        id: file.id,
        fileName: file.file.name,
        mimeType: file.file.type,
        sizeBytes: file.file.size,
        previewUrl: file.previewUrl ?? undefined,
      })),
      replyTo: replySnapshot
        ? {
            id: replySnapshot.id,
            body: replySnapshot.deleted
              ? "This message was deleted"
              : replySnapshot.body || attachmentLabel(replySnapshot.attachments ?? []),
            senderId: replySnapshot.senderId,
            senderName: replySnapshot.senderName,
          }
        : null,
    };
    setMessages((prev) => [...prev, optimistic]);
    setConversations((prev) => {
      const next = prev.map((chat) =>
        chat.id === conversationId
          ? {
              ...chat,
              updatedAt: optimistic.createdAt,
              lastMessage: {
                id: optimistic.id,
                body,
                preview,
                createdAt: optimistic.createdAt,
                senderId: optimistic.senderId,
                senderName: optimistic.senderName,
              },
            }
          : chat,
      );
      return [...next].sort(
        (a, b) =>
          new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
      );
    });

    try {
      const form = new FormData();
      form.set("body", body);
      if (replySnapshot?.id) form.set("replyToId", replySnapshot.id);
      for (const file of files) form.append("files", file.file);
      const res = await fetch(`/api/chat/conversations/${conversationId}/messages`, {
        method: "POST",
        body: form,
      });
      const saved = (await res.json().catch(() => null)) as ChatMessage & { error?: string } | null;
      if (!res.ok || !saved || !("id" in saved)) {
        throw new Error(saved && typeof saved.error === "string" ? saved.error : "Failed to send message.");
      }
      files.forEach((file) => {
        if (file.previewUrl) URL.revokeObjectURL(file.previewUrl);
      });
      setMessages((prev) => prev.map((m) => (m.id === optimistic.id ? saved : m)));
    } catch (error) {
      setMessages((prev) => prev.filter((m) => m.id !== optimistic.id));
      setDraft(body);
      setPendingFiles(files);
      if (replySnapshot) setReplyTo(replySnapshot);
      setError(error instanceof Error ? error.message : "Failed to send message.");
    } finally {
      setSending(false);
    }
  }

  async function messageAction(
    messageId: string,
    action: "pin" | "unpin" | "delete",
  ) {
    const res = await fetch(`/api/chat/messages/${messageId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    if (!res.ok) return;
    if (action === "delete") {
      setMessages((prev) =>
        prev.map((m) =>
          m.id === messageId
            ? { ...m, deleted: true, body: "", pinned: false }
            : m,
        ),
      );
    } else {
      setMessages((prev) =>
        prev.map((m) =>
          m.id === messageId
            ? {
                ...m,
                pinned: action === "pin",
                pinnedAt: action === "pin" ? new Date().toISOString() : null,
              }
            : m,
        ),
      );
    }
  }

  async function forwardTo(conversationId: string) {
    if (!forwardMessage || forwardMessage.deleted) return;
    const res = await fetch(`/api/chat/conversations/${conversationId}/messages`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        body: forwardMessage.body,
        forwarded: true,
        forwardFromMessageId: forwardMessage.id,
      }),
    });
    setShowForward(false);
    setForwardMessage(null);
    if (res.ok) {
      await loadConversations();
      setSelectedId(conversationId);
    } else {
      setError("Could not forward message.");
    }
  }

  function toggleMember(id: string) {
    setSelectedMemberIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }

  function openContextMenu(e: ReactMouseEvent<HTMLElement>, message: ChatMessage) {
    e.preventDefault();
    e.stopPropagation();
    if (message.id.startsWith("temp-") || message.deleted) return;

    const pane = chatPaneRef.current;
    if (!pane) return;

    const paneRect = pane.getBoundingClientRect();
    const bubbleRect = e.currentTarget.getBoundingClientRect();
    const menuW = 132;
    const itemCount =
      4 + (message.mine && !message.deleted ? 1 : 0);
    const menuH = 6 + itemCount * 30;
    const pad = 8;
    const gap = 6;

    // Sit in the empty space beside the bubble (left of yours, right of theirs).
    let x = message.mine
      ? bubbleRect.left - paneRect.left - menuW - gap
      : bubbleRect.right - paneRect.left + gap;
    let y =
      bubbleRect.top -
      paneRect.top +
      Math.max(0, (bubbleRect.height - menuH) / 2);

    // If beside doesn't fit, tuck over the bubble near the click.
    if (x < pad || x + menuW > paneRect.width - pad) {
      x = Math.min(
        Math.max(pad, e.clientX - paneRect.left - menuW / 2),
        paneRect.width - menuW - pad,
      );
      y = bubbleRect.top - paneRect.top - menuH - gap;
      if (y < pad) y = bubbleRect.bottom - paneRect.top + gap;
    }

    x = Math.max(pad, Math.min(x, paneRect.width - menuW - pad));
    y = Math.max(pad, Math.min(y, paneRect.height - menuH - pad));

    setContextMenu({ x, y, message });
  }

  const headerOnline =
    selected?.type === "DIRECT"
      ? selected.peer?.online
      : selected?.members.some((m) => m.id !== session?.user?.id && m.online);

  const availableForGroup = useMemo(() => {
    if (!selected || selected.type !== "GROUP") return filteredUsers;
    const existing = new Set(selected.members.map((m) => m.id));
    return filteredUsers.filter((u) => !existing.has(u.id));
  }, [filteredUsers, selected]);

  return (
    <div className="chat-app flex h-[calc(100dvh-6.25rem)] min-h-[520px] overflow-hidden rounded-xl border border-[#e4e7ec] bg-white shadow-[var(--shadow-card)]">
      {/* Sidebar */}
      <aside
        className={cn(
          "flex w-full shrink-0 flex-col border-r border-[#e4e7ec] bg-[#f8fafc] md:w-[220px]",
          selectedId ? "hidden md:flex" : "flex",
        )}
      >
        <div className="border-b border-[#e4e7ec] bg-white px-2.5 py-2.5">
          <div className="flex items-center justify-between gap-2">
            <p className="min-w-0 text-[12px] font-medium leading-none tracking-tight text-ink">
              Chats
            </p>
            <div className="flex items-center gap-1">
              <Button
                type="button"
                size="icon"
                variant="outline"
                className="h-7 w-7 rounded-md border-border text-muted-foreground hover:border-primary/30 hover:bg-primary/5 hover:text-primary"
                onClick={() => {
                  setError("");
                  setUserSearch("");
                  setShowNewChat(true);
                  void loadUsers();
                }}
                aria-label="New chat"
                title="New chat"
              >
                <Plus className="h-3.5 w-3.5" />
              </Button>
              {canManageGroups && (
                <Button
                  type="button"
                  size="icon"
                  variant="outline"
                  className="h-7 w-7 rounded-md border-border text-muted-foreground hover:border-primary/30 hover:bg-primary/5 hover:text-primary"
                  onClick={() => {
                    setError("");
                    setGroupName("");
                    setSelectedMemberIds([]);
                    setUserSearch("");
                    setShowNewGroup(true);
                    void loadUsers();
                  }}
                  aria-label="New group"
                  title="New group"
                >
                  <Users className="h-3.5 w-3.5" />
                </Button>
              )}
            </div>
          </div>
          <div className="relative mt-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={listSearch}
              onChange={(e) => setListSearch(e.target.value)}
              placeholder="Search conversations..."
              className="h-8 rounded-lg border-border bg-canvas-soft pl-9 text-[12px] shadow-none placeholder:text-muted-foreground/80 focus-visible:bg-card"
            />
          </div>
        </div>

        <div className="sidebar-scroll flex-1 overflow-y-auto px-1.5 py-1.5">
          {loadingList ? (
            <div className="space-y-2 px-2 py-4">
              {[1, 2, 3, 4].map((i) => (
                <div
                  key={i}
                  className="flex animate-pulse items-center gap-3 rounded-xl px-3 py-3"
                >
                  <div className="h-11 w-11 rounded-full bg-slate-200" />
                  <div className="flex-1 space-y-2">
                    <div className="h-3 w-1/2 rounded bg-slate-200" />
                    <div className="h-2.5 w-full rounded bg-slate-100" />
                  </div>
                </div>
              ))}
            </div>
          ) : filteredConversations.length === 0 ? (
            <div className="flex flex-col items-center px-6 py-16 text-center">
              <span className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                <MessageCircle className="h-7 w-7" />
              </span>
              <p className="text-sm font-medium text-slate-700">No chats yet</p>
              <p className="mt-1 text-xs text-slate-500">
                Start a conversation with your team.
              </p>
            </div>
          ) : (
            filteredConversations.map((chat) => {
              const active = chat.id === selectedId;
              const online =
                chat.type === "DIRECT"
                  ? !!chat.peer?.online
                  : chat.members.some(
                      (m) => m.id !== session?.user?.id && m.online,
                    );
              return (
                <div
                  key={chat.id}
                  className={cn(
                    "group mb-0.5 flex w-full items-center rounded-lg transition-colors",
                    active ? "bg-primary text-white" : "hover:bg-white",
                  )}
                >
                  <button
                    type="button"
                    onClick={() => setSelectedId(chat.id)}
                    className="flex min-w-0 flex-1 items-center gap-2 px-2 py-1.5 text-left"
                  >
                    <Avatar
                      name={chat.name}
                      username={chat.peer?.username}
                      isGroup={chat.type === "GROUP"}
                      online={online}
                      onDark={active}
                      size="sm"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center justify-between gap-2">
                        <span
                          className={cn(
                            "chat-title truncate font-semibold",
                            active ? "text-white" : "text-slate-900",
                          )}
                        >
                          {chat.name}
                        </span>
                        <span
                          className={cn(
                            "chat-date shrink-0",
                            active ? "text-white/70" : "text-slate-400",
                            chat.unreadCount > 0 &&
                              !active &&
                              "font-semibold text-primary",
                          )}
                        >
                          {chat.lastMessage
                            ? formatListTime(chat.lastMessage.createdAt)
                            : ""}
                        </span>
                      </span>
                      <span className="mt-0.5 flex items-center justify-between gap-2">
                        <span
                          className={cn(
                            "chat-preview truncate",
                            active ? "text-white/75" : "text-slate-500",
                            chat.unreadCount > 0 &&
                              !active &&
                              "font-medium text-slate-700",
                          )}
                        >
                          {chat.lastMessage
                            ? `${chat.lastMessage.senderId === session?.user?.id ? "You: " : ""}${chat.lastMessage.preview || chat.lastMessage.body || "Attachment"}`
                            : "No messages yet"}
                        </span>
                        {chat.unreadCount > 0 && (
                          <span
                            className={cn(
                              "flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[10px] font-bold",
                              active
                                ? "bg-white text-primary"
                                : "bg-primary text-white",
                            )}
                          >
                            {chat.unreadCount > 99 ? "99+" : chat.unreadCount}
                          </span>
                        )}
                      </span>
                    </span>
                  </button>
                  {canManageGroups && (
                    <button
                      type="button"
                      className={cn(
                        "mr-2 shrink-0 rounded-lg p-1.5 transition-opacity focus-visible:opacity-100",
                        "opacity-100 md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100",
                        active
                          ? "text-white/80 hover:bg-white/15 hover:text-white"
                          : "text-slate-400 hover:bg-red-50 hover:text-red-600",
                      )}
                      aria-label={`Delete ${chat.name}`}
                      title="Delete chat"
                      onClick={() => void deleteConversation(chat)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              );
            })
          )}
        </div>
      </aside>

      {/* Conversation pane */}
      <section
        ref={chatPaneRef}
        className={cn(
          "relative flex min-w-0 flex-1 flex-col overflow-hidden bg-canvas",
          !selectedId ? "hidden md:flex" : "flex",
        )}
      >
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-40"
          style={{
            backgroundImage:
              "radial-gradient(circle at 1px 1px, rgb(16 24 40 / 0.06) 1px, transparent 0)",
            backgroundSize: "20px 20px",
          }}
        />

        {!selected ? (
          <div className="relative z-10 flex flex-1 flex-col items-center justify-center gap-4 px-6 text-center">
            <span className="flex h-20 w-20 items-center justify-center rounded-3xl bg-white text-primary shadow-[var(--shadow-card)] ring-1 ring-slate-200/80">
              <MessageCircle className="h-9 w-9" />
            </span>
            <div>
              <h2 className="text-lg font-medium tracking-tight text-slate-800">
                Your workspace inbox
              </h2>
              <p className="mx-auto mt-2 max-w-sm text-[13px] text-slate-500">
                Select a conversation or start a new chat to message your team.
              </p>
            </div>
          </div>
        ) : (
          <>
            <header className="relative z-10 flex items-center justify-between gap-3 border-b border-slate-200/80 bg-white/95 px-3 py-3 backdrop-blur-md sm:px-5">
              <div className="flex min-w-0 items-center gap-3">
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  className="h-9 w-9 shrink-0 rounded-full md:hidden"
                  onClick={() => setSelectedId(null)}
                  aria-label="Back to chats"
                >
                  <ArrowLeft className="h-4 w-4" />
                </Button>
                <Avatar
                  name={selected.name}
                  username={selected.peer?.username}
                  isGroup={selected.type === "GROUP"}
                  online={!!headerOnline}
                  size="sm"
                />
                <div className="min-w-0">
                  {canManageGroups && selected.type === "GROUP" ? (
                    <button
                      type="button"
                      className="chat-title flex max-w-full items-center gap-1 truncate font-semibold text-slate-900 hover:text-primary"
                      onClick={openRenameGroup}
                      title="Rename group"
                    >
                      <span className="truncate">{selected.name}</span>
                      <Pencil className="h-3 w-3 shrink-0 text-slate-400" />
                    </button>
                  ) : (
                    <p className="chat-title truncate font-semibold text-slate-900">
                      {selected.name}
                    </p>
                  )}
                  <p className="flex items-center gap-1.5 text-xs">
                    <span
                      className={cn(
                        "inline-block h-1.5 w-1.5 rounded-full",
                        headerOnline ? "bg-emerald-500" : "bg-slate-300",
                      )}
                    />
                    <span
                      className={cn(
                        "font-medium",
                        headerOnline ? "text-emerald-600" : "text-slate-400",
                      )}
                    >
                      {headerOnline ? "Online" : "Offline"}
                    </span>
                    {selected.type === "GROUP" && (
                      <span className="text-slate-400">
                        · {selected.memberCount} members
                      </span>
                    )}
                  </p>
                </div>
              </div>
              {canManageGroups && selected.type === "GROUP" && (
                <div className="flex shrink-0 items-center gap-1.5">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="rounded-full border-slate-200 px-2.5 sm:px-3"
                    onClick={openRenameGroup}
                    aria-label="Rename group"
                  >
                    <Pencil className="h-4 w-4 sm:mr-1.5" />
                    <span className="hidden sm:inline">Rename</span>
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="rounded-full border-slate-200 px-2.5 sm:px-3"
                    onClick={() => {
                      setError("");
                      setSelectedMemberIds([]);
                      setUserSearch("");
                      setShowAddMembers(true);
                      void loadUsers();
                    }}
                    aria-label="Add members"
                  >
                    <UserPlus className="h-4 w-4 sm:mr-1.5" />
                    <span className="hidden sm:inline">Add</span>
                  </Button>
                </div>
              )}
            </header>

            {pinnedMessages.length > 0 && (
              <div className="relative z-10 space-y-1 border-b border-slate-200/80 bg-white/90 px-3 py-2">
                {pinnedMessages.map((pin) => (
                  <button
                    key={pin.id}
                    type="button"
                    className="flex w-full items-start gap-2 rounded-lg bg-primary/5 px-3 py-2 text-left text-xs ring-1 ring-primary/10"
                    onClick={() =>
                      document
                        .getElementById(`msg-${pin.id}`)
                        ?.scrollIntoView({ behavior: "smooth", block: "center" })
                    }
                  >
                    <Pin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                    <span className="min-w-0">
                      <span className="font-semibold text-primary">Pinned</span>
                      <span className="mt-0.5 block truncate text-slate-600">
                        {pin.body || attachmentLabel(pin.attachments ?? []) || "Attachment"}
                      </span>
                    </span>
                  </button>
                ))}
              </div>
            )}

            <div className="relative z-10 flex-1 space-y-px overflow-y-auto px-3 py-2.5 sm:px-5">
              {hasMoreOlder && messages.length > 0 && (
                <div className="mb-2 flex justify-center">
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="h-7 rounded-full text-[11px] text-slate-500"
                    disabled={loadingOlder}
                    onClick={() =>
                      selectedId ? void loadOlderMessages(selectedId) : undefined
                    }
                  >
                    {loadingOlder ? "Loading..." : "Load earlier messages"}
                  </Button>
                </div>
              )}
              {loadingMessages && messages.length === 0 ? (
                <p className="py-10 text-center text-sm text-slate-500">
                  Loading messages...
                </p>
              ) : messages.length === 0 ? (
                <p className="mx-auto max-w-xs rounded-2xl bg-white/90 px-4 py-3 text-center text-xs text-slate-500 shadow-sm ring-1 ring-slate-200/70">
                  {messagesError || "Say hello to start the conversation."}
                </p>
              ) : (
                messages.map((message, index) => {
                  const prev = messages[index - 1];
                  const showDay =
                    !prev || !sameDay(prev.createdAt, message.createdAt);
                  const showAvatar =
                    !message.mine &&
                    (!prev ||
                      prev.senderId !== message.senderId ||
                      showDay);
                  const receipt = receiptStatusForMessage({
                    mine: message.mine,
                    pending: message.id.startsWith("temp-"),
                    createdAt: message.createdAt,
                    peerReadAts: peerReadValues,
                  });

                  return (
                    <div key={message.id} id={`msg-${message.id}`}>
                      {showDay && (
                        <DayDivider label={formatDayLabel(message.createdAt)} />
                      )}
                      <div
                        className={cn(
                          "flex items-end gap-1.5",
                          message.mine ? "justify-end" : "justify-start",
                          showAvatar ? "mt-1.5" : "mt-px",
                        )}
                      >
                        {!message.mine && (
                          <span className={cn(!showAvatar && "invisible")}>
                            <Avatar
                              name={message.senderName}
                              username={message.senderUsername}
                              size="xs"
                            />
                          </span>
                        )}
                        <div
                          className={cn(
                            "max-w-[min(72%,22rem)] px-2.5 py-1 shadow-sm",
                            message.mine
                              ? "rounded-2xl rounded-br-md bg-primary text-white"
                              : "rounded-2xl rounded-bl-md bg-white text-slate-800 ring-1 ring-slate-200/70",
                          )}
                          onContextMenu={(e) => openContextMenu(e, message)}
                        >
                          {!message.mine &&
                            selected.type === "GROUP" &&
                            showAvatar && (
                              <p
                                className={cn(
                                  "mb-0.5 text-[10px] font-semibold",
                                  groupSenderNameClass(message.senderId),
                                )}
                              >
                                {message.senderName}
                              </p>
                            )}
                          {message.forwarded && !message.deleted && (
                            <p
                              className={cn(
                                "mb-0.5 flex items-center gap-1 text-[9px] italic",
                                message.mine ? "text-white/70" : "text-slate-500",
                              )}
                            >
                              <Forward className="h-2.5 w-2.5" /> Forwarded
                            </p>
                          )}
                          {message.replyTo && !message.deleted && (
                            <div
                              className={cn(
                                "mb-1 rounded border-l-[3px] px-1.5 py-0.5",
                                message.mine
                                  ? "border-white/70 bg-white/10"
                                  : "border-primary bg-primary/5",
                              )}
                            >
                              <p
                                className={cn(
                                  "text-[10px] font-semibold",
                                  message.mine
                                    ? "text-white"
                                    : selected.type === "GROUP"
                                      ? groupSenderNameClass(
                                          message.replyTo.senderId,
                                        )
                                      : "text-primary",
                                )}
                              >
                                {message.replyTo.senderName}
                              </p>
                              <p
                                className={cn(
                                  "truncate text-[10px]",
                                  message.mine ? "text-white/80" : "text-slate-600",
                                )}
                              >
                                {message.replyTo.body}
                              </p>
                            </div>
                          )}
                          {message.deleted ? (
                            <p
                              className={cn(
                                "text-[12px] italic",
                                message.mine ? "text-white/70" : "text-slate-500",
                              )}
                            >
                              This message was deleted
                            </p>
                          ) : (
                            <>
                              {message.attachments && message.attachments.length > 0 && (
                                <MessageFiles files={message.attachments} mine={message.mine} />
                              )}
                              {message.body ? (
                                <p className="chat-body allow-select whitespace-pre-wrap break-words">
                                  {message.body}
                                </p>
                              ) : null}
                            </>
                          )}
                          <p
                            className={cn(
                              "chat-date mt-0.5 flex items-center justify-end gap-0.5 leading-none",
                              message.mine ? "text-white/65" : "text-slate-400",
                            )}
                          >
                            {message.pinned && !message.deleted && (
                              <Pin
                                className={cn(
                                  "mr-0.5 h-2.5 w-2.5",
                                  message.mine ? "text-white/80" : "text-primary",
                                )}
                              />
                            )}
                            {formatMessageTime(message.createdAt)}
                            {message.mine && !message.deleted && (
                              <ReceiptTicks status={receipt} />
                            )}
                          </p>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={messagesEndRef} />
            </div>

            {replyTo && (
              <div className="relative z-10 flex items-center gap-2 border-t border-slate-200 bg-white px-3 py-2">
                <div className="min-w-0 flex-1 rounded-lg border-l-4 border-primary bg-primary/5 px-3 py-2">
                  <p
                    className={cn(
                      "text-xs font-semibold",
                      selected?.type === "GROUP"
                        ? groupSenderNameClass(replyTo.senderId)
                        : "text-primary",
                    )}
                  >
                    Replying to {replyTo.senderName}
                  </p>
                  <p className="truncate text-xs text-slate-600">
                    {replyTo.deleted
                      ? "This message was deleted"
                      : replyTo.body || attachmentLabel(replyTo.attachments ?? []) || "Attachment"}
                  </p>
                </div>
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  className="h-8 w-8 rounded-full"
                  onClick={() => setReplyTo(null)}
                  aria-label="Cancel reply"
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
            )}

            <form
              onSubmit={sendMessage}
              className="relative z-10 border-t border-[#e4e7ec] bg-white px-3 py-3 sm:px-4"
            >
              {pendingFiles.length > 0 && (
                <div className="mb-2 flex flex-wrap gap-2">
                  {pendingFiles.map((file) => (
                    <div
                      key={file.id}
                      className="flex max-w-[220px] items-center gap-2 rounded-lg border border-[#e4e7ec] bg-[#f8fafc] p-1.5"
                    >
                      {file.previewUrl ? (
                        <img
                          src={file.previewUrl}
                          alt=""
                          className="h-10 w-10 rounded-md object-cover"
                        />
                      ) : (
                        <span className="flex h-10 w-10 items-center justify-center rounded-md bg-white text-[#1b5c40]">
                          <FileText className="h-4 w-4" />
                        </span>
                      )}
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[12px] font-medium text-[#101828]">
                          {file.file.name}
                        </span>
                        <span className="block text-[11px] text-[#667085]">
                          {formatFileSize(file.file.size)}
                        </span>
                      </span>
                      <button
                        type="button"
                        className="rounded-md p-1 text-[#667085] hover:bg-white hover:text-[#101828]"
                        onClick={() => removePendingFile(file.id)}
                        aria-label={`Remove ${file.file.name}`}
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
              <div className="flex items-end gap-1.5 rounded-xl border border-[#e4e7ec] bg-[#f8fafc] p-1.5">
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  accept={CHAT_FILE_ACCEPT}
                  className="hidden"
                  onChange={(e) => {
                    addFiles(Array.from(e.target.files ?? []));
                    e.target.value = "";
                  }}
                />
                <button
                  type="button"
                  className="mb-0.5 flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-[12px] font-medium text-[#344054] hover:bg-white"
                  onClick={() => fileInputRef.current?.click()}
                  aria-label="Attach a photo or document"
                >
                  <Paperclip className="h-4 w-4" />
                  Attach
                </button>
                <Textarea
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder="Type a message..."
                  rows={1}
                  className="min-h-[40px] max-h-32 flex-1 resize-none border-0 bg-transparent px-2 py-2 shadow-none focus-visible:ring-0"
                  onPaste={(e) => {
                    const images = Array.from(e.clipboardData.files).filter((file) =>
                      file.type.startsWith("image/"),
                    );
                    if (images.length === 0) {
                      for (const item of Array.from(e.clipboardData.items)) {
                        if (item.kind !== "file" || !item.type.startsWith("image/")) continue;
                        const file = item.getAsFile();
                        if (file) images.push(file);
                      }
                    }
                    if (images.length === 0) return;
                    e.preventDefault();
                    addFiles(images);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      void sendMessage(e as unknown as FormEvent);
                    }
                  }}
                />
                <Button
                  type="submit"
                  size="icon"
                  className="mb-0.5 h-9 w-9 shrink-0 rounded-lg"
                  disabled={sending || (!draft.trim() && pendingFiles.length === 0)}
                  aria-label="Send message"
                >
                  <Send className="h-4 w-4" />
                </Button>
              </div>
              <p className="mt-1.5 px-1 text-[11px] text-[#98a2b3]">
                PNG, JPG, PDF, documents, or paste a screenshot.
              </p>
              {error && (
                <p className="mt-2 text-center text-xs text-red-600">{error}</p>
              )}
            </form>
          </>
        )}

        {/* Message actions — stays inside chat pane */}
        {contextMenu && (
          <div
            className="absolute z-[80] w-[132px] overflow-hidden rounded-lg border border-slate-200 bg-white py-0.5 shadow-lg"
            style={{ left: contextMenu.x, top: contextMenu.y }}
            onClick={(e) => e.stopPropagation()}
          >
            {!contextMenu.message.deleted && (
              <>
                <button
                  type="button"
                  className="flex w-full items-center gap-2 px-2.5 py-1.5 text-left text-xs text-slate-700 hover:bg-slate-50"
                  onClick={() => {
                    setReplyTo(contextMenu.message);
                    setContextMenu(null);
                  }}
                >
                  <CornerUpLeft className="h-3.5 w-3.5 text-slate-400" /> Reply
                </button>
                <button
                  type="button"
                  className="flex w-full items-center gap-2 px-2.5 py-1.5 text-left text-xs text-slate-700 hover:bg-slate-50"
                  onClick={() => {
                    setForwardMessage(contextMenu.message);
                    setShowForward(true);
                    setContextMenu(null);
                  }}
                >
                  <Forward className="h-3.5 w-3.5 text-slate-400" /> Forward
                </button>
                <button
                  type="button"
                  className="flex w-full items-center gap-2 px-2.5 py-1.5 text-left text-xs text-slate-700 hover:bg-slate-50"
                  onClick={() => {
                    void navigator.clipboard.writeText(contextMenu.message.body);
                    setContextMenu(null);
                  }}
                >
                  <Copy className="h-3.5 w-3.5 text-slate-400" /> Copy
                </button>
                <button
                  type="button"
                  className="flex w-full items-center gap-2 px-2.5 py-1.5 text-left text-xs text-slate-700 hover:bg-slate-50"
                  onClick={() => {
                    void messageAction(
                      contextMenu.message.id,
                      contextMenu.message.pinned ? "unpin" : "pin",
                    );
                    setContextMenu(null);
                  }}
                >
                  <Pin className="h-3.5 w-3.5 text-slate-400" />
                  {contextMenu.message.pinned ? "Unpin" : "Pin"}
                </button>
              </>
            )}
            {contextMenu.message.mine && !contextMenu.message.deleted && (
              <button
                type="button"
                className="flex w-full items-center gap-2 px-2.5 py-1.5 text-left text-xs text-red-600 hover:bg-red-50"
                onClick={() => {
                  void messageAction(contextMenu.message.id, "delete");
                  setContextMenu(null);
                }}
              >
                <Trash2 className="h-3.5 w-3.5" /> Delete
              </button>
            )}
          </div>
        )}
      </section>

      {/* New chat */}
      <Dialog open={showNewChat} onOpenChange={setShowNewChat}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>New chat</DialogTitle>
          </DialogHeader>
          <Input
            value={userSearch}
            onChange={(e) => setUserSearch(e.target.value)}
            placeholder="Search people..."
            className="mb-3 rounded-full"
          />
          <div className="max-h-80 space-y-1 overflow-y-auto">
            {filteredUsers.map((user) => (
              <button
                key={user.id}
                type="button"
                onClick={() => void startDirectChat(user.id)}
                className="flex w-full items-center gap-3 rounded-xl px-2.5 py-2.5 text-left transition-colors hover:bg-slate-50"
              >
                <Avatar
                  name={user.firstName}
                  username={user.username}
                  online={user.online}
                  size="sm"
                />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-medium">
                    {user.firstName}
                  </span>
                  <span className="block text-[11px] text-slate-500">
                    @{user.username} · {user.online ? "Online" : "Offline"}
                  </span>
                </span>
              </button>
            ))}
          </div>
        </DialogContent>
      </Dialog>

      {/* Forward */}
      <Dialog open={showForward} onOpenChange={setShowForward}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Forward message</DialogTitle>
          </DialogHeader>
          <div className="max-h-80 space-y-1 overflow-y-auto">
            {conversations
              .filter((c) => c.id !== selectedId)
              .map((chat) => (
                <button
                  key={chat.id}
                  type="button"
                  onClick={() => void forwardTo(chat.id)}
                  className="flex w-full items-center gap-3 rounded-xl px-2.5 py-2.5 text-left hover:bg-slate-50"
                >
                  <Avatar
                    name={chat.name}
                    username={chat.peer?.username}
                    isGroup={chat.type === "GROUP"}
                    size="sm"
                  />
                  <span className="truncate text-[13px] font-medium">{chat.name}</span>
                </button>
              ))}
            {conversations.filter((c) => c.id !== selectedId).length === 0 && (
              <p className="py-6 text-center text-sm text-muted-foreground">
                No other chats to forward to.
              </p>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* New group */}
      <Dialog open={showNewGroup} onOpenChange={setShowNewGroup}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>New group</DialogTitle>
          </DialogHeader>
          <form onSubmit={createGroup} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="group-name">Group name</Label>
              <Input
                id="group-name"
                value={groupName}
                onChange={(e) => setGroupName(e.target.value)}
                required
              />
            </div>
            <div className="space-y-2">
              <Label>Add members</Label>
              <Input
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Search people..."
                className="rounded-full"
              />
              <div className="max-h-56 space-y-1 overflow-y-auto rounded-xl border p-2">
                {filteredUsers.map((user) => {
                  const checked = selectedMemberIds.includes(user.id);
                  return (
                    <label
                      key={user.id}
                      className={cn(
                        "flex cursor-pointer items-center gap-3 rounded-lg px-2 py-2 hover:bg-slate-50",
                        checked && "bg-primary/5",
                      )}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleMember(user.id)}
                        className="h-4 w-4 accent-primary"
                      />
                      <Avatar
                        name={user.firstName}
                        username={user.username}
                        online={user.online}
                        size="sm"
                      />
                      <span className="text-[13px] font-medium">{user.firstName}</span>
                    </label>
                  );
                })}
              </div>
            </div>
            {error && <p className="text-sm text-red-600">{error}</p>}
            <Button
              type="submit"
              className="w-full rounded-full"
              disabled={!groupName.trim() || selectedMemberIds.length === 0}
            >
              Create group
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Rename group */}
      <Dialog open={showRenameGroup} onOpenChange={setShowRenameGroup}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Rename group</DialogTitle>
          </DialogHeader>
          <form onSubmit={renameGroup} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="rename-group">Group name</Label>
              <Input
                id="rename-group"
                value={renameDraft}
                onChange={(e) => setRenameDraft(e.target.value)}
                maxLength={80}
                required
              />
            </div>
            {error && <p className="text-sm text-red-600">{error}</p>}
            <Button
              type="submit"
              className="w-full rounded-full"
              disabled={!renameDraft.trim()}
            >
              Save name
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Add members */}
      <Dialog open={showAddMembers} onOpenChange={setShowAddMembers}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Add members</DialogTitle>
          </DialogHeader>
          <form onSubmit={addMembers} className="space-y-4">
            <Input
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
              placeholder="Search people..."
              className="rounded-full"
            />
            <div className="max-h-56 space-y-1 overflow-y-auto rounded-xl border p-2">
              {availableForGroup.map((user) => {
                const checked = selectedMemberIds.includes(user.id);
                return (
                  <label
                    key={user.id}
                    className={cn(
                      "flex cursor-pointer items-center gap-3 rounded-lg px-2 py-2 hover:bg-slate-50",
                        checked && "bg-primary/5",
                      )}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleMember(user.id)}
                        className="h-4 w-4 accent-primary"
                      />
                      <Avatar
                        name={user.firstName}
                        username={user.username}
                        online={user.online}
                        size="sm"
                      />
                      <span className="text-[13px] font-medium">{user.firstName}</span>
                    </label>
                  );
                })}
            </div>
            {error && <p className="text-sm text-red-600">{error}</p>}
            <Button
              type="submit"
              className="w-full rounded-full"
              disabled={selectedMemberIds.length === 0}
            >
              Add selected
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
