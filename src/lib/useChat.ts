import { useCallback, useEffect, useRef, useState } from "react";
import { deleteChat, readChat, sendMessage, type Line } from "./chatApi";

const PLACE = "portfolio-chat-read"; // the newest line that was read. If it gets lost, an old reply looks new once
const SECOND = 1000;
const MINUTE = 60 * SECOND;

export type Chat = ReturnType<typeof useChat>;

/** The conversation with the developer. After the first look, it only looks for replies if there is a conversation. */
export function useChat() {
  const [lines, setLines] = useState<Line[]>([]);
  const [open, setOpen] = useState(false);
  const [read, setRead] = useState(Infinity); // until localStorage was read, nothing counts as new
  const active = useRef(0); // when the page was opened, or the last message was sent
  const looked = useRef(false);
  const change = useRef(0); // goes up when lines are sent or deleted, so an older answer can't undo that
  const talking = lines.length > 0;

  const look = useCallback(async () => {
    if (document.hidden) return;
    looked.current = true;
    const before = change.current;
    const answer = await readChat().catch(() => null);
    if (answer && before === change.current) setLines(answer.lines);
  }, []);

  useEffect(() => {
    active.current = Date.now();
    let saved = 0;
    try {
      saved = Number(localStorage.getItem(PLACE)) || 0;
    } catch {} // some browsers block storage
    setRead(saved);
    void look();
  }, [look]);

  // every 10 seconds while the box is open. Closed: every minute, and every 5 minutes after a while
  useEffect(() => {
    const back = () => {
      if (!document.hidden && (talking || !looked.current)) void look();
    };
    document.addEventListener("visibilitychange", back);
    let timer: ReturnType<typeof setTimeout>;
    const wait = () => {
      const pause = open ? 10 * SECOND : Date.now() - active.current < 10 * MINUTE ? MINUTE : 5 * MINUTE;
      timer = setTimeout(async () => {
        await look();
        if (!stopped) wait();
      }, pause);
    };
    let stopped = false;
    if (talking) {
      if (open) void look();
      wait();
    }
    return () => {
      stopped = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", back);
    };
  }, [talking, open, look]);

  // what is on the screen counts as read
  const newest = lines.at(-1)?.id ?? 0;
  useEffect(() => {
    if (!open || newest <= read) return;
    setRead(newest);
    try {
      localStorage.setItem(PLACE, String(newest));
    } catch {}
  }, [open, newest, read]);

  return {
    lines,
    talking,
    open,
    setOpen,
    unread: !open && lines.some((line) => line.developer && line.id > read),
    async send(message: string) {
      const answer = await sendMessage(message);
      change.current++;
      active.current = Date.now();
      setLines(answer.lines);
    },
    async remove() {
      await deleteChat();
      change.current++;
      setLines([]);
    },
  };
}
