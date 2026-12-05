import React, { useEffect, useMemo, useState } from "react";
import {
  CalendarDays,
  CheckCheck,
  Clock3,
  Inbox,
  Mail,
  MailOpen,
  MessageSquareHeart,
  Phone,
  Reply,
  Scissors,
  Search,
  Send,
  Sparkles,
  Trash2,
  User,
} from "lucide-react";
import { Chips, Confirm, Empty, Field20, Field21, Modal, PageHead, cx } from "../ui";
import { fmtDay, isoDay, uid, useDash, type Message } from "../store";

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

  // Supporte à la fois les sauts de ligne et les puces inline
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

export default function Concierge() {
  const { data, update, intent, clearIntent, notify } = useDash();
  const [filter, setFilter] = useState<Filter>("ALL");
  const [query, setQuery] = useState("");
  const [active, setActive] = useState<Message | null>(null);
  const [reply, setReply] = useState("");
  const [sendingReply, setSendingReply] = useState(false);
  const [toDelete, setToDelete] = useState<Message | null>(null);
  const [composeOpen, setComposeOpen] = useState(false);
  const [newMsg, setNewMsg] = useState({ name: "", email: "", subject: "", body: "" });

  const openMsg = (m: Message) => {
    setActive(m);
    setReply("");
    if (!m.read) {
      update("messages", (l) => l.map((x) => (x.id === m.id ? { ...x, read: true } : x)));
    }
  };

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

  const list = useMemo(() => {
    const lq = query.trim().toLowerCase();
    return data.messages
      .filter((m) => (filter === "ALL" ? true : filter === "UNREAD" ? !m.read : m.read))
      .filter((m) => `${m.name} ${m.email} ${m.subject} ${m.body}`.toLowerCase().includes(lq))
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [data.messages, filter, query]);

  const counts = {
    ALL: data.messages.length,
    UNREAD: data.messages.filter((m) => !m.read).length,
    READ: data.messages.filter((m) => m.read).length,
  };

  const sendReply = async () => {
    if (!active || !reply.trim()) return notify("Rédigez votre réponse avant l'envoi", "warn");
    if (sendingReply) return;
    setSendingReply(true);

    update("messages", (l) => l.map((x) => (x.id === active.id ? { ...x, read: true, replied: true } : x)));

    let emailSent = false;
    try {
      const res = await fetch("/api/site/send-reply-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          to: active.email,
          clientName: active.name,
          subject: active.subject,
          replyText: reply.trim(),
        }),
      });
      const json = (await res.json()) as { dispatched?: boolean };
      emailSent = Boolean(json.dispatched);
    } catch {
      /* handled cleanly */
    }

    setSendingReply(false);
    notify(
      emailSent
        ? `Réponse envoyée par e-mail à ${active.name} (${active.email})`
        : `Réponse enregistrée pour ${active.name} (configurez SMTP dans .env pour l'envoi e-mail)`
    );
    setActive(null);
    setReply("");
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
    };
    update("messages", (l) => [created, ...l]);
    notify(`Demande de ${created.name} enregistrée`);
    setComposeOpen(false);
    setNewMsg({ name: "", email: "", subject: "", body: "" });
  };

  const activeParsed = useMemo(() => (active ? parseConciergeBody(active.body) : null), [active]);

  return (
    <>
      <PageHead kicker="Relation client" title="Conciergerie privée" sub="Demandes d'essayage, confidences sur-mesure et suivi personnalisé.">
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

            // Sélectionne les 3 points clés les plus utiles pour la carte compacte
            const previewEntries = parsed.entries
              .filter((e) => !/^client/i.test(e.label) && !/^e-?mail/i.test(e.label))
              .slice(0, 3);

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
                    <Reply size={12} /> Répondre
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

      {/* Lecture & Réponse structurée */}
      <Modal
        open={!!active}
        title={active?.subject ?? ""}
        sub={active ? `${active.name} · ${active.email} · ${fmtDay(active.date)}` : undefined}
        onClose={() => setActive(null)}
        onSubmit={sendReply}
        footer={
          <>
            <button type="button" className="cd-btn cd-btn-ghost" onClick={() => setActive(null)}>
              Fermer
            </button>
            <button type="submit" className="cd-btn cd-btn-dark" disabled={sendingReply}>
              <Send size={14} /> {sendingReply ? "Envoi…" : "Envoyer la réponse"}
            </button>
          </>
        }
      >
        {active && activeParsed && (
          <div className="cd-msg-detail">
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

            <div className="cd-inline" style={{ marginBottom: 12 }}>
              <Reply size={14} /> <small className="cd-muted">Réponse personnalisée à {active.name}</small>
            </div>
            <Field20 label="Votre réponse…" value={reply} onChange={setReply} multiline rows={4} />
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
