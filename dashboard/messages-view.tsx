"use client";

import { useMemo, useState } from "react";
import {
  CheckCheck,
  Clock,
  Inbox,
  Mail,
  MailCheck,
  MailOpen,
  MessageSquare,
  Phone,
  Search,
  Trash2,
  User,
  X,
} from "lucide-react";
import { toast } from "sonner";
import s from "./dashboard.module.css";
import { ConfirmDialog, Drawer, EmptyState, PageHead, cx } from "./ui";
import { fmtDate, useDashboard, type ContactMessage } from "./dashboard-context";

type Filter = "all" | "unread" | "read";

export function MessagesView() {
  const { messages, api, refresh } = useDashboard();
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [selectedMessage, setSelectedMessage] = useState<ContactMessage | null>(null);
  const [toDelete, setToDelete] = useState<ContactMessage | null>(null);
  const [deleting, setDeleting] = useState(false);

  const counts = useMemo(() => {
    const unread = messages.filter((m) => !m.read).length;
    return {
      all: messages.length,
      unread,
      read: messages.length - unread,
    };
  }, [messages]);

  const list = useMemo(() => {
    return messages.filter((m) => {
      if (filter === "unread" && m.read) return false;
      if (filter === "read" && !m.read) return false;
      const q = query.trim().toLowerCase();
      if (!q) return true;
      return (
        m.lastName.toLowerCase().includes(q) ||
        m.firstName.toLowerCase().includes(q) ||
        m.email.toLowerCase().includes(q) ||
        (m.phone && m.phone.toLowerCase().includes(q)) ||
        m.message.toLowerCase().includes(q)
      );
    });
  }, [messages, filter, query]);

  const handleOpenMessage = async (m: ContactMessage) => {
    setSelectedMessage(m);
    if (!m.read) {
      try {
        await api(`/api/messages/${m.id}`, "PATCH", { read: true });
        refresh("messages");
      } catch (err) {
        console.error("Failed to mark message as read:", err);
      }
    }
  };

  const toggleRead = async (m: ContactMessage, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await api(`/api/messages/${m.id}`, "PATCH", { read: !m.read });
      toast.success(m.read ? "Marked as unread" : "Marked as read");
      refresh("messages");
      if (selectedMessage?.id === m.id) {
        setSelectedMessage({ ...selectedMessage, read: !m.read });
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Update error");
    }
  };

  const confirmDelete = async () => {
    if (!toDelete) return;
    setDeleting(true);
    try {
      await api(`/api/messages/${toDelete.id}`, "DELETE");
      toast.success("Message deleted");
      if (selectedMessage?.id === toDelete.id) {
        setSelectedMessage(null);
      }
      setToDelete(null);
      await refresh("messages");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete message");
    } finally {
      setDeleting(false);
    }
  };

  const chips: { id: Filter; label: string }[] = [
    { id: "all", label: "All" },
    { id: "unread", label: "Unread" },
    { id: "read", label: "Read" },
  ];

  return (
    <>
      <PageHead
        title="Messages & Inquiries"
        sub="View and process messages received via the site contact form."
      />

      <div className={s.toolbar}>
        <div className={s.chips}>
          {chips.map((c) => (
            <button
              key={c.id}
              className={cx(s.chip, filter === c.id && s.chipActive)}
              onClick={() => setFilter(c.id)}
              data-gsap="chip"
            >
              {c.label}
              <span className={s.chipCount}>{counts[c.id]}</span>
            </button>
          ))}
        </div>
        <div className={s.toolbarSearchWrap} data-gsap="toolbar-search">
          <div className={cx(s.searchEffect21Container, "input-effect")}>
            <Search className={s.searchIconInside} />
            <input
              id="messages-table-search"
              type="text"
              className={cx("effect-21", s.searchEffectInput, query ? "has-content" : "")}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              autoComplete="off"
            />
            <label htmlFor="messages-table-search" className={s.searchEffectLabel}>
              Search by name, email, keyword…
            </label>
            <span className="focus-border">
              <i></i>
            </span>
            {query && (
              <button
                type="button"
                className={s.clearSearchBtn}
                onClick={() => setQuery("")}
                title="Clear search"
              >
                <X size={13} />
              </button>
            )}
          </div>
        </div>
      </div>

      {list.length === 0 ? (
        <div className={s.card}>
          <EmptyState
            icon={Inbox}
            title={messages.length ? "No results" : "Inbox empty"}
            text={
              messages.length
                ? "No messages match your search filters."
                : "Messages sent from the site contact form will appear here."
            }
          />
        </div>
      ) : (
        <div className={cx(s.card, s.tableCard)} data-gsap="table-card" data-gsap-scroll="">
          <table className={s.table}>
            <thead>
              <tr>
                <th>Sender</th>
                <th>Contact</th>
                <th>Message</th>
                <th>Date</th>
                <th>Status</th>
                <th style={{ textAlign: "right" }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {list.map((m) => (
                <tr
                  key={m.id}
                  onClick={() => handleOpenMessage(m)}
                  data-gsap="message-row"
                  style={{
                    cursor: "pointer",
                    backgroundColor: !m.read ? "rgba(59, 130, 246, 0.04)" : undefined,
                  }}
                >
                  <td data-label="Sender">
                    <div className={s.cellMain}>
                      <span
                        className={cx(s.projIcon, !m.read ? s.barTone2 : s.barTone4)}
                        style={{ color: "#fff" }}
                      >
                        <User />
                      </span>
                      <div>
                        <div
                          className={s.cellTitle}
                          style={{ fontWeight: !m.read ? 700 : 500 }}
                        >
                          {m.firstName} {m.lastName}
                        </div>
                        <div className={s.cellSub}>{m.id.slice(0, 8)}...</div>
                      </div>
                    </div>
                  </td>

                  <td data-label="Contact details">
                    <div style={{ fontSize: "12.5px", lineHeight: "1.3" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "5px" }}>
                        <Mail size={12} style={{ color: "var(--db-muted)" }} />
                        <a
                          href={`mailto:${m.email}`}
                          onClick={(e) => e.stopPropagation()}
                          style={{ color: "inherit", textDecoration: "underline" }}
                        >
                          {m.email}
                        </a>
                      </div>
                      {m.phone && (
                        <div style={{ display: "flex", alignItems: "center", gap: "5px", marginTop: "2px", color: "var(--db-muted)" }}>
                          <Phone size={12} />
                          <a
                            href={`tel:${m.phone}`}
                            onClick={(e) => e.stopPropagation()}
                            style={{ color: "inherit" }}
                          >
                            {m.phone}
                          </a>
                        </div>
                      )}
                    </div>
                  </td>

                  <td data-label="Message" style={{ maxWidth: "300px" }}>
                    <div
                      style={{
                        whiteSpace: "nowrap",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        fontSize: "13px",
                        color: !m.read ? "var(--db-text)" : "var(--db-muted)",
                        fontWeight: !m.read ? 600 : 400,
                      }}
                    >
                      {m.message}
                    </div>
                  </td>

                  <td data-label="Date">
                    <div style={{ fontSize: "12px", color: "var(--db-muted)", display: "flex", alignItems: "center", gap: "4px" }}>
                      <Clock size={12} />
                      {fmtDate(m.createdAt, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                    </div>
                  </td>

                  <td data-label="Status">
                    <span
                      className={cx(
                        s.pill,
                        !m.read ? s.pillWarn : s.pillSuccess
                      )}
                      data-gsap={!m.read ? "unread-pulse" : undefined}
                    >
                      {!m.read ? "New" : "Processed"}
                    </span>
                  </td>

                  <td>
                    <div className={s.rowActions}>
                      <button
                        className={cx(s.actionBtn, s.actionBtnIcon)}
                        onClick={(e) => toggleRead(m, e)}
                        title={m.read ? "Mark as unread" : "Mark as read"}
                      >
                        {m.read ? <MailOpen size={14} /> : <CheckCheck size={14} />}
                      </button>
                      <button
                        className={cx(s.actionBtn, s.actionBtnIcon, s.actionDanger)}
                        onClick={(e) => {
                          e.stopPropagation();
                          setToDelete(m);
                        }}
                        title="Delete"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Message Reader Drawer */}
      <Drawer
        open={!!selectedMessage}
        onClose={() => setSelectedMessage(null)}
        onSubmit={(e) => {
          e.preventDefault();
          setSelectedMessage(null);
        }}
        title={`Message from ${selectedMessage ? `${selectedMessage.firstName} ${selectedMessage.lastName}` : ""}`}
        sub={selectedMessage ? fmtDate(selectedMessage.createdAt, { dateStyle: "full", timeStyle: "short" }) : ""}
        footer={
          <>
            {selectedMessage && (
              <a
                href={`mailto:${selectedMessage.email}?subject=Re:%20Inquiry%20via%20Jean%20Baptiste%20Tondji%20Portal`}
                className={cx(s.btn, s.btnPrimary)}
                target="_blank"
                rel="noreferrer"
              >
                <Mail size={16} /> Reply via Email
              </a>
            )}
            <button
              type="button"
              className={cx(s.btn, s.btnGhost)}
              onClick={() => setSelectedMessage(null)}
            >
              Close
            </button>
          </>
        }
      >
        {selectedMessage && (
          <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
            <div style={{ padding: "14px", background: "var(--db-panel)", borderRadius: "14px", display: "grid", gap: "8px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "13.5px" }}>
                <Mail size={15} style={{ color: "var(--db-primary)" }} />
                <strong>Email:</strong>
                <a href={`mailto:${selectedMessage.email}`} style={{ color: "var(--db-primary)" }}>
                  {selectedMessage.email}
                </a>
              </div>
              {selectedMessage.phone && (
                <div style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "13.5px" }}>
                  <Phone size={15} style={{ color: "var(--db-primary)" }} />
                  <strong>Phone:</strong>
                  <a href={`tel:${selectedMessage.phone}`} style={{ color: "var(--db-primary)" }}>
                    {selectedMessage.phone}
                  </a>
                </div>
              )}
            </div>

            <div>
              <div style={{ fontSize: "12px", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.05em", color: "var(--db-faint)", marginBottom: "8px" }}>
                Message Content:
              </div>
              <div
                style={{
                  padding: "16px",
                  background: "var(--db-card)",
                  border: "1px solid var(--db-line)",
                  borderRadius: "14px",
                  fontSize: "14px",
                  lineHeight: "1.7",
                  whiteSpace: "pre-wrap",
                }}
              >
                {selectedMessage.message}
              </div>
            </div>
          </div>
        )}
      </Drawer>

      <ConfirmDialog
        open={!!toDelete}
        title="Delete this message?"
        text={`The message from "${toDelete?.firstName ?? ""} ${toDelete?.lastName ?? ""}" (${toDelete?.email ?? ""}) will be permanently deleted.`}
        loading={deleting}
        onConfirm={confirmDelete}
        onClose={() => setToDelete(null)}
      />
    </>
  );
}

