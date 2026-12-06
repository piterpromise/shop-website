import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import gsap from "gsap";
import { ArrowLeft, ArrowRight, CalendarDays, Check, ChevronDown, ChevronLeft, ChevronRight, Minus, Plus, X, type LucideIcon } from "lucide-react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faStar, faStarHalfStroke } from "@fortawesome/free-solid-svg-icons";

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

/* ------------------------------------------------------------------ */
/* Champ effect-21 (cadre animé + icône + label flottant)              */
/* ------------------------------------------------------------------ */
type Field21Props = {
  label: string;
  icon: LucideIcon;
  value: string;
  onChange: (v: string) => void;
  type?: string;
  required?: boolean;
  min?: string | number;
  step?: string | number;
  autoFocus?: boolean;
  className?: string;
  placeholder?: string;
  inputRef?: React.Ref<HTMLInputElement>;
  onKeyDown?: (e: React.KeyboardEvent<HTMLInputElement>) => void;
};

const FR_MONTHS = ["Janvier", "Février", "Mars", "Avril", "Mai", "Juin", "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre"];
const FR_MONTHS_SHORT = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
const FR_WEEKDAYS = ["Lu", "Ma", "Me", "Je", "Ve", "Sa", "Di"];

function parseIsoDate(iso: string): Date {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
  if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return new Date();
}

function toIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function formatFrenchDate(iso: string): string {
  if (!iso) return "Choisir une date";
  const d = parseIsoDate(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return `${String(d.getDate()).padStart(2, "0")} ${FR_MONTHS_SHORT[d.getMonth()]} ${d.getFullYear()}`;
}

/* Calendrier couture personnalisé pour Field21 type="date" */
function DateField21({
  label,
  icon: Icon,
  value,
  onChange,
  required,
  className,
}: {
  label: string;
  icon: LucideIcon;
  value: string;
  onChange: (v: string) => void;
  required?: boolean;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [popPos, setPopPos] = useState<{ top: number; left: number; width: number }>({ top: 0, left: 0, width: 276 });
  const wrapRef = useRef<HTMLDivElement>(null);
  const popRef = useRef<HTMLDivElement>(null);
  const selected = useMemo(() => parseIsoDate(value), [value]);
  const [viewYear, setViewYear] = useState(() => selected.getFullYear());
  const [viewMonth, setViewMonth] = useState(() => selected.getMonth());

  const updateCalPos = () => {
    const el = wrapRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const popW = Math.min(276, window.innerWidth - 24);
    const popH = 310;
    const spaceBelow = window.innerHeight - rect.bottom;
    const top = spaceBelow < popH && rect.top > popH ? Math.max(12, rect.top - popH - 6) : Math.min(window.innerHeight - popH - 12, rect.bottom + 6);
    const left = Math.max(12, Math.min(rect.right - popW, window.innerWidth - popW - 12));
    setPopPos({ top, left, width: popW });
  };

  useEffect(() => {
    if (open) {
      const d = parseIsoDate(value);
      setViewYear(d.getFullYear());
      setViewMonth(d.getMonth());
      updateCalPos();
    }
  }, [open, value]);

  useEffect(() => {
    if (!open) return;
    const onDocDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (!wrapRef.current?.contains(t) && !popRef.current?.contains(t)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        setOpen(false);
      }
    };
    const onReposition = () => updateCalPos();
    document.addEventListener("mousedown", onDocDown);
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("resize", onReposition);
    window.addEventListener("scroll", onReposition, true);
    return () => {
      document.removeEventListener("mousedown", onDocDown);
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("resize", onReposition);
      window.removeEventListener("scroll", onReposition, true);
    };
  }, [open]);

  useLayoutEffect(() => {
    if (!open || !popRef.current) return;
    gsap.fromTo(
      popRef.current,
      { opacity: 0, y: -6, scale: 0.97 },
      { opacity: 1, y: 0, scale: 1, duration: 0.24, ease: "power3.out", clearProps: "transform,opacity" },
    );
  }, [open]);

  const calendarDays = useMemo(() => {
    const first = new Date(viewYear, viewMonth, 1);
    const startOffset = (first.getDay() + 6) % 7; // Lundi = 0
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const prevMonthDays = new Date(viewYear, viewMonth, 0).getDate();
    const cells: { date: Date; iso: string; outside: boolean }[] = [];

    for (let i = startOffset - 1; i >= 0; i--) {
      const d = new Date(viewYear, viewMonth - 1, prevMonthDays - i);
      cells.push({ date: d, iso: toIsoDate(d), outside: true });
    }
    for (let day = 1; day <= daysInMonth; day++) {
      const d = new Date(viewYear, viewMonth, day);
      cells.push({ date: d, iso: toIsoDate(d), outside: false });
    }
    while (cells.length % 7 !== 0) {
      const nextDay = cells.length - (startOffset + daysInMonth) + 1;
      const d = new Date(viewYear, viewMonth + 1, nextDay);
      cells.push({ date: d, iso: toIsoDate(d), outside: true });
    }
    return cells;
  }, [viewYear, viewMonth]);

  const todayIso = toIsoDate(new Date());

  const stepMonth = (delta: number) => {
    const next = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(next.getFullYear());
    setViewMonth(next.getMonth());
  };

  return (
    <div ref={wrapRef} className={cx("cd-field cd-field-date", open && "is-open", className)}>
      <span className="cd-field-icon">
        <Icon size={16} />
      </span>
      <div className="input-effect">
        <button
          type="button"
          className={cx("effect-21 cd-custom-trigger has-content", open && "is-focused")}
          aria-label={label}
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
        >
          <span className="cd-custom-trigger-val">{formatFrenchDate(value)}</span>
          <span className="cd-date-badge" aria-hidden="true">
            <CalendarDays size={13} />
          </span>
        </button>
        <label>
          {label}
          {required && " *"}
        </label>
        <span className="focus-border">
          <i />
        </span>

        {open &&
          createPortal(
            <div
              ref={popRef}
              className="cd-cal-popover"
              role="dialog"
              aria-label={`Calendrier — ${label}`}
              style={{ top: `${popPos.top}px`, left: `${popPos.left}px`, width: `${popPos.width}px` }}
            >
              <div className="cd-cal-head">
                <button type="button" className="cd-cal-nav cd-dd-hoverable" onClick={() => stepMonth(-1)} aria-label="Mois précédent">
                  <ChevronLeft size={14} />
                </button>
                <strong className="cd-cal-title">
                  {FR_MONTHS[viewMonth]} {viewYear}
                </strong>
                <button type="button" className="cd-cal-nav cd-dd-hoverable" onClick={() => stepMonth(1)} aria-label="Mois suivant">
                  <ChevronRight size={14} />
                </button>
              </div>
              <div className="cd-cal-weekdays">
                {FR_WEEKDAYS.map((wd) => (
                  <span key={wd}>{wd}</span>
                ))}
              </div>
              <div className="cd-cal-grid">
                {calendarDays.map((cell) => {
                  const isSelected = cell.iso === value;
                  const isToday = cell.iso === todayIso;
                  return (
                    <button
                      key={cell.iso}
                      type="button"
                      className={cx(
                        "cd-cal-day cd-dd-hoverable",
                        cell.outside && "is-outside",
                        isToday && "is-today",
                        isSelected && "is-selected",
                      )}
                      onClick={() => {
                        onChange(cell.iso);
                        setOpen(false);
                      }}
                    >
                      {cell.date.getDate()}
                    </button>
                  );
                })}
              </div>
              <div className="cd-cal-foot">
                <button
                  type="button"
                  className="cd-cal-today-btn cd-dd-hoverable"
                  onClick={() => {
                    onChange(todayIso);
                    setOpen(false);
                  }}
                >
                  Aujourd&apos;hui
                </button>
                <span className="cd-cal-iso">{value || "—"}</span>
              </div>
            </div>,
            document.querySelector(".cd-root") ?? document.body,
          )}
      </div>
    </div>
  );
}

export function Field21({ label, icon: Icon, value, onChange, type = "text", required, min, step, autoFocus, className, placeholder = "", inputRef, onKeyDown }: Field21Props) {
  const [rollState, setRollState] = useState<{ prev: string; curr: string; dir: "up" | "down"; key: number } | null>(null);
  const rollTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (rollTimerRef.current) window.clearTimeout(rollTimerRef.current);
    };
  }, []);

  if (type === "date") {
    return <DateField21 label={label} icon={Icon} value={value} onChange={onChange} required={required} className={className} />;
  }

  const isNumber = type === "number";
  const isCurrency = isNumber && /€|XAF|FCFA|montant|acompte|prix|tarif/i.test(label);
  const stepNum = Number(step) || (isCurrency ? 5000 : 1);
  const minNum = min !== undefined ? Number(min) : 0;

  const bumpNumber = (dir: -1 | 1) => {
    const curr = Number(value) || 0;
    const next = Math.max(Number.isFinite(minNum) ? minNum : 0, curr + dir * stepNum);
    if (next === curr) return;
    const prevStr = value === "" ? "0" : value;
    const nextStr = String(next);
    if (rollTimerRef.current) window.clearTimeout(rollTimerRef.current);
    setRollState({ prev: prevStr, curr: nextStr, dir: dir > 0 ? "up" : "down", key: Date.now() });
    onChange(nextStr);
    rollTimerRef.current = window.setTimeout(() => {
      setRollState(null);
    }, 360);
  };

  // Les types heure affichent toujours une valeur : le label reste flottant
  const always = type === "time";
  return (
    <div className={cx("cd-field", isNumber && "cd-field-number", isCurrency && "cd-field-money", className)}>
      <span className="cd-field-icon">
        <Icon size={16} />
      </span>
      <div className="input-effect">
        <input
          ref={inputRef}
          type={isNumber ? "text" : type}
          inputMode={isNumber ? "decimal" : undefined}
          className={cx("effect-21", (value !== "" || always) && "has-content", rollState && "is-rolling")}
          value={value}
          min={min}
          step={step}
          autoFocus={autoFocus}
          required={required}
          placeholder={placeholder}
          aria-label={label}
          onKeyDown={onKeyDown}
          onChange={(e) => {
            if (isNumber) {
              const cleaned = e.target.value.replace(/[^\d.,]/g, "").replace(",", ".");
              setRollState(null);
              onChange(cleaned);
            } else {
              onChange(e.target.value);
            }
          }}
        />
        {isNumber && rollState && (
          <span
            key={rollState.key}
            className={cx("cd-num-wheel", rollState.dir === "up" ? "dir-up" : "dir-down")}
            aria-hidden="true"
          >
            <span className="cd-num-wheel-digit digit-out">{rollState.prev}</span>
            <span className="cd-num-wheel-digit digit-in">{rollState.curr}</span>
          </span>
        )}
        <label>
          {label}
          {required && " *"}
        </label>
        <span className="focus-border">
          <i />
        </span>
        {isNumber && (
          <div className="cd-num-controls">
            {isCurrency && <span className="cd-num-currency">XAF</span>}
            <button type="button" className="cd-num-step cd-dd-hoverable" onClick={() => bumpNumber(-1)} aria-label={`Diminuer ${label}`}>
              <Minus size={12} />
            </button>
            <button type="button" className="cd-num-step cd-dd-hoverable" onClick={() => bumpNumber(1)} aria-label={`Augmenter ${label}`}>
              <Plus size={12} />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

/* Sélecteur couture personnalisé effect-21 (menu déroulant façon PillSelect + GSAP) */
export function Select21({
  label,
  icon: Icon,
  value,
  onChange,
  options,
  className,
}: {
  label: string;
  icon: LucideIcon;
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [menuPos, setMenuPos] = useState<{ top?: number; bottom?: number; left: number; width: number }>({ top: 0, left: 0, width: 220 });
  const activeIdx = Math.max(0, options.findIndex((o) => o.value === value));
  const [focusIdx, setFocusIdx] = useState(activeIdx);
  const wrapRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const valRef = useRef<HTMLSpanElement>(null);
  const prevValueRef = useRef<string>(value);
  const closingRef = useRef(false);
  const menuRef = useRef<HTMLUListElement>(null);
  const indicatorRef = useRef<HTMLSpanElement>(null);
  const itemRefs = useRef<(HTMLLIElement | null)[]>([]);

  const updateMenuPos = () => {
    const el = wrapRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const estHeight = Math.min(320, options.length * 40 + 16);
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUp = spaceBelow < estHeight + 12 && rect.top > estHeight + 12;
    if (openUp) {
      setMenuPos({ bottom: window.innerHeight - rect.top + 6, left: rect.left, width: rect.width });
    } else {
      setMenuPos({ top: rect.bottom + 6, left: rect.left, width: rect.width });
    }
  };

  const closeAnimated = useCallback(() => {
    if (closingRef.current) return;
    const menu = menuRef.current;
    if (!menu) {
      setOpen(false);
      return;
    }
    closingRef.current = true;
    gsap.killTweensOf(menu);
    gsap.to(menu, {
      opacity: 0,
      y: -7,
      scale: 0.96,
      duration: 0.16,
      ease: "power2.in",
      force3D: true,
      onComplete: () => {
        closingRef.current = false;
        setOpen(false);
      },
    });
  }, []);

  const selectWithAnim = useCallback(
    (nextVal: string, idx: number) => {
      if (closingRef.current) return;
      const itemEl = itemRefs.current[idx];
      const menu = menuRef.current;
      closingRef.current = true;
      const tl = gsap.timeline({
        onComplete: () => {
          closingRef.current = false;
          setOpen(false);
          onChange(nextVal);
        },
      });
      if (itemEl) {
        tl.to(itemEl, { scale: 0.965, duration: 0.06, ease: "power2.out", force3D: true })
          .to(itemEl, { scale: 1, duration: 0.08, ease: "power2.out", force3D: true });
      }
      if (menu) {
        tl.to(
          menu,
          { opacity: 0, y: -8, scale: 0.955, duration: 0.16, ease: "power3.in", force3D: true },
          itemEl ? 0.05 : 0
        );
      }
    },
    [onChange]
  );

  const toggleOpen = () => {
    if (open) {
      closeAnimated();
      return;
    }
    closingRef.current = false;
    updateMenuPos();
    setOpen(true);
  };

  // Animation GSAP d'apparition de l'option choisie dans le champ (slot-roll fluide + micro-pulse)
  useLayoutEffect(() => {
    if (prevValueRef.current === value) return;
    prevValueRef.current = value;
    const valEl = valRef.current;
    const trigEl = triggerRef.current;
    if (valEl) {
      gsap.killTweensOf(valEl);
      gsap.fromTo(
        valEl,
        { opacity: 0, y: 10 },
        { opacity: 1, y: 0, duration: 0.26, ease: "power3.out", force3D: true, clearProps: "transform,opacity" }
      );
    }
    if (trigEl) {
      gsap.killTweensOf(trigEl);
      gsap.fromTo(
        trigEl,
        { scale: 0.985 },
        { scale: 1, duration: 0.28, ease: "back.out(1.8)", force3D: true, clearProps: "transform" }
      );
    }
  }, [value]);

  useEffect(() => {
    setFocusIdx(activeIdx);
  }, [activeIdx, open]);

  useEffect(() => {
    if (!open) return;
    updateMenuPos();
    const onDocDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (!wrapRef.current?.contains(t) && !menuRef.current?.contains(t)) closeAnimated();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        closeAnimated();
        return;
      }
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setFocusIdx((i) => (i + 1) % options.length);
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setFocusIdx((i) => (i - 1 + options.length) % options.length);
      } else if (e.key === "Enter") {
        e.preventDefault();
        const opt = options[focusIdx];
        if (opt) {
          selectWithAnim(opt.value, focusIdx);
        }
      }
    };
    const onReposition = () => updateMenuPos();
    document.addEventListener("mousedown", onDocDown);
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("resize", onReposition);
    window.addEventListener("scroll", onReposition, true);
    return () => {
      document.removeEventListener("mousedown", onDocDown);
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("resize", onReposition);
      window.removeEventListener("scroll", onReposition, true);
    };
  }, [open, focusIdx, options, closeAnimated, selectWithAnim]);

  useLayoutEffect(() => {
    if (!open || !menuRef.current) return;
    const menu = menuRef.current;
    const items = menu.querySelectorAll<HTMLElement>("li");
    const ctx = gsap.context(() => {
      gsap.fromTo(
        menu,
        { opacity: 0, y: -8, scale: 0.96, transformOrigin: "top center" },
        { opacity: 1, y: 0, scale: 1, duration: 0.22, ease: "power3.out", force3D: true, clearProps: "transform,opacity" },
      );
      if (items.length > 0) {
        gsap.fromTo(
          items,
          { opacity: 0, x: -7 },
          { opacity: 1, x: 0, duration: 0.2, stagger: 0.02, delay: 0.03, ease: "power2.out", force3D: true, clearProps: "transform,opacity" }
        );
      }
    }, menu);
    return () => ctx.revert();
  }, [open]);

  useLayoutEffect(() => {
    if (!open) return;
    const ind = indicatorRef.current;
    const item = itemRefs.current[focusIdx];
    if (!ind || !item) return;
    gsap.to(ind, {
      y: item.offsetTop,
      height: item.offsetHeight,
      opacity: 1,
      duration: 0.22,
      ease: "power3.out",
      overwrite: "auto",
    });
  }, [open, focusIdx]);

  const currentLabel = options.find((o) => o.value === value)?.label ?? value;

  return (
    <div ref={wrapRef} className={cx("cd-field cd-field-select", open && "is-open", className)}>
      <span className="cd-field-icon">
        <Icon size={16} />
      </span>
      <div className="input-effect">
        <button
          ref={triggerRef}
          type="button"
          role="combobox"
          aria-expanded={open}
          aria-label={label}
          className={cx("effect-21 cd-custom-trigger has-content", open && "is-focused")}
          onClick={toggleOpen}
        >
          <span ref={valRef} className="cd-custom-trigger-val">{currentLabel}</span>
          <ChevronDown size={15} className={cx("cd-select-caret", open && "is-open")} />
        </button>
        <label>{label}</label>
        <span className="focus-border">
          <i />
        </span>

        {open &&
          createPortal(
            <ul
              ref={menuRef}
              className="cd-select21-menu"
              role="listbox"
              aria-label={label}
              data-lenis-prevent
              style={{
                top: menuPos.top !== undefined ? `${menuPos.top}px` : "auto",
                bottom: menuPos.bottom !== undefined ? `${menuPos.bottom}px` : "auto",
                left: `${menuPos.left}px`,
                width: `${menuPos.width}px`,
              }}
            >
              <span ref={indicatorRef} className="cd-pillselect-indicator" aria-hidden="true" />
              {options.map((o, i) => {
                const isSelected = o.value === value;
                const isHighlighted = i === focusIdx;
                return (
                  <li key={o.value} ref={(el) => { itemRefs.current[i] = el; }} role="option" aria-selected={isSelected}>
                    <button
                      type="button"
                      className={cx(isSelected && "is-active", isHighlighted && "is-highlighted")}
                      onMouseEnter={() => setFocusIdx(i)}
                      onClick={() => selectWithAnim(o.value, i)}
                    >
                      <span className="cd-pillselect-opt-label">
                        <span className="cd-pillselect-dot" aria-hidden="true" />
                        <span>{o.label}</span>
                      </span>
                      {isSelected && <Check size={13} className="cd-pillselect-check" />}
                    </button>
                  </li>
                );
              })}
            </ul>,
            document.querySelector(".cd-root") ?? document.body,
          )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Champ effect-20 / Textarea couture personnalisé                     */
/* ------------------------------------------------------------------ */
export function Field20({
  label,
  value,
  onChange,
  multiline,
  rows = 3,
  className,
  inputRef,
  onKeyDown,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  multiline?: boolean;
  rows?: number;
  className?: string;
  inputRef?: React.Ref<HTMLInputElement>;
  onKeyDown?: (e: React.KeyboardEvent<HTMLInputElement>) => void;
}) {
  if (multiline) {
    return (
      <div className={cx("cd-field cd-field-textarea", className)}>
        <div className="input-effect">
          <textarea
            className={cx("effect-21 cd-textarea-21", value !== "" && "has-content")}
            rows={rows}
            value={value}
            placeholder=""
            aria-label={label}
            onChange={(e) => onChange(e.target.value)}
          />
          <label>{label}</label>
          <span className="focus-border">
            <i />
          </span>
          <span className="cd-textarea-counter" aria-hidden="true">
            {value.length} car.
          </span>
        </div>
      </div>
    );
  }

  const cls = cx("effect-20", value !== "" && "has-content");
  return (
    <div className={cx("cd-field20", className)}>
      <div className="input-effect">
        <input ref={inputRef} className={cls} value={value} placeholder="" aria-label={label} onKeyDown={onKeyDown} onChange={(e) => onChange(e.target.value)} />
        <label>{label}</label>
        <span className="focus-border">
          <i />
        </span>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Modale (verrouille le scroll de l'arrière-plan)                     */
/* ------------------------------------------------------------------ */
export function Modal({
  open,
  title,
  sub,
  onClose,
  children,
  footer,
  onSubmit,
  panelClassName,
}: {
  open: boolean;
  title: string;
  sub?: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  onSubmit?: () => void;
  panelClassName?: string;
}) {
  const backdropRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (!open) return;
    const html = document.documentElement;
    const prevHtml = html.style.overflow;
    const prevBody = document.body.style.overflow;
    html.style.overflow = "hidden";
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      html.style.overflow = prevHtml;
      document.body.style.overflow = prevBody;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  useLayoutEffect(() => {
    if (!open || !backdropRef.current || !panelRef.current) return;
    const backdrop = backdropRef.current;
    const panel = panelRef.current;
    const children = panel.querySelectorAll(
      ".cd-msg-sheet, .cd-msg-composer, .cd-chat-box, .cd-chat-bubble"
    );
    const tl = gsap.timeline({ defaults: { force3D: true } });
    tl.fromTo(backdrop, { opacity: 0 }, { opacity: 1, duration: 0.15, ease: "power2.out" }, 0).fromTo(
      panel,
      { opacity: 0, y: 16, scale: 0.965 },
      { opacity: 1, y: 0, scale: 1, duration: 0.24, ease: "power3.out", clearProps: "transform" },
      0.02
    );
    if (children.length > 0) {
      tl.fromTo(
        children,
        { opacity: 0, y: 10 },
        { opacity: 1, y: 0, duration: 0.2, stagger: 0.022, ease: "power3.out", clearProps: "transform,opacity" },
        0.08
      );
    }
    return () => {
      tl.kill();
    };
  }, [open]);

  if (!open) return null;
  const root = document.querySelector(".cd-root") ?? document.body;
  return createPortal(
    <div ref={backdropRef} className="cd-modal" role="dialog" aria-modal="true" aria-label={title} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <form
        ref={panelRef}
        className={cx("cd-modal-panel", panelClassName)}
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit?.();
        }}
      >
        <header className="cd-modal-head">
          <div>
            <h3>{title}</h3>
            {sub && <p>{sub}</p>}
          </div>
          <button type="button" className="cd-icon-btn" onClick={onClose} aria-label="Fermer">
            <X size={17} />
          </button>
        </header>
        <div className="cd-modal-body" data-lenis-prevent>
          {children}
        </div>
        {footer && <footer className="cd-modal-foot">{footer}</footer>}
      </form>
    </div>,
    root
  );
}

/* Confirmation */
export function Confirm({ open, text, onCancel, onConfirm }: { open: boolean; text: string; onCancel: () => void; onConfirm: () => void }) {
  return (
    <Modal
      open={open}
      title="Confirmer l'action"
      onClose={onCancel}
      onSubmit={onConfirm}
      footer={
        <>
          <button type="button" className="cd-btn cd-btn-ghost" onClick={onCancel}>
            Annuler
          </button>
          <button type="submit" className="cd-btn cd-btn-danger">
            Confirmer
          </button>
        </>
      }
    >
      <p className="cd-muted">{text}</p>
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/* Bouton "Learn More" avec cercle animé extensible à 100%            */
/* ------------------------------------------------------------------ */
export function BtnLearnMore({
  type = "button",
  variant = "dark",
  icon: Icon = ArrowRight,
  onClick,
  children,
  className,
}: {
  type?: "button" | "submit" | "reset";
  variant?: "dark" | "ghost";
  icon?: LucideIcon;
  onClick?: () => void;
  children: ReactNode;
  className?: string;
}) {
  return (
    <button
      type={type}
      onClick={onClick}
      className={cx("cd-btn-learn-more", `cd-btn-learn-more-${variant}`, className)}
    >
      <span className="circle" aria-hidden="true">
        <span className="icon-wrap">
          <Icon size={16} strokeWidth={2.4} />
        </span>
      </span>
      <span className="button-text">{children}</span>
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* Petit menu déroulant façon pastille (« Hebdomadaire ▾ »)           */
/* ------------------------------------------------------------------ */
export function PillSelect<T extends string>({ value, options, onChange }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  const [open, setOpen] = useState(false);
  const activeIdx = Math.max(0, options.findIndex((o) => o.value === value));
  const [focusIdx, setFocusIdx] = useState<number>(activeIdx);
  const ref = useRef<HTMLDivElement>(null);
  const pillBtnRef = useRef<HTMLButtonElement>(null);
  const pillTextRef = useRef<HTMLSpanElement>(null);
  const prevValueRef = useRef<T>(value);
  const menuRef = useRef<HTMLUListElement>(null);
  const indicatorRef = useRef<HTMLSpanElement>(null);
  const itemRefs = useRef<(HTMLLIElement | null)[]>([]);
  const closingRef = useRef(false);

  const closeAnimated = useCallback(() => {
    if (closingRef.current) return;
    const menu = menuRef.current;
    if (!menu) {
      setOpen(false);
      return;
    }
    closingRef.current = true;
    gsap.killTweensOf(menu);
    gsap.to(menu, {
      opacity: 0,
      y: -7,
      scale: 0.96,
      duration: 0.16,
      ease: "power2.in",
      force3D: true,
      onComplete: () => {
        closingRef.current = false;
        setOpen(false);
      },
    });
  }, []);

  const selectWithAnim = useCallback(
    (nextVal: T, idx: number) => {
      if (closingRef.current) return;
      const itemEl = itemRefs.current[idx];
      const menu = menuRef.current;
      closingRef.current = true;
      const tl = gsap.timeline({
        onComplete: () => {
          closingRef.current = false;
          setOpen(false);
          onChange(nextVal);
        },
      });
      if (itemEl) {
        tl.to(itemEl, { scale: 0.965, duration: 0.06, ease: "power2.out", force3D: true })
          .to(itemEl, { scale: 1, duration: 0.08, ease: "power2.out", force3D: true });
      }
      if (menu) {
        tl.to(
          menu,
          { opacity: 0, y: -8, scale: 0.955, duration: 0.16, ease: "power3.in", force3D: true },
          itemEl ? 0.05 : 0
        );
      }
    },
    [onChange]
  );

  // Synchronisation GSAP du texte de la pastille lors d'une sélection
  useLayoutEffect(() => {
    if (prevValueRef.current === value) return;
    prevValueRef.current = value;

    const labelEl = pillTextRef.current;
    const btnEl = pillBtnRef.current;
    if (labelEl) {
      gsap.killTweensOf(labelEl);
      gsap.fromTo(
        labelEl,
        { opacity: 0, y: 10 },
        { opacity: 1, y: 0, duration: 0.26, ease: "power3.out", force3D: true, clearProps: "transform,opacity" },
      );
    }
    if (btnEl) {
      gsap.killTweensOf(btnEl);
      gsap.fromTo(
        btnEl,
        { scale: 0.96 },
        { scale: 1, duration: 0.3, ease: "back.out(1.8)", force3D: true, clearProps: "transform" },
      );
    }
  }, [value]);

  useEffect(() => {
    setFocusIdx(activeIdx);
  }, [activeIdx, open]);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && closeAnimated();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        closeAnimated();
        return;
      }
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setFocusIdx((i) => (i + 1) % Math.max(1, options.length));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setFocusIdx((i) => (i - 1 + options.length) % Math.max(1, options.length));
      } else if (e.key === "Enter" && options[focusIdx]) {
        e.preventDefault();
        selectWithAnim(options[focusIdx].value, focusIdx);
      }
    };
    document.addEventListener("mousedown", close);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", close);
      window.removeEventListener("keydown", onKey);
    };
  }, [open, focusIdx, options, closeAnimated, selectWithAnim]);

  // Chorégraphie GSAP d'ouverture + cascade des options
  useLayoutEffect(() => {
    if (!open) return;
    const menu = menuRef.current;
    const indicator = indicatorRef.current;
    if (!menu) return;

    const ctx = gsap.context(() => {
      gsap.fromTo(
        menu,
        { opacity: 0, y: -8, scale: 0.95, transformOrigin: "top right" },
        { opacity: 1, y: 0, scale: 1, duration: 0.22, ease: "power3.out", force3D: true, clearProps: "transform,opacity" },
      );

      const items = menu.querySelectorAll<HTMLElement>("li");
      if (items.length > 0) {
        gsap.fromTo(
          items,
          { opacity: 0, x: -7 },
          { opacity: 1, x: 0, duration: 0.2, stagger: 0.02, delay: 0.03, ease: "power2.out", force3D: true, clearProps: "transform,opacity" },
        );
      }

      const initialItem = itemRefs.current[activeIdx];
      if (indicator && initialItem) {
        gsap.set(indicator, {
          y: initialItem.offsetTop,
          height: initialItem.offsetHeight,
          opacity: 1,
        });
      }
    }, menu);

    return () => ctx.revert();
  }, [open]);

  // Glissement fluide du ruban survolé / sélectionné
  useLayoutEffect(() => {
    if (!open) return;
    const indicator = indicatorRef.current;
    const targetItem = itemRefs.current[focusIdx];
    if (!indicator || !targetItem) return;

    gsap.to(indicator, {
      y: targetItem.offsetTop,
      height: targetItem.offsetHeight,
      opacity: 1,
      duration: 0.22,
      ease: "power3.out",
      overwrite: "auto",
    });
  }, [focusIdx, open]);

  const current = options.find((o) => o.value === value);
  return (
    <div className={cx("cd-pillselect", open && "is-open")} ref={ref}>
      <button
        ref={pillBtnRef}
        type="button"
        className="cd-pill-btn"
        onClick={() => (open ? closeAnimated() : (closingRef.current = false, setOpen(true)))}
        aria-expanded={open}
        aria-haspopup="listbox"
      >
        <span ref={pillTextRef} className="cd-pill-btn-text">{current?.label}</span>
        <ChevronDown size={12} />
      </button>
      {open && (
        <ul
          ref={menuRef}
          className="cd-pillselect-menu"
          role="listbox"
          data-lenis-prevent
          onMouseLeave={() => setFocusIdx(activeIdx)}
        >
          <span ref={indicatorRef} className="cd-pillselect-indicator" aria-hidden="true" />
          {options.map((o, i) => {
            const isSelected = o.value === value;
            const isHighlighted = i === focusIdx;
            return (
              <li
                key={o.value}
                ref={(el) => {
                  itemRefs.current[i] = el;
                }}
                role="option"
                aria-selected={isSelected}
              >
                <button
                  type="button"
                  className={cx(isSelected && "is-active", isHighlighted && "is-highlighted")}
                  onMouseEnter={() => setFocusIdx(i)}
                  onFocus={() => setFocusIdx(i)}
                  onClick={() => selectWithAnim(o.value, i)}
                >
                  <span className="cd-pillselect-opt-label">
                    <i className="cd-pillselect-dot" aria-hidden="true" />
                    <span>{o.label}</span>
                  </span>
                  {isSelected && <Check size={12} className="cd-pillselect-check" aria-hidden="true" />}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

/* Interrupteur */
export function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} className={cx("cd-switch", checked && "is-on")} onClick={() => onChange(!checked)}>
      <span />
    </button>
  );
}

/* Étoiles FontAwesome (supporte les demi-étoiles : 0.5, 3.5, 4.5…) */
export function Stars({ value, onChange, size = 13 }: { value: number; onChange?: (v: number) => void; size?: number }) {
  return (
    <span className={cx("cd-stars", onChange && "is-editable")} title={`${value} / 5`}>
      {[1, 2, 3, 4, 5].map((n) => {
        const isFull = value >= n;
        const isHalf = !isFull && value >= n - 0.5;
        return (
          <button
            key={n}
            type="button"
            disabled={!onChange}
            onClick={() => onChange?.(n)}
            aria-label={`${n} étoile${n > 1 ? "s" : ""}`}
            className={cx((isFull || isHalf) && "is-on")}
          >
            <FontAwesomeIcon icon={isHalf ? faStarHalfStroke : faStar} style={{ fontSize: size }} />
          </button>
        );
      })}
    </span>
  );
}

/* En-tête de page */
export function PageHead({ kicker, title, sub, children }: { kicker: string; title: string; sub: string; children?: ReactNode }) {
  return (
    <div className="cd-page-head" data-anim>
      <div>
        <span className="cd-kicker">{kicker}</span>
        <h1>{title}</h1>
        <p>{sub}</p>
      </div>
      {children && <div className="cd-page-actions">{children}</div>}
    </div>
  );
}

/* État vide */
export function Empty({ icon: Icon, title, text }: { icon: LucideIcon; title: string; text: string }) {
  return (
    <div className="cd-empty" data-anim>
      <span>
        <Icon size={24} />
      </span>
      <strong>{title}</strong>
      <p>{text}</p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Segment animé (background glissant comme le header)                */
/* ------------------------------------------------------------------ */
export function Segment<T extends string>({
  value,
  onChange,
  options,
  className,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string }[];
  className?: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [indicator, setIndicator] = useState<{ left: number; width: number; ready: boolean }>({
    left: 0,
    width: 0,
    ready: false,
  });

  useLayoutEffect(() => {
    const update = () => {
      const el = containerRef.current;
      if (!el) return;
      const activeBtn = el.querySelector<HTMLButtonElement>(`[data-val="${value}"]`);
      if (activeBtn) {
        setIndicator({
          left: activeBtn.offsetLeft,
          width: activeBtn.offsetWidth,
          ready: true,
        });
      }
    };
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, [value, options]);

  return (
    <div ref={containerRef} className={cx("cd-segment", className)} role="tablist">
      <span
        className="cd-segment-indicator"
        style={{
          transform: `translateX(${indicator.left}px)`,
          width: indicator.width ? `${indicator.width}px` : `${100 / (options.length || 1)}%`,
          opacity: indicator.ready ? 1 : 0,
        }}
        aria-hidden
      />
      {options.map((opt) => (
        <button
          key={opt.value}
          data-val={opt.value}
          type="button"
          role="tab"
          aria-selected={value === opt.value}
          className={cx(value === opt.value && "is-active")}
          onClick={() => onChange(opt.value)}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}

/* Barre de filtres (chips avec indicateur glissant animé par GSAP) */
export function Chips<T extends string>({ value, onChange, items }: { value: T; onChange: (v: T) => void; items: { id: T; label: string; count?: number }[] }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const indicatorRef = useRef<HTMLSpanElement>(null);
  const hasInitRef = useRef(false);
  const prevLabelsRef = useRef<Record<string, string>>({});

  useLayoutEffect(() => {
    const move = (instant = false) => {
      const container = containerRef.current;
      const ind = indicatorRef.current;
      if (!container || !ind) return;
      const activeBtn = container.querySelector<HTMLButtonElement>(`[data-chip="${value}"]`);
      if (!activeBtn) {
        gsap.set(ind, { opacity: 0 });
        return;
      }
      const target = {
        x: activeBtn.offsetLeft,
        y: activeBtn.offsetTop,
        width: activeBtn.offsetWidth,
        height: activeBtn.offsetHeight,
        opacity: 1,
      };
      if (instant || !hasInitRef.current) {
        gsap.set(ind, target);
        hasInitRef.current = true;
      } else {
        gsap.to(ind, { ...target, duration: 0.45, ease: "power3.out", overwrite: "auto" });
      }
      if (container && container.scrollWidth > container.clientWidth + 4) {
        const targetLeft = Math.max(0, activeBtn.offsetLeft - (container.clientWidth - activeBtn.offsetWidth) / 2);
        container.scrollTo({ left: targetLeft, behavior: "smooth" });
      }
    };

    move(false);

    // Animer en GSAP tout libellé de puce modifié (ex. changement de date dans Essayages)
    const prev = prevLabelsRef.current;
    const container = containerRef.current;
    if (container && Object.keys(prev).length > 0) {
      items.forEach((it) => {
        if (prev[it.id] !== undefined && prev[it.id] !== it.label) {
          const labelSpan = container.querySelector<HTMLElement>(`[data-chip="${it.id}"] .cd-chip-label`);
          if (labelSpan) {
            gsap.killTweensOf(labelSpan);
            gsap.fromTo(
              labelSpan,
              { opacity: 0, y: 7, filter: "blur(3px)" },
              { opacity: 1, y: 0, filter: "blur(0px)", duration: 0.42, ease: "power3.out", clearProps: "transform,opacity,filter" },
            );
          }
        }
      });
    }
    const nextMap: Record<string, string> = {};
    items.forEach((it) => {
      nextMap[it.id] = it.label;
    });
    prevLabelsRef.current = nextMap;

    const onResize = () => move(true);
    window.addEventListener("resize", onResize);
    const ro = typeof ResizeObserver !== "undefined" && containerRef.current ? new ResizeObserver(() => move(true)) : null;
    if (ro && containerRef.current) ro.observe(containerRef.current);
    return () => {
      window.removeEventListener("resize", onResize);
      ro?.disconnect();
    };
  }, [value, items]);

  return (
    <div ref={containerRef} className="cd-chips" role="tablist">
      <span ref={indicatorRef} className="cd-chips-indicator" aria-hidden="true" />
      {items.map((it) => (
        <button
          key={it.id}
          data-chip={it.id}
          type="button"
          role="tab"
          aria-selected={value === it.id}
          className={cx("cd-chip", value === it.id && "is-active")}
          onClick={() => onChange(it.id)}
        >
          <span className="cd-chip-label">{it.label}</span>
          {it.count !== undefined && <em>{it.count}</em>}
        </button>
      ))}
    </div>
  );
}
