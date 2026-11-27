"use client";

import { useId } from "react";
import s from "./dashboard.module.css";
import { cx } from "./ui";

/* ------------------------------------------------------------------ */
/* Pill bar chart (striped bars = no activity)                         */
/* ------------------------------------------------------------------ */
export function PillBars({
  data,
  unit = "",
  minHeight = 170,
}: {
  data: { label: string; value: number }[];
  unit?: string;
  minHeight?: number;
}) {
  const max = Math.max(1, ...data.map((d) => d.value));
  const peakIndex = data.reduce((best, d, i) => (d.value > data[best].value ? i : best), 0);
  const tones = [s.barTone2, s.barTone3, s.barTone4, s.barTone1];
  // Placeholder heights for empty months so the chart keeps its rhythm.
  const ghost = [0.72, 0.84, 0.66, 0.9, 0.78, 0.7, 0.86];

  return (
    <div className={s.bars} style={{ ["--cols" as string]: data.length, minHeight, alignItems: "stretch" }}>
      {data.map((d, i) => {
        const empty = d.value === 0;
        const ratio = empty ? ghost[i % ghost.length] : Math.max(0.42, d.value / max);
        const isPeak = !empty && i === peakIndex;
        return (
          <div key={`${d.label}-${i}`} className={s.barCol}>
            <div className={s.barTrack}>
              <div
                className={cx(s.bar, empty ? s.barStriped : isPeak ? s.barTone1 : tones[i % tones.length])}
                style={{ height: `${ratio * 100}%`, animationDelay: `${i * 70}ms` }}
                data-chart-bar=""
                data-gsap="analytics-bar"
              >
                <span className={cx(s.barTip, !isPeak && s.barTipHover)}>
                  {d.value}
                  {unit}
                </span>
              </div>
            </div>
            <span className={s.barLabel}>{d.label}</span>
          </div>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Semi-circle gauge                                                   */
/* ------------------------------------------------------------------ */
export function Gauge({
  segments,
  value,
  label,
}: {
  segments: { value: number; color: string; striped?: boolean }[];
  value: string;
  label: string;
}) {
  const id = useId().replace(/:/g, "");
  const total = segments.reduce((a, b) => a + b.value, 0);
  const arc = "M 26 126 A 94 94 0 0 1 214 126";
  let cursor = 0;
  const activeSegments = segments.filter((seg) => seg.value > 0);
  const parts = activeSegments.map((seg, idx) => {
    const isLast = idx === activeSegments.length - 1;
    const rawLen = total > 0 ? (seg.value / total) * 100 : 0;
    const start = cursor;
    // The last segment fills precisely to 100 to eliminate any gap at the right extremity
    const len = isLast ? Math.max(0.01, 100 - start) : Math.max(0.01, rawLen);
    cursor += rawLen;
    return { ...seg, start, len };
  });

  return (
    <div className={s.gaugeWrap}>
      <svg className={s.gaugeSvg} viewBox="0 0 240 150" aria-hidden>
        <defs>
          <pattern id={`stripes-${id}`} width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="7" height="7" fill="transparent" />
            <line x1="0" y1="0" x2="0" y2="7" stroke="var(--db-stripe)" strokeWidth="2.4" />
          </pattern>
        </defs>
        {/* Track */}
        <path d={arc} fill="none" stroke={`url(#stripes-${id})`} strokeWidth="36" strokeLinecap="round" pathLength={100} />
        {parts.map((p, i) => (
          <path
            key={i}
            d={arc}
            fill="none"
            stroke={p.striped ? `url(#stripes-${id})` : p.color}
            strokeWidth="36"
            strokeLinecap={p.striped ? "butt" : "round"}
            pathLength={100}
            strokeDasharray={`${p.len} 100`}
            strokeDashoffset={-p.start}
            data-gauge-segment={i}
            data-gauge-len={p.len}
            data-gauge-start={p.start}
            style={{ transition: "stroke-dasharray 0.8s ease" }}
          />
        ))}
      </svg>
      <div className={s.gaugeCenter}>
        <div className={s.gaugeValue}>{value}</div>
        <div className={s.gaugeLabel}>{label}</div>
      </div>
    </div>
  );
}

