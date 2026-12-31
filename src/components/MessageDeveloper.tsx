"use client";

import { type FormEvent, type MouseEvent, type ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";
import { contact, messages } from "@/data/content";
import type { Line } from "@/lib/chatApi";
import type { Chat } from "@/lib/useChat";
import styles from "./MessageDeveloper.module.css";

const LONGEST = 600; // the Worker has the same limit

const mail = `mailto:${contact.email}?subject=${encodeURIComponent(messages.mailSubject)}&body=${encodeURIComponent(
  messages.mailDraft.replaceAll("\n", "\r\n"),
)}`;

/** Phones and tablets: Enter makes a new line there, and a focused field brings up the keyboard. */
const touch = () => matchMedia("(pointer: coarse)").matches;

/** On phones the panel lies over the page. On bigger screens it stands beside it, above the button. */
const small = () => matchMedia("(max-width: 700px)").matches;

const Icon = ({ children, size = 20 }: { children: ReactNode; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    {children}
  </svg>
);

/** The round button. It opens and closes the panel, and says so when there is a new reply. */
export function MessageButton({ chat }: { chat: Chat }) {
  const { open, unread } = chat;
  return (
    <button
      className={`${styles.opener} ${unread ? styles.replied : ""} ${open ? styles.opened : ""}`}
      onClick={() => chat.setOpen(!open)}
      aria-haspopup="dialog"
      aria-expanded={open}
      aria-label={open ? "Close the chat" : unread ? "the developer replied" : "message me"}
      title={open || unread ? undefined : "message me"}
      data-chat-button
    >
      <span className={styles.bubbleIcon}>
        <Icon size={24}>
          {open ? (
            <path d="M6 6l12 12M18 6 6 18" />
          ) : (
            <path d="M21 11.5a8.4 8.4 0 0 1-12.3 7.5L3 21l2-5.7A8.5 8.5 0 1 1 21 11.5z" />
          )}
        </Icon>
        {unread && <span className={styles.dot} />}
      </span>
      {unread && <span>the developer replied</span>}
    </button>
  );
}

type WindowProps = { open: boolean; onClose: () => void; label: string; className?: string; beside?: boolean; children: ReactNode };

/** The browser's own window. It closes with Esc or a click outside. With `beside`, the page stays usable on big screens. */
function Window({ open, onClose, label, className, beside = false, children }: WindowProps) {
  const box = useRef<HTMLDialogElement>(null);
  const outside = useRef(false); // the press started outside, so it isn't someone selecting text

  // before the other effects, which measure and scroll what is inside
  useLayoutEffect(() => {
    if (open && !box.current?.open) {
      if (beside && !small()) box.current?.show();
      else box.current?.showModal();
    }
    if (!open && box.current?.open) box.current.close();
  }, [open, beside]);

  // beside the page, the browser doesn't do these two for us
  useEffect(() => {
    if (!open || !beside) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !e.isComposing && !document.querySelector("dialog:modal")) box.current?.close();
    };
    const onPress = (e: PointerEvent) => {
      if (!(e.target as Element).closest?.("dialog, [data-chat-button]")) box.current?.close();
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPress);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPress);
    };
  }, [open, beside]);

  return (
    <dialog
      ref={box}
      className={`${styles.window} ${className ?? ""}`}
      aria-labelledby={label}
      onClose={onClose}
      onPointerDown={(e) => (outside.current = e.target === box.current)}
      onClick={(e: MouseEvent) => e.target === box.current && outside.current && onClose()}
    >
      {children}
    </dialog>
  );
}

export function MessageDialog({ chat }: { chat: Chat }) {
  const { open, talking } = chat;
  const [message, setMessage] = useState("");
  const [note, setNote] = useState("");
  const [sending, setSending] = useState(false);
  const [asking, setAsking] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const form = useRef<HTMLFormElement>(null);

  // on computers you can type at once. On phones no keyboard jumps up
  useEffect(() => {
    if (open) (touch() ? panel : field).current?.focus({ preventScroll: true });
  }, [open, talking]);

  // the field in the chat grows with the text
  useLayoutEffect(() => {
    const el = field.current;
    if (!el) return;
    el.style.height = "";
    if (talking) el.style.height = `${el.scrollHeight}px`;
  }, [message, talking, open]);

  async function send(e: FormEvent) {
    e.preventDefault();
    if (sending) return;
    setNote("");
    setSending(true);
    try {
      await chat.send(message);
      setMessage("");
    } catch (error) {
      setNote((error as Error).message); // the text stays in the field
    }
    setSending(false);
  }

  async function remove() {
    setAsking(false);
    try {
      await chat.remove();
      setNote("deleted.");
    } catch (error) {
      setNote((error as Error).message);
    }
  }

  const problem = (
    <p role="status" className={styles.note}>
      {note}
    </p>
  );

  return (
    <>
      <Window
        open={open}
        label="message-title"
        className={styles.chat}
        beside
        onClose={() => {
          chat.setOpen(false);
          setNote("");
        }}
      >
        <div ref={panel} tabIndex={-1} className={styles.panel}>
          <header className={styles.who}>
            <img src="/images/message-doodle.png" alt="" width={50} height={50} />
            <div>
              <h2 id="message-title">{talking ? "developer" : "message me"}</h2>
              <p>replies come here.</p>
            </div>
            <button className={styles.close} onClick={() => chat.setOpen(false)} aria-label="Close">
              <Icon>
                <path d="M6 6l12 12M18 6 6 18" />
              </Icon>
            </button>
          </header>

          {talking ? (
            <div className={styles.body}>
              <Lines lines={chat.lines} open={open} />
              <form ref={form} onSubmit={send}>
                <div className={styles.write}>
                  <textarea
                    ref={field}
                    aria-label="Message"
                    placeholder="write a message"
                    required
                    rows={1}
                    maxLength={LONGEST}
                    value={message}
                    readOnly={sending}
                    onChange={(e) => setMessage(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing || touch()) return;
                      e.preventDefault();
                      if (message.trim()) form.current?.requestSubmit();
                    }}
                  />
                  <button className={styles.arrow} aria-label="Send" disabled={sending || !message.trim()}>
                    <Icon size={22}>
                      <path d="M12 19V5M5.5 11.5 12 5l6.5 6.5" />
                    </Icon>
                  </button>
                </div>
                {problem}
              </form>
              <button className={styles.delete} onClick={() => setAsking(true)}>
                <Icon size={16}>
                  <path d="M4 7h16M9 7V4h6v3M6.5 7l1 13h9l1-13M10 11v5M14 11v5" />
                </Icon>
                delete chat
              </button>
            </div>
          ) : (
            <div className={styles.body}>
              <p className={styles.about}>{messages.about}</p>
              <form ref={form} onSubmit={send} className={styles.first}>
                <textarea
                  id="first-message"
                  aria-label="Message"
                  ref={field}
                  placeholder="what's on your mind?"
                  required
                  maxLength={LONGEST}
                  value={message}
                  readOnly={sending}
                  onChange={(e) => setMessage(e.target.value)}
                />
                <div className={styles.under}>
                  <p className={styles.count}>
                    {message.length}/{LONGEST}
                  </p>
                  <button className={styles.primary} disabled={sending}>
                    <Icon size={18}>
                      <path d="M21 3 10.5 13.5M21 3l-6.5 18-4-7.5L3 9.5z" />
                    </Icon>
                    {sending ? "sending..." : "send"}
                  </button>
                </div>
                {problem}
              </form>
              <p className={styles.mail}>
                you can also drop an email at <a href={mail}>{contact.email}</a>
              </p>
              <p className={styles.closing}>{messages.closing}</p>
            </div>
          )}
        </div>
      </Window>

      <Window open={asking} label="delete-title" className={styles.small} onClose={() => setAsking(false)}>
        <div className={styles.ask}>
          <h2 id="delete-title" className={styles.title}>
            delete this conversation?
          </h2>
          <p className={styles.about}>it is deleted here and on the server. what you already sent stays in the developer&rsquo;s telegram.</p>
          <div className={styles.choice}>
            <button className={styles.secondary} onClick={() => setAsking(false)}>
              keep it
            </button>
            <button className={styles.danger} onClick={remove}>
              delete
            </button>
          </div>
        </div>
      </Window>
    </>
  );
}

const date = (at: number) => new Date(at * 1000);
const time = (at: number) => date(at).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }).toLowerCase();
function dayName(at: number) {
  const today = new Date();
  if (date(at).toDateString() === today.toDateString()) return "today";
  const year = date(at).getFullYear() === today.getFullYear() ? undefined : "numeric";
  return date(at).toLocaleDateString("en-IN", { day: "numeric", month: "long", year }).toLowerCase();
}

/** What was written so far. The newest line is always in view. */
function Lines({ lines, open }: { lines: Line[]; open: boolean }) {
  const list = useRef<HTMLUListElement>(null);
  const seen = lines.findLast((line) => !line.developer && line.seen)?.id; // the words are only under the newest one
  const newest = lines.at(-1)?.id;
  useEffect(() => {
    if (open) list.current?.scrollTo(0, list.current.scrollHeight);
  }, [newest, seen, open]);

  return (
    <ul ref={list} className={styles.lines} aria-live="polite" aria-label="Conversation" tabIndex={0}>
      {lines.map((line, i) => {
        const before = lines[i - 1];
        const newDay = !before || date(before.at).toDateString() !== date(line.at).toDateString();
        const close = !newDay && before.developer === line.developer;
        return (
          <li key={line.id} className={`${line.developer ? styles.theirs : styles.mine} ${close ? styles.closeBy : ""}`}>
            {newDay && <p className={styles.day}>{dayName(line.at)}</p>}
            <div className={styles.line}>
              <span className={styles.hidden}>{line.developer ? "Developer: " : "You: "}</span>
              <span className={styles.text}>{line.text}</span>
              <span className={styles.time}>
                {time(line.at)}
                {!line.developer && (
                  <Icon size={16}>
                    {line.seen ? <path d="M2 12.5 7 17.5 17 7M12 16.5l1 1L23 7" /> : <path d="M5 12.5 10 17.5 20 7" />}
                  </Icon>
                )}
              </span>
            </div>
            {line.id === seen && <p className={styles.seen}>seen by the developer</p>}
          </li>
        );
      })}
    </ul>
  );
}
