"use client";

import { useEffect, useRef, useState, type ReactNode, type InputHTMLAttributes } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence } from "framer-motion";
import { AlertTriangle, ImagePlus, Loader2, Trash2, Upload, X, type LucideIcon } from "lucide-react";
import { toast } from "sonner";
import s from "./dashboard.module.css";
import { initials } from "./dashboard-context";
import { animateDrawerOpen, animateDialogPop } from "./gsap-dashboard";

export function cx(...classes: (string | false | null | undefined)[]) {
  return classes.filter(Boolean).join(" ");
}

/* ------------------------------------------------------------------ */
/* Page header                                                         */
/* ------------------------------------------------------------------ */
export function PageHead({ title, sub, children }: { title: string; sub: string; children?: ReactNode }) {
  return (
    <div className={s.pageHead} data-gsap="page-head">
      <div>
        <h1 className={s.pageTitle}>{title}</h1>
        <p className={s.pageSub}>{sub}</p>
      </div>
      {children && <div className={s.pageActions}>{children}</div>}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Avatar                                                              */
/* ------------------------------------------------------------------ */
export function Avatar({
  name,
  src,
  size = "md",
}: {
  name: string;
  src?: string | null;
  size?: "sm" | "md" | "lg";
}) {
  const cls = cx(s.avatar, size === "sm" && s.avatarSm, size === "lg" && s.avatarLg);
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt={name} className={cls} />;
  }
  return <span className={cls}>{initials(name) || "?"}</span>;
}

/* ------------------------------------------------------------------ */
/* Empty state                                                         */
/* ------------------------------------------------------------------ */
export function EmptyState({
  icon: Icon,
  title,
  text,
  action,
}: {
  icon: LucideIcon;
  title: string;
  text: string;
  action?: ReactNode;
}) {
  return (
    <div className={s.empty}>
      <span className={s.emptyIcon}>
        <Icon />
      </span>
      <p className={s.emptyTitle}>{title}</p>
      <p>{text}</p>
      {action}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Portal + body scroll lock                                           */
/* ------------------------------------------------------------------ */
function Portal({ children }: { children: ReactNode }) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  return mounted ? createPortal(<div className={s.portal}>{children}</div>, document.body) : null;
}

function useLockScroll(active: boolean) {
  useEffect(() => {
    if (!active) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [active]);
}

function useEscape(active: boolean, onClose: () => void) {
  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active, onClose]);
}

/* ------------------------------------------------------------------ */
/* Drawer (slide-over form)                                            */
/* ------------------------------------------------------------------ */
export function Drawer({
  open,
  onClose,
  title,
  sub,
  children,
  footer,
  onSubmit,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  sub?: string;
  children: ReactNode;
  footer: ReactNode;
  onSubmit: (e: React.FormEvent) => void;
}) {
  useLockScroll(open);
  useEscape(open, onClose);
  const formRef = useRef<HTMLFormElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open && formRef.current && overlayRef.current) {
      animateDrawerOpen(formRef.current, overlayRef.current);
    }
  }, [open]);

  return (
    <Portal>
      {open && (
        <>
          <div
            ref={overlayRef}
            className={s.overlay}
            onClick={onClose}
          />
          <form
            ref={formRef}
            className={s.drawer}
            onSubmit={onSubmit}
          >
            <div className={s.drawerHead}>
              <div>
                <h2 className={s.drawerTitle}>{title}</h2>
                {sub && <p className={s.drawerSub}>{sub}</p>}
              </div>
              <button type="button" className={cx(s.iconBtn, s.iconBtnSm)} onClick={onClose} aria-label="Close">
                <X />
              </button>
            </div>
            <div className={s.drawerBody}>{children}</div>
            <div className={s.drawerFoot}>{footer}</div>
          </form>
        </>
      )}
    </Portal>
  );
}

/* ------------------------------------------------------------------ */
/* Confirm dialog                                                      */
/* ------------------------------------------------------------------ */
export function ConfirmDialog({
  open,
  title,
  text,
  confirmLabel = "Delete",
  loading,
  onConfirm,
  onClose,
}: {
  open: boolean;
  title: string;
  text: string;
  confirmLabel?: string;
  loading?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  useLockScroll(open);
  useEscape(open, onClose);
  const dialogRef = useRef<HTMLDivElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open && dialogRef.current && overlayRef.current) {
      animateDialogPop(dialogRef.current, overlayRef.current);
    }
  }, [open]);

  return (
    <Portal>
      {open && (
        <>
          <div
            ref={overlayRef}
            className={s.overlay}
            onClick={onClose}
          />
          <div
            ref={dialogRef}
            className={s.dialog}
            role="alertdialog"
          >
            <span className={s.dialogIcon}>
              <AlertTriangle size={26} />
            </span>
            <h3 className={s.cardTitle}>{title}</h3>
            <p className={s.pageSub}>{text}</p>
            <div className={s.dialogActions}>
              <button type="button" className={cx(s.btn, s.btnGhost)} onClick={onClose}>
                Cancel
              </button>
              <button type="button" className={cx(s.btn, s.btnDanger)} onClick={onConfirm} disabled={loading}>
                {loading ? <Loader2 className={s.spin} /> : <Trash2 />}
                {confirmLabel}
              </button>
            </div>
          </div>
        </>
      )}
    </Portal>
  );
}

/* ------------------------------------------------------------------ */
/* Form controls                                                       */
/* ------------------------------------------------------------------ */
export function Field({
  label,
  required,
  hint,
  children,
}: {
  label: string;
  required?: boolean;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <label className={s.field}>
      <span className={s.label}>
        {label}
        {required && <em>*</em>}
      </span>
      {children}
      {hint && <span className={s.hint}>{hint}</span>}
    </label>
  );
}

export function TextInput({
  icon: Icon,
  className,
  value,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { icon?: LucideIcon }) {
  return (
    <span className={cx(s.inputWrap, "relative w-full flex")}>
      <input 
        value={value} 
        {...props} 
        className={cx(s.input, "effect-20", value ? "has-content" : "", Icon && s.inputWithIcon, className)} 
      />
      {Icon && <Icon className={s.inputIcon} size={17} />}
      <span className="focus-border"><i></i></span>
    </span>
  );
}

export function TextArea({
  className,
  value,
  ...props
}: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <span className={cx(s.inputWrap, "relative w-full flex")}>
      <textarea 
        value={value} 
        {...props} 
        className={cx(s.textarea, "effect-20", value ? "has-content" : "", className)} 
      />
      <span className="focus-border"><i></i></span>
    </span>
  );
}

export function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      className={cx(s.switch, checked && s.switchOn)}
      onClick={() => onChange(!checked)}
    />
  );
}

export function Segmented<T extends string>({
  value,
  onChange,
  options,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string; icon?: LucideIcon }[];
}) {
  return (
    <div className={s.segmented} role="radiogroup">
      {options.map((o) => {
        const Icon = o.icon;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={value === o.value}
            className={cx(s.segment, value === o.value && s.segmentActive)}
            onClick={() => onChange(o.value)}
          >
            {Icon && <Icon size={14} />}
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Image dropzone                                                      */
/* ------------------------------------------------------------------ */
export function ImageDrop({
  value,
  onChange,
  upload,
  label = "Drag & drop an image here or click to browse",
}: {
  value: string | null;
  onChange: (url: string | null) => void;
  upload: (file: File) => Promise<string>;
  label?: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState(false);
  const [busy, setBusy] = useState(false);

  const handle = async (file?: File) => {
    if (!file) return;
    setBusy(true);
    try {
      onChange(await upload(file));
      toast.success("Image uploaded successfully");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className={cx(s.dropzone, drag && s.dropzoneActive)}
      onClick={() => inputRef.current?.click()}
      onDragOver={(e) => {
        e.preventDefault();
        setDrag(true);
      }}
      onDragLeave={() => setDrag(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDrag(false);
        handle(e.dataTransfer.files?.[0]);
      }}
    >
      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        onChange={(e) => handle(e.target.files?.[0])}
      />
      {value ? (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={value} alt="Preview" />
          <div className={s.dropzoneOverlay}>
            <button type="button" className={cx(s.btn, s.btnGhost, s.btnSm)}>
              <Upload /> Replace
            </button>
            <button
              type="button"
              className={cx(s.btn, s.btnDanger, s.btnSm)}
              onClick={(e) => {
                e.stopPropagation();
                onChange(null);
              }}
            >
              <Trash2 />
            </button>
          </div>
        </>
      ) : busy ? (
        <Loader2 className={s.spin} size={26} />
      ) : (
        <>
          <span className={s.emptyIcon} style={{ width: 52, height: 52, marginBottom: 0 }}>
            <ImagePlus />
          </span>
          <span>{label}</span>
          <span className={s.hint}>PNG, JPG, WEBP — 8 MB max.</span>
        </>
      )}
    </div>
  );
}
