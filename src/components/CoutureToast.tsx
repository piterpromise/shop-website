import React, { useEffect, useRef } from "react";
import gsap from "gsap";
import { CheckCircle2, X } from "lucide-react";
import "./CoutureToast.css";

export interface CoutureToastProps {
  message: string | null;
  onClose?: () => void;
  duration?: number;
  variant?: "floating" | "inline";
  className?: string;
}

export const CoutureToast: React.FC<CoutureToastProps> = ({
  message,
  onClose,
  duration = 3800,
  variant = "floating",
  className = "",
}) => {
  const toastRef = useRef<HTMLDivElement>(null);
  const iconRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLSpanElement>(null);
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (!message) return;

    const el = toastRef.current;
    if (!el) return;

    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }

    // Animation GSAP d'apparition fluide et élastique (Haute Couture)
    gsap.killTweensOf([el, iconRef.current, textRef.current]);

    const tl = gsap.timeline();

    tl.fromTo(
      el,
      {
        y: variant === "floating" ? 45 : -14,
        opacity: 0,
        scale: 0.9,
        filter: "blur(6px)",
      },
      {
        y: 0,
        opacity: 1,
        scale: 1,
        filter: "blur(0px)",
        duration: 0.52,
        ease: "back.out(1.5)",
      }
    );

    if (iconRef.current) {
      tl.fromTo(
        iconRef.current,
        { scale: 0, rotate: -60 },
        { scale: 1, rotate: 0, duration: 0.42, ease: "back.out(2)" },
        "-=0.34"
      );
    }

    if (textRef.current) {
      tl.fromTo(
        textRef.current,
        { opacity: 0, x: 8 },
        { opacity: 1, x: 0, duration: 0.35, ease: "power2.out" },
        "-=0.28"
      );
    }

    // Compte à rebours de sortie automatique
    timeoutRef.current = setTimeout(() => {
      handleDismiss();
    }, duration);

    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, [message, duration, variant]);

  const handleDismiss = () => {
    const el = toastRef.current;
    if (!el) {
      if (onClose) onClose();
      return;
    }

    // Animation GSAP de disparition douce
    gsap.to(el, {
      y: variant === "floating" ? 28 : -10,
      opacity: 0,
      scale: 0.94,
      filter: "blur(4px)",
      duration: 0.34,
      ease: "power2.in",
      onComplete: () => {
        if (onClose) onClose();
      },
    });
  };

  if (!message) return null;

  return (
    <div
      ref={toastRef}
      className={`couture-toast-container couture-toast-${variant} ${className}`}
      role="status"
      onClick={handleDismiss}
      title="Cliquer pour fermer"
    >
      <div ref={iconRef} className="couture-toast-icon">
        <CheckCircle2 size={variant === "floating" ? 18 : 16} />
      </div>
      <span ref={textRef} className="couture-toast-text">
        {message}
      </span>
      <button
        type="button"
        className="couture-toast-close"
        onClick={(e) => {
          e.stopPropagation();
          handleDismiss();
        }}
        aria-label="Fermer la notification"
      >
        <X size={14} />
      </button>
    </div>
  );
};

export default CoutureToast;
