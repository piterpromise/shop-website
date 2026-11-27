import React, { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import gsap from "gsap";
import { ArrowLeft, ArrowRight, Check, ChevronDown, X, type LucideIcon } from "lucide-react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faStar } from "@fortawesome/free-solid-svg-icons";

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

export function Field21({ label, icon: Icon, value, onChange, type = "text", required, min, step, autoFocus, className, placeholder = "", inputRef, onKeyDown }: Field21Props) {
  // Les types date/heure affichent toujours une valeur : le label reste flottant
  const always = type === "date" || type === "time";
  return (
    <div className={cx("cd-field", className)}>
      <span className="cd-field-icon">
        <Icon size={16} />
      </span>
      <div className="input-effect">
        <input
          ref={inputRef}
          type={type}
          className={cx("effect-21", (value !== "" || always) && "has-content")}
          value={value}
          min={min}
          step={step}
          autoFocus={autoFocus}
          required={required}
          placeholder={placeholder}
          aria-label={label}
          onKeyDown={onKeyDown}
          onChange={(e) => onChange(e.target.value)}
        />
        <label>
          {label}
          {required && " *"}
        </label>
        <span className="focus-border">
          <i />
        </span>
      </div>
    </div>
  );
}

/* Sélecteur stylé effect-21 */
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
  return (
    <div className={cx("cd-field cd-field-select", className)}>
      <span className="cd-field-icon">
        <Icon size={16} />
      </span>
      <div className="input-effect">
        <select className="effect-21 has-content" value={value} aria-label={label} onChange={(e) => onChange(e.target.value)}>
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <label>{label}</label>
        <span className="focus-border">
          <i />
        </span>
        <ChevronDown size={15} className="cd-select-caret" />
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Champ effect-20 (soulignement animé) — input ou zone de texte       */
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
  const cls = cx("effect-20", value !== "" && "has-content");
  return (
    <div className={cx("cd-field20", className)}>
      <div className="input-effect">
        {multiline ? (
          <textarea className={cls} rows={rows} value={value} placeholder="" aria-label={label} onChange={(e) => onChange(e.target.value)} />
        ) : (
          <input ref={inputRef} className={cls} value={value} placeholder="" aria-label={label} onKeyDown={onKeyDown} onChange={(e) => onChange(e.target.value)} />
        )}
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
}: {
  open: boolean;
  title: string;
  sub?: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  onSubmit?: () => void;
}) {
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

  if (!open) return null;
  const root = document.querySelector(".cd-root") ?? document.body;
  return createPortal(
    <div className="cd-modal" role="dialog" aria-modal="true" aria-label={title} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <form
        className="cd-modal-panel"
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
        { opacity: 0, y: 8, filter: "blur(4px)" },
        { opacity: 1, y: 0, filter: "blur(0px)", duration: 0.36, ease: "power3.out", clearProps: "transform,opacity,filter" },
      );
    }
    if (btnEl) {
      gsap.killTweensOf(btnEl);
      gsap.fromTo(
        btnEl,
        { scale: 0.95 },
        { scale: 1, duration: 0.4, ease: "back.out(1.7)", clearProps: "transform" },
      );
    }
  }, [value]);

  useEffect(() => {
    setFocusIdx(activeIdx);
  }, [activeIdx, open]);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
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
        onChange(options[focusIdx].value);
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", close);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", close);
      window.removeEventListener("keydown", onKey);
    };
  }, [open, focusIdx, options, onChange]);

  // Chorégraphie GSAP d'ouverture + cascade des options
  useLayoutEffect(() => {
    if (!open) return;
    const menu = menuRef.current;
    const indicator = indicatorRef.current;
    if (!menu) return;

    const ctx = gsap.context(() => {
      gsap.fromTo(
        menu,
        { opacity: 0, y: -8, scale: 0.95, filter: "blur(6px)", transformOrigin: "top right" },
        { opacity: 1, y: 0, scale: 1, filter: "blur(0px)", duration: 0.34, ease: "power3.out", clearProps: "filter" },
      );

      const items = menu.querySelectorAll<HTMLElement>("li");
      if (items.length > 0) {
        gsap.fromTo(
          items,
          { opacity: 0, x: -7 },
          { opacity: 1, x: 0, duration: 0.28, stagger: 0.026, delay: 0.04, ease: "power2.out", clearProps: "transform,opacity" },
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
      duration: 0.34,
      ease: "power3.out",
      overwrite: "auto",
    });
  }, [focusIdx, open]);

  const current = options.find((o) => o.value === value);
  return (
    <div className={cx("cd-pillselect", open && "is-open")} ref={ref}>
      <button ref={pillBtnRef} type="button" className="cd-pill-btn" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-haspopup="listbox">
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
                  onClick={() => {
                    onChange(o.value);
                    setOpen(false);
                  }}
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

/* Étoiles FontAwesome */
export function Stars({ value, onChange, size = 13 }: { value: number; onChange?: (v: number) => void; size?: number }) {
  return (
    <span className={cx("cd-stars", onChange && "is-editable")}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button key={n} type="button" disabled={!onChange} onClick={() => onChange?.(n)} aria-label={`${n} étoile${n > 1 ? "s" : ""}`} className={cx(n <= value && "is-on")}>
          <FontAwesomeIcon icon={faStar} style={{ fontSize: size }} />
        </button>
      ))}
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
      activeBtn.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" });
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
