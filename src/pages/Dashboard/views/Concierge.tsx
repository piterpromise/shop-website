import React, { useEffect, useMemo, useState } from "react";
import { CheckCheck, Inbox, Mail, MailOpen, MessageSquareHeart, Reply, Search, Send, Trash2, User } from "lucide-react";
import { Chips, Confirm, Empty, Field20, Field21, Modal, PageHead, cx } from "../ui";
import { fmtDay, isoDay, uid, useDash, type Message } from "../store";

type Filter = "ALL" | "UNREAD" | "READ";

export default function Concierge() {
  const { data, update, intent, clearIntent, notify } = useDash();
  const [filter, setFilter] = useState<Filter>("ALL");
  const [query, setQuery] = useState("");
  const [active, setActive] = useState<Message | null>(null);
  const [reply, setReply] = useState("");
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

  const sendReply = () => {
    if (!active || !reply.trim()) return notify("Rédigez votre réponse avant l'envoi", "warn");
    update("messages", (l) => l.map((x) => (x.id === active.id ? { ...x, read: true, replied: true } : x)));
    notify(`Réponse envoyée à ${active.name} (${active.email})`);
    setActive(null);
    setReply("");
  };

  const addMessage = () => {
    if (!newMsg.name.trim() || !newMsg.subject.trim()) return notify("Nom et objet requis", "warn");
    const created: Message = {
      id: uid("ms"),
      name: newMsg.name.trim(),
      email: newMsg.email.trim() || "cliente@soie-couture.fr",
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

  return (
    <>
      <PageHead kicker="Relation client" title="Conciergerie privée" sub="Demandes de rendez-vous, confidences sur-mesure et suivi personnalisé.">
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
        <div className="cd-messages">
          {list.map((m) => (
            <article key={m.id} className={cx("cd-card cd-msg", !m.read && "is-unread")} onClick={() => openMsg(m)} data-anim>
              <div className="cd-msg-avatar">
                {m.name
                  .split(" ")
                  .map((p) => p[0])
                  .slice(0, 2)
                  .join("")
                  .toUpperCase()}
              </div>
              <div className="cd-msg-body">
                <div className="cd-row-between">
                  <div className="cd-inline">
                    <h3 className="cd-h3">{m.name}</h3>
                    {!m.read && <span className="cd-badge is-warn">Nouveau</span>}
                    {m.replied && (
                      <span className="cd-badge is-ok">
                        <CheckCheck size={11} /> Répondu
                      </span>
                    )}
                  </div>
                  <small className="cd-muted">{fmtDay(m.date)}</small>
                </div>
                <strong className="cd-msg-subj">{m.subject}</strong>
                <p className="cd-muted">{m.body}</p>
              </div>
              <div className="cd-inline" onClick={(e) => e.stopPropagation()}>
                <button
                  type="button"
                  className="cd-icon-btn cd-icon-btn-sm"
                  onClick={() => update("messages", (l) => l.map((x) => (x.id === m.id ? { ...x, read: !x.read } : x)))}
                  aria-label={m.read ? "Marquer non lu" : "Marquer lu"}
                  title={m.read ? "Marquer non lu" : "Marquer lu"}
                >
                  {m.read ? <Mail size={14} /> : <MailOpen size={14} />}
                </button>
                <button type="button" className="cd-icon-btn cd-icon-btn-sm" onClick={() => setToDelete(m)} aria-label="Supprimer">
                  <Trash2 size={14} />
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Lecture & Réponse */}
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
            <button type="submit" className="cd-btn cd-btn-dark">
              <Send size={14} /> Envoyer la réponse
            </button>
          </>
        }
      >
        {active && (
          <div className="cd-msg-detail">
            <blockquote className="cd-quote">{active.body}</blockquote>
            <div className="cd-inline" style={{ marginBottom: 14 }}>
              <Reply size={14} /> <small className="cd-muted">Réponse personnalisée à {active.name}</small>
            </div>
            <Field20 label="Votre réponse…" value={reply} onChange={setReply} multiline rows={4} />
          </div>
        )}
      </Modal>

      {/* Consigner une demande téléphonique / salon */}
      <Modal
        open={composeOpen}
        title="Consigner une demande cliente"
        sub="Appel téléphonique, recommandation ou prise de contact salon"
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
