"use client";

import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import type { TabId } from "./dashboard-context";

// Safely register GSAP plugins on the client
if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger);
}

export type NavDirection = "forward" | "backward";

/* ------------------------------------------------------------------ */
/* 1. NUMBER COUNTER ANIMATION                                         */
/* ------------------------------------------------------------------ */
export function animateCounter(
  element: HTMLElement | null,
  targetValue: number,
  duration = 1.2,
  prefix = "",
  suffix = ""
) {
  if (!element) return;
  const obj = { val: 0 };
  gsap.to(obj, {
    val: targetValue,
    duration,
    ease: "power2.out",
    onUpdate: () => {
      const rounded = Math.round(obj.val);
      element.textContent = `${prefix}${rounded.toLocaleString()}${suffix}`;
    },
  });
}

/* ------------------------------------------------------------------ */
/* 2. CARD 3D MAGNETIC TILT HOVER                                     */
/* ------------------------------------------------------------------ */
export function attachMagneticCardTilt(card: HTMLElement) {
  let bounds: DOMRect;

  const onMouseEnter = () => {
    bounds = card.getBoundingClientRect();
    gsap.to(card, {
      scale: 1.015,
      duration: 0.3,
      ease: "power2.out",
      boxShadow: "0 18px 36px -12px rgba(16, 24, 40, 0.16)",
    });
  };

  const onMouseMove = (e: MouseEvent) => {
    if (!bounds) bounds = card.getBoundingClientRect();
    const mouseX = e.clientX - bounds.left;
    const mouseY = e.clientY - bounds.top;
    const xPct = (mouseX / bounds.width - 0.5) * 2; // -1 to 1
    const yPct = (mouseY / bounds.height - 0.5) * 2;

    gsap.to(card, {
      rotateY: xPct * 4,
      rotateX: -yPct * 4,
      transformPerspective: 1000,
      duration: 0.25,
      ease: "power1.out",
    });
  };

  const onMouseLeave = () => {
    gsap.to(card, {
      scale: 1,
      rotateX: 0,
      rotateY: 0,
      boxShadow: "0 1px 2px rgba(16, 24, 40, 0.04)",
      duration: 0.5,
      ease: "power2.out",
    });
  };

  card.addEventListener("mouseenter", onMouseEnter);
  card.addEventListener("mousemove", onMouseMove);
  card.addEventListener("mouseleave", onMouseLeave);

  return () => {
    card.removeEventListener("mouseenter", onMouseEnter);
    card.removeEventListener("mousemove", onMouseMove);
    card.removeEventListener("mouseleave", onMouseLeave);
  };
}

/* ------------------------------------------------------------------ */
/* 3. SIGNATURE ENTRANCES PER MENU (EACH UNIQUE)                       */
/* ------------------------------------------------------------------ */

/**
 * Menu A: OVERVIEW — "Executive Telemetry & Stat Flip"
 * Elements drop with 3D perspective flip, numbers count up, bars sprout up, gauge fills.
 */
function animateOverviewEntrance(container: HTMLElement, direction: NavDirection) {
  const tl = gsap.timeline({ defaults: { ease: "power3.out" } });
  const xOffset = direction === "backward" ? -40 : 40;

  // 1. Page Header & Action Buttons
  const header = container.querySelector("[data-gsap='page-head']");
  if (header) {
    tl.fromTo(
      header,
      { opacity: 0, y: -25, filter: "blur(6px)" },
      { opacity: 1, y: 0, filter: "blur(0px)", duration: 0.6 },
      0
    );
  }

  // 2. 4 Stat KPI Cards (3D Flip & Lift with Counter Ticker)
  const statCards = container.querySelectorAll("[data-gsap='stat-card']");
  if (statCards.length) {
    tl.fromTo(
      statCards,
      {
        opacity: 0,
        y: 45,
        rotateX: 25,
        transformPerspective: 1000,
        scale: 0.94,
      },
      {
        opacity: 1,
        y: 0,
        rotateX: 0,
        scale: 1,
        duration: 0.7,
        stagger: 0.08,
        ease: "back.out(1.4)",
      },
      0.15
    );

    // Number tickers
    statCards.forEach((card) => {
      const numEl = card.querySelector<HTMLElement>("[data-counter-val]");
      if (numEl) {
        const val = parseInt(numEl.getAttribute("data-counter-val") || "0", 10);
        animateCounter(numEl, val, 1.2);
      }
    });
  }

  // 3. Activity Chart Card & Bars Growing
  const chartCard = container.querySelector("[data-gsap='chart-card']");
  if (chartCard) {
    tl.fromTo(
      chartCard,
      { opacity: 0, x: xOffset, scale: 0.96 },
      { opacity: 1, x: 0, scale: 1, duration: 0.65 },
      0.3
    );

    const bars = chartCard.querySelectorAll("[data-chart-bar]");
    if (bars.length) {
      tl.fromTo(
        bars,
        { scaleY: 0, transformOrigin: "bottom" },
        { scaleY: 1, duration: 0.6, stagger: 0.04, ease: "back.out(1.5)" },
        0.5
      );
    }
  }

  // 4. Progress Gauge Card & Circular stroke-dashoffset animation
  const gaugeCard = container.querySelector("[data-gsap='gauge-card']");
  if (gaugeCard) {
    tl.fromTo(
      gaugeCard,
      { opacity: 0, x: -xOffset, scale: 0.96 },
      { opacity: 1, x: 0, scale: 1, duration: 0.65 },
      0.35
    );

    const gaugeSegments = gaugeCard.querySelectorAll<SVGPathElement>("[data-gauge-segment]");
    if (gaugeSegments.length) {
      gaugeSegments.forEach((seg, i) => {
        const targetLen = parseFloat(seg.getAttribute("data-gauge-len") || "0");
        tl.fromTo(
          seg,
          { strokeDasharray: "0 100" },
          { strokeDasharray: `${targetLen} 100`, duration: 1.1, ease: "power2.out" },
          0.45 + i * 0.12
        );
      });
    }
  }

  // 5. Next Event Spotlight & Publications feed
  const feedItems = container.querySelectorAll("[data-gsap='feed-item']");
  if (feedItems.length) {
    tl.fromTo(
      feedItems,
      { opacity: 0, y: 30, scale: 0.97 },
      { opacity: 1, y: 0, scale: 1, duration: 0.5, stagger: 0.07 },
      0.4
    );
  }

  return tl;
}

/**
 * Menu B: CONFERENCES — "Gallery Showcase & Elastic Mosaic"
 * Images zoom reveal, cards enter with alternate playful tilt, chips pop horizontally.
 */
function animateConferencesEntrance(container: HTMLElement, direction: NavDirection) {
  const tl = gsap.timeline({ defaults: { ease: "power3.out" } });

  // 1. Page Header with soft luminous blur reveal
  const head = container.querySelector("[data-gsap='page-head']");
  if (head) {
    tl.fromTo(
      head,
      { opacity: 0, y: -20, filter: "blur(10px)" },
      { opacity: 1, y: 0, filter: "blur(0px)", duration: 0.6 },
      0
    );
  }

  // 2. Filter chips & Search bar
  const chips = container.querySelectorAll("[data-gsap='chip']");
  if (chips.length) {
    tl.fromTo(
      chips,
      { opacity: 0, scale: 0.75, y: -10 },
      { opacity: 1, scale: 1, y: 0, duration: 0.45, stagger: 0.04, ease: "back.out(2)" },
      0.15
    );
  }

  const search = container.querySelector("[data-gsap='toolbar-search']");
  if (search) {
    tl.fromTo(
      search,
      { opacity: 0, x: 25 },
      { opacity: 1, x: 0, duration: 0.5 },
      0.2
    );
  }

  // 3. Conference Cards Grid with Staggered Alternating Tilt and Image Zoom-Out
  const cards = container.querySelectorAll("[data-gsap='conf-card']");
  if (cards.length) {
    cards.forEach((card, index) => {
      const tilt = index % 2 === 0 ? -2 : 2;
      tl.fromTo(
        card,
        {
          opacity: 0,
          y: 50,
          rotate: tilt,
          scale: 0.93,
        },
        {
          opacity: 1,
          y: 0,
          rotate: 0,
          scale: 1,
          duration: 0.65,
          ease: "power2.out",
        },
        0.2 + index * 0.06
      );

      // Photo inside card: zoom-out reveal
      const img = card.querySelector("img");
      if (img) {
        tl.fromTo(
          img,
          { scale: 1.18, filter: "brightness(0.9)" },
          { scale: 1, filter: "brightness(1)", duration: 0.8, ease: "power2.out" },
          0.2 + index * 0.06
        );
      }

      // Star badge pop
      const star = card.querySelector("[data-gsap='conf-star']");
      if (star) {
        tl.fromTo(
          star,
          { scale: 0, rotate: -45 },
          { scale: 1, rotate: 0, duration: 0.5, ease: "back.out(2.5)" },
          0.35 + index * 0.06
        );
      }
    });
  }

  return tl;
}

/**
 * Menu C: PUBLICATIONS — "Editorial Ledger & Ribbon Cascade"
 * Precise horizontal sweep, table header slide, cascading rows ribbon.
 */
function animatePublicationsEntrance(container: HTMLElement, direction: NavDirection) {
  const tl = gsap.timeline({ defaults: { ease: "power3.out" } });
  const xOffset = direction === "backward" ? -45 : 45;

  // 1. Header
  const head = container.querySelector("[data-gsap='page-head']");
  if (head) {
    tl.fromTo(
      head,
      { opacity: 0, x: -35 },
      { opacity: 1, x: 0, duration: 0.55 },
      0
    );
  }

  // 2. Toolbar & Chips
  const toolbar = container.querySelector("[data-gsap='toolbar']");
  if (toolbar) {
    tl.fromTo(
      toolbar,
      { opacity: 0, y: 15 },
      { opacity: 1, y: 0, duration: 0.45 },
      0.1
    );
  }

  // 3. Table Card
  const tableCard = container.querySelector("[data-gsap='table-card']");
  if (tableCard) {
    tl.fromTo(
      tableCard,
      { opacity: 0, y: 25, scale: 0.98 },
      { opacity: 1, y: 0, scale: 1, duration: 0.55 },
      0.2
    );

    // Table Header
    const ths = tableCard.querySelectorAll("thead th");
    if (ths.length) {
      tl.fromTo(
        ths,
        { opacity: 0, y: -12 },
        { opacity: 1, y: 0, duration: 0.4, stagger: 0.03 },
        0.25
      );
    }

    // Table Rows: Horizontal Ribbon Stagger!
    const rows = tableCard.querySelectorAll("tbody tr");
    if (rows.length) {
      tl.fromTo(
        rows,
        {
          opacity: 0,
          x: xOffset,
          backgroundColor: "rgba(59, 130, 246, 0.06)",
        },
        {
          opacity: 1,
          x: 0,
          backgroundColor: "transparent",
          duration: 0.5,
          stagger: 0.04,
          ease: "power2.out",
        },
        0.3
      );

      // Status pill pop
      const pills = tableCard.querySelectorAll("[data-gsap='status-pill']");
      if (pills.length) {
        tl.fromTo(
          pills,
          { scale: 0.7, opacity: 0 },
          { scale: 1, opacity: 1, duration: 0.4, stagger: 0.04, ease: "back.out(2)" },
          0.4
        );
      }
    }
  }

  return tl;
}

/**
 * Menu D: AGENDA — "Chrono-Matrix & Piano Key Drop"
 * Days header drop like piano keys, event chips pop with elasticity, view mode expands.
 */
function animateAgendaEntrance(container: HTMLElement, direction: NavDirection) {
  const tl = gsap.timeline({ defaults: { ease: "power3.out" } });

  // 1. Agenda Navigation bar & Month controls
  const navBar = container.querySelector("[data-gsap='agenda-nav']");
  if (navBar) {
    tl.fromTo(
      navBar,
      { opacity: 0, y: -25, scale: 0.97 },
      { opacity: 1, y: 0, scale: 1, duration: 0.55 },
      0
    );
  }

  // 2. View switch buttons
  const viewSwitch = container.querySelector("[data-gsap='view-switch']");
  if (viewSwitch) {
    tl.fromTo(
      viewSwitch,
      { opacity: 0, scaleX: 0.8 },
      { opacity: 1, scaleX: 1, duration: 0.5, ease: "back.out(1.5)" },
      0.15
    );
  }

  // 3. Calendar Days Header: Piano Key drop down!
  const dayHeaders = container.querySelectorAll("[data-gsap='day-header']");
  if (dayHeaders.length) {
    tl.fromTo(
      dayHeaders,
      { opacity: 0, y: -30, rotateX: 30 },
      { opacity: 1, y: 0, rotateX: 0, duration: 0.5, stagger: 0.035, ease: "back.out(1.6)" },
      0.2
    );
  }

  // 4. Time grid & Event Cards
  const eventCards = container.querySelectorAll("[data-gsap='event-card']");
  if (eventCards.length) {
    tl.fromTo(
      eventCards,
      { opacity: 0, scale: 0.65, y: 15 },
      { opacity: 1, scale: 1, y: 0, duration: 0.55, stagger: 0.045, ease: "back.out(1.8)" },
      0.3
    );
  }

  // 5. Mini calendar / Upcoming sidebar
  const sidebar = container.querySelector("[data-gsap='agenda-sidebar']");
  if (sidebar) {
    tl.fromTo(
      sidebar,
      { opacity: 0, x: 35 },
      { opacity: 1, x: 0, duration: 0.6 },
      0.25
    );
  }

  return tl;
}

/**
 * Menu E: MESSAGES — "VIP Dispatch & Radar Ripple"
 * Envelopes drop into inbox, unread radar dots pulse, detail drawer slides smoothly.
 */
function animateMessagesEntrance(container: HTMLElement, direction: NavDirection) {
  const tl = gsap.timeline({ defaults: { ease: "power3.out" } });

  // 1. Header & Counter
  const head = container.querySelector("[data-gsap='page-head']");
  if (head) {
    tl.fromTo(
      head,
      { opacity: 0, y: -20 },
      { opacity: 1, y: 0, duration: 0.55 },
      0
    );
  }

  // 2. Chips
  const chips = container.querySelectorAll("[data-gsap='chip']");
  if (chips.length) {
    tl.fromTo(
      chips,
      { opacity: 0, x: -20 },
      { opacity: 1, x: 0, duration: 0.45, stagger: 0.04 },
      0.1
    );
  }

  // 3. Table Rows Envelope Arrival
  const rows = container.querySelectorAll("[data-gsap='message-row']");
  if (rows.length) {
    tl.fromTo(
      rows,
      { opacity: 0, y: 25, scale: 0.98 },
      { opacity: 1, y: 0, scale: 1, duration: 0.45, stagger: 0.035, ease: "power2.out" },
      0.2
    );

    // Unread radar dots pulse
    const unreadDots = container.querySelectorAll("[data-gsap='unread-pulse']");
    if (unreadDots.length) {
      gsap.to(unreadDots, {
        scale: 1.3,
        opacity: 0.7,
        repeat: -1,
        yoyo: true,
        duration: 0.8,
        ease: "sine.inOut",
      });
    }
  }

  return tl;
}

/**
 * Menu F: ANALYTICS — "High-Frequency Telemetry & Wave Equalizer"
 * Diagonal flight entry, number counters ticker, equalizers sprout up, progress bars fill.
 */
function animateAnalyticsEntrance(container: HTMLElement, direction: NavDirection) {
  const tl = gsap.timeline({ defaults: { ease: "power3.out" } });

  // 1. Header
  const head = container.querySelector("[data-gsap='page-head']");
  if (head) {
    tl.fromTo(
      head,
      { opacity: 0, y: -25 },
      { opacity: 1, y: 0, duration: 0.5 },
      0
    );
  }

  // 2. 4 Telemetry Scorecards with Diagonal Flight
  const kpis = container.querySelectorAll("[data-gsap='kpi-card']");
  if (kpis.length) {
    tl.fromTo(
      kpis,
      { opacity: 0, x: -30, y: 30, scale: 0.92 },
      { opacity: 1, x: 0, y: 0, scale: 1, duration: 0.65, stagger: 0.07, ease: "back.out(1.4)" },
      0.15
    );

    // Counters
    kpis.forEach((card) => {
      const numEl = card.querySelector<HTMLElement>("[data-counter-val]");
      if (numEl) {
        const val = parseInt(numEl.getAttribute("data-counter-val") || "0", 10);
        animateCounter(numEl, val, 1.4);
      }
    });
  }

  // 3. 12-Month Equalizer Chart Bars
  const bars = container.querySelectorAll("[data-gsap='analytics-bar']");
  if (bars.length) {
    tl.fromTo(
      bars,
      { scaleY: 0, transformOrigin: "bottom" },
      { scaleY: 1, duration: 0.7, stagger: { each: 0.035, from: "start" }, ease: "back.out(1.5)" },
      0.35
    );
  }

  // 4. Progress Bars Fill-Up
  const progressBars = container.querySelectorAll<HTMLElement>("[data-gsap='progress-fill']");
  if (progressBars.length) {
    progressBars.forEach((pBar) => {
      const targetPct = pBar.getAttribute("data-target-pct") || "0%";
      tl.fromTo(
        pBar,
        { width: "0%" },
        { width: targetPct, duration: 1.1, ease: "power3.out" },
        0.45
      );
    });
  }

  // 5. Analytics summary cards
  const summaryCards = container.querySelectorAll("[data-gsap='summary-card']");
  if (summaryCards.length) {
    tl.fromTo(
      summaryCards,
      { opacity: 0, y: 35 },
      { opacity: 1, y: 0, duration: 0.6, stagger: 0.08 },
      0.4
    );
  }

  // 6. Gauge Breakdown (Publication Ratio)
  const gaugeCard = container.querySelector("[data-gsap='gauge-card']");
  if (gaugeCard) {
    const gaugeSegments = gaugeCard.querySelectorAll<SVGPathElement>("[data-gauge-segment]");
    if (gaugeSegments.length) {
      gaugeSegments.forEach((seg, i) => {
        const targetLen = parseFloat(seg.getAttribute("data-gauge-len") || "0");
        tl.fromTo(
          seg,
          { strokeDasharray: "0 100" },
          { strokeDasharray: `${targetLen} 100`, duration: 1.1, ease: "power2.out" },
          0.45 + i * 0.12
        );
      });
    }
  }

  return tl;
}

/**
 * Menu G: USERS — "Roster Orbit & Badge Flash"
 * Avatars rotate & pop into place with elastic scale, admin badges flash.
 */
function animateUsersEntrance(container: HTMLElement, direction: NavDirection) {
  const tl = gsap.timeline({ defaults: { ease: "power3.out" } });

  // 1. Header
  const head = container.querySelector("[data-gsap='page-head']");
  if (head) {
    tl.fromTo(
      head,
      { opacity: 0, y: -20 },
      { opacity: 1, y: 0, duration: 0.5 },
      0
    );
  }

  // 2. Table or User Cards
  const userRows = container.querySelectorAll("[data-gsap='user-row']");
  if (userRows.length) {
    tl.fromTo(
      userRows,
      { opacity: 0, x: -35 },
      { opacity: 1, x: 0, duration: 0.5, stagger: 0.05, ease: "power2.out" },
      0.15
    );

    // Avatars: Elastic circular spin!
    const avatars = container.querySelectorAll("[data-gsap='user-avatar']");
    if (avatars.length) {
      tl.fromTo(
        avatars,
        { scale: 0.3, rotate: -45, opacity: 0 },
        { scale: 1, rotate: 0, opacity: 1, duration: 0.6, stagger: 0.05, ease: "back.out(2)" },
        0.2
      );
    }

    // Role Badges flash
    const badges = container.querySelectorAll("[data-gsap='role-badge']");
    if (badges.length) {
      tl.fromTo(
        badges,
        { scale: 0.8, filter: "brightness(1.5)" },
        { scale: 1, filter: "brightness(1)", duration: 0.4, stagger: 0.04 },
        0.3
      );
    }
  }

  return tl;
}

/**
 * Menu H: SETTINGS — "Dual-Wing Horizon"
 * Left profile wing slides from left, right form wing slides from right.
 */
function animateSettingsEntrance(container: HTMLElement, direction: NavDirection) {
  const tl = gsap.timeline({ defaults: { ease: "power3.out" } });

  // 1. Header
  const head = container.querySelector("[data-gsap='page-head']");
  if (head) {
    tl.fromTo(
      head,
      { opacity: 0, y: -25 },
      { opacity: 1, y: 0, duration: 0.55 },
      0
    );
  }

  // 2. Left Wing (Profile Avatar & Theme cards)
  const leftWing = container.querySelector("[data-gsap='settings-left']");
  if (leftWing) {
    tl.fromTo(
      leftWing,
      { opacity: 0, x: -50, scale: 0.96 },
      { opacity: 1, x: 0, scale: 1, duration: 0.65 },
      0.15
    );
  }

  // 3. Right Wing (Form Cards)
  const rightWingCards = container.querySelectorAll("[data-gsap='settings-right-card']");
  if (rightWingCards.length) {
    tl.fromTo(
      rightWingCards,
      { opacity: 0, x: 50, scale: 0.96 },
      { opacity: 1, x: 0, scale: 1, duration: 0.65, stagger: 0.1 },
      0.2
    );
  }

  return tl;
}

/**
 * Menu I: HELP — "Deck Fan-Out & Fluid Accordion"
 * Tips cards fan in with 3D perspective, FAQs roll in sequentially.
 */
function animateHelpEntrance(container: HTMLElement, direction: NavDirection) {
  const tl = gsap.timeline({ defaults: { ease: "power3.out" } });

  // 1. Header
  const head = container.querySelector("[data-gsap='page-head']");
  if (head) {
    tl.fromTo(
      head,
      { opacity: 0, y: -25 },
      { opacity: 1, y: 0, duration: 0.5 },
      0
    );
  }

  // 2. Tips Cards 3D Fan-In
  const tipCards = container.querySelectorAll("[data-gsap='tip-card']");
  if (tipCards.length) {
    tipCards.forEach((card, i) => {
      const rot = (i - 1) * 3; // slight fan: -3deg, 0deg, 3deg
      tl.fromTo(
        card,
        {
          opacity: 0,
          y: 45,
          rotateY: rot * 3,
          rotateZ: rot,
          transformPerspective: 1000,
        },
        {
          opacity: 1,
          y: 0,
          rotateY: 0,
          rotateZ: 0,
          duration: 0.65,
          ease: "back.out(1.4)",
        },
        0.15 + i * 0.08
      );
    });
  }

  // 3. FAQ Accordion Items
  const faqItems = container.querySelectorAll("[data-gsap='faq-item']");
  if (faqItems.length) {
    tl.fromTo(
      faqItems,
      { opacity: 0, y: 20 },
      { opacity: 1, y: 0, duration: 0.45, stagger: 0.04, ease: "power2.out" },
      0.3
    );
  }

  return tl;
}

/* ------------------------------------------------------------------ */
/* 4. MASTER ENTRANCE ROUTER (Forward vs Backward)                     */
/* ------------------------------------------------------------------ */
export function animateTabEntrance(
  container: HTMLElement | null,
  tab: TabId,
  direction: NavDirection = "forward"
) {
  if (!container) return;

  // Kill existing GSAP tweens on container descendants to avoid collisions
  gsap.killTweensOf(container.querySelectorAll("*"));

  // Global container initial motion: Forward = slide from bottom-right; Backward = slide from left (rewind!)
  const xContainer = direction === "backward" ? -35 : 25;
  gsap.fromTo(
    container,
    { opacity: 0.7, x: xContainer },
    { opacity: 1, x: 0, duration: 0.45, ease: "power3.out" }
  );

  // Trigger signature menu entrance
  switch (tab) {
    case "overview":
      return animateOverviewEntrance(container, direction);
    case "conferences":
      return animateConferencesEntrance(container, direction);
    case "publications":
      return animatePublicationsEntrance(container, direction);
    case "agenda":
      return animateAgendaEntrance(container, direction);
    case "messages":
      return animateMessagesEntrance(container, direction);
    case "analytics":
      return animateAnalyticsEntrance(container, direction);
    case "users":
      return animateUsersEntrance(container, direction);
    case "settings":
      return animateSettingsEntrance(container, direction);
    case "help":
      return animateHelpEntrance(container, direction);
    default:
      return null;
  }
}

/* ------------------------------------------------------------------ */
/* 5. SCROLL TRIGGER REVEALS                                           */
/* ------------------------------------------------------------------ */
export function initDashboardScrollAnimations(scrollContainer: HTMLElement | null) {
  if (!scrollContainer || typeof window === "undefined") return () => {};

  // Find all cards, tables, sections with [data-gsap-scroll]
  const scrollElements = scrollContainer.querySelectorAll<HTMLElement>("[data-gsap-scroll]");
  const triggers: ScrollTrigger[] = [];

  scrollElements.forEach((el) => {
    const trigger = ScrollTrigger.create({
      trigger: el,
      scroller: scrollContainer === document.body ? undefined : scrollContainer,
      start: "top 88%",
      once: true,
      onEnter: () => {
        gsap.fromTo(
          el,
          { opacity: 0, y: 35, scale: 0.98 },
          { opacity: 1, y: 0, scale: 1, duration: 0.65, ease: "power2.out" }
        );
      },
    });
    triggers.push(trigger);
  });

  return () => {
    triggers.forEach((t) => t.kill());
  };
}

/* ------------------------------------------------------------------ */
/* 6. DRAWER (SLIDE-OVER FORM) GSAP CHOREOGRAPHY                      */
/* ------------------------------------------------------------------ */
export function animateDrawerOpen(
  drawerEl: HTMLElement,
  overlayEl: HTMLElement,
  onComplete?: () => void
) {
  const tl = gsap.timeline({ onComplete, defaults: { ease: "power4.out" } });

  // Overlay fade
  tl.fromTo(overlayEl, { opacity: 0 }, { opacity: 1, duration: 0.35 }, 0);

  // Drawer slide with smooth spring
  tl.fromTo(
    drawerEl,
    { x: "100%", opacity: 0.8 },
    { x: "0%", opacity: 1, duration: 0.55, ease: "power3.out" },
    0
  );

  // Cascading form fields inside the drawer!
  const fields = drawerEl.querySelectorAll("label, input, select, textarea, button");
  if (fields.length) {
    tl.fromTo(
      fields,
      { opacity: 0, x: 25 },
      { opacity: 1, x: 0, duration: 0.45, stagger: 0.025, ease: "power2.out" },
      0.15
    );
  }

  return tl;
}

export function animateDrawerClose(
  drawerEl: HTMLElement,
  overlayEl: HTMLElement,
  onComplete?: () => void
) {
  const tl = gsap.timeline({ onComplete, defaults: { ease: "power3.in" } });

  tl.to(drawerEl, { x: "100%", opacity: 0, duration: 0.35 }, 0);
  tl.to(overlayEl, { opacity: 0, duration: 0.3 }, 0.05);

  return tl;
}

/* ------------------------------------------------------------------ */
/* 7. CONFIRM DIALOG GSAP POP                                          */
/* ------------------------------------------------------------------ */
export function animateDialogPop(
  dialogEl: HTMLElement,
  overlayEl: HTMLElement,
  onComplete?: () => void
) {
  const tl = gsap.timeline({ onComplete });

  tl.fromTo(overlayEl, { opacity: 0 }, { opacity: 1, duration: 0.25 }, 0);
  tl.fromTo(
    dialogEl,
    { opacity: 0, scale: 0.82, y: -20 },
    { opacity: 1, scale: 1, y: 0, duration: 0.45, ease: "back.out(1.8)" },
    0.05
  );

  return tl;
}

/* ------------------------------------------------------------------ */
/* 8. BACK BUTTON INTERACTION                                          */
/* ------------------------------------------------------------------ */
export function triggerBackArrowBounce(buttonEl: HTMLElement) {
  gsap.fromTo(
    buttonEl,
    { scale: 0.82, rotate: -25 },
    { scale: 1, rotate: 0, duration: 0.45, ease: "back.out(2.2)" }
  );
}

