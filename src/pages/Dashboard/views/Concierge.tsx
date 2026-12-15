import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  CalendarDays,
  CheckCheck,
  Clock3,
  Inbox,
  Mail,
  MailOpen,
  MessageSquareHeart,
  Phone,
  RefreshCw,
  Reply,
  Scissors,
  Search,
  Send,
  Sparkles,
  Trash2,
  User,
} from "lucide-react";
import { Chips, Confirm, Empty, Field20, Field21, Modal, PageHead, cx } from "../ui";
import { fmtDay, isoDay, uid, useDash, type Message, type MessageReply } from "../store";

type Filter = "ALL" | "UNREAD" | "READ";

type ParsedConcierge = {
  intro: string;
  entries: { label: string; value: string }[];
  notes: string;
  plain: string;
};

/** Parse les messages structurés (ex. demandes d'essayage avec puces `• Clé : Valeur`) */
function parseConciergeBody(body: string): ParsedConcierge {
  const raw = (body || "").trim();
  if (!raw.includes("•")) {
    return { intro: "", entries: [], notes: "", plain: raw };
  }

  const chunks = raw
    .split(/\n|(?=\s*•\s*)/)
    .map((s) => s.trim())
    .filter(Boolean);

  let intro = "";
  const entries: { label: string; value: string }[] = [];
  let notes = "";

  for (const chunk of chunks) {
    if (chunk.startsWith("•")) {
      const cleaned = chunk.replace(/^•\s*/, "");
      const sepIdx = cleaned.indexOf(":");
      if (sepIdx > 0) {
        const label = cleaned.slice(0, sepIdx).trim();
        const value = cleaned.slice(sepIdx + 1).trim();
        if (/^notes?/i.test(label)) {
          notes = value;
        } else {
          entries.push({ label, value });
        }
      } else {
        entries.push({ label: "Info", value: cleaned });
      }
    } else if (!intro) {
      intro = chunk.replace(/:$/, "").trim();
    } else {
      notes = notes ? `${notes}\n${chunk}` : chunk;
    }
  }

  return { intro, entries, notes, plain: raw };
}

function getEntryIcon(label: string) {
  const l = label.toLowerCase();
  if (l.includes("date")) return CalendarDays;
  if (l.includes("créneau") || l.includes("heure")) return Clock3;
  if (l.includes("téléphone") || l.includes("whatsapp")) return Phone;
  if (l.includes("mail")) return Mail;
  if (l.includes("type")) return Scissors;
  if (l.includes("client")) return User;
  return Sparkles;
}

function formatChatTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const now = new Date();
  const sameDay =
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate();
  const timeStr = d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
  if (sameDay) return timeStr;
  const dateStr = d.toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
  return `${dateStr} · ${timeStr}`;
}

function cleanDisplayChatText(raw: string): string {
  return raw
    .replace(/Maison Incandescence\s*·\s*Conciergerie Yaoundé\s*/gi, "")
    .replace(/Avec toute notre attention,?\s*L'Atelier Maison Incandescence\s*[—-]\s*Yaoundé,?\s*Cameroun\.?/gi, "")
    .replace(/\r?\n*\s*On\s+[A-Z][a-z]{2},[\s\S]*?wrote\s*:[\s\S]*$/i, "")
    .replace(/\r?\n*\s*Le\s+[\s\S]*?a\s+écrit\s*:[\s\S]*$/i, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export default function Concierge() {
  const { data, update, intent, clearIntent, notify } = useDash();
  const [filter, setFilter] = useState<Filter>("ALL");
  const [query, setQuery] = useState("");
  const [activeId, setActiveId] = useState<string | null>(null);
  const [reply, setReply] = useState("");
  const [sendingReply, setSendingReply] = useState(false);
  const [syncingImap, setSyncingImap] = useState(false);
  const [toDelete, setToDelete] = useState<Message | null>(null);
  const [composeOpen, setComposeOpen] = useState(false);
  const [newMsg, setNewMsg] = useState({ name: "", email: "", subject: "", body: "" });
  const chatEndRef = useRef<HTMLDivElement>(null);

  const active = useMemo(
    () => (activeId ? data.messages.find((x) => x.id === activeId) ?? null : null),
    [activeId, data.messages]
  );

  const syncRepliesFromEmail = useCallback(
    async (msg: Message, silent = false) => {
      if (!msg.email || syncingImap) return;
      setSyncingImap(true);
      try {
        const res = await fetch("/api/site/sync-replies", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            recordId: msg.id,
            clientEmail: msg.email,
            clientName: msg.name,
          }),
        });
        const json = (await res.json()) as {
          ok?: boolean;
          synced?: number;
          thread?: MessageReply[];
        };
        if (Array.isArray(json.thread) && json.thread.length > 0) {
          const syncedThread = json.thread;
          update("messages", (l) =>
            l.map((x) => {
              if (x.id !== msg.id) return x;
              // Fusionne sans doublon les messages locaux et ceux récupérés par IMAP
              const byKey = new Map<string, MessageReply>();
              for (const item of x.thread ?? []) {
                byKey.set(item.messageId || item.id, item);
              }
              for (const item of syncedThread) {
                byKey.set(item.messageId || item.id, item);
              }
              const merged = Array.from(byKey.values()).sort((a, b) =>
                a.sentAt.localeCompare(b.sentAt)
              );
              return { ...x, thread: merged };
            })
          );
          if ((json.synced ?? 0) > 0) {
            notify(`${json.synced} nouvelle(s) réponse(s) e-mail de ${msg.name}`);
          } else if (!silent) {
            notify("Boîte de réception synchronisée — aucune nouvelle réponse pour le moment");
          }
        } else if (!silent) {
          notify("Boîte de réception synchronisée — aucune nouvelle réponse pour le moment");
        }
      } catch {
        if (!silent) notify("Impossible de synchroniser les réponses e-mail", "warn");
      } finally {
        setSyncingImap(false);
      }
    },
    [notify, syncingImap, update]
  );

  const openMsg = (m: Message) => {
    setActiveId(m.id);
    setReply("");
    if (!m.read) {
      update("messages", (l) => l.map((x) => (x.id === m.id ? { ...x, read: true } : x)));
    }
    void syncRepliesFromEmail(m, true);
  };

  // Polling doux toutes les 25s tant que la fenêtre de messagerie est ouverte
  useEffect(() => {
    if (!active) return;
    const timer = window.setInterval(() => {
      void syncRepliesFromEmail(active, true);
    }, 25000);
    return () => window.clearInterval(timer);
  }, [active, syncRepliesFromEmail]);

  // Scroll fluide vers le dernier message du fil
  useEffect(() => {
    if (!active) return;
    chatEndRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [active?.id, active?.thread?.length]);

  useEffect(() => {
    if (!intent) return;
    if (intent.startsWith("search:")) setQuery(intent.slice(7));
    else if (intent.startsWith("open:")) {
      const m = data.messages.find((x) => x.id === intent.slice(5));
      if (m) openMsg(m);
    }
    clearIntent();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [intent]);

  // Une seule conversation unifiée par personne (regroupement par e-mail ou nom)
  const unifiedMessages = useMemo(() => {
    const byPerson = new Map<string, Message>();
    const sorted = [...data.messages].sort((a, b) => b.date.localeCompare(a.date));
    for (const m of sorted) {
      const key = (m.email || "").trim().toLowerCase() || `name:${(m.name || "").trim().toLowerCase()}`;
      const existing = byPerson.get(key);
      if (!existing) {
        byPerson.set(key, { ...m, thread: Array.isArray(m.thread) ? [...m.thread] : [] });
      } else {
        const merged = new Map<string, MessageReply>();
        for (const r of [...(existing.thread ?? []), ...(m.thread ?? [])]) {
          merged.set(r.messageId || r.id, r);
        }
        existing.thread = Array.from(merged.values()).sort((a, b) => a.sentAt.localeCompare(b.sentAt));
        existing.read = existing.read && m.read;
        existing.replied = existing.replied || m.replied;
      }
    }
    return Array.from(byPerson.values());
  }, [data.messages]);

  const list = useMemo(() => {
    const lq = query.trim().toLowerCase();
    return unifiedMessages
      .filter((m) => (filter === "ALL" ? true : filter === "UNREAD" ? !m.read : m.read))
      .filter((m) => `${m.name} ${m.email} ${m.subject} ${m.body}`.toLowerCase().includes(lq))
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [unifiedMessages, filter, query]);

  const counts = {
    ALL: unifiedMessages.length,
    UNREAD: unifiedMessages.filter((m) => !m.read).length,
    READ: unifiedMessages.filter((m) => m.read).length,
  };

  const sendReply = async () => {
    if (!active || !reply.trim()) return notify("Rédigez votre réponse avant l'envoi", "warn");
    if (sendingReply) return;
    setSendingReply(true);

    const textToSend = reply.trim();
    let emailSent = false;
    let sentMessageId: string | undefined;

    try {
      const res = await fetch("/api/site/send-reply-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          to: active.email,
          clientName: active.name,
          subject: active.subject,
          replyText: textToSend,
        }),
      });
      const json = (await res.json()) as { dispatched?: boolean; messageId?: string };
      emailSent = Boolean(json.dispatched);
      sentMessageId = json.messageId;
    } catch {
      /* handled cleanly */
    }

    const newEntry: MessageReply = {
      id: uid("rep"),
      sender: "atelier",
      senderName: "Maison Incandescence",
      text: textToSend,
      sentAt: new Date().toISOString(),
      messageId: sentMessageId,
    };

    update("messages", (l) =>
      l.map((x) =>
        x.id === active.id
          ? { ...x, read: true, replied: true, thread: [...(x.thread ?? []), newEntry] }
          : x
      )
    );

    setSendingReply(false);
    setReply("");
    notify(
      emailSent
        ? `E-mail envoyé à ${active.name} (${active.email})`
        : `Message ajouté au fil (vérifiez le serveur SMTP pour l'envoi mail)`
    );
  };

  const addMessage = () => {
    if (!newMsg.name.trim() || !newMsg.subject.trim()) return notify("Nom et objet requis", "warn");
    const created: Message = {
      id: uid("ms"),
      name: newMsg.name.trim(),
      email: newMsg.email.trim() || "cliente@maison-incandescence.cm",
      subject: newMsg.subject.trim(),
      body: newMsg.body.trim() || "Demande enregistrée par la conciergerie.",
      date: isoDay(new Date()),
      read: true,
      replied: true,
      thread: [],
    };
    update("messages", (l) => [created, ...l]);
    notify(`Demande de ${created.name} enregistrée`);
    setComposeOpen(false);
    setNewMsg({ name: "", email: "", subject: "", body: "" });
  };

  const activeParsed = useMemo(() => (active ? parseConciergeBody(active.body) : null), [active]);
  const activeThread = active?.thread ?? [];

  return (
    <>
      <PageHead kicker="Relation client" title="Conciergerie privée" sub="Demandes d'essayage, messagerie e-mail directe et suivi personnalisé.">
        <button type="button" className="cd-btn cd-btn-dark" onClick={() => setComposeOpen(true)}>
          <MessageSquareHeart size={16} /> Consigner une demande
        </button>
      </PageHead>

      <div className="cd-toolbar" data-anim>
        <Chips<Filter>
          value={filter}
          onChange={setFilter}
          items={[
            { id: "ALL", label: "Toutes", count: counts.ALL },
            { id: "UNREAD", label: "Non lues", count: counts.UNREAD },
            { id: "READ", label: "Traitées", count: counts.READ },
          ]}
        />
        <Field21 className="cd-toolbar-search" label="Cliente, sujet…" icon={Search} value={query} onChange={setQuery} />
      </div>

      {list.length === 0 ? (
        <Empty icon={Inbox} title="Boîte à jour" text="Aucune sollicitation ne correspond à ce filtre." />
      ) : (
        <div className="cd-concierge-grid">
          {list.map((m) => {
            const parsed = parseConciergeBody(m.body);
            const initials = m.name
              .split(" ")
              .map((p) => p[0])
              .slice(0, 2)
              .join("")
              .toUpperCase();

            const previewEntries = parsed.entries
              .filter((e) => !/^client/i.test(e.label) && !/^e-?mail/i.test(e.label))
              .slice(0, 3);

            const threadCount = m.thread?.length ?? 0;

            return (
              <article
                key={m.id}
                className={cx("cd-card cd-cg-card", !m.read && "is-unread", m.replied && "is-replied")}
                onClick={() => openMsg(m)}
                data-anim
              >
                <div className="cd-cg-ribbon" aria-hidden="true" />

                <header className="cd-cg-head">
                  <div className="cd-cg-avatar">{initials}</div>
                  <div className="cd-cg-id">
                    <h3 className="cd-cg-name" title={m.name}>{m.name}</h3>
                    <small className="cd-cg-date">{fmtDay(m.date)}</small>
                  </div>
                  {!m.read ? (
                    <span className="cd-badge is-warn cd-cg-state">Nouveau</span>
                  ) : m.replied ? (
                    <span className="cd-badge is-ok cd-cg-state">
                      <CheckCheck size={10} /> Répondu
                    </span>
                  ) : (
                    <span className="cd-badge cd-cg-state">Lu</span>
                  )}
                </header>

                <div className="cd-cg-subject" title={m.subject}>
                  <Sparkles size={11} />
                  <span>{m.subject}</span>
                </div>

                {previewEntries.length > 0 ? (
                  <ul className="cd-cg-kv-list">
                    {previewEntries.map((entry) => {
                      const Ico = getEntryIcon(entry.label);
                      return (
                        <li key={entry.label} className="cd-cg-kv-row">
                          <Ico size={12} className="cd-cg-kv-ico" />
                          <span className="cd-cg-kv-val" title={`${entry.label} : ${entry.value}`}>
                            {entry.value}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <p className="cd-cg-plain">{parsed.plain}</p>
                )}

                {parsed.notes && (
                  <div className="cd-cg-note" title={parsed.notes}>
                    <span>« {parsed.notes} »</span>
                  </div>
                )}

                <footer className="cd-cg-foot" onClick={(e) => e.stopPropagation()}>
                  <button type="button" className="cd-cg-reply-btn" onClick={() => openMsg(m)}>
                    <Reply size={12} /> {threadCount > 0 ? `Fil (${threadCount})` : "Répondre"}
                  </button>
                  <div className="cd-inline">
                    <button
                      type="button"
                      className="cd-icon-btn cd-icon-btn-sm"
                      onClick={() => update("messages", (l) => l.map((x) => (x.id === m.id ? { ...x, read: !x.read } : x)))}
                      aria-label={m.read ? "Marquer non lu" : "Marquer lu"}
                      title={m.read ? "Marquer non lu" : "Marquer lu"}
                    >
                      {m.read ? <Mail size={13} /> : <MailOpen size={13} />}
                    </button>
                    <button type="button" className="cd-icon-btn cd-icon-btn-sm" onClick={() => setToDelete(m)} aria-label="Supprimer">
                      <Trash2 size={13} />
                    </button>
                  </div>
                </footer>
              </article>
            );
          })}
        </div>
      )}

      {/* Messagerie & Réponse structurée (80vw split : fiche + saisie à gauche, fil de discussion à droite) */}
      <Modal
        open={!!active}
        panelClassName="cd-modal-concierge"
        title={active?.subject ?? ""}
        sub={active ? `${active.name} · ${active.email} · ${fmtDay(active.date)}` : undefined}
        onClose={() => setActiveId(null)}
        onSubmit={sendReply}
        footer={
          <>
            <button type="button" className="cd-btn cd-btn-ghost" onClick={() => setActiveId(null)}>
              Fermer
            </button>
            <button type="submit" className="cd-btn cd-btn-dark" disabled={sendingReply}>
              <Send size={14} /> {sendingReply ? "Envoi…" : "Envoyer la réponse"}
            </button>
          </>
        }
      >
        {active && activeParsed && (
          <div className="cd-msg-detail cd-msg-split">
            {/* Colonne gauche : Fiche structurée + Champ de réponse */}
            <div className="cd-msg-split-left">
              {activeParsed.entries.length > 0 ? (
                <div className="cd-msg-sheet">
                  {activeParsed.intro && <p className="cd-msg-sheet-intro">{activeParsed.intro}</p>}
                  <dl className="cd-msg-sheet-grid">
                    {activeParsed.entries.map((entry) => {
                      const Ico = getEntryIcon(entry.label);
                      return (
                        <div key={entry.label} className="cd-msg-sheet-row">
                          <dt>
                            <Ico size={13} />
                            <span>{entry.label}</span>
                          </dt>
                          <dd>{entry.value}</dd>
                        </div>
                      );
                    })}
                  </dl>
                  {activeParsed.notes && (
                    <div className="cd-msg-sheet-note">
                      <span className="cd-msg-sheet-note-label">Notes &amp; souhaits</span>
                      <p>{activeParsed.notes}</p>
                    </div>
                  )}
                </div>
              ) : (
                <blockquote className="cd-quote">{active.body}</blockquote>
              )}

              <div className="cd-msg-composer cd-msg-composer-desktop">
                <div className="cd-inline" style={{ marginBottom: 10 }}>
                  <Reply size={14} /> <small className="cd-muted">Réponse e-mail à {active.name}</small>
                </div>
                <Field20 label="Votre réponse…" value={reply} onChange={setReply} multiline rows={4} />
              </div>
            </div>

            {/* Colonne droite : Grand fil de messagerie e-mail lisible et non comprimé */}
            <div className="cd-msg-split-right">
              <div className="cd-chat-box">
                <div className="cd-chat-head">
                  <div className="cd-inline">
                    <Mail size={14} />
                    <strong>Messagerie e-mail</strong>
                    {activeThread.length > 0 && (
                      <span className="cd-chat-count">{activeThread.length}</span>
                    )}
                  </div>
                  <button
                    type="button"
                    className={cx("cd-chat-sync-btn", syncingImap && "is-spinning")}
                    onClick={() => void syncRepliesFromEmail(active, false)}
                    disabled={syncingImap}
                    title="Vérifier les nouvelles réponses par e-mail"
                  >
                    <RefreshCw size={12} />
                    <span>{syncingImap ? "Synchro…" : "Actualiser"}</span>
                  </button>
                </div>

                <div className="cd-chat-stream" data-lenis-prevent>
                  {activeThread.length === 0 ? (
                    <p className="cd-chat-empty">
                      Aucun échange pour le moment. Votre réponse envoyée par e-mail ainsi que les
                      réponses de {active.name} apparaîtront ici.
                    </p>
                  ) : (
                    activeThread.map((item) => {
                      const isAtelier = item.sender === "atelier";
                      return (
                        <div
                          key={item.id}
                          className={cx("cd-chat-bubble", isAtelier ? "is-atelier" : "is-client")}
                        >
                          <div className="cd-chat-bubble-meta">
                            <strong>{isAtelier ? "Maison Incandescence" : item.senderName}</strong>
                            <span>{formatChatTime(item.sentAt)}</span>
                          </div>
                          <p className="cd-chat-bubble-text">{cleanDisplayChatText(item.text)}</p>
                        </div>
                      );
                    })
                  )}
                  <div ref={chatEndRef} />
                </div>

                {/* Zone de saisie intégrée directement dans la discussion sur mobile uniquement */}
                <div className="cd-msg-composer-mobile">
                  <Field20 label={`Répondre à ${active.name}…`} value={reply} onChange={setReply} multiline rows={2} />
                </div>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Consigner une demande téléphonique / atelier */}
      <Modal
        open={composeOpen}
        title="Consigner une demande cliente"
        sub="Appel téléphonique, recommandation ou prise de contact atelier"
        onClose={() => setComposeOpen(false)}
        onSubmit={addMessage}
        footer={
          <>
            <button type="button" className="cd-btn cd-btn-ghost" onClick={() => setComposeOpen(false)}>
              Annuler
            </button>
            <button type="submit" className="cd-btn cd-btn-dark">
              Enregistrer
            </button>
          </>
        }
      >
        <div className="cd-form-grid">
          <Field21 label="Nom de la cliente" icon={User} value={newMsg.name} onChange={(v) => setNewMsg((s) => ({ ...s, name: v }))} required autoFocus />
          <Field21 label="E-mail" icon={Mail} type="email" value={newMsg.email} onChange={(v) => setNewMsg((s) => ({ ...s, email: v }))} />
          <Field21 className="cd-span-2" label="Objet de la demande" icon={MessageSquareHeart} value={newMsg.subject} onChange={(v) => setNewMsg((s) => ({ ...s, subject: v }))} required />
          <Field20 className="cd-span-2" label="Détails & souhaits" value={newMsg.body} onChange={(v) => setNewMsg((s) => ({ ...s, body: v }))} multiline rows={3} />
        </div>
      </Modal>

      <Confirm
        open={!!toDelete}
        text={`Supprimer le message de ${toDelete?.name} ?`}
        onCancel={() => setToDelete(null)}
        onConfirm={() => {
          update("messages", (l) => l.filter((m) => m.id !== toDelete?.id));
          notify("Message supprimé");
          setToDelete(null);
        }}
      />
    </>
  );
}
