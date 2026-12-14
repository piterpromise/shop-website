import React, { useEffect, useMemo, useState } from "react";
import { CalendarDays, ChevronRight, Clock3, Euro, Gem, Hash, Mail, Pencil, Plus, Scissors, Search, Trash2, User, Wallet, Workflow } from "lucide-react";
import { Chips, Confirm, Empty, Field20, Field21, Modal, PageHead, Select21, cx } from "../ui";
import { STATUS_LABEL, STEPS, STEP_LABEL, daysUntil, euro, fmtDay, isoDay, uid, useDash, type Order, type OrderStatus, type Step } from "../store";

type Filter = "ALL" | OrderStatus;

type ParsedModelSpec = {
  title: string;
  ref?: string;
  nuance?: string;
  size?: string;
};

function splitOutsideBrackets(input: string): string[] {
  const out: string[] = [];
  let buf = "";
  let depth = 0;
  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (ch === "[") depth++;
    else if (ch === "]" && depth > 0) depth--;
    if (ch === "|" && depth === 0) {
      if (buf.trim()) out.push(buf.trim());
      buf = "";
    } else {
      buf += ch;
    }
  }
  if (buf.trim()) out.push(buf.trim());
  return out;
}

function parseModelsBlock(raw: string): ParsedModelSpec[] {
  return raw
    .split(/\s+\+\s+/)
    .map((chunk) => chunk.trim())
    .filter(Boolean)
    .map((chunk) => {
      const m = chunk.match(/^(.+?)\s*\[([^\]]+)\]\s*$/);
      if (!m) return { title: chunk };
      const title = m[1].trim();
      const inside = m[2];
      const parts = inside.split(/\s*\|\s*/);
      let ref = "";
      let nuance = "";
      let size = "";
      for (const p of parts) {
        if (/^r[eé]f\s*:/i.test(p)) ref = p.replace(/^r[eé]f\s*:/i, "").trim();
        else if (/^nuance\s*:/i.test(p)) nuance = p.replace(/^nuance\s*:/i, "").trim();
        else if (/^taille/i.test(p)) size = p.replace(/^taille(?:\/patronage)?\s*:/i, "").trim();
      }
      return { title, ref: ref || undefined, nuance: nuance || undefined, size: size || undefined };
    });
}

function parseStructuredNotes(rawNotes: string): {
  models: ParsedModelSpec[];
  entries: { label: string; value: string }[];
  raw: string;
} {
  const clean = (rawNotes || "").trim();
  if (!clean) return { models: [], entries: [], raw: "" };
  const segments = splitOutsideBrackets(clean);
  if (segments.length <= 1) return { models: [], entries: [], raw: clean };

  let models: ParsedModelSpec[] = [];
  const entries: { label: string; value: string }[] = [];
  for (const seg of segments) {
    if (/^image du mod[eè]le/i.test(seg)) continue;
    const colonIdx = seg.indexOf(":");
    if (colonIdx > 0 && colonIdx < 52) {
      const label = seg.slice(0, colonIdx).trim();
      const value = seg.slice(colonIdx + 1).trim();
      if (!value) continue;
      if (/^mod[eè]les?$/i.test(label)) {
        models = parseModelsBlock(value);
      } else {
        entries.push({ label, value });
      }
    } else {
      entries.push({ label: "Note", value: seg });
    }
  }
  return { models, entries, raw: "" };
}

export default function Orders() {
  const { data, update, intent, clearIntent, notify, privateMode } = useDash();
  const money = (n: number) => (privateMode ? "•••" : `${euro(n)} XAF`);
  const [filter, setFilter] = useState<Filter>("ALL");
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Order | null>(null);
  const [toDelete, setToDelete] = useState<Order | null>(null);

  const nextRef = () => {
    const max = data.orders.reduce((m, o) => Math.max(m, Number(o.ref.split("-").pop()) || 0), 100);
    return `CMD-${new Date().getFullYear()}-${max + 1}`;
  };
  const blank = (): Omit<Order, "id"> => {
    const d = new Date();
    d.setDate(d.getDate() + 60);
    return { ref: nextRef(), client: "", email: "", creation: data.creations[0]?.title ?? "", total: data.creations[0]?.price ?? 0, deposit: 0, step: "ESQUISSE", status: "EN_CONFECTION", dueDate: isoDay(d), delayDays: 0, delayReason: "", notes: "" };
  };
  const [form, setForm] = useState(blank);
  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => setForm((f) => ({ ...f, [k]: v }));

  const openCreate = () => {
    setEditing(null);
    setForm(blank());
    setOpen(true);
  };
  const openEdit = (o: Order) => {
    setEditing(o);
    const { id: _id, ...rest } = o;
    setForm(rest);
    setOpen(true);
  };

  useEffect(() => {
    if (!intent) return;
    if (intent === "create") openCreate();
    else if (intent.startsWith("search:")) setQuery(intent.slice(7));
    else if (intent.startsWith("open:")) {
      const o = data.orders.find((x) => x.id === intent.slice(5));
      if (o) openEdit(o);
    }
    clearIntent();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [intent]);

  const list = useMemo(() => {
    const lq = query.trim().toLowerCase();
    return data.orders
      .filter((o) => (filter === "ALL" || o.status === filter) && `${o.ref} ${o.client} ${o.creation} ${o.email}`.toLowerCase().includes(lq))
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  }, [data.orders, filter, query]);

  const notifyOrderEvolution = async (updatedOrder: Order) => {
    if (!updatedOrder.email?.trim()) return;
    try {
      const res = await fetch("/api/site/send-order-update-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ order: updatedOrder }),
      });
      const json = (await res.json()) as { dispatched?: boolean };
      if (json.dispatched) {
        notify(`E-mail personnalisé d'évolution envoyé à ${updatedOrder.client}`);
      }
    } catch {
      /* ignore transient */
    }
  };

  const save = () => {
    if (!form.client.trim()) return notify("Le nom de la cliente est requis", "warn");
    if (form.deposit > form.total) return notify("L'acompte ne peut pas dépasser le montant total", "warn");
    if (editing) {
      const nextOrder: Order = { ...editing, ...form };
      const evolved =
        editing.step !== nextOrder.step ||
        editing.status !== nextOrder.status ||
        editing.dueDate !== nextOrder.dueDate ||
        (editing.delayDays ?? 0) !== (nextOrder.delayDays ?? 0) ||
        (editing.delayReason ?? "") !== (nextOrder.delayReason ?? "");
      update("orders", (l) => l.map((o) => (o.id === editing.id ? nextOrder : o)));
      notify(`Dossier ${form.ref} mis à jour`);
      if (evolved) {
        void notifyOrderEvolution(nextOrder);
      }
    } else {
      update("orders", (l) => [{ id: uid("or"), ...form }, ...l]);
      notify(`Dossier ${form.ref} ouvert pour ${form.client}`);
    }
    setOpen(false);
  };

  const advance = (o: Order) => {
    const i = STEPS.indexOf(o.step);
    if (i >= STEPS.length - 1) {
      const status: OrderStatus = o.status === "EN_CONFECTION" ? "ESSAYAGE" : o.status === "ESSAYAGE" ? "PRETE" : "LIVREE";
      const nextOrder: Order = { ...o, status };
      update("orders", (l) => l.map((x) => (x.id === o.id ? nextOrder : x)));
      notify(`${o.ref} — ${STATUS_LABEL[status]}`);
      void notifyOrderEvolution(nextOrder);
      return;
    }
    const nextStep = STEPS[i + 1];
    const nextOrder: Order = { ...o, step: nextStep };
    update("orders", (l) => l.map((x) => (x.id === o.id ? nextOrder : x)));
    notify(`${o.ref} passe à l'étape « ${STEP_LABEL[nextStep]} »`);
    void notifyOrderEvolution(nextOrder);
  };

  const count = (f: Filter) => (f === "ALL" ? data.orders.length : data.orders.filter((o) => o.status === f).length);

  return (
    <>
      <PageHead kicker="Sur-mesure" title="Commandes & confection" sub="Suivi de chaque pièce, de l'esquisse aux finitions, avec acomptes et échéances.">
        <button type="button" className="cd-btn cd-btn-dark" onClick={openCreate}>
          <Plus size={16} /> Ouvrir un dossier
        </button>
      </PageHead>

      <div className="cd-toolbar" data-anim>
        <Chips<Filter>
          value={filter}
          onChange={setFilter}
          items={(["ALL", "EN_CONFECTION", "ESSAYAGE", "PRETE", "LIVREE"] as Filter[]).map((id) => ({ id, label: id === "ALL" ? "Toutes" : STATUS_LABEL[id], count: count(id) }))}
        />
        <Field21 className="cd-toolbar-search" label="N° de dossier, cliente…" icon={Search} value={query} onChange={setQuery} />
      </div>

      {list.length === 0 ? (
        <Empty icon={Scissors} title="Aucune commande" text="Aucun dossier ne correspond à ces critères." />
      ) : (
        <div className="cd-orders">
          {list.map((o) => {
            const stepIdx = STEPS.indexOf(o.step);
            const paid = Math.round((o.deposit / Math.max(1, o.total)) * 100);
            const left = daysUntil(o.dueDate);
            return (
              <article key={o.id} className="cd-card cd-order" data-anim>
                <div
                  className="cd-order-main"
                  onClick={() => openEdit(o)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => e.key === "Enter" && openEdit(o)}
                  style={{ display: "flex", alignItems: "center", gap: "0.9rem" }}
                >
                  {o.image && (
                    <img
                      src={o.image}
                      alt={o.creation}
                      style={{
                        width: 56,
                        height: 68,
                        objectFit: "cover",
                        borderRadius: "10px",
                        flexShrink: 0,
                        border: "1px solid rgba(116,99,79,0.22)",
                      }}
                    />
                  )}
                  <div>
                    <span className="cd-order-ref">{o.ref}</span>
                    <h3 className="cd-h3">{o.creation}</h3>
                    <small className="cd-muted">
                      {o.client} · {o.email} {o.phone ? `· ${o.phone}` : ""}
                    </small>
                    {(o.paymentSchedule || o.paymentMethod) && (
                      <div style={{ display: "flex", gap: "0.4rem", flexWrap: "wrap", marginTop: "0.3rem" }}>
                        {o.paymentSchedule && (
                          <span className="cd-badge" style={{ fontSize: "0.68rem" }}>
                            {o.paymentSchedule}
                          </span>
                        )}
                        {o.paymentMethod && (
                          <span className="cd-badge is-info" style={{ fontSize: "0.68rem" }}>
                            {o.paymentMethod}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                <div className="cd-order-steps" aria-label={`Étape ${stepIdx + 1}/5`}>
                  <div className="cd-stepper">
                    {STEPS.map((s, i) => (
                      <i key={s} className={cx(i <= stepIdx && "is-on", i === stepIdx && "is-current")} title={STEP_LABEL[s]} />
                    ))}
                  </div>
                  <small>{STEP_LABEL[o.step]}</small>
                </div>

                <div className="cd-order-money">
                  <strong>{money(o.total)}</strong>
                  <div className="cd-progress">
                    <i style={{ width: `${paid}%` }} />
                  </div>
                  <small className="cd-muted">{paid >= 100 ? "Soldé" : `Acompte ${paid}%`}</small>
                </div>

                <div className="cd-order-due">
                  <span className={cx("cd-badge", o.status === "LIVREE" ? "is-ok" : o.status === "PRETE" ? "is-info" : o.status === "ESSAYAGE" ? "is-warn" : "")}>{STATUS_LABEL[o.status]}</span>
                  <small className="cd-muted">
                    {fmtDay(o.dueDate)} · {o.status === "LIVREE" ? "livrée" : left >= 0 ? `J-${left}` : `${-left} j de retard`}
                  </small>
                  {(o.delayDays ?? 0) > 0 && (
                    <span className="cd-badge is-warn" title={o.delayReason || "Marge d'erreur atelier"}>
                      <Clock3 size={10} /> Marge +{o.delayDays === 7 ? "1 sem." : `${o.delayDays}j`}
                    </span>
                  )}
                </div>

                <div className="cd-inline cd-order-actions">
                  {o.status !== "LIVREE" && (
                    <button type="button" className="cd-btn cd-btn-ghost cd-btn-sm" onClick={() => advance(o)}>
                      Étape suivante <ChevronRight size={14} />
                    </button>
                  )}
                  <button type="button" className="cd-icon-btn cd-icon-btn-sm" onClick={() => openEdit(o)} aria-label="Modifier">
                    <Pencil size={14} />
                  </button>
                  <button type="button" className="cd-icon-btn cd-icon-btn-sm" onClick={() => setToDelete(o)} aria-label="Archiver">
                    <Trash2 size={14} />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <Modal
        open={open}
        title={editing ? `Dossier ${form.ref}` : "Nouveau dossier sur-mesure"}
        sub="Commande, mensurations & acomptes"
        panelClassName="cd-modal-order-wide"
        onClose={() => setOpen(false)}
        onSubmit={save}
        footer={
          <>
            <button type="button" className="cd-btn cd-btn-ghost" onClick={() => setOpen(false)}>
              Annuler
            </button>
            <button type="submit" className="cd-btn cd-btn-dark">
              Enregistrer le dossier
            </button>
          </>
        }
      >
        {editing ? (
          <div className="cd-order-modal-stack">
            {/* 1. Informations Cliente & Commande (Lecture seule — non modifiables) */}
            <div className="cd-order-readonly-card">
              <div className="cd-order-section-label">Informations de la commande (cliente)</div>
              <div className="cd-order-info-list">
                <div className="cd-order-info-row">
                  <span className="cd-order-info-k">Numéro de dossier</span>
                  <span className="cd-order-info-dots" aria-hidden="true" />
                  <span className="cd-order-info-v is-mono">{form.ref}</span>
                </div>
                <div className="cd-order-info-row">
                  <span className="cd-order-info-k">Cliente</span>
                  <span className="cd-order-info-dots" aria-hidden="true" />
                  <span className="cd-order-info-v">{form.client || "—"}</span>
                </div>
                <div className="cd-order-info-row">
                  <span className="cd-order-info-k">E-mail</span>
                  <span className="cd-order-info-dots" aria-hidden="true" />
                  <span className="cd-order-info-v">{form.email || "—"}</span>
                </div>
                {(() => {
                  const parsed = parseStructuredNotes(form.notes);
                  const phoneFromNotes = parsed.entries.find((e) => /t[eé]l[eé]phone/i.test(e.label))?.value;
                  const resolvedPhone = form.phone || phoneFromNotes || "";
                  return resolvedPhone ? (
                    <div className="cd-order-info-row">
                      <span className="cd-order-info-k">Téléphone</span>
                      <span className="cd-order-info-dots" aria-hidden="true" />
                      <span className="cd-order-info-v is-mono">{resolvedPhone}</span>
                    </div>
                  ) : null;
                })()}
                <div className="cd-order-info-row">
                  <span className="cd-order-info-k">Création commandée</span>
                  <span className="cd-order-info-dots" aria-hidden="true" />
                  <span className="cd-order-info-v">{form.creation || "—"}</span>
                </div>
                <div className="cd-order-info-row">
                  <span className="cd-order-info-k">Montant total</span>
                  <span className="cd-order-info-dots" aria-hidden="true" />
                  <span className="cd-order-info-v is-strong">{money(form.total)}</span>
                </div>
              </div>
            </div>

            {/* 2. Notes, Modèles & Mensurations (Lecture seule structurée) */}
            {(() => {
              const parsed = parseStructuredNotes(form.notes);
              const filteredEntries = parsed.entries.filter((e) => !/t[eé]l[eé]phone/i.test(e.label));
              if (parsed.models.length === 0 && filteredEntries.length === 0 && !parsed.raw) return null;
              return (
                <div className="cd-order-notes-card">
                  <div className="cd-order-section-label">Détails, modèles &amp; mensurations</div>

                  {parsed.models.length > 0 && (
                    <div className="cd-order-models-list">
                      {parsed.models.map((mod, idx) => (
                        <div key={`${mod.title}-${idx}`} className="cd-order-model-row">
                          <span className="cd-order-model-title">{mod.title}</span>
                          <div className="cd-order-model-tags">
                            {mod.ref && <span className="cd-order-model-tag is-ref">Réf. {mod.ref}</span>}
                            {mod.nuance && <span className="cd-order-model-tag">Nuance : {mod.nuance}</span>}
                            {mod.size && <span className="cd-order-model-tag">Taille : {mod.size}</span>}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {filteredEntries.length > 0 && (
                    <div className="cd-order-info-list cd-order-details-list">
                      {filteredEntries.map((entry, idx) => (
                        <div key={`${entry.label}-${idx}`} className="cd-order-info-row">
                          <span className="cd-order-info-k">{entry.label}</span>
                          <span className="cd-order-info-dots" aria-hidden="true" />
                          <span className="cd-order-info-v">{entry.value}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  {parsed.raw && <p className="cd-order-notes-raw">{parsed.raw}</p>}
                </div>
              );
            })()}

            {/* 3. Suivi Atelier, Acompte & Imprévus (Modifiables par la couturière) */}
            <div className="cd-order-section-label" style={{ marginTop: 4 }}>
              Suivi atelier, acompte &amp; imprévus (modifiable)
            </div>
            <div className="cd-form-grid">
              <Field21 label="Acompte versé (XAF)" icon={Wallet} type="number" min={0} value={String(form.deposit || "")} onChange={(v) => set("deposit", Number(v) || 0)} />
              <Field21 label="Échéance" icon={CalendarDays} type="date" value={form.dueDate} onChange={(v) => set("dueDate", v)} />
              <Select21 label="Étape d'atelier" icon={Workflow} value={form.step} onChange={(v) => set("step", v as Step)} options={STEPS.map((s) => ({ value: s, label: STEP_LABEL[s] }))} />
              <Select21 label="Statut" icon={Scissors} value={form.status} onChange={(v) => set("status", v as OrderStatus)} options={(Object.keys(STATUS_LABEL) as OrderStatus[]).map((s) => ({ value: s, label: STATUS_LABEL[s] }))} />
              <Select21
                className="cd-span-2"
                label="Marge d'erreur (imprévu)"
                icon={Clock3}
                value={String(form.delayDays ?? 0)}
                onChange={(v) => set("delayDays", Number(v) || 0)}
                options={[
                  { value: "0", label: "Aucune (date respectée)" },
                  { value: "1", label: "+1 jour d'imprévu" },
                  { value: "2", label: "+2 jours d'imprévu" },
                  { value: "3", label: "+3 jours d'imprévu" },
                  { value: "5", label: "+5 jours d'imprévu" },
                  { value: "7", label: "+1 semaine (7 jours)" },
                ]}
              />
              <Field20
                className="cd-span-2"
                label="Motif imprévu (optionnel)"
                value={form.delayReason ?? ""}
                onChange={(v) => set("delayReason", v)}
                multiline
                rows={4}
              />
            </div>
          </div>
        ) : (
          <div className="cd-form-grid">
            <Field21 label="N° de dossier" icon={Hash} value={form.ref} onChange={(v) => set("ref", v)} />
            <Field21 label="Échéance" icon={CalendarDays} type="date" value={form.dueDate} onChange={(v) => set("dueDate", v)} />
            <Field21 label="Cliente" icon={User} value={form.client} onChange={(v) => set("client", v)} required autoFocus />
            <Field21 label="E-mail" icon={Mail} type="email" value={form.email} onChange={(v) => set("email", v)} />
            <Select21
              className="cd-span-2"
              label="Création commandée"
              icon={Gem}
              value={form.creation}
              onChange={(v) => {
                const c = data.creations.find((x) => x.title === v);
                setForm((f) => ({ ...f, creation: v, total: c && !editing ? c.price : f.total }));
              }}
              options={[...new Set([...data.creations.map((c) => c.title), form.creation])].filter(Boolean).map((t) => ({ value: t, label: t }))}
            />
            <Field21 label="Montant total (XAF)" icon={Euro} type="number" min={0} value={String(form.total || "")} onChange={(v) => set("total", Number(v) || 0)} />
            <Field21 label="Acompte versé (XAF)" icon={Wallet} type="number" min={0} value={String(form.deposit || "")} onChange={(v) => set("deposit", Number(v) || 0)} />
            <Select21 label="Étape d'atelier" icon={Workflow} value={form.step} onChange={(v) => set("step", v as Step)} options={STEPS.map((s) => ({ value: s, label: STEP_LABEL[s] }))} />
            <Select21 label="Statut" icon={Scissors} value={form.status} onChange={(v) => set("status", v as OrderStatus)} options={(Object.keys(STATUS_LABEL) as OrderStatus[]).map((s) => ({ value: s, label: STATUS_LABEL[s] }))} />
            <Select21
              className="cd-span-2"
              label="Marge d'erreur (imprévu)"
              icon={Clock3}
              value={String(form.delayDays ?? 0)}
              onChange={(v) => set("delayDays", Number(v) || 0)}
              options={[
                { value: "0", label: "Aucune (date respectée)" },
                { value: "1", label: "+1 jour d'imprévu" },
                { value: "2", label: "+2 jours d'imprévu" },
                { value: "3", label: "+3 jours d'imprévu" },
                { value: "5", label: "+5 jours d'imprévu" },
                { value: "7", label: "+1 semaine (7 jours)" },
              ]}
            />
            <Field20
              className="cd-span-2"
              label="Motif imprévu (optionnel)"
              value={form.delayReason ?? ""}
              onChange={(v) => set("delayReason", v)}
              multiline
              rows={4}
            />
            <Field20 className="cd-span-2" label="Notes & mensurations" value={form.notes} onChange={(v) => set("notes", v)} multiline rows={3} />
          </div>
        )}
      </Modal>

      <Confirm
        open={!!toDelete}
        text={`Archiver le dossier ${toDelete?.ref} (${toDelete?.client}) ?`}
        onCancel={() => setToDelete(null)}
        onConfirm={() => {
          update("orders", (l) => l.filter((o) => o.id !== toDelete?.id));
          notify("Dossier archivé");
          setToDelete(null);
        }}
      />
    </>
  );
}
