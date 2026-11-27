"use client";

import React, { useState, useRef, useEffect, useMemo } from "react";
import gsap from "gsap";
import {
  Calendar as CalendarIcon,
  Clock,
  ChevronLeft,
  ChevronRight,
  MapPin,
  Building,
  Video,
  Check,
  AlertCircle,
  type LucideIcon,
} from "lucide-react";
import s from "./form-pickers.module.css";

/* =========================================================================
   1. FLOATING INPUT COMPONENT
   ========================================================================= */
interface FloatingInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
  icon?: LucideIcon;
  rightIcon?: LucideIcon;
  onRightIconClick?: () => void;
  required?: boolean;
  isValid?: boolean;
  isInvalid?: boolean;
  errorMessage?: string;
}

export function FloatingInput({
  label,
  icon: Icon,
  rightIcon: RightIcon,
  onRightIconClick,
  required,
  isValid,
  isInvalid,
  value,
  onFocus,
  onBlur,
  className,
  ...props
}: FloatingInputProps) {
  const [isFocused, setIsFocused] = useState(false);
  const hasValue = value !== undefined && value !== null && String(value).length > 0;
  const isFloating = isFocused || hasValue;

  const handleFocus = (e: React.FocusEvent<HTMLInputElement>) => {
    setIsFocused(true);
    if (onFocus) onFocus(e);
  };

  const handleBlur = (e: React.FocusEvent<HTMLInputElement>) => {
    setIsFocused(false);
    if (onBlur) onBlur(e);
  };

  const wrapperClass = [
    s.floatingWrapper,
    isFloating && s.wrapperActive,
    isValid && s.wrapperValid,
    isInvalid && s.wrapperInvalid,
  ]
    .filter(Boolean)
    .join(" ");

  const inputClass = [
    s.floatingInput,
    Icon && s.hasIcon,
    RightIcon && s.hasRightIcon,
    isValid && s.isValid,
    isInvalid && s.isInvalid,
    className,
  ]
    .filter(Boolean)
    .join(" ");

  const labelClass = [
    s.floatingLabel,
    Icon && s.labelWithIcon,
    isFloating && s.floatingLabelActive,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={wrapperClass}>
      <input
        {...props}
        value={value}
        onFocus={handleFocus}
        onBlur={handleBlur}
        className={inputClass}
      />

      {Icon && <span className={s.iconLeft}><Icon size={18} /></span>}

      <label className={labelClass}>
        {label}
        {required && <span className={s.requiredAsterisk}>*</span>}
      </label>

      {RightIcon ? (
        <button
          type="button"
          tabIndex={-1}
          className={s.iconRight}
          onClick={onRightIconClick}
        >
          <RightIcon size={18} />
        </button>
      ) : isValid ? (
        <span className={s.iconRight} style={{ color: "#10b981", pointerEvents: "none" }}>
          <Check size={16} />
        </span>
      ) : isInvalid ? (
        <span className={s.iconRight} style={{ color: "#ef4444", pointerEvents: "none" }}>
          <AlertCircle size={16} />
        </span>
      ) : null}

      <span className={s.focusBorder}><i></i></span>
    </div>
  );
}

/* =========================================================================
   2. FLOATING TEXTAREA COMPONENT
   ========================================================================= */
interface FloatingTextAreaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label: string;
  required?: boolean;
  isValid?: boolean;
  isInvalid?: boolean;
}

export function FloatingTextArea({
  label,
  required,
  isValid,
  isInvalid,
  value,
  onFocus,
  onBlur,
  className,
  ...props
}: FloatingTextAreaProps) {
  const [isFocused, setIsFocused] = useState(false);
  const hasValue = value !== undefined && value !== null && String(value).length > 0;
  const isFloating = isFocused || hasValue;

  const wrapperClass = [
    s.floatingWrapper,
    isFloating && s.wrapperActive,
    isValid && s.wrapperValid,
    isInvalid && s.wrapperInvalid,
  ].filter(Boolean).join(" ");

  const textareaClass = [
    s.floatingTextarea,
    isValid && s.isValid,
    isInvalid && s.isInvalid,
    className,
  ].filter(Boolean).join(" ");

  return (
    <div className={wrapperClass}>
      <textarea
        {...props}
        value={value}
        onFocus={(e) => {
          setIsFocused(true);
          if (onFocus) onFocus(e);
        }}
        onBlur={(e) => {
          setIsFocused(false);
          if (onBlur) onBlur(e);
        }}
        className={textareaClass}
      />

      <label className={[s.floatingLabel, isFloating && s.floatingLabelActive].filter(Boolean).join(" ")}>
        {label}
        {required && <span className={s.requiredAsterisk}>*</span>}
      </label>

      {isValid ? (
        <span className={s.iconRight} style={{ color: "#10b981", pointerEvents: "none", top: 18, transform: "none" }}>
          <Check size={16} />
        </span>
      ) : isInvalid ? (
        <span className={s.iconRight} style={{ color: "#ef4444", pointerEvents: "none", top: 18, transform: "none" }}>
          <AlertCircle size={16} />
        </span>
      ) : null}

      <span className={s.focusBorder}><i></i></span>
    </div>
  );
}

/* =========================================================================
   3. CUSTOM DATE PICKER COMPONENT
   ========================================================================= */
interface CustomDatePickerProps {
  label: string;
  value: string; // YYYY-MM-DD
  onChange: (date: string) => void;
  required?: boolean;
}

export function CustomDatePicker({
  label,
  value,
  onChange,
  required,
}: CustomDatePickerProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const popupRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open && popupRef.current) {
      gsap.fromTo(
        popupRef.current,
        { opacity: 0, scale: 0.92, y: -8 },
        { opacity: 1, scale: 1, y: 0, duration: 0.28, ease: "back.out(1.8)" }
      );
    }
  }, [open]);

  // Parse current value or default to current date
  const parsedDate = useMemo(() => {
    if (!value) return new Date();
    const [y, m, d] = value.split("-").map(Number);
    if (!y || !m || !d) return new Date();
    return new Date(y, m - 1, d);
  }, [value]);

  const [viewDate, setViewDate] = useState<Date>(parsedDate);

  // Sync viewDate when value changes
  useEffect(() => {
    if (value) {
      const [y, m, d] = value.split("-").map(Number);
      if (y && m && d) setViewDate(new Date(y, m - 1, d));
    }
  }, [value]);

  // Click outside listener
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    if (open) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [open]);

  // Navigation handlers
  const prevMonth = (e: React.MouseEvent) => {
    e.stopPropagation();
    setViewDate(new Date(viewDate.getFullYear(), viewDate.getMonth() - 1, 1));
  };

  const nextMonth = (e: React.MouseEvent) => {
    e.stopPropagation();
    setViewDate(new Date(viewDate.getFullYear(), viewDate.getMonth() + 1, 1));
  };

  // Calendar days grid calculation
  const calendarDays = useMemo(() => {
    const year = viewDate.getFullYear();
    const month = viewDate.getMonth();

    const firstDayOfMonth = new Date(year, month, 1);
    const lastDayOfMonth = new Date(year, month + 1, 0);

    const startDayOfWeek = firstDayOfMonth.getDay(); // 0 is Sunday
    const daysInMonth = lastDayOfMonth.getDate();

    const days: { date: Date; isCurrentMonth: boolean }[] = [];

    // Previous month padding
    const prevMonthLastDay = new Date(year, month, 0).getDate();
    for (let i = startDayOfWeek - 1; i >= 0; i--) {
      days.push({
        date: new Date(year, month - 1, prevMonthLastDay - i),
        isCurrentMonth: false,
      });
    }

    // Current month days
    for (let i = 1; i <= daysInMonth; i++) {
      days.push({
        date: new Date(year, month, i),
        isCurrentMonth: true,
      });
    }

    // Next month padding to reach full 35 or 42 grid cells
    const remaining = (7 - (days.length % 7)) % 7;
    for (let i = 1; i <= remaining; i++) {
      days.push({
        date: new Date(year, month + 1, i),
        isCurrentMonth: false,
      });
    }

    return days;
  }, [viewDate]);

  const monthTitle = viewDate.toLocaleString("en-US", { month: "long", year: "numeric" });
  const capitalizedMonth = monthTitle.charAt(0).toUpperCase() + monthTitle.slice(1);

  // Format displayed value
  const displayValue = useMemo(() => {
    if (!value) return "";
    const [y, m, d] = value.split("-").map(Number);
    if (!y || !m || !d) return "";
    const dt = new Date(y, m - 1, d);
    return dt.toLocaleDateString("en-US", {
      weekday: "short",
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  }, [value]);

  const isToday = (d: Date) => {
    const now = new Date();
    return (
      d.getDate() === now.getDate() &&
      d.getMonth() === now.getMonth() &&
      d.getFullYear() === now.getFullYear()
    );
  };

  const isSelected = (d: Date) => {
    if (!value) return false;
    const [y, m, day] = value.split("-").map(Number);
    return (
      d.getDate() === day &&
      d.getMonth() === m - 1 &&
      d.getFullYear() === y
    );
  };

  const selectDay = (d: Date) => {
    const y = d.getFullYear();
    const m = (d.getMonth() + 1).toString().padStart(2, "0");
    const day = d.getDate().toString().padStart(2, "0");
    onChange(`${y}-${m}-${day}`);
    setOpen(false);
  };

  const selectToday = () => {
    const now = new Date();
    selectDay(now);
  };

  const isFloating = open || !!displayValue;
  const wrapperClass = [
    s.floatingWrapper,
    isFloating && s.wrapperActive,
  ].filter(Boolean).join(" ");

  return (
    <div className={wrapperClass} ref={containerRef}>
      <div
        className={[s.floatingInput, s.datePickerTrigger, s.hasRightIcon, open && s.isValid].filter(Boolean).join(" ")}
        onClick={() => setOpen(!open)}
      >
        <span style={{ color: displayValue ? "#1e293b" : "#94a3b8" }}>
          {displayValue || ""}
        </span>
      </div>

      <label className={[s.floatingLabel, isFloating && s.floatingLabelActive].filter(Boolean).join(" ")}>
        {label}
        {required && <span className={s.requiredAsterisk}>*</span>}
      </label>

      <span className={s.iconRight} onClick={() => setOpen(!open)}>
        <CalendarIcon size={18} />
      </span>

      <span className={s.focusBorder}><i></i></span>

      {open && (
        <div className={s.datePickerPopup} ref={popupRef}>
          <div className={s.calHeader}>
            <span className={s.calTitle}>{capitalizedMonth}</span>
            <div className={s.calNav}>
              <button type="button" className={s.calNavBtn} onClick={prevMonth}>
                <ChevronLeft size={16} />
              </button>
              <button type="button" className={s.calNavBtn} onClick={nextMonth}>
                <ChevronRight size={16} />
              </button>
            </div>
          </div>

          <div className={s.calWeekdays}>
            {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((dayName, idx) => (
              <span key={idx}>{dayName}</span>
            ))}
          </div>

          <div className={s.calDaysGrid}>
            {calendarDays.map((item, idx) => {
              const active = isSelected(item.date);
              const todayFlag = isToday(item.date);
              return (
                <button
                  key={idx}
                  type="button"
                  className={[
                    s.calDayCell,
                    !item.isCurrentMonth && s.otherMonth,
                    todayFlag && s.isToday,
                    active && s.isSelected,
                  ]
                    .filter(Boolean)
                    .join(" ")}
                  onClick={() => selectDay(item.date)}
                >
                  {item.date.getDate()}
                </button>
              );
            })}
          </div>

          <div className={s.calFooter}>
            <button type="button" className={s.calActionBtn} onClick={selectToday}>
              Today
            </button>
            {value && (
              <button
                type="button"
                className={s.calActionBtn}
                style={{ color: "#ef4444" }}
                onClick={() => {
                  onChange("");
                  setOpen(false);
                }}
              >
                Clear
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/* =========================================================================
   4. CUSTOM TIME PICKER COMPONENT
   ========================================================================= */
function parseTimeMinutes(t?: string | null): number {
  if (!t || typeof t !== "string" || !t.includes(":")) return -1;
  const parts = t.trim().split(":");
  if (parts.length < 2) return -1;
  const h = parseInt(parts[0], 10);
  const m = parseInt(parts[1], 10);
  if (isNaN(h) || isNaN(m)) return -1;
  return h * 60 + m;
}

interface CustomTimePickerProps {
  label: string;
  value: string; // "HH:mm" (24h format)
  onChange: (time: string) => void;
  required?: boolean;
  align?: "left" | "right";
  minTime?: string; // Minimum boundary (e.g. start time, end time must be > minTime)
  maxTime?: string; // Maximum boundary (e.g. end time, start time must be < maxTime)
  isValid?: boolean;
  isInvalid?: boolean;
  errorMessage?: string;
}

export function CustomTimePicker({
  label,
  value,
  onChange,
  required,
  align = "left",
  minTime,
  maxTime,
  isValid,
  isInvalid,
  errorMessage,
}: CustomTimePickerProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const timePopupRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open && timePopupRef.current) {
      gsap.fromTo(
        timePopupRef.current,
        { opacity: 0, scale: 0.92, y: -8 },
        { opacity: 1, scale: 1, y: 0, duration: 0.28, ease: "back.out(1.8)" }
      );
    }
  }, [open]);

  const minMins = useMemo(() => parseTimeMinutes(minTime), [minTime]);
  const maxMins = useMemo(() => parseTimeMinutes(maxTime), [maxTime]);
  const valMins = useMemo(() => parseTimeMinutes(value), [value]);

  const hasTimeConflict = useMemo(() => {
    if (valMins === -1) return false;
    if (minMins !== -1 && valMins <= minMins) return true;
    if (maxMins !== -1 && valMins >= maxMins) return true;
    return false;
  }, [valMins, minMins, maxMins]);

  const effectivelyInvalid = isInvalid || hasTimeConflict;

  const [currentH, currentM] = useMemo(() => {
    if (value && value.includes(":")) {
      const parts = value.split(":");
      return [parts[0].padStart(2, "0"), parts[1].padStart(2, "0")];
    }
    // If minTime is provided and no value, suggest minTime + 60 minutes
    if (minMins !== -1) {
      const defTarget = Math.min(minMins + 60, 23 * 60 + 55);
      const defH = Math.floor(defTarget / 60).toString().padStart(2, "0");
      const defM = (defTarget % 60).toString().padStart(2, "0");
      return [defH, defM];
    }
    return ["09", "00"];
  }, [value, minMins]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    if (open) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [open]);

  const hoursList = useMemo(
    () => Array.from({ length: 24 }).map((_, i) => i.toString().padStart(2, "0")),
    []
  );

  const minutesList = useMemo(
    () => ["00", "05", "10", "15", "20", "25", "30", "35", "40", "45", "50", "55"],
    []
  );

  const quickPresets = ["08:30", "09:00", "10:00", "12:00", "14:00", "16:00", "18:00", "20:00"];

  const durationPresets = useMemo(() => {
    if (minMins === -1) return null;
    const offsets = [
      { label: "+15m", add: 15 },
      { label: "+20m", add: 20 },
      { label: "+30m", add: 30 },
      { label: "+45m", add: 45 },
      { label: "+1h", add: 60 },
      { label: "+1h30", add: 90 },
      { label: "+2h", add: 120 },
    ];
    return offsets
      .map(({ label, add }) => {
        const total = minMins + add;
        if (total > 23 * 60 + 55) return null;
        const th = Math.floor(total / 60).toString().padStart(2, "0");
        const tm = (total % 60).toString().padStart(2, "0");
        return {
          chipText: `${label} (${th}:${tm})`,
          timeStr: `${th}:${tm}`,
        };
      })
      .filter(Boolean) as { chipText: string; timeStr: string }[];
  }, [minMins]);

  const isHourDisabled = (hStr: string) => {
    const hNum = parseInt(hStr, 10);
    // If with minTime, even at 55 min, this whole hour is <= minMins:
    if (minMins !== -1 && hNum * 60 + 55 <= minMins) {
      return true;
    }
    // If with maxTime, the start of this hour (00 min) is >= maxMins:
    if (maxMins !== -1 && hNum * 60 >= maxMins) {
      return true;
    }
    return false;
  };

  const isMinuteDisabled = (mStr: string) => {
    const hNum = parseInt(currentH, 10);
    const mNum = parseInt(mStr, 10);
    const totalMins = hNum * 60 + mNum;
    if (minMins !== -1 && totalMins <= minMins) {
      return true;
    }
    if (maxMins !== -1 && totalMins >= maxMins) {
      return true;
    }
    return false;
  };

  const isPresetDisabled = (preset: string) => {
    const pMins = parseTimeMinutes(preset);
    if (pMins === -1) return false;
    if (minMins !== -1 && pMins <= minMins) return true;
    if (maxMins !== -1 && pMins >= maxMins) return true;
    return false;
  };

  const setHour = (hStr: string) => {
    if (isHourDisabled(hStr)) return;
    const hNum = parseInt(hStr, 10);
    let targetM = currentM;
    if (minMins !== -1 && hNum * 60 + parseInt(targetM, 10) <= minMins) {
      const validM = minutesList.find((m) => hNum * 60 + parseInt(m, 10) > minMins);
      if (validM) targetM = validM;
    }
    if (maxMins !== -1 && hNum * 60 + parseInt(targetM, 10) >= maxMins) {
      const reversed = [...minutesList].reverse();
      const validM = reversed.find((m) => hNum * 60 + parseInt(m, 10) < maxMins);
      if (validM) targetM = validM;
    }
    onChange(`${hStr}:${targetM}`);
  };

  const setMinute = (mStr: string) => {
    if (isMinuteDisabled(mStr)) return;
    onChange(`${currentH}:${mStr}`);
  };

  const currentSelectionMins = parseInt(currentH, 10) * 60 + parseInt(currentM, 10);
  const isCurrentSelectionInvalid =
    (minMins !== -1 && currentSelectionMins <= minMins) ||
    (maxMins !== -1 && currentSelectionMins >= maxMins);

  const handleConfirm = () => {
    if (isCurrentSelectionInvalid) return;
    onChange(`${currentH}:${currentM}`);
    setOpen(false);
  };

  const isFloating = open || !!value;
  const wrapperClass = [
    s.floatingWrapper,
    isFloating && s.wrapperActive,
    effectivelyInvalid && s.wrapperInvalid,
    isValid && !effectivelyInvalid && s.wrapperValid,
  ].filter(Boolean).join(" ");

  return (
    <div className={wrapperClass} ref={containerRef}>
      <div
        className={[
          s.floatingInput,
          s.timePickerTrigger,
          s.hasRightIcon,
          open && s.isValid,
          effectivelyInvalid && s.isInvalid,
          isValid && !effectivelyInvalid && s.isValid,
        ].filter(Boolean).join(" ")}
        onClick={() => setOpen(!open)}
      >
        <span style={{ color: effectivelyInvalid ? "#ef4444" : value ? "#1e293b" : "#94a3b8", fontWeight: effectivelyInvalid ? 600 : 400 }}>
          {value || ""}
        </span>
      </div>

      <label className={[s.floatingLabel, isFloating && s.floatingLabelActive].filter(Boolean).join(" ")}>
        {label}
        {required && <span className={s.requiredAsterisk}>*</span>}
      </label>

      <span
        className={s.iconRight}
        onClick={() => setOpen(!open)}
        style={{ color: effectivelyInvalid ? "#ef4444" : undefined }}
      >
        {effectivelyInvalid ? <AlertCircle size={18} /> : <Clock size={18} />}
      </span>

      <span className={s.focusBorder}><i></i></span>

      {errorMessage && (
        <span style={{ color: "#ef4444", fontSize: 11, marginTop: 4, display: "flex", alignItems: "center", gap: 4 }}>
          <AlertCircle size={12} /> {errorMessage}
        </span>
      )}

      {open && (
        <div ref={timePopupRef} className={[s.timePickerPopup, align === "right" && s.alignRight].filter(Boolean).join(" ")}>
          <div className={s.timeDisplayHeader}>
            <span className={s.timeHeaderDigits} style={{ color: isCurrentSelectionInvalid ? "#ef4444" : undefined }}>
              {currentH}
            </span>
            <span className={s.timeHeaderColon}>:</span>
            <span className={s.timeHeaderDigits} style={{ color: isCurrentSelectionInvalid ? "#ef4444" : undefined }}>
              {currentM}
            </span>
          </div>

          {minTime && (
            <div style={{ fontSize: 11, color: "#64748b", textAlign: "center", marginBottom: 8, background: "var(--db-panel, #f5f5f3)", padding: "4px 8px", borderRadius: 6 }}>
              Minimum time: <strong style={{ color: "#7e22ce" }}>&gt; {minTime}</strong>
            </div>
          )}
          {maxTime && (
            <div style={{ fontSize: 11, color: "#64748b", textAlign: "center", marginBottom: 8, background: "var(--db-panel, #f5f5f3)", padding: "4px 8px", borderRadius: 6 }}>
              Maximum time: <strong style={{ color: "#7e22ce" }}>&lt; {maxTime}</strong>
            </div>
          )}

          <div className={s.timeColumnsWrap}>
            <div className={s.timeColumn}>
              <span className={s.timeColumnTitle}>Hour</span>
              {hoursList.map((h) => {
                const disabled = isHourDisabled(h);
                return (
                  <button
                    key={h}
                    type="button"
                    disabled={disabled}
                    className={[
                      s.timeOptionBtn,
                      currentH === h && s.selected,
                      disabled && s.timeDisabled,
                    ].filter(Boolean).join(" ")}
                    onClick={() => setHour(h)}
                  >
                    {h}:00
                  </button>
                );
              })}
            </div>

            <div className={s.timeColumn}>
              <span className={s.timeColumnTitle}>Minute</span>
              {minutesList.map((m) => {
                const disabled = isMinuteDisabled(m);
                return (
                  <button
                    key={m}
                    type="button"
                    disabled={disabled}
                    className={[
                      s.timeOptionBtn,
                      currentM === m && s.selected,
                      disabled && s.timeDisabled,
                    ].filter(Boolean).join(" ")}
                    onClick={() => setMinute(m)}
                  >
                    {m}
                  </button>
                );
              })}
            </div>
          </div>

          <div className={s.timePresets}>
            {durationPresets ? (
              durationPresets.map((preset) => (
                <button
                  key={preset.timeStr}
                  type="button"
                  className={s.timePresetChip}
                  onClick={() => {
                    onChange(preset.timeStr);
                    setOpen(false);
                  }}
                  title={`Select ${preset.timeStr}`}
                >
                  {preset.chipText}
                </button>
              ))
            ) : (
              quickPresets.map((preset) => {
                const disabled = isPresetDisabled(preset);
                return (
                  <button
                    key={preset}
                    type="button"
                    disabled={disabled}
                    className={[
                      s.timePresetChip,
                      disabled && s.timeDisabled,
                    ].filter(Boolean).join(" ")}
                    onClick={() => {
                      if (disabled) return;
                      onChange(preset);
                      setOpen(false);
                    }}
                  >
                    {preset}
                  </button>
                );
              })
            )}
          </div>

          <div style={{ marginTop: 12, display: "flex", justifyContent: "flex-end" }}>
            <button
              type="button"
              disabled={isCurrentSelectionInvalid}
              className={s.calActionBtn}
              style={{
                background: isCurrentSelectionInvalid ? "#94a3b8" : "#a855f7",
                color: "#fff",
                padding: "6px 14px",
                borderRadius: 8,
                opacity: isCurrentSelectionInvalid ? 0.5 : 1,
                cursor: isCurrentSelectionInvalid ? "not-allowed" : "pointer",
              }}
              onClick={handleConfirm}
            >
              OK
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/* =========================================================================
   5. CUSTOM LOCATION AUTOCOMPLETE COMPONENT (Cities & Specific Workspaces)
   ========================================================================= */
interface LocationItem {
  name: string;
  detail: string;
  type: "workspace" | "city";
}

const LOCATION_SUGGESTIONS: LocationItem[] = [
  // Academic institutions & conference venues
  { name: "Main Auditorium", detail: "Ground Floor · Capacity 250 Seats", type: "workspace" },
  { name: "Amphitheater A", detail: "Economics Faculty · Main Lecture Hall", type: "workspace" },
  { name: "Amphitheater B", detail: "Social Sciences Building · 120 Seats", type: "workspace" },
  { name: "Conference Room A", detail: "Research Wing · Video-Conference Equipped", type: "workspace" },
  { name: "Conference Room B", detail: "Dean's Pavilion · Interactive Whiteboard", type: "workspace" },
  { name: "Executive Boardroom", detail: "Faculty Council · 3rd Floor", type: "workspace" },
  { name: "Department Seminar Room", detail: "Department of Economics & Game Theory", type: "workspace" },
  { name: "Faculty Office 204", detail: "Professor's Private Office · 2nd Floor", type: "workspace" },
  { name: "Doctoral Lab & Research Hub", detail: "Graduate Studies Wing", type: "workspace" },
  { name: "Multimedia Recording Studio", detail: "Podcast & Web-lecture Studio", type: "workspace" },
  { name: "Online (Google Meet)", detail: "Remote Video Conference Link", type: "workspace" },
  { name: "Online (Zoom Webinar)", detail: "Virtual Academic Symposium", type: "workspace" },
  { name: "Online (Microsoft Teams)", detail: "Institutional Collaborative Meeting", type: "workspace" },

  // Renowned Universities & Research Centers
  { name: "Harvard University", detail: "Cambridge, MA · United States", type: "city" },
  { name: "MIT (Massachusetts Institute of Technology)", detail: "Cambridge, MA · United States", type: "city" },
  { name: "Stanford University", detail: "Stanford, CA · United States", type: "city" },
  { name: "University of Oxford", detail: "Oxford · United Kingdom", type: "city" },
  { name: "University of Cambridge", detail: "Cambridge · United Kingdom", type: "city" },
  { name: "London School of Economics (LSE)", detail: "London · United Kingdom", type: "city" },
  { name: "Sorbonne Université", detail: "Paris · France", type: "city" },
  { name: "HEC Paris", detail: "Jouy-en-Josas · France", type: "city" },
  { name: "Paris School of Economics (PSE)", detail: "Paris · France", type: "city" },
  { name: "Université de Yaoundé II (Soa)", detail: "Yaoundé · Cameroon", type: "city" },
  { name: "Université de Douala", detail: "Douala · Cameroon", type: "city" },
  { name: "Université de Montréal", detail: "Montréal, QC · Canada", type: "city" },
  { name: "McGill University", detail: "Montréal, QC · Canada", type: "city" },
  { name: "World Bank Headquarters", detail: "Washington, DC · United States", type: "city" },
  { name: "International Monetary Fund (IMF)", detail: "Washington, DC · United States", type: "city" },
  { name: "United Nations Palais des Nations", detail: "Geneva · Switzerland", type: "city" },
  { name: "African Development Bank (AfDB)", detail: "Abidjan · Ivory Coast", type: "city" },

  // Major International Cities & Academic Hubs
  { name: "Yaoundé (Bastos)", detail: "Cameroon · Embassy & Diplomatic Quarter", type: "city" },
  { name: "Douala (Bonanjo)", detail: "Cameroon · Administrative & Business Center", type: "city" },
  { name: "Abidjan (Plateau)", detail: "Ivory Coast · International Business District", type: "city" },
  { name: "Dakar (Almadies)", detail: "Senegal · Regional Hub", type: "city" },
  { name: "Paris", detail: "France · Europe", type: "city" },
  { name: "Geneva", detail: "Switzerland · International Forums", type: "city" },
  { name: "Brussels", detail: "Belgium · European Union Headquarters", type: "city" },
  { name: "London", detail: "United Kingdom · Europe", type: "city" },
  { name: "Washington, DC", detail: "District of Columbia · United States", type: "city" },
  { name: "New York", detail: "New York · United States", type: "city" },
  { name: "Boston", detail: "Massachusetts · United States", type: "city" },
  { name: "San Francisco", detail: "California · United States", type: "city" },
  { name: "Chicago", detail: "Illinois · United States", type: "city" },
  { name: "Toronto", detail: "Ontario · Canada", type: "city" },
  { name: "Montréal", detail: "Québec · Canada", type: "city" },
  { name: "Berlin", detail: "Germany · Europe", type: "city" },
  { name: "Zurich", detail: "Switzerland · Europe", type: "city" },
  { name: "Rome", detail: "Italy · Europe", type: "city" },
  { name: "Madrid", detail: "Spain · Europe", type: "city" },
  { name: "Casablanca", detail: "Morocco · North Africa", type: "city" },
  { name: "Nairobi", detail: "Kenya · East Africa", type: "city" },
  { name: "Johannesburg", detail: "South Africa", type: "city" },
  { name: "Cape Town", detail: "South Africa", type: "city" },
  { name: "Tokyo", detail: "Japan · East Asia", type: "city" },
  { name: "Singapore", detail: "Southeast Asia", type: "city" },
  { name: "Dubai", detail: "United Arab Emirates · Middle East", type: "city" },
];

interface CustomLocationInputProps {
  label: string;
  value: string;
  onChange: (val: string) => void;
  required?: boolean;
}

export function CustomLocationInput({
  label,
  value,
  onChange,
  required,
}: CustomLocationInputProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open && dropdownRef.current) {
      gsap.fromTo(
        dropdownRef.current,
        { opacity: 0, scale: 0.94, y: -6 },
        { opacity: 1, scale: 1, y: 0, duration: 0.25, ease: "back.out(1.8)" }
      );
    }
  }, [open]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    if (open) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [open]);

  // Filter suggestions based on what the user types
  const filteredSuggestions = useMemo(() => {
    if (!value || value.trim().length === 0) {
      return LOCATION_SUGGESTIONS.slice(0, 8); // Top default suggestions
    }
    const q = value.toLowerCase().trim();
    return LOCATION_SUGGESTIONS.filter(
      (item) =>
        item.name.toLowerCase().includes(q) ||
        item.detail.toLowerCase().includes(q)
    );
  }, [value]);

  const workspaces = filteredSuggestions.filter((i) => i.type === "workspace");
  const cities = filteredSuggestions.filter((i) => i.type === "city");

  const handleSelect = (item: LocationItem) => {
    onChange(item.name);
    setOpen(false);
  };

  return (
    <div style={{ position: "relative", width: "100%" }} ref={containerRef}>
      <FloatingInput
        label={label}
        icon={MapPin}
        value={value}
        onChange={(e) => {
          onChange(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        required={required}
        isValid={value.trim().length >= 2}
        isInvalid={value.length > 0 && value.trim().length < 2}
      />

      {open && filteredSuggestions.length > 0 && (
        <div ref={dropdownRef} className={s.autocompleteDropdown}>
          {workspaces.length > 0 && (
            <>
              <div className={s.autocompleteGroupTitle}>Rooms &amp; Workspaces</div>
              {workspaces.map((item, idx) => (
                <button
                  key={`ws-${idx}`}
                  type="button"
                  className={s.autocompleteItem}
                  onClick={() => handleSelect(item)}
                >
                  <span className={s.autocompleteItemIcon}>
                    <Building size={15} />
                  </span>
                  <div className={s.autocompleteItemContent}>
                    <span className={s.autocompleteItemTitle}>{item.name}</span>
                    <span className={s.autocompleteItemSubtitle}>{item.detail}</span>
                  </div>
                  <span className={s.autocompleteItemTag}>Workspace</span>
                </button>
              ))}
            </>
          )}

          {cities.length > 0 && (
            <>
              <div className={s.autocompleteGroupTitle}>Cities &amp; Global Hubs</div>
              {cities.map((item, idx) => (
                <button
                  key={`city-${idx}`}
                  type="button"
                  className={s.autocompleteItem}
                  onClick={() => handleSelect(item)}
                >
                  <span className={s.autocompleteItemIcon}>
                    <MapPin size={15} />
                  </span>
                  <div className={s.autocompleteItemContent}>
                    <span className={s.autocompleteItemTitle}>{item.name}</span>
                    <span className={s.autocompleteItemSubtitle}>{item.detail}</span>
                  </div>
                  <span className={s.autocompleteItemTag}>City</span>
                </button>
              ))}
            </>
          )}
        </div>
      )}
    </div>
  );
}
