import { useState, useRef, useEffect } from 'react';
import { Sparkles, X, Send, CheckCircle2, CalendarCheck2 } from 'lucide-react';
import { toast } from 'sonner';
import clsx from 'clsx';
import { sendAiMessage } from '../api/ai';
import { createBooking } from '../api/bookings';
import { parseApiError } from '../lib/errors';
import { getRoomTypeLabel } from '../lib/rooms';
import { formatLocalDate, formatLocalRange } from '../lib/time';
import Spinner from './ui/Spinner';

const QUICK_PROMPTS = [
  'Find a focus pod on floor 3 tomorrow at 10 AM',
  'Suggest a boardroom for 1 hour tomorrow afternoon',
  'What are my upcoming bookings?',
];

export default function AiAssistant() {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [bookingSlotKey, setBookingSlotKey] = useState(null);
  const [messages, setMessages] = useState([
    {
      id: 'welcome',
      role: 'assistant',
      text: 'Tell me what space, floor, date, or time you need. I can suggest open rooms or book one for you.',
      suggestions: [],
      booked: null,
    },
  ]);

  const endRef = useRef(null);
  const inputRef = useRef(null);
  const nextIdRef = useRef(1);

  function createMsgId(prefix) {
    const id = nextIdRef.current;
    nextIdRef.current += 1;
    return `${prefix}-${id}`;
  }

  useEffect(() => {
    if (open) {
      endRef.current?.scrollIntoView({ behavior: 'smooth' });
      const timer = requestAnimationFrame(() => inputRef.current?.focus());
      return () => cancelAnimationFrame(timer);
    }
    return undefined;
  }, [open, messages.length]);

  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open]);

  async function submitMessage(rawText) {
    const text = rawText.trim();
    if (!text || sending) return;

    const history = messages
      .filter((m) => m.id !== 'welcome' && !m.isError)
      .map((m) => {
        if (m.role === 'assistant' && m.suggestions?.length > 0) {
          const shown = m.suggestions
            .map((s) => `${s.roomName} (${s.startTime} to ${s.endTime})`)
            .join(', ');
          return { role: m.role, text: `${m.text}\n[Shown options: ${shown}]` };
        }
        return { role: m.role, text: m.text };
      });

    const userMsg = {
      id: createMsgId('user'),
      role: 'user',
      text,
      suggestions: [],
      booked: null,
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setSending(true);

    try {
      const data = await sendAiMessage(text, history);
      setMessages((prev) => [
        ...prev,
        {
          id: createMsgId('ai'),
          role: 'assistant',
          text: data.reply,
          suggestions: data.suggestions || [],
          bookings: data.bookings || [],
          booked: data.booked || null,
          offTopic: Boolean(data.offTopic),
        },
      ]);
      if (data.booked) {
        toast.success(`Booked ${data.booked.room?.name || 'room'} — email sent`);
      }
    } catch (err) {
      const parsed = parseApiError(err);
      setMessages((prev) => [
        ...prev,
        {
          id: createMsgId('err'),
          role: 'assistant',
          text: parsed.message,
          suggestions: [],
          booked: null,
          isError: true,
        },
      ]);
    } finally {
      setSending(false);
    }
  }

  async function handleBookSuggestion(suggestion) {
    const key = `${suggestion.roomId}-${suggestion.startTime}`;
    setBookingSlotKey(key);
    try {
      const created = await createBooking({
        roomId: suggestion.roomId,
        title: suggestion.title,
        startTime: suggestion.startTime,
        endTime: suggestion.endTime,
      });
      toast.success(`Booked ${suggestion.roomName}`);
      setMessages((prev) =>
        prev.map((msg) => ({
          ...msg,
          suggestions: msg.suggestions?.map((item) =>
            item.roomId === suggestion.roomId && item.startTime === suggestion.startTime
              ? { ...item, available: false, bookedByClick: true }
              : item
          ),
        }))
      );
      setMessages((prev) => [
        ...prev,
        {
          id: createMsgId('booked'),
          role: 'assistant',
          text: `Booked ${created.room?.name || suggestion.roomName} and sent a confirmation email.`,
          suggestions: [],
          booked: created,
        },
      ]);
    } catch (err) {
      const parsed = parseApiError(err);
      toast.error(parsed.message);
    } finally {
      setBookingSlotKey(null);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Open booking assistant"
        className={clsx(
          'fixed right-4 bottom-20 lg:bottom-6 lg:right-6 z-40 inline-flex h-12 w-12 items-center justify-center rounded-md border border-accent bg-accent text-white shadow-modal hover:bg-accent-hover transition-colors duration-150 cursor-pointer',
          open && 'hidden'
        )}
      >
        <Sparkles className="h-5 w-5" strokeWidth={1.75} />
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-ink/30"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setOpen(false);
            }
          }}
        >
          <aside
            role="dialog"
            aria-modal="true"
            aria-label="Roomline booking assistant"
            className="flex h-full w-full max-w-sm flex-col border-l border-border bg-surface shadow-modal"
          >
            <div className="flex items-center justify-between border-b border-border px-4 py-3.5">
              <div className="flex items-center gap-2">
                <div className="flex h-7 w-7 items-center justify-center rounded-sm bg-accent-soft text-accent">
                  <Sparkles className="h-4 w-4" strokeWidth={1.75} />
                </div>
                <div>
                  <h2 className="text-sm font-medium text-ink font-sans">Booking assistant</h2>
                  <p className="text-[11px] text-ink-muted">Bookings & suggestions only</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close assistant"
                className="inline-flex h-9 w-9 items-center justify-center rounded-sm text-ink-muted hover:bg-surface-muted hover:text-ink transition-colors duration-150 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={clsx(
                    'flex flex-col gap-2',
                    msg.role === 'user' ? 'items-end' : 'items-start'
                  )}
                >
                  <div
                    className={clsx(
                      'max-w-[90%] rounded-md px-3.5 py-2.5 text-sm leading-relaxed',
                      msg.role === 'user'
                        ? 'bg-accent text-white'
                        : msg.isError
                        ? 'border border-danger/30 bg-danger-soft text-danger'
                        : 'border border-border bg-canvas text-ink'
                    )}
                  >
                    {msg.text}
                  </div>

                  {msg.booked && (
                    <div className="w-full rounded-md border border-success/30 bg-success-soft p-3 text-xs space-y-1">
                      <p className="flex items-center gap-1.5 font-medium text-success">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Confirmed · email sent
                      </p>
                      <p className="font-medium text-ink">{msg.booked.title}</p>
                      <p className="text-ink-muted">
                        {msg.booked.room?.name} · {getRoomTypeLabel(msg.booked.room?.type)}
                      </p>
                      <p className="font-mono text-ink tabular-nums">
                        {formatLocalDate(msg.booked.startTime)} ·{' '}
                        {formatLocalRange(msg.booked.startTime, msg.booked.endTime)}
                      </p>
                    </div>
                  )}

                  {msg.bookings?.length > 0 && (
                    <div className="w-full space-y-2">
                      {msg.bookings.map((item) => (
                        <div
                          key={item._id}
                          className="rounded-md border border-border bg-surface p-3 space-y-1 shadow-subtle"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-xs font-medium text-ink truncate">{item.title}</p>
                            <span className="shrink-0 rounded-sm bg-success-soft px-2 py-0.5 text-[10px] font-medium text-success">
                              Confirmed
                            </span>
                          </div>
                          <p className="font-mono text-[11px] text-ink-muted">
                            {item.roomName} · {getRoomTypeLabel(item.roomType)}
                            {item.floor ? ` · Floor ${item.floor}` : ''}
                          </p>
                          <p className="font-mono text-[11px] text-ink tabular-nums">
                            {formatLocalDate(item.startTime)} ·{' '}
                            {formatLocalRange(item.startTime, item.endTime)}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}

                  {!msg.booked && msg.suggestions?.length > 0 && (
                    <div className="w-full space-y-2">
                      {msg.suggestions.map((suggestion) => {
                        const key = `${suggestion.roomId}-${suggestion.startTime}`;
                        const isBooking = bookingSlotKey === key;
                        return (
                          <div
                            key={key}
                            className="rounded-md border border-border bg-surface p-3 space-y-2 shadow-subtle"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <p className="font-mono text-xs font-medium text-ink">
                                  {suggestion.roomName}
                                </p>
                                <p className="text-[11px] text-accent">
                                  {getRoomTypeLabel(suggestion.roomType)}
                                  {suggestion.floor ? ` · Floor ${suggestion.floor}` : ''}
                                </p>
                              </div>
                              {suggestion.available ? (
                                <button
                                  type="button"
                                  disabled={isBooking}
                                  onClick={() => handleBookSuggestion(suggestion)}
                                  className="inline-flex min-h-[32px] shrink-0 items-center gap-1 rounded-sm bg-accent px-2.5 text-xs font-medium text-white hover:bg-accent-hover disabled:opacity-55 transition-colors duration-150 cursor-pointer"
                                >
                                  {isBooking ? (
                                    <Spinner className="h-3 w-3" />
                                  ) : (
                                    <CalendarCheck2 className="h-3.5 w-3.5" />
                                  )}
                                  Book
                                </button>
                              ) : (
                                <span className="shrink-0 rounded-sm bg-surface-muted px-2 py-1 text-[10px] font-medium text-ink-muted">
                                  {suggestion.bookedByClick ? 'Booked' : 'Taken'}
                                </span>
                              )}
                            </div>

                            <p className="font-mono text-[11px] text-ink tabular-nums">
                              {formatLocalDate(suggestion.startTime)} ·{' '}
                              {formatLocalRange(suggestion.startTime, suggestion.endTime)}
                            </p>

                            {suggestion.reason && (
                              <p className="text-[11px] text-ink-muted">{suggestion.reason}</p>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              ))}

              {messages.length === 1 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {QUICK_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => submitMessage(prompt)}
                      className="rounded-sm border border-border bg-surface px-2.5 py-1.5 text-left text-xs text-ink-muted hover:border-accent hover:text-accent transition-colors duration-150 cursor-pointer"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              )}

              {sending && (
                <div className="inline-flex items-center gap-2 rounded-md border border-border bg-canvas px-3 py-2 text-xs text-ink-muted">
                  <Spinner className="h-3.5 w-3.5" />
                  Checking availability...
                </div>
              )}

              <div ref={endRef} />
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                submitMessage(input);
              }}
              className="border-t border-border bg-surface p-3"
            >
              <div className="flex items-center gap-2">
                <input
                  ref={inputRef}
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Ask about rooms or timings..."
                  disabled={sending}
                  className="min-h-[42px] flex-1 rounded-sm border border-border bg-canvas px-3 text-sm text-ink placeholder:text-ink-subtle focus:border-accent focus:outline-none disabled:opacity-60"
                />
                <button
                  type="submit"
                  disabled={!input.trim() || sending}
                  aria-label="Send message"
                  className="inline-flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-sm bg-accent text-white hover:bg-accent-hover disabled:opacity-50 transition-colors duration-150 cursor-pointer"
                >
                  {sending ? <Spinner className="h-4 w-4" /> : <Send className="h-4 w-4" />}
                </button>
              </div>
            </form>
          </aside>
        </div>
      )}
    </>
  );
}
