import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import gsap from "gsap";
import { CalendarHeart, CalendarDays, ChevronLeft, ChevronRight, Clock3, MapPin, Pencil, Phone, Plus, Search, Sparkles, Trash2, User, UserRound } from "lucide-react";
import { Chips, Confirm, Empty, Field21, Modal, PageHead, Segment, Select21, cx } from "../ui";
import { FITTING_STATUS_LABEL, fmtDay, isoDay, uid, useDash, type Fitting, type FittingStatus } from "../store";

type Mode = "day" | "upcoming" | "all";
const SALONS = ["Boudoir Vendôme", "Salon Lumière", "Atelier Faubourg"];

export default function Fittings() {
  const { data, update, intent, clearIntent, notify } = useDash();
  const [mode, setMode] = useState<Mode>("upcoming");
  const [day, setDay] = useState(isoDay(new Date()));
  const [weekOffset, setWeekOffset] = useState(0);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Fitting | null>(null);
  const [toDelete, setToDelete] = useState<Fitting | null>(null);
  const stylists = data.team.map((t) => t.name.split(" ")[0] + " " + (t.name.split(" ").slice(-1)[0]?.[0] ?? "") + ".");

  const blank = (): Omit<Fitting, "id"> => ({ client: "", phone: "", type: "Première consultation", date: day, time: "10:30", salon: SALONS[0], stylist: stylists[0] ?? "", status: "EN_ATTENTE" });
  const [form, setForm] = useState(blank());
  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => setForm((f) => ({ ...f, [k]: v }));

  const openCreate = () => {
    setEditing(null);
    setForm(blank());
    setOpen(true);
  };
  const openEdit = (f: Fitting) => {
    setEditing(f);
    const { id: _id, ...rest } = f;
    setForm(rest);
    setOpen(true);
  };

  useEffect(() => {
    if (!intent) return;
    if (intent === "create") openCreate();
    else if (intent === "today") {
      setMode("day");
      setDay(isoDay(new Date()));
    } else if (intent.startsWith("search:")) {
      setQuery(intent.slice(7));
      setMode("all");
    } else if (intent.startsWith("open:")) {
      const f = data.fittings.find((x) => x.id === intent.slice(5));
      if (f) openEdit(f);
    }
    clearIntent();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [intent]);

  const week = useMemo(() => {
    const start = new Date();
    start.setDate(start.getDate() - ((start.getDay() + 6) % 7) + weekOffset * 7);
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      return isoDay(d);
    });
  }, [weekOffset]);

  const todayIso = isoDay(new Date());
  const weekDaysRef = useRef<HTMLDivElement>(null);
  const dayIndicatorRef = useRef<HTMLSpanElement>(null);
  const hasDayInitRef = useRef(false);
  const prevDayVisibleRef = useRef(false);
  const prevWeekOffsetRef = useRef(weekOffset);
  const listWrapRef = useRef<HTMLDivElement>(null);
  const prevFilterSigRef = useRef(`${mode}:${day}`);

  // Indicateur glissant GSAP sur la barre des jours (synchronisé à 0.45s power3.out avec <Chips />)
  useLayoutEffect(() => {
    const syncDayIndicator = (instant = false) => {
      const container = weekDaysRef.current;
      const ind = dayIndicatorRef.current;
      if (!container || !ind) return;

      const activeDayBtn = mode === "day" ? container.querySelector<HTMLButtonElement>(`[data-day="${day}"]`) : null;
      if (!activeDayBtn) {
        prevDayVisibleRef.current = false;
        if (instant || !hasDayInitRef.current) {
          gsap.set(ind, { opacity: 0, scale: 0.92 });
          hasDayInitRef.current = true;
        } else {
          gsap.to(ind, { opacity: 0, scale: 0.92, duration: 0.28, ease: "power2.out", overwrite: "auto" });
        }
        return;
      }

      const rect = {
        x: activeDayBtn.offsetLeft,
        y: activeDayBtn.offsetTop,
        width: activeDayBtn.offsetWidth,
        height: activeDayBtn.offsetHeight,
      };

      if (instant || !hasDayInitRef.current) {
        gsap.set(ind, { ...rect, opacity: 1, scale: 1 });
        hasDayInitRef.current = true;
        prevDayVisibleRef.current = true;
        return;
      }

      if (!prevDayVisibleRef.current) {
        gsap.set(ind, rect);
        gsap.fromTo(
          ind,
          { opacity: 0, scale: 0.9 },
          { opacity: 1, scale: 1, duration: 0.45, ease: "power3.out", overwrite: "auto" },
        );
      } else {
        gsap.to(ind, {
          ...rect,
          opacity: 1,
          scale: 1,
          duration: 0.45,
          ease: "power3.out",
          overwrite: "auto",
        });
      }
      prevDayVisibleRef.current = true;
    };

    syncDayIndicator(false);
    const onResize = () => syncDayIndicator(true);
    window.addEventListener("resize", onResize);
    const ro = typeof ResizeObserver !== "undefined" && weekDaysRef.current ? new ResizeObserver(() => syncDayIndicator(true)) : null;
    if (ro && weekDaysRef.current) ro.observe(weekDaysRef.current);
    return () => {
      window.removeEventListener("resize", onResize);
      ro?.disconnect();
    };
  }, [mode, day, week]);

  // Cascade directionnelle GSAP au changement de semaine (< / >)
  useLayoutEffect(() => {
    if (prevWeekOffsetRef.current === weekOffset) return;
    const dir = weekOffset > prevWeekOffsetRef.current ? 18 : -18;
    prevWeekOffsetRef.current = weekOffset;
    const container = weekDaysRef.current;
    if (!container) return;
    const cells = container.querySelectorAll<HTMLElement>(".cd-day");
    if (cells.length === 0) return;
    gsap.killTweensOf(cells);
    gsap.fromTo(
      cells,
      { x: dir, opacity: 0 },
      { x: 0, opacity: 1, duration: 0.36, stagger: 0.02, ease: "power3.out", clearProps: "transform,opacity" },
    );
  }, [weekOffset]);

  // Cascade synchronisée des séances lors d'un toggle de date / mode
  useLayoutEffect(() => {
    const sig = `${mode}:${day}`;
    if (prevFilterSigRef.current === sig) return;
    prevFilterSigRef.current = sig;
    const wrap = listWrapRef.current;
    if (!wrap) return;
    const items = wrap.querySelectorAll<HTMLElement>(".cd-fitting, .cd-empty");
    if (items.length === 0) return;
    gsap.killTweensOf(items);
    gsap.fromTo(
      items,
      { opacity: 0, y: 12, scale: 0.985 },
      { opacity: 1, y: 0, scale: 1, duration: 0.42, stagger: 0.035, ease: "power3.out", clearProps: "transform,opacity" },
    );
  }, [mode, day]);
  const list = useMemo(() => {
    const lq = query.trim().toLowerCase();
    return data.fittings
      .filter((f) => (mode === "day" ? f.date === day : mode === "upcoming" ? f.date >= todayIso && f.status !== "ANNULE" : true))
      .filter((f) => `${f.client} ${f.type} ${f.salon} ${f.stylist}`.toLowerCase().includes(lq))
      .sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`));
  }, [data.fittings, mode, day, query, todayIso]);

  const save = () => {
    if (!form.client.trim()) return notify("Le nom de la cliente est requis", "warn");
    const clash = data.fittings.find((f) => f.id !== editing?.id && f.date === form.date && f.time === form.time && f.salon === form.salon && f.status !== "ANNULE");
    if (clash) return notify(`${form.salon} est déjà réservé à ${form.time} (${clash.client})`, "warn");
    if (editing) {
      update("fittings", (l) => l.map((f) => (f.id === editing.id ? { ...editing, ...form } : f)));
      notify("Séance d'essayage mise à jour");
    } else {
      update("fittings", (l) => [...l, { id: uid("fi"), ...form }]);
      notify(`Essayage réservé le ${fmtDay(form.date, { day: "numeric", month: "long" })} à ${form.time}`);
    }
    setOpen(false);
  };

  const setStatus = (f: Fitting, status: FittingStatus) => {
    update("fittings", (l) => l.map((x) => (x.id === f.id ? { ...x, status } : x)));
    notify(`${f.client} — ${FITTING_STATUS_LABEL[status]}`);
  };

  return (
    <>
      <PageHead kicker="Salons privés" title="Séances d'essayage" sub="Planning des boudoirs, des modélistes et des rendez-vous de nos clientes.">
        <button type="button" className="cd-btn cd-btn-dark" onClick={openCreate}>
          <Plus size={16} /> Réserver un créneau
        </button>
      </PageHead>

      <section className="cd-card cd-week" data-anim>
        <button type="button" className="cd-icon-btn" onClick={() => setWeekOffset((w) => w - 1)} aria-label="Semaine précédente">
          <ChevronLeft size={17} />
        </button>
        <div ref={weekDaysRef} className="cd-week-days">
          <span ref={dayIndicatorRef} className="cd-day-indicator" aria-hidden="true" />
          {week.map((d) => {
            const n = data.fittings.filter((f) => f.date === d && f.status !== "ANNULE").length;
            const dt = new Date(`${d}T12:00:00`);
            return (
              <button
                key={d}
                data-day={d}
                type="button"
                className={cx("cd-day", mode === "day" && day === d && "is-active", d === todayIso && "is-today")}
                onClick={() => {
                  setDay(d);
                  setMode("day");
                }}
              >
                <small>{dt.toLocaleDateString("fr-FR", { weekday: "short" })}</small>
                <strong>{dt.getDate()}</strong>
                <span className="cd-day-dots">
                  {Array.from({ length: Math.min(n, 3) }, (_, i) => (
                    <i key={i} />
                  ))}
                </span>
              </button>
            );
          })}
        </div>
        <button type="button" className="cd-icon-btn" onClick={() => setWeekOffset((w) => w + 1)} aria-label="Semaine suivante">
          <ChevronRight size={17} />
        </button>
      </section>

      <div className="cd-toolbar" data-anim>
        <Chips<Mode>
          value={mode}
          onChange={setMode}
          items={[
            { id: "upcoming", label: "À venir" },
            { id: "day", label: fmtDay(day, { weekday: "short", day: "numeric", month: "short" }) },
            { id: "all", label: "Tout l'historique", count: data.fittings.length },
          ]}
        />
        <Field21 className="cd-toolbar-search" label="Rechercher une cliente, un salon" icon={Search} value={query} onChange={setQuery} />
      </div>

      <div ref={listWrapRef}>
        {list.length === 0 ? (
          <Empty icon={CalendarHeart} title="Aucun essayage" text="Le salon est disponible sur cette période — réservez un créneau pour une cliente." />
        ) : (
          <div className="cd-grid-list">
            {list.map((f) => (
              <article key={f.id} className={cx("cd-card cd-fitting", f.status === "ANNULE" && "is-off")} data-anim>
                <div className="cd-row-between">
                  <span className="cd-time">
                    <Clock3 size={13} /> {fmtDay(f.date, { weekday: "short", day: "numeric", month: "short" })} · {f.time}
                  </span>
                  <span className={cx("cd-badge", f.status === "CONFIRME" ? "is-ok" : f.status === "ANNULE" ? "is-bad" : "is-warn")}>{FITTING_STATUS_LABEL[f.status]}</span>
                </div>
                <h3 className="cd-h3">{f.client}</h3>
                <p className="cd-muted">{f.type}</p>
                <ul className="cd-meta-list">
                  <li>
                    <MapPin size={13} /> {f.salon}
                  </li>
                  <li>
                    <UserRound size={13} /> {f.stylist}
                  </li>
                  {f.phone && (
                    <li>
                      <Phone size={13} /> <a href={`tel:${f.phone.replace(/\s/g, "")}`}>{f.phone}</a>
                    </li>
                  )}
                </ul>
                <div className="cd-row-between cd-card-foot">
                  <Segment
                    className="cd-segment-sm"
                    value={f.status}
                    onChange={(s) => setStatus(f, s)}
                    options={(["CONFIRME", "EN_ATTENTE", "ANNULE"] as FittingStatus[]).map((s) => ({
                      value: s,
                      label: FITTING_STATUS_LABEL[s],
                    }))}
                  />
                  <div className="cd-inline">
                    <button type="button" className="cd-icon-btn cd-icon-btn-sm" onClick={() => openEdit(f)} aria-label="Modifier">
                      <Pencil size={14} />
                    </button>
                    <button type="button" className="cd-icon-btn cd-icon-btn-sm" onClick={() => setToDelete(f)} aria-label="Supprimer">
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      <Modal
        open={open}
        title={editing ? "Modifier l'essayage" : "Réserver un essayage"}
        sub="Vérification automatique des conflits de salon"
        onClose={() => setOpen(false)}
        onSubmit={save}
        footer={
          <>
            <button type="button" className="cd-btn cd-btn-ghost" onClick={() => setOpen(false)}>
              Annuler
            </button>
            <button type="submit" className="cd-btn cd-btn-dark">
              {editing ? "Enregistrer" : "Réserver"}
            </button>
          </>
        }
      >
        <div className="cd-form-grid">
          <Field21 label="Cliente" icon={User} value={form.client} onChange={(v) => set("client", v)} required autoFocus />
          <Field21 label="Téléphone" icon={Phone} type="tel" value={form.phone} onChange={(v) => set("phone", v)} />
          <Field21 className="cd-span-2" label="Type de séance" icon={Sparkles} value={form.type} onChange={(v) => set("type", v)} />
          <Field21 label="Date" icon={CalendarDays} type="date" value={form.date} onChange={(v) => set("date", v)} />
          <Field21 label="Heure" icon={Clock3} type="time" step={900} value={form.time} onChange={(v) => set("time", v)} />
          <Select21 label="Salon" icon={MapPin} value={form.salon} onChange={(v) => set("salon", v)} options={SALONS.map((s) => ({ value: s, label: s }))} />
          <Select21 label="Styliste" icon={UserRound} value={form.stylist} onChange={(v) => set("stylist", v)} options={[...new Set([...stylists, form.stylist])].filter(Boolean).map((s) => ({ value: s, label: s }))} />
          <Select21 className="cd-span-2" label="Statut" icon={CalendarHeart} value={form.status} onChange={(v) => set("status", v as FittingStatus)} options={(Object.keys(FITTING_STATUS_LABEL) as FittingStatus[]).map((k) => ({ value: k, label: FITTING_STATUS_LABEL[k] }))} />
        </div>
      </Modal>

      <Confirm
        open={!!toDelete}
        text={`Supprimer l'essayage de ${toDelete?.client} ?`}
        onCancel={() => setToDelete(null)}
        onConfirm={() => {
          update("fittings", (l) => l.filter((f) => f.id !== toDelete?.id));
          notify("Essayage supprimé");
          setToDelete(null);
        }}
      />
    </>
  );
}
