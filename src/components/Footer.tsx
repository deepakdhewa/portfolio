"use client";

import { useRef, useState } from "react";
import { contact } from "@/data/content";
import MustardField from "./MustardField";
import { MessageButton, MessageDialog } from "./MessageDeveloper";
import { useChat } from "@/lib/useChat";
import styles from "./Footer.module.css";

export default function Footer() {
  const [copied, setCopied] = useState(false);
  const chat = useChat();
  const emailRef = useRef<HTMLSpanElement>(null);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(contact.email);
    } catch {
      // Clipboard blocked: select the text so it can be copied by hand
      const sel = window.getSelection();
      if (sel && emailRef.current) {
        const range = document.createRange();
        range.selectNodeContents(emailRef.current);
        sel.removeAllRanges();
        sel.addRange(range);
      }
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  return (
    <footer className={styles.footer}>
      <MustardField />

      <div id="contact" className={`card ${styles.contact}`}>
        {contact.email && (
          <button className={styles.email} onClick={copy} aria-label={`Copy email ${contact.email}`}>
            <span ref={emailRef}>{contact.email}</span>
            <img src="/icons/copy.svg" alt="" width={16} height={16} />
          </button>
        )}
        <p className={styles.copyright}>{copied ? "Email copied!" : contact.copyright}</p>
      </div>
      <MessageButton chat={chat} />
      <MessageDialog chat={chat} />
    </footer>
  );
}
