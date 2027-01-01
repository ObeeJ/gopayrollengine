"use client";

import { Check, Copy, Send } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { SelectField, TextField } from "@/components/ui/field";
import { HELP_EMAIL, mailTo } from "@/lib/contact";

const TOPICS = ["Set up my business", "I am a worker and I need help", "A payment went wrong", "My personal details (privacy)", "Something else"];

/** There is no message inbox on the server yet, so this writes the email for the person and opens their email app. */
export function ContactForm() {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [topic, setTopic] = useState("");
  const [message, setMessage] = useState("");
  const [tried, setTried] = useState(false);
  const [opened, setOpened] = useState(false);
  const [copied, setCopied] = useState(false);

  const send = (e: React.FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (!name.trim() || !topic || !message.trim()) return;
    setOpened(true);
    window.location.href = mailTo(`${topic}: ${name.trim()}`, `${message.trim()}\n\nName: ${name.trim()}${phone.trim() ? `\nPhone: ${phone.trim()}` : ""}`);
  };

  return (
    <form onSubmit={send} noValidate className="space-y-5">
      <TextField label="Your name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} error={tried && !name.trim() ? "Enter your name" : undefined} />
      <TextField label="Phone number (optional)" type="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
      <SelectField label="What is it about?" placeholder="Choose one" options={TOPICS.map((t) => ({ value: t, label: t }))} value={topic} onChange={(e) => setTopic(e.target.value)} error={tried && !topic ? "Choose one" : undefined} />
      <div>
        <label htmlFor="contact-message" className="mb-2 block text-sm font-semibold text-body">Your message</label>
        <textarea
          id="contact-message"
          rows={5}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          aria-invalid={tried && !message.trim()}
          aria-describedby="contact-note"
          className={`field w-full rounded-lg border bg-white p-4 text-base text-ink ${tried && !message.trim() ? "border-danger/60" : "border-line"}`}
        />
        {tried && !message.trim() && <p role="alert" className="shake mt-2 text-sm text-danger">Write your message</p>}
        <p id="contact-note" className="mt-2 text-sm text-body">Please do not send your password, PIN or BVN. We will never ask for them by email.</p>
      </div>
      <Button type="submit" className="!h-14 !text-lg"><Send size={18} aria-hidden="true" /> Open in my email app</Button>
      <p role="status" className="text-sm text-body">{opened ? "Your email app should be open. Press send there to finish." : ""}</p>
      <button
        type="button"
        onClick={() => void navigator.clipboard?.writeText(HELP_EMAIL).then(() => setCopied(true), () => setCopied(false))}
        className="inline-flex min-h-11 cursor-pointer items-center gap-2 font-semibold text-brand-dark"
      >
        {copied ? <Check size={18} className="tick" aria-hidden="true" /> : <Copy size={18} aria-hidden="true" />}
        {copied ? "Copied" : `Or copy ${HELP_EMAIL}`}
      </button>
    </form>
  );
}
