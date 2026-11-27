"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Calendar,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  Loader2,
  MapPin,
  Pencil,
  Plus,
  Save,
  Trash2,
  Video,
  Settings,
  Bell,
  Search,
  Check,
  Tag,
  AlertTriangle,
  AlertOctagon,
  AlertCircle,
  SlidersHorizontal,
  Upload,
  Image as ImageIcon,
} from "lucide-react";
import { toast } from "sonner";
import s from "./agenda-dribbble.module.css";
import fp from "./form-pickers.module.css";
import { ConfirmDialog, Drawer, cx } from "./ui";
import {
  FloatingInput,
  FloatingTextArea,
  CustomDatePicker,
  CustomTimePicker,
  CustomLocationInput,
} from "./form-pickers";
import {
  fmtDate,
  sameDay,
  toISODate,
  useDashboard,
  type AgendaEvent,
} from "./dashboard-context";
import { validateEventInput } from "@/lib/event-utils";

function parseTimeMinutes(t?: string | null): number {
  if (!t || typeof t !== "string" || !t.includes(":")) return -1;
  const parts = t.trim().split(":");
  if (parts.length < 2) return -1;
  const h = parseInt(parts[0], 10);
  const m = parseInt(parts[1], 10);
  if (isNaN(h) || isNaN(m)) return -1;
  return h * 60 + m;
}

function addTimeMinutes(t: string, mins: number): string {
  const m = parseTimeMinutes(t);
  if (m === -1) return t;
  const newM = Math.min(m + mins, 23 * 60 + 55);
  const hh = Math.floor(newM / 60).toString().padStart(2, "0");
  const mm = (newM % 60).toString().padStart(2, "0");
  return `${hh}:${mm}`;
}

export function AgendaView() {
  const { events, conferences, me, refresh, api, upload } = useDashboard();
  
  const [currentDate, setCurrentDate] = useState(new Date());
  
  const [view, setView] = useState<"day" | "week" | "month">("week");
  const [dragState, setDragState] = useState<{ day: Date; startHour: number; currentHour: number; isDragging: boolean } | null>(null);
  const [selectedRange, setSelectedRange] = useState<{ day: Date; startHour: number; endHour: number } | null>(null);
  const timeGridWrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (timeGridWrapRef.current) {
      const now = new Date();
      const currentHour = now.getHours();
      // Scroll to daytime (e.g. 08:00 AM or currentHour - 1 if between 8 and 20)
      const targetHour = currentHour >= 8 && currentHour <= 20 ? currentHour - 1 : 8;
      timeGridWrapRef.current.scrollTop = targetHour * 80;
    }
  }, [view]);

  // ... (useMemo for displayDays)
  const displayDays = useMemo(() => {
    if (view === "day") {
      return [currentDate];
    }
    const days: Date[] = [];
    if (view === "week") {
      const date = new Date(currentDate);
      const day = date.getDay();
      const diff = date.getDate() - day;
      const sunday = new Date(date.setDate(diff));
      
      for (let i = 0; i < 7; i++) {
        const nextDate = new Date(sunday);
        nextDate.setDate(sunday.getDate() + i);
        days.push(nextDate);
      }
    } else if (view === "month") {
      const year = currentDate.getFullYear();
      const month = currentDate.getMonth();
      const firstDay = new Date(year, month, 1);
      const lastDay = new Date(year, month + 1, 0);
      
      const startPadding = firstDay.getDay();
      const endPadding = 6 - lastDay.getDay();
      
      const startDate = new Date(firstDay);
      startDate.setDate(startDate.getDate() - startPadding);
      
      const endDate = new Date(lastDay);
      endDate.setDate(endDate.getDate() + endPadding);
      
      let curr = new Date(startDate);
      while (curr <= endDate) {
        days.push(new Date(curr));
        curr.setDate(curr.getDate() + 1);
      }
    }
    return days;
  }, [currentDate, view]);

  const monthName = currentDate.toLocaleString("en-US", { month: "long" });
  const year = currentDate.getFullYear();

  const [showSidebar, setShowSidebar] = useState<boolean>(false);
  const [errorAlerts, setErrorAlerts] = useState<string[]>([]);

  // Category Color Map
  const categoryColorMap: Record<string, string> = {
    meeting: "colorBlue",
    conference: "colorPurple",
    personal: "colorGreen",
    work: "colorYellow",
    vip: "colorPink",
  };

  // Combine events and conferences for the week/month
  const allMappedEvents = useMemo(() => {
     const combined: any[] = [];
     
     events.forEach((e: any) => {
       const cat = e.category || "meeting";
       combined.push({
         ...e,
         type: "event",
         category: cat,
         color: categoryColorMap[cat] || "colorBlue",
       });
     });

     conferences.forEach((c) => {
       if (c.date) {
         combined.push({
           ...c,
           type: "conference",
           category: "conference",
           color: "colorPurple",
           startTime: "10:00",
           endTime: "12:00",
         });
       }
     });

     return combined;
  }, [events, conferences]);

  // Dynamic bars
  const totalItems = allMappedEvents.length || 1;
  const meetingsCount = allMappedEvents.filter(e => e.category === "meeting").length;
  const confsCount = allMappedEvents.filter(e => e.category === "conference").length;
  const personalCount = allMappedEvents.filter(e => e.category === "personal").length;
  
  const nextWeek = () => {
    const next = new Date(currentDate);
    if (view === "month") next.setMonth(next.getMonth() + 1);
    else next.setDate(currentDate.getDate() + (view === "day" ? 1 : 7));
    setCurrentDate(next);
  };
  
  const prevWeek = () => {
    const prev = new Date(currentDate);
    if (view === "month") prev.setMonth(prev.getMonth() - 1);
    else prev.setDate(currentDate.getDate() - (view === "day" ? 1 : 7));
    setCurrentDate(prev);
  };

  const today = () => {
    setCurrentDate(new Date());
    if (timeGridWrapRef.current) {
      const h = new Date().getHours();
      const target = h >= 8 && h <= 20 ? (h - 1) * 80 : 8 * 80;
      timeGridWrapRef.current.scrollTo({ top: target, behavior: "smooth" });
    }
  };

  const [openEdit, setOpenEdit] = useState<AgendaEvent | "new" | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string>("meeting");
  const [isAllDay, setIsAllDay] = useState<boolean>(false);
  const [isPrivate, setIsPrivate] = useState<boolean>(false);
  const [reminder, setReminder] = useState<string>("30m");
  const [imageUrl, setImageUrl] = useState<string>("");
  const [uploadingImage, setUploadingImage] = useState<boolean>(false);

  const [form, setForm] = useState({
    title: "",
    description: "",
    date: toISODate(new Date()),
    startTime: "",
    endTime: "",
    location: "",
    link: "",
  });
  const [loading, setLoading] = useState(false);

  const isTimeInvalid = useMemo(() => {
    if (isAllDay) return false;
    if (!form.startTime || !form.endTime) return false;
    const sMin = parseTimeMinutes(form.startTime);
    const eMin = parseTimeMinutes(form.endTime);
    if (sMin === -1 || eMin === -1) return false;
    return eMin <= sMin;
  }, [isAllDay, form.startTime, form.endTime]);

  const handleStartTimeChange = (newStart: string) => {
    setForm((prev) => {
      let nextEnd = prev.endTime;
      if (newStart) {
        const sMin = parseTimeMinutes(newStart);
        const eMin = parseTimeMinutes(nextEnd);

        // Keep previous meeting duration if it was valid, or default to 30 min
        let duration = 30;
        if (prev.startTime && prev.endTime) {
          const oldStart = parseTimeMinutes(prev.startTime);
          const oldEnd = parseTimeMinutes(prev.endTime);
          if (oldEnd > oldStart) {
            duration = oldEnd - oldStart;
          }
        }

        // If end time is unset or <= new start time, automatically compute end time from start time + duration
        if (!nextEnd || eMin <= sMin) {
          nextEnd = addTimeMinutes(newStart, duration);
        }
      }
      return { ...prev, startTime: newStart, endTime: nextEnd };
    });
  };

  const handleEndTimeChange = (newEnd: string) => {
    if (form.startTime && newEnd) {
      const sMin = parseTimeMinutes(form.startTime);
      const eMin = parseTimeMinutes(newEnd);
      if (eMin <= sMin) {
        toast.error(`End time (${newEnd}) must be strictly after start time (${form.startTime}).`);
        return;
      }
    }
    set("endTime", newEnd);
  };

  useEffect(() => {
    if (openEdit === "new") {
      setForm((p) => {
        let sTime = p.startTime;
        let eTime = p.endTime;
        if (!sTime || !eTime || parseTimeMinutes(eTime) <= parseTimeMinutes(sTime)) {
          sTime = "10:00";
          eTime = "11:00";
        }
        return {
          ...p,
          title: "",
          description: "",
          location: "",
          link: "",
          startTime: sTime,
          endTime: eTime,
        };
      });
      setSelectedCategory("meeting");
      setIsAllDay(false);
      setIsPrivate(false);
      setReminder("30m");
      setImageUrl("");
    } else if (openEdit) {
      setForm({
        title: openEdit.title,
        description: openEdit.description || "",
        date: openEdit.date,
        startTime: openEdit.startTime || "",
        endTime: openEdit.endTime || "",
        location: openEdit.location || "",
        link: openEdit.link || "",
      });
      setSelectedCategory((openEdit as any).category || "meeting");
      setIsAllDay(!openEdit.startTime && !openEdit.endTime);
      setIsPrivate((openEdit as any).isPrivate || false);
      setReminder((openEdit as any).reminder || "30m");
      setImageUrl((openEdit as any).imageUrl || "");
    }
  }, [openEdit]);

  const set = (k: keyof typeof form, v: string) => setForm(p => ({ ...p, [k]: v }));

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();

    // Strict chronology guard
    if (!isAllDay) {
      if (!form.startTime || !form.endTime) {
        toast.error("Please specify both start and end times (or check 'All day').");
        return;
      }
      const sMin = parseTimeMinutes(form.startTime);
      const eMin = parseTimeMinutes(form.endTime);
      if (eMin <= sMin) {
        toast.error(`Validation error: Start time (${form.startTime}) must be strictly earlier than end time (${form.endTime}).`);
        return;
      }
    }

    // 1. Strict validation of every single field
    const validation = validateEventInput({
      title: form.title,
      date: form.date,
      startTime: form.startTime,
      endTime: form.endTime,
      isAllDay,
      location: form.location,
      link: form.link,
      description: form.description,
      category: selectedCategory,
    });

    if (!validation.isValid) {
      setErrorAlerts(validation.errors);
      toast.error(`Validation requise : ${validation.errors.length} champ(s) incomplet(s) ou invalide(s).`);
      setTimeout(() => setErrorAlerts([]), 7000);
      return;
    }

    setErrorAlerts([]);
    setLoading(true);

    try {
      const payload = {
        title: form.title.trim(),
        description: form.description.trim(),
        date: form.date.trim(),
        startTime: isAllDay ? null : (form.startTime ? form.startTime.trim() : null),
        endTime: isAllDay ? null : (form.endTime ? form.endTime.trim() : null),
        location: form.location.trim(),
        link: form.link.trim() || null,
        category: selectedCategory,
        isAllDay,
        isPrivate,
        reminder,
        imageUrl: imageUrl.trim() || null,
      };

      if (openEdit === "new") {
        await api("/api/events", "POST", payload);
        toast.success("Event saved successfully to the database!");
      } else if (openEdit) {
        await api(`/api/events/${openEdit.id}`, "PUT", payload);
        toast.success("Event updated successfully!");
      }
      refresh("events");
      setOpenEdit(null);
    } catch (err: any) {
      const errList = err?.details || [err?.message || "Failed to save event to database."];
      setErrorAlerts(errList);
      toast.error("Server error during validation");
      setTimeout(() => setErrorAlerts([]), 7000);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!openEdit || openEdit === "new") return;
    setLoading(true);
    try {
      await api(`/api/events/${openEdit.id}`, "DELETE");
      toast.success("Event deleted");
      refresh("events");
      setOpenEdit(null);
      setIsDeleting(false);
    } catch (e) {
      toast.error("Failed to delete event");
    } finally {
      setLoading(false);
    }
  };

  const formatTimeStr = (hourVal: number) => {
    const h = Math.floor(hourVal);
    const m = hourVal % 1 === 0.5 ? "30" : "00";
    return `${h.toString().padStart(2, "0")}:${m}`;
  };

  const handleHourBadgeClick = (hour: number) => {
    const targetDay = currentDate;
    const endH = Math.min(hour + 1, 24);
    if (!selectedRange || !sameDay(selectedRange.day, targetDay)) {
      setSelectedRange({ day: targetDay, startHour: hour, endHour: endH });
    } else {
      if (hour >= selectedRange.startHour) {
        setSelectedRange({ day: targetDay, startHour: selectedRange.startHour, endHour: endH });
      } else {
        setSelectedRange({ day: targetDay, startHour: hour, endHour: selectedRange.endHour });
      }
    }
  };

  const handleSlotClick = (day: Date, h: number) => {
    if (!selectedRange || !sameDay(selectedRange.day, day)) {
      setSelectedRange({ day, startHour: h, endHour: h + 1 });
      return;
    }
    if (h >= selectedRange.startHour) {
      setSelectedRange({ day, startHour: selectedRange.startHour, endHour: h + 1 });
    } else {
      setSelectedRange({ day, startHour: h, endHour: selectedRange.endHour });
    }
  };

  // Dragging interaction
  const handleMouseDown = (e: React.MouseEvent, day: Date) => {
    if (e.button !== 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const y = e.clientY - rect.top;
    const hour = Math.min(Math.max(Math.floor(y / 80), 0), 23);
    setDragState({ day, startHour: hour, currentHour: hour + 1, isDragging: true });
    setSelectedRange({ day, startHour: hour, endHour: hour + 1 });
  };

  const handleMouseMove = (e: React.MouseEvent, day: Date) => {
    if (!dragState || !dragState.isDragging) return;
    if (!sameDay(dragState.day, day)) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const y = e.clientY - rect.top;
    const hour = Math.min(Math.max(Math.ceil(y / 80), dragState.startHour + 1), 24);
    setDragState(prev => (prev ? { ...prev, currentHour: hour } : null));
    setSelectedRange({ day, startHour: dragState.startHour, endHour: hour });
  };

  const handleMouseUp = () => {
    if (dragState) {
      setDragState(prev => (prev ? { ...prev, isDragging: false } : null));
    }
  };
  
  const confirmRange = (range: { day: Date; startHour: number; endHour: number }) => {
    const startHourStr = formatTimeStr(range.startHour);
    const endHourStr = formatTimeStr(range.endHour);
    setForm(p => ({
       ...p, 
       date: toISODate(range.day),
       startTime: startHourStr,
       endTime: endHourStr
    }));
    setOpenEdit("new");
    setSelectedRange(null);
    setDragState(null);
  };

  useEffect(() => {
    const onGlobalMouseUp = () => {
      handleMouseUp();
    };
    window.addEventListener('mouseup', onGlobalMouseUp);
    return () => window.removeEventListener('mouseup', onGlobalMouseUp);
  }, []);

  return (
    <div className={s.container}>
      {/* SIDEBAR */}
      <div className={cx(s.sidebar, !showSidebar && s.sidebarHiddenMobile)} data-gsap="agenda-sidebar">
        
        <div className={s.miniCal}>
          <div className={s.miniCalHeader}>
            <div className={s.miniCalTitle}>{monthName} {year}</div>
            <div className={s.miniCalNav}>
              <button className={s.miniCalNavBtn} onClick={prevWeek} title="Previous week"><ChevronLeft size={16} /></button>
              <button className={s.miniCalNavBtn} onClick={nextWeek} title="Next week"><ChevronRight size={16} /></button>
            </div>
          </div>
          <div className={s.miniCalGrid}>
            {["S","M","T","W","T","F","S"].map((d, i) => (
              <div key={i} className={s.miniCalDayName}>{d}</div>
            ))}
            {displayDays.length === 1 ? Array.from({length: 35}).map((_, i) => <div key={i} />) : displayDays.map((d, i) => (
              <div 
                key={i} 
                className={cx(s.miniCalDay, sameDay(d, currentDate) && s.active)}
                onClick={() => {
                  setCurrentDate(d);
                  setView("day");
                }}
              >
                {d.getDate()}
              </div>
            ))}
          </div>
        </div>

        <div className={s.promoCard} style={{ marginTop: 32 }}>
          <div className={s.promoTime}>Pro Feature</div>
          <div className={s.promoTitle}>Upgrade to premium</div>
          <div className={s.promoActions}>
            <button className={cx(s.promoBtn, s.primary)}>Upgrade</button>
            <button className={s.promoBtn}>Learn more</button>
          </div>
        </div>

        <div className={s.sectionTitle}>
          My Calendars <Plus size={16} style={{ cursor: "pointer" }} />
        </div>
        <div className={s.sectionList}>
          
          <label className={s.customCheckbox}>
            <span className={s.customCheckboxText}>Meetings</span>
            <div className={s.customCheckboxBar}><div className={cx(s.categoryFill, s.colorBlue)} style={{width: `${(meetingsCount / totalItems) * 100}%`}}></div></div>
            <input type="checkbox" className={s.customCheckboxInput} defaultChecked />
            <div className={s.customCheckboxBox}></div>
          </label>

          <label className={s.customCheckbox}>
            <span className={s.customCheckboxText}>Conferences</span>
            <div className={s.customCheckboxBar}><div className={cx(s.categoryFill, s.colorPurple)} style={{width: `${(confsCount / totalItems) * 100}%`}}></div></div>
            <input type="checkbox" className={s.customCheckboxInput} defaultChecked />
            <div className={s.customCheckboxBox}></div>
          </label>
          
          <label className={s.customCheckbox}>
            <span className={s.customCheckboxText}>Personal</span>
            <div className={s.customCheckboxBar}><div className={cx(s.categoryFill, s.colorGreen)} style={{width: `${(personalCount / totalItems) * 100}%`}}></div></div>
            <input type="checkbox" className={s.customCheckboxInput} defaultChecked />
            <div className={s.customCheckboxBox}></div>
          </label>
        </div>
      </div>

      {/* MAIN CONTENT */}
      <div className={s.main} onMouseUp={handleMouseUp}>
        <div className={s.header} data-gsap="agenda-nav">
          <div className={s.headerLeft}>
            <div className={s.monthTitle}>{monthName} {year}</div>
            <button className={s.todayBtn} onClick={today}>Today</button>
            <button
              type="button"
              className={s.sidebarToggleBtn}
              onClick={() => setShowSidebar(p => !p)}
              title="Side panel"
            >
              <SlidersHorizontal size={14} />
              <span>{showSidebar ? "Hide" : "Filters"}</span>
            </button>
          </div>
          
          <div className={s.viewToggle} data-gsap="view-switch">
            <button className={cx(s.viewBtn, view === "day" && s.active)} onClick={() => setView("day")}>Day</button>
            <button className={cx(s.viewBtn, view === "week" && s.active)} onClick={() => setView("week")}>Week</button>
            <button className={cx(s.viewBtn, view === "month" && s.active)} onClick={() => setView("month")}>Month</button>
          </div>

          <div className={s.navActions}>
            <button className={s.navBtn} onClick={prevWeek} title="Previous"><ChevronLeft size={16} /></button>
            <button className={s.navBtn} onClick={nextWeek} title="Next"><ChevronRight size={16} /></button>
            <button className={cx(s.todayBtn)} style={{ background: "#a855f7", color: "#fff", border: "none" }} onClick={() => {
              setForm(p => ({ ...p, date: toISODate(currentDate) }));
              setOpenEdit("new");
            }}>
              <Plus size={16} style={{ marginRight: 6 }} /> Add Event
            </button>
          </div>
        </div>

        {view === "month" ? (
          <div className={s.monthGridWrap} style={{ padding: "16px 32px", display: "flex", flexDirection: "column", flex: 1, minHeight: 0 }}>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", borderBottom: "1px solid #f0f0f0" }}>
              {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map(d => (
                <div key={d} style={{ padding: "8px", textAlign: "center", fontSize: "13px", color: "#8c8c9a" }}>{d}</div>
              ))}
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gridAutoRows: "1fr", flex: 1, borderLeft: "1px solid #f0f0f0", borderTop: "1px solid #f0f0f0" }}>
              {displayDays.map((d, i) => {
                const dayEvents = allMappedEvents.filter(e => e.date === toISODate(d));
                const isCurrentMonth = d.getMonth() === currentDate.getMonth();
                return (
                  <div 
                    key={i} 
                    style={{ 
                      borderRight: "1px solid #f0f0f0", 
                      borderBottom: "1px solid #f0f0f0",
                      padding: "8px",
                      opacity: isCurrentMonth ? 1 : 0.4,
                      cursor: "pointer",
                      display: "flex", flexDirection: "column", gap: "4px"
                    }}
                    onClick={() => {
                      setCurrentDate(d);
                      setView("day");
                    }}
                  >
                    <div style={{ textAlign: "right", fontSize: "13px", fontWeight: sameDay(d, new Date()) ? 700 : 400, color: sameDay(d, new Date()) ? "#a855f7" : "#333" }}>
                      {d.getDate()}
                    </div>
                    {dayEvents.slice(0, 3).map((evt, idx) => (
                      <div 
                        key={idx} 
                        style={{ fontSize: "11px", padding: "4px 8px", borderRadius: "4px", background: evt.color === "colorPurple" ? "#e9d5ff" : "#bfdbfe", color: evt.color === "colorPurple" ? "#7e22ce" : "#1d4ed8", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}
                        onClick={(e) => {
                          e.stopPropagation();
                          if(evt.type === "event") setOpenEdit(evt);
                          else toast.info("Go to Conferences tab to edit");
                        }}
                      >
                        {evt.title}
                      </div>
                    ))}
                    {dayEvents.length > 3 && (
                      <div style={{ fontSize: "11px", color: "#8c8c9a", textAlign: "center" }}>+{dayEvents.length - 3} more</div>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        ) : (
          <>
            <div className={s.weekHeader} style={view === "day" ? { gridTemplateColumns: "64px 1fr" } : undefined}>
              <div className={s.dayColHead} style={{ width: 64 }}></div>
              {displayDays.map((d, i) => (
                <div
                  key={i}
                  className={cx(s.dayColHead, sameDay(d, new Date()) && s.active)}
                  style={{ cursor: "pointer" }}
                  onClick={() => { setCurrentDate(d); setView("day"); }}
                  data-gsap="day-header"
                >
                  <div className={s.dayName}>{d.toLocaleString("en-US", { weekday: "short" })}</div>
                  <div className={s.dayNumber}>{d.getDate()}</div>
                </div>
              ))}
            </div>

            <div className={s.timeGridWrap} ref={timeGridWrapRef}>
              <div className={s.timeGridInner}>
                <div className={s.timeGrid} style={view === "day" ? { gridTemplateColumns: "64px 1fr" } : undefined}>
                  {/* Time labels strictly in Column 1 */}
                  {Array.from({ length: 25 }).map((_, hour) => (
                    <div
                      key={`label-${hour}`}
                      className={s.timeLabel}
                      style={{ gridRow: hour + 1, gridColumn: 1 }}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleHourBadgeClick(hour);
                      }}
                      title={`Select ${hour.toString().padStart(2, "0")}:00`}
                    >
                      {hour.toString().padStart(2, "0")}:00
                    </div>
                  ))}

                  {/* Horizontal grid lines across day columns (Columns 2 to end) */}
                  {Array.from({ length: 25 }).map((_, hour) => (
                    <div
                      key={`line-${hour}`}
                      className={s.gridLine}
                      style={{ gridRow: hour + 1, gridColumn: "2 / -1" }}
                    />
                  ))}
                  
                  {/* Background vertical dashed lines */}
                  {displayDays.map((_, i) => (
                    <div
                      key={`vline-${i}`}
                      style={{
                        gridColumn: i + 2,
                        gridRow: "1 / -1",
                        borderLeft: i > 0 ? "1px dashed #f0f0f0" : "none",
                        pointerEvents: "none",
                      }}
                    />
                  ))}
                </div>

                <div className={s.eventsLayer} style={view === "day" ? { gridTemplateColumns: "1fr" } : undefined}>
                  {displayDays.map((d, i) => {
                    const dayEvents = allMappedEvents.filter(e => e.date === toISODate(d));
                    return (
                      <div 
                        key={i} 
                        className={s.eventCol}
                        style={{ pointerEvents: 'auto' }}
                        onMouseDown={(e) => handleMouseDown(e, d)}
                        onMouseMove={(e) => handleMouseMove(e, d)}
                      >
                        {/* Interactive clickable hour slots */}
                        {Array.from({ length: 24 }).map((_, h) => (
                          <div
                            key={`slot-${h}`}
                            className={s.hourSlot}
                            style={{
                              position: 'absolute',
                              top: h * 80,
                              left: 0,
                              right: 0,
                              height: 80,
                            }}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleSlotClick(d, h);
                            }}
                          />
                        ))}

                        {/* Selection visual with Valider button */}
                        {selectedRange && sameDay(selectedRange.day, d) && (
                          <div 
                            className={s.selectionHighlight}
                            style={{
                              position: 'absolute',
                              left: 6,
                              right: 6,
                              top: selectedRange.startHour * 80,
                              height: Math.max((selectedRange.endHour - selectedRange.startHour) * 80, 48),
                            }}
                            onMouseDown={(e) => e.stopPropagation()}
                          >
                            <div className={s.selectionMeta}>
                              {formatTimeStr(selectedRange.startHour)} – {formatTimeStr(selectedRange.endHour)}
                            </div>
                            <div className={s.selectionActions}>
                              <button 
                                type="button"
                                className={s.selectionConfirmBtn}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  confirmRange(selectedRange);
                                }}
                              >
                                <Check size={14} /> Valider
                              </button>
                              <button
                                type="button"
                                className={s.selectionCancelBtn}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setSelectedRange(null);
                                  setDragState(null);
                                }}
                                title="Cancel"
                              >
                                ×
                              </button>
                            </div>
                          </div>
                        )}

                        {/* Events on this day */}
                        {dayEvents.map((evt, idx) => {
                          const startH = evt.startTime ? parseFloat(evt.startTime.split(":")[0]) + parseFloat(evt.startTime.split(":")[1])/60 : 10;
                          const endH = evt.endTime ? parseFloat(evt.endTime.split(":")[0]) + parseFloat(evt.endTime.split(":")[1])/60 : startH + 1;
                          const top = startH * 80;
                          const height = Math.max((endH - startH) * 80, 40);
                          
                          return (
                            <div 
                              key={evt.id} 
                              className={cx(s.eventCard, s[evt.color || "colorBlue"])} 
                              style={{ top, height, zIndex: 10 + idx }}
                              onMouseDown={(e) => e.stopPropagation()}
                              onClick={(e) => {
                                e.stopPropagation();
                                if(evt.type === "event") setOpenEdit(evt);
                                else toast.info("Go to Conferences tab to edit");
                              }}
                              data-gsap="event-card"
                            >
                              <div className={s.eventTitle}>{evt.title}</div>
                              <div className={s.eventTime}>{evt.startTime || "All Day"} {evt.endTime ? `- ${evt.endTime}` : ""}</div>
                            </div>
                          );
                        })}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </>
        )}
      </div>

      <Drawer
        open={!!openEdit}
        onClose={() => setOpenEdit(null)}
        title={openEdit === "new" ? "New Event" : "Edit Event"}
        onSubmit={handleSubmit}
        footer={
          <>
            {openEdit !== "new" && (
              <button
                type="button"
                style={{ marginRight: "auto", background: "none", color: "red", border: "none", cursor: "pointer", display: "flex", alignItems: "center", gap: 6 }}
                onClick={() => setIsDeleting(true)}
              >
                <Trash2 size={16} /> Delete
              </button>
            )}
            <button
              type="button"
              style={{ background: "#f0f0f0", color: "#333", border: "none", padding: "8px 16px", borderRadius: 8, cursor: "pointer" }}
              onClick={() => setOpenEdit(null)}
            >
              Cancel
            </button>
            <button
              type="submit"
              style={{
                background: (loading || isTimeInvalid || (!isAllDay && (!form.startTime || !form.endTime))) ? "#94a3b8" : "#111",
                color: "#fff",
                border: "none",
                padding: "8px 16px",
                borderRadius: 8,
                cursor: (loading || isTimeInvalid || (!isAllDay && (!form.startTime || !form.endTime))) ? "not-allowed" : "pointer",
                display: "flex",
                alignItems: "center",
                gap: 6,
                transition: "all 0.2s ease",
              }}
              disabled={loading || isTimeInvalid || (!isAllDay && (!form.startTime || !form.endTime))}
              title={isTimeInvalid ? "Start time must be strictly earlier than end time" : undefined}
            >
              {loading ? <Loader2 size={16} className="spin" /> : <Save size={16} />}
              {openEdit === "new" ? "Create" : "Update"}
            </button>
          </>
        }
      >
        <div style={{ display: "flex", flexDirection: "column", gap: 28, paddingTop: 10 }}>
          <FloatingInput
            label="Title"
            icon={CalendarDays}
            value={form.title}
            onChange={(e) => set("title", e.target.value)}
            required
            isValid={form.title.trim().length > 0}
          />
          
          <CustomDatePicker
            label="Date"
            value={form.date}
            onChange={(d) => set("date", d)}
            required
          />
          
          {!isAllDay ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20 }}>
                <CustomTimePicker
                  label="Start Time"
                  value={form.startTime}
                  onChange={handleStartTimeChange}
                  isInvalid={isTimeInvalid}
                  isValid={!isTimeInvalid && !!form.startTime}
                  required
                />
                <CustomTimePicker
                  label="End Time"
                  value={form.endTime}
                  onChange={handleEndTimeChange}
                  minTime={form.startTime || undefined}
                  align="right"
                  isInvalid={isTimeInvalid}
                  isValid={!isTimeInvalid && !!form.endTime}
                  required
                />
              </div>

              {isTimeInvalid && (
                <div
                  style={{
                    padding: "10px 14px",
                    borderRadius: 8,
                    background: "#fef2f2",
                    border: "1.5px solid #fecaca",
                    color: "#b91c1c",
                    fontSize: 12.5,
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                  }}
                >
                  <AlertCircle size={16} style={{ flexShrink: 0 }} />
                  <span>
                    <strong>Timeline Error:</strong> Start time ({form.startTime}) must be strictly earlier than end time ({form.endTime}).
                  </span>
                </div>
              )}
            </div>
          ) : (
            <div style={{ padding: "12px 14px", borderRadius: 0, background: "#faf5ff", border: "1.5px dashed #d8b4fe", fontSize: 12.5, color: "#7e22ce", display: "flex", alignItems: "center", gap: 8 }}>
              <Clock size={16} />
              <span>Event scheduled for the entire day (no specific time slot).</span>
            </div>
          )}
          
          <CustomLocationInput
            label="Location (Office, Room, City…)"
            value={form.location}
            onChange={(loc) => set("location", loc)}
          />
          
          <FloatingInput
            label="Link (Video/Meeting)"
            icon={Video}
            type="url"
            value={form.link}
            onChange={(e) => set("link", e.target.value)}
            isValid={form.link.startsWith("http://") || form.link.startsWith("https://")}
            isInvalid={form.link.length > 0 && !form.link.startsWith("http://") && !form.link.startsWith("https://")}
          />
          
          <FloatingTextArea
            label="Description"
            value={form.description}
            onChange={(e) => set("description", e.target.value)}
            rows={4}
            required
            isValid={form.description.trim().length >= 5}
            isInvalid={form.description.length > 0 && form.description.trim().length < 5}
          />

          {/* SECTION: CATEGORIES & TAGS */}
          <div className={fp.sectionBlock}>
            <span className={fp.sectionLabel}>
              <Tag size={13} /> Category &amp; Color
            </span>
            <div className={fp.tagList}>
              {[
                { id: "meeting", label: "Meeting", colorClass: fp.tagPillBlue },
                { id: "conference", label: "Conference", colorClass: fp.tagPillPurple },
                { id: "personal", label: "Personal", colorClass: fp.tagPillGreen },
                { id: "work", label: "Work", colorClass: fp.tagPillYellow },
                { id: "vip", label: "VIP / Urgent", colorClass: fp.tagPillRed },
              ].map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  className={cx(
                    fp.tagPill,
                    cat.colorClass,
                    selectedCategory === cat.id && fp.active
                  )}
                  onClick={() => setSelectedCategory(cat.id)}
                >
                  <span
                    style={{
                      width: 8,
                      height: 8,
                      borderRadius: "50%",
                      background: "currentColor",
                    }}
                  />
                  {cat.label}
                </button>
              ))}
            </div>
          </div>

          {/* SECTION: VISUAL COVER / IMAGE */}
          <div className={fp.sectionBlock}>
            <span className={fp.sectionLabel}>
              <ImageIcon size={13} /> Visual &amp; Cover Image (Optional)
            </span>
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {/* Preset cover shortcuts */}
              <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 6 }}>
                {[
                  { label: "Conference", url: "/images/meeting/pexels-bertellifotografia-18999470.webp" },
                  { label: "Seminar", url: "/images/pics/pexels-pavel-danilyuk-8761645.webp" },
                  { label: "Meeting", url: "/images/meeting/pexels-edmond-dantes-8070723.webp" },
                  { label: "Workshop", url: "/images/pics/pexels-kampus-8463151.webp" },
                  { label: "Symposium", url: "/images/meeting/pexels-mizunokozuki-12903168.webp" },
                ].map((item, idx) => (
                  <button
                    key={idx}
                    type="button"
                    style={{
                      height: 52,
                      borderRadius: 0,
                      backgroundImage: `url(${item.url})`,
                      backgroundSize: "cover",
                      backgroundPosition: "center",
                      border: imageUrl === item.url ? "2px solid #a855f7" : "1.5px solid rgba(148, 163, 184, 0.3)",
                      cursor: "pointer",
                      position: "relative",
                      overflow: "hidden",
                    }}
                    onClick={() => setImageUrl(item.url)}
                    title={item.label}
                  >
                    <span
                      style={{
                        position: "absolute",
                        bottom: 0,
                        left: 0,
                        right: 0,
                        background: "rgba(0,0,0,0.65)",
                        color: "#fff",
                        fontSize: 9,
                        fontWeight: 600,
                        padding: "2px 0",
                        textAlign: "center",
                      }}
                    >
                      {item.label}
                    </span>
                  </button>
                ))}
              </div>

              {/* Upload button or custom URL */}
              <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                <FloatingInput
                  label="Custom Image URL"
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                />
                <label
                  style={{
                    height: 50,
                    padding: "0 16px",
                    borderRadius: 0,
                    background: "#f8fafc",
                    border: "1.5px solid #e2e8f0",
                    display: "flex",
                    alignItems: "center",
                    gap: 6,
                    fontSize: 12,
                    fontWeight: 600,
                    cursor: "pointer",
                    whiteSpace: "nowrap",
                    color: "#334155",
                    flexShrink: 0,
                  }}
                  title="Upload photo from your device"
                >
                  <Upload size={14} />
                  <span>{uploadingImage ? "Uploading..." : "Upload"}</span>
                  <input
                    type="file"
                    accept="image/*"
                    style={{ display: "none" }}
                    disabled={uploadingImage}
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      setUploadingImage(true);
                      try {
                        const url = await upload(file);
                        setImageUrl(url);
                        toast.success("Image uploaded successfully!");
                      } catch (err: any) {
                        toast.error(err?.message || "Failed to upload image");
                      } finally {
                        setUploadingImage(false);
                      }
                    }}
                  />
                </label>
              </div>

              {imageUrl && (
                <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "6px 10px", background: "rgba(168, 85, 247, 0.08)", border: "1px dashed #d8b4fe" }}>
                  <img
                    src={imageUrl}
                    alt="Visual preview"
                    style={{ width: 44, height: 32, objectFit: "cover", borderRadius: 0, border: "1px solid #cbd5e1" }}
                  />
                  <span style={{ fontSize: 11.5, color: "#6b21a8", fontWeight: 600 }}>Active event visual</span>
                  <button
                    type="button"
                    style={{ marginLeft: "auto", background: "none", border: "none", color: "#ef4444", fontSize: 11.5, fontWeight: 600, cursor: "pointer" }}
                    onClick={() => setImageUrl("")}
                  >
                    Clear
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* SECTION: TOGGLES (ALL-DAY & PRIVACY) */}
          <div className={fp.sectionBlock}>
            <span className={fp.sectionLabel}>
              <Settings size={13} /> Preferences &amp; Visibility
            </span>
            <div className={fp.togglesGrid}>
              <div
                className={cx(fp.toggleCard, isAllDay && fp.checked)}
                onClick={() => setIsAllDay(!isAllDay)}
              >
                <div className={fp.customCheck}>
                  {isAllDay && <Check size={12} strokeWidth={3} />}
                </div>
                <div className={fp.toggleText}>
                  <span className={fp.toggleTitle}>All Day</span>
                  <span className={fp.toggleSubtitle}>No specific time slot</span>
                </div>
              </div>

              <div
                className={cx(fp.toggleCard, isPrivate && fp.checked)}
                onClick={() => setIsPrivate(!isPrivate)}
              >
                <div className={fp.customCheck}>
                  {isPrivate && <Check size={12} strokeWidth={3} />}
                </div>
                <div className={fp.toggleText}>
                  <span className={fp.toggleTitle}>Private Event</span>
                  <span className={fp.toggleSubtitle}>Visible only to administrators</span>
                </div>
              </div>
            </div>
          </div>

          {/* SECTION: REMINDERS / NOTIFICATIONS */}
          <div className={fp.sectionBlock}>
            <span className={fp.sectionLabel}>
              <Bell size={13} /> Notification &amp; Reminder
            </span>
            <div className={fp.remindersList}>
              {[
                { id: "none", label: "No reminder" },
                { id: "10m", label: "10 min before" },
                { id: "30m", label: "30 min before" },
                { id: "1h", label: "1 hour before" },
                { id: "1d", label: "1 day before" },
              ].map((r) => (
                <button
                  key={r.id}
                  type="button"
                  className={cx(fp.reminderChip, reminder === r.id && fp.active)}
                  onClick={() => setReminder(r.id)}
                >
                  {r.label}
                </button>
              ))}
            </div>
          </div>

          {/* SECTION: EVENT SUMMARY RECAP */}
          <div className={fp.summaryCard}>
            {imageUrl ? (
              <img
                src={imageUrl}
                alt="Thumbnail"
                style={{ width: 36, height: 36, objectFit: "cover", borderRadius: 4, flexShrink: 0, border: "1px solid #cbd5e1" }}
              />
            ) : (
              <Calendar size={22} style={{ color: "#a855f7", flexShrink: 0 }} />
            )}
            <div>
              <div style={{ fontWeight: 600, color: "#1e293b", marginBottom: 2 }}>
                {form.title ? form.title : "New Event"}
              </div>
              <div style={{ fontSize: 11.5, color: "#64748b" }}>
                {form.date ? fmtDate(form.date) : "Unset date"}
                {isAllDay
                  ? " · All day"
                  : form.startTime
                  ? ` · ${form.startTime}${form.endTime ? ` – ${form.endTime}` : ""}`
                  : ""}
                {form.location ? ` · ${form.location}` : ""}
              </div>
            </div>
          </div>
        </div>
      </Drawer>
      
      <ConfirmDialog
        open={isDeleting}
        onClose={() => setIsDeleting(false)}
        onConfirm={handleDelete}
        title="Delete Event?"
        text="Are you sure you want to delete this event? This action cannot be undone."
        confirmLabel="Delete"
      />

      {/* FLOATING ERROR ALERT BADGES (BOTTOM-RIGHT CORNER) */}
      {errorAlerts.length > 0 && (
        <div className={s.errorBadgeContainer}>
          <div className={s.errorBadgeCard}>
            <div className={s.errorBadgeHeader}>
              <div className={s.errorBadgeTitleRow}>
                <span className={s.errorBadgeIcon}>
                  <AlertOctagon size={18} />
                </span>
                <span className={s.errorBadgeTitle}>
                  Validation Errors ({errorAlerts.length})
                </span>
              </div>
              <button
                type="button"
                className={s.errorBadgeClose}
                onClick={() => setErrorAlerts([])}
                title="Close"
              >
                ×
              </button>
            </div>
            <ul className={s.errorBadgeList}>
              {errorAlerts.map((err, idx) => (
                <li key={idx} className={s.errorBadgeItem}>
                  <span className={s.errorBadgeBullet}>•</span>
                  <span>{err}</span>
                </li>
              ))}
            </ul>
            <div className={s.errorBadgeFooter}>
              All required fields must be valid before saving to database.
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
