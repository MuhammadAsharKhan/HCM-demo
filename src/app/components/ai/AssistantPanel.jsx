import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUpRight,
  CalendarCheck,
  CalendarDays,
  Clock3,
  History,
  RotateCcw,
  Search,
  SendHorizontal,
  ShieldCheck,
  Sparkles,
  Trash2,
  Users,
  Wallet,
  X,
} from "lucide-react";
import toast from "react-hot-toast";
import Logo from "@/components/brand/Logo";
import Button from "@/components/ui/Button";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import Modal from "@/components/ui/Modal";
import { ROLE_LABELS } from "@/config/menus";
import { useAuth } from "@/hooks/useAuth";
import { MESSAGE_LIMIT } from "@/hooks/useAssistant";
import useKeyboardOpen from "@/hooks/useKeyboardOpen";
import { useAiAvailability } from "@/hooks/useAiAvailability";
import {
  ASSISTANT_OFF_LABEL,
  ASSISTANT_READY,
  ASSISTANT_UNAVAILABLE,
  ASSISTANT_UNAVAILABLE_HINT,
} from "@/lib/aiCopy";
import { cn } from "@/lib/cn";
import { getErrorMessage } from "@/lib/errors";
import { formatRelative } from "@/lib/format";
import MessageBubble from "./MessageBubble";
import TypingIndicator from "./TypingIndicator";
import { tr } from "@/i18n/translate";

const ORG_PROMPTS = [
  {
    label: "Headcount",
    question: "How many active employees do we have?",
    icon: Users,
    tone: "bg-primary-soft text-link",
  },
  {
    label: "Late arrivals",
    question: "Who came late most often this month?",
    icon: Clock3,
    tone: "bg-warning-soft text-warning",
  },
  {
    label: "Attendance",
    question: "What is this month's attendance rate?",
    icon: CalendarCheck,
    tone: "bg-success-soft text-success",
  },
  {
    label: "Out today",
    question: "Who is on leave today?",
    icon: CalendarDays,
    tone: "bg-violet-soft text-violet",
  },
];

const EMPLOYEE_PROMPTS = [
  {
    label: "Leave balance",
    question: "How many sick leaves do I have left this year?",
    icon: CalendarCheck,
    tone: "bg-success-soft text-success",
  },
  {
    label: "Office hours",
    question: "What are the office timings?",
    icon: Clock3,
    tone: "bg-primary-soft text-link",
  },
  {
    label: "Last payslip",
    question: "What is my last net pay?",
    icon: Wallet,
    tone: "bg-warning-soft text-warning",
  },
];

const COUNTER_FROM = 120;

export default function AssistantPanel({
  open,
  onClose,
  assistant,
  focusRequest = 0,
}) {
  const { user } = useAuth();
  const keyboardOpen = useKeyboardOpen();
  const [draft, setDraft] = useState("");
  const available = useAiAvailability();
  const unavailable = available === false;
  const [atBottom, setAtBottom] = useState(true);
  const [view, setView] = useState("chat");
  const [query, setQuery] = useState("");
  const [rowIndex, setRowIndex] = useState(0);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const inputRef = useRef(null);
  const listRef = useRef(null);
  const historyRef = useRef(null);

  const prompts =
    user?.role === "employee" ? EMPLOYEE_PROMPTS : ORG_PROMPTS;
  const scope = ROLE_LABELS[user?.role] || "Your";
  const remaining = MESSAGE_LIMIT - draft.length;

  useEffect(() => {
    if (!open || unavailable) return;
    setView("chat");
    inputRef.current?.focus();
  }, [open, focusRequest, unavailable]);

  const rows = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return assistant.conversations;
    return assistant.conversations.filter((row) =>
      `${row.title} ${row.lastMessagePreview}`.toLowerCase().includes(needle)
    );
  }, [assistant.conversations, query]);

  useEffect(() => {
    setRowIndex(0);
  }, [query, view]);

  const showHistory = () => {
    setView("history");
    setQuery("");
    assistant.loadHistory({ reset: true });
  };

  const openThread = (uid) => {
    assistant.open(uid);
    setView("chat");
  };

  const startNewChat = () => {
    assistant.reset();
    setView("chat");
  };

  const handleHistoryKeyDown = (event) => {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      setView("chat");
      return;
    }
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setRowIndex((current) => Math.min(rows.length - 1, current + 1));
      return;
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      setRowIndex((current) => Math.max(0, current - 1));
      return;
    }
    if (event.key === "Enter" && rows[rowIndex]) {
      event.preventDefault();
      openThread(rows[rowIndex].uid);
      return;
    }
    if (event.key === "Delete" && rows[rowIndex]) {
      event.preventDefault();
      setDeleteTarget(rows[rowIndex]);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    try {
      await assistant.remove(deleteTarget.uid);
      setDeleteTarget(null);
    } catch (failure) {
      toast.error(getErrorMessage(failure));
    } finally {
      setDeleting(false);
    }
  };

  // Auto-grow the composer without animating height.
  useEffect(() => {
    const field = inputRef.current;
    if (!field) return;
    field.style.height = "auto";
    field.style.height = `${Math.min(field.scrollHeight, 140)}px`;
  }, [draft, open]);

  // Stay pinned to the newest message unless the user scrolled up. Opening the
  // keyboard counts as a reason to come back to the newest reply.
  useEffect(() => {
    if (
      !open ||
      assistant.messages.length === 0 ||
      !(atBottom || keyboardOpen)
    ) {
      return;
    }
    const list = listRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [open, assistant.messages, assistant.pending, atBottom, keyboardOpen]);

  const send = () => {
    const text = draft.trim();
    if (!text || assistant.pending || unavailable) return;
    setDraft("");
    setAtBottom(true);
    assistant.ask(text);
  };

  const handleKeyDown = (event) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      send();
    }
  };

  const handleScroll = () => {
    const list = listRef.current;
    if (!list) return;
    const distance = list.scrollHeight - list.scrollTop - list.clientHeight;
    setAtBottom(distance < 40);
  };

  const jumpToLatest = () => {
    const list = listRef.current;
    if (list) list.scrollTop = list.scrollHeight;
    setAtBottom(true);
  };

  const lastIndex = assistant.messages.length - 1;

  const unavailableCard = (
    <div className="rounded-[18px] border border-line-soft bg-surface p-5">
      <span className="flex h-10 w-10 items-center justify-center rounded-[12px] bg-mist text-muted">
        <Sparkles className="h-5 w-5" strokeWidth={1.7} aria-hidden="true" />
      </span>
      <p className="mt-3 font-display text-[17px] font-semibold">
        {ASSISTANT_UNAVAILABLE}
      </p>
      <p className="mt-1.5 text-sm leading-5 text-muted">
        {ASSISTANT_UNAVAILABLE_HINT}
      </p>
    </div>
  );

  const composer = (
    <div className="w-full">
      <div className="rounded-[16px] border border-line-strong bg-surface p-2.5 transition-[border-color,box-shadow] duration-150 focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/15">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-primary-soft text-link">
            <Sparkles className="h-4 w-4" aria-hidden="true" />
          </span>

          <textarea
            ref={inputRef}
            rows={1}
            aria-label={tr("Message the assistant")}
            value={draft}
            maxLength={MESSAGE_LIMIT}
            disabled={assistant.pending}
            placeholder={tr("Ask about attendance, leave, payroll or policy.")}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={handleKeyDown}
            className="max-h-[140px] min-h-10 w-full resize-none rounded-[10px] bg-transparent px-1 py-2 text-[16px] text-text placeholder:text-muted focus:outline-none focus-visible:outline-none disabled:opacity-60"
          />

          <button
            type="button"
            onClick={send}
            disabled={!draft.trim() || assistant.pending}
            aria-label={tr("Send message")}
            className={cn(
              "flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-on-primary",
              "bg-brand-gradient transition-[transform,filter] duration-150 ease-brand",
              "hover:brightness-110 active:scale-95",
              (!draft.trim() || assistant.pending) &&
                "cursor-not-allowed opacity-45 hover:brightness-100"
            )}
          >
            <SendHorizontal className="h-4 w-4 rtl:-scale-x-100" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="mt-1.5 flex items-center justify-between gap-3 px-1">
        <p className="text-[12px] text-muted"> {tr("Enter sends. Shift + Enter adds a line.")} </p>
        {remaining <= COUNTER_FROM ? (
          <p className="shrink-0 text-[12px] text-muted">
            {remaining} {tr("left")} </p>
        ) : null}
      </div>
    </div>
  );

  return (
    <Modal
      open={open}
      onClose={onClose}
      variant="drawer"
      title={tr("Assistant")}
      description={tr("Ask about attendance, leave, payroll or policy.")}
      footer={unavailable ? null : composer}
    >
      <div className="flex h-full min-h-0 flex-col">
        <div className="flex items-center justify-between gap-2 pb-3">
          <span className="inline-flex items-center gap-1.5 text-[12px] font-medium text-muted">
            <span
              className={cn(
                "h-1.5 w-1.5 rounded-full",
                unavailable ? "bg-muted" : "bg-success"
              )}
              aria-hidden="true"
            />
            {unavailable ? ASSISTANT_OFF_LABEL : ASSISTANT_READY}
          </span>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={view === "history" ? () => setView("chat") : showHistory}
              aria-label={
                view === "history" ? "Back to conversation" : "Conversation history"
              }
              title={view === "history" ? "Back" : "History"}
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-control border border-line-soft bg-surface px-2.5 text-[12.5px] font-semibold text-muted transition-colors hover:bg-hover hover:text-text sm:px-3"
            >
              {view === "history" ? (
                <X className="h-4 w-4" aria-hidden="true" />
              ) : (
                <History className="h-4 w-4" aria-hidden="true" />
              )}
              <span className="hidden sm:inline">
                {view === "history" ? "Back" : "History"}
              </span>
            </button>

            <button
              type="button"
              onClick={startNewChat}
              aria-label={tr("New chat")}
              title={tr("New chat")}
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-control border border-line-soft bg-surface px-2.5 text-[12.5px] font-semibold text-muted transition-colors hover:bg-hover hover:text-text sm:px-3"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">{tr("New chat")}</span>
            </button>
          </div>
        </div>

        <div className="relative min-h-0 flex-1">
          {view === "history" ? (
            <div
              className="absolute inset-0 z-10 flex flex-col rounded-[16px] border border-line-soft bg-surface-raised"
              onKeyDown={handleHistoryKeyDown}
            >
              <div className="border-b border-line-soft p-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="font-display text-sm font-bold"> {tr("Conversation history")} </p>
                    <p className="mt-0.5 text-[12px] text-muted">
                      {rows.length
                        ? `${rows.length} saved conversation${rows.length === 1 ? "" : "s"}`
                        : "Your saved conversations appear here"}
                    </p>
                  </div>
                  <Button variant="ghost" size="sm" onClick={startNewChat}> {tr("New chat")} </Button>
                </div>
                <label className="mt-2 flex h-11 items-center gap-2 rounded-control bg-mist px-3 transition-[box-shadow] duration-150 focus-within:ring-2 focus-within:ring-primary/20">
                  <Search
                    className="h-4 w-4 shrink-0 text-muted"
                    aria-hidden="true"
                  />
                  <span className="sr-only">{tr("Search conversations")}</span>
                  <input
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder={tr("Search conversations")}
                    className="h-full w-full bg-transparent text-[16px] text-text placeholder:text-muted focus:outline-none focus-visible:outline-none"
                  />
                </label>
              </div>

              <div
                ref={historyRef}
                className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-2"
                role="listbox"
                aria-label={tr("Conversations")}
                tabIndex={0}
              >
                {assistant.historyLoading && rows.length === 0 ? (
                  <div className="space-y-2" aria-label={tr("Loading conversations")}>
                    {[0, 1, 2, 3].map((row) => (
                      <div key={row} className="rounded-control bg-mist p-3">
                        <div className="skeleton h-4 w-2/3 rounded-small" />
                        <div className="skeleton mt-2 h-3 w-full rounded-small" />
                      </div>
                    ))}
                  </div>
                ) : assistant.historyError ? (
                  <div className="p-4 text-center">
                    <p className="text-sm text-danger" role="alert">
                      {assistant.historyError}
                    </p>
                    <Button
                      variant="secondary"
                      size="sm"
                      className="mt-2"
                      onClick={() => assistant.loadHistory({ reset: true })}
                    > {tr("Try again")} </Button>
                  </div>
                ) : rows.length === 0 ? (
                  <div className="p-6 text-center">
                    <p className="text-sm font-medium">
                      {query ? "No conversation matches" : "No conversations yet"}
                    </p>
                    <p className="mt-1 text-xs text-muted">
                      {query
                        ? "Try a different word from the title or preview."
                        : "Ask the assistant and the thread will appear here."}
                    </p>
                  </div>
                ) : (
                  <div className="space-y-1">
                    {rows.map((row, index) => {
                      const active = row.uid === assistant.activeUid;
                      return (
                        <div
                          key={row.uid}
                          role="option"
                          aria-selected={active}
                          tabIndex={-1}
                          onMouseEnter={() => setRowIndex(index)}
                          onClick={() => openThread(row.uid)}
                          className={cn(
                            "flex cursor-pointer items-start gap-2 rounded-control p-3",
                            active ? "bg-primary-soft" : "hover:bg-mist",
                            index === rowIndex &&
                              "outline outline-2 outline-primary/25"
                          )}
                        >
                          <div className="min-w-0 flex-1">
                            <p className="line-clamp-2 text-sm font-medium text-text">
                              {row.title || "Untitled conversation"}
                            </p>
                            <p className="mt-0.5 truncate text-xs text-muted">
                              {row.lastMessagePreview || "No reply yet"}
                            </p>
                            <p className="mt-1 text-[12px] text-muted">
                              {formatRelative(row.updatedAt)}
                              {row.messageCount
                                ? ` - ${row.messageCount} messages`
                                : ""}
                            </p>
                          </div>
                          <button
                            type="button"
                            aria-label={`Delete ${row.title || "conversation"}`}
                            onClick={(event) => {
                              event.stopPropagation();
                              setDeleteTarget(row);
                            }}
                            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-control text-muted hover:bg-danger-soft hover:text-danger"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}

                {assistant.hasMore ? (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="mt-2 w-full"
                    loading={assistant.historyLoading}
                    onClick={() => assistant.loadHistory()}
                  > {tr("Load more")} </Button>
                ) : null}
              </div>
            </div>
          ) : null}

          <div
            ref={listRef}
            onScroll={handleScroll}
            className="h-full space-y-4 overflow-y-auto rounded-[16px] bg-mist p-3"
            role="log"
            aria-label={tr("Assistant conversation")}
            aria-live="polite"
          >
            {assistant.messages.length === 0 ? (
              <div className="space-y-4">
                {unavailable ? (
                  unavailableCard
                ) : (
                  <>
                <section className="relative overflow-hidden rounded-[18px] bg-ink p-4 text-on-ink">
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -end-12 -top-14 h-36 w-36 rounded-full bg-primary/40 blur-3xl"
                  />
                  <div className="relative">
                    <div className="flex items-start justify-between gap-3">
                      <span className="flex h-10 w-10 items-center justify-center rounded-[12px] border border-on-ink/15 bg-on-ink/10">
                        <Logo variant="mark" size={26} />
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-pill border border-on-ink/15 bg-on-ink/10 px-2 py-0.5 text-[12px] font-semibold text-on-ink/80">
                        <Sparkles className="h-3 w-3" aria-hidden="true" /> {tr("AI-generated")} </span>
                    </div>

                    <p className="mt-4 max-w-[30ch] font-display text-[22px] font-semibold leading-[1.08] tracking-[-0.035em]"> {tr("Your people data, in plain language.")} </p>
                    <p className="mt-2 max-w-[34ch] text-[14px] leading-5 text-on-ink/70"> {tr("Attendance, leave, payroll and policy, answered from the records your role can see.")} </p>

                    <div className="mt-3 flex flex-wrap gap-1.5">
                      <span className="rounded-pill border border-on-ink/15 bg-on-ink/[0.08] px-2 py-0.5 text-[12px] font-medium text-on-ink/75">
                        {tr(scope)} {tr("scope")} </span>
                      <span className="rounded-pill border border-on-ink/15 bg-on-ink/[0.08] px-2 py-0.5 text-[12px] font-medium text-on-ink/75"> {tr("Workspace records")} </span>
                    </div>
                  </div>
                </section>

                <div>
                  <div className="flex items-center gap-2">
                    <p className="text-[12px] font-semibold text-muted"> {tr("Start with a question")} </p>
                  </div>

                  <div className="mt-2 grid gap-2 sm:grid-cols-2">
                    {prompts.map(({ label, question, icon: Icon, tone }) => (
                      <button
                        key={label}
                        type="button"
                        onClick={() => assistant.ask(question)}
                        className="group flex min-h-[92px] flex-col rounded-[14px] border border-line-soft bg-surface p-3 text-start transition-colors hover:border-line-strong hover:bg-hover"
                      >
                        <span className="flex w-full items-start justify-between gap-2">
                          <span
                            className={cn(
                              "flex h-7 w-7 items-center justify-center rounded-[9px]",
                              tone
                            )}
                          >
                            <Icon className="h-4 w-4" aria-hidden="true" />
                          </span>
                          <ArrowUpRight
                            className="h-4 w-4 text-muted transition-transform duration-150 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                            aria-hidden="true"
                          />
                        </span>
                        <span className="mt-2 text-[12px] font-medium text-muted">
                          {label}
                        </span>
                        <span className="mt-0.5 text-[14px] font-medium leading-5 text-text">
                          {question}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-start gap-2 rounded-[14px] border border-line-soft bg-surface px-3 py-2.5">
                  <ShieldCheck
                    className="mt-0.5 h-4 w-4 shrink-0 text-success"
                    aria-hidden="true"
                  />
                  <p className="text-[12px] leading-4 text-muted"> {tr("Only the records your")} {scope.toLowerCase()} {tr("role can open are used. No other company data.")} </p>
                </div>
                  </>
                )}
              </div>
            ) : (
              assistant.messages.map((message, index) => (
                <MessageBubble
                  key={message.id}
                  message={message}
                  onRetry={assistant.retry}
                  newest={index === lastIndex}
                />
              ))
            )}

            {assistant.pending ? (
              <div className="flex items-center gap-2.5">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-surface">
                  <Logo variant="mark" size={20} />
                </span>
                <div className="flex items-center gap-2 rounded-[18px] rounded-ss-[6px] bg-surface px-3.5 py-2.5">
                  <TypingIndicator />
                  <span className="text-[12px] text-muted">{tr("Thinking")}</span>
                </div>
              </div>
            ) : null}
          </div>

          {!atBottom && assistant.messages.length > 0 ? (
            <button
              type="button"
              onClick={jumpToLatest}
              className="absolute bottom-3 start-1/2 flex min-h-10 -translate-x-1/2 items-center gap-1.5 rounded-pill bg-ink px-3 py-1.5 text-[12.5px] font-semibold text-on-ink rtl:translate-x-1/2"
            >
              <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" /> {tr("Jump to latest")} </button>
          ) : null}
        </div>

        {assistant.error ? (
          <p className="mt-3 text-xs text-muted" role="status">
            {assistant.error}
          </p>
        ) : null}
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
        title={tr("Delete this conversation?")}
        description={tr("The thread and its messages are removed for good.")}
        confirmLabel="Delete"
        loading={deleting}
      />
    </Modal>
  );
}
