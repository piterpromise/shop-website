"use client";

import { useState } from "react";
import {
  BookOpen,
  Calendar,
  HelpCircle,
  Mail,
  Plus,
  Presentation,
  ShieldCheck,
} from "lucide-react";
import s from "./dashboard.module.css";
import { PageHead, cx } from "./ui";

type FaqItem = {
  q: string;
  a: string;
};

const FAQS: FaqItem[] = [
  {
    q: "How do I add a new conference to the public site?",
    a: "Navigate to the 'Conferences' section and click 'New Conference'. Enter the title, research theme, summary, location, and upload a cover photo. Toggling 'Featured' ensures it is prominently showcased on the home page horizontal carousel.",
  },
  {
    q: "How does the research publications tracker work?",
    a: "In the 'Publications' section, you can record all published papers, manuscripts under peer review, and active working papers. All dashboard metrics, progress bars, and ratio gauges recalculate automatically.",
  },
  {
    q: "Who can access dashboard administration?",
    a: "Only accounts with Administrator privileges (authenticated via the secret administrative key during registration) can create, edit, or delete portfolio content. Standard users have read-only access.",
  },
  {
    q: "How do I schedule an event in the agenda?",
    a: "Click on 'Agenda', select a date on the calendar, and click 'Add Event'. You can configure time slots, conference rooms, video conference URLs (Zoom, Teams, Google Meet), and custom visual covers.",
  },
  {
    q: "Where are uploaded photos and gallery media stored?",
    a: "All uploaded images are processed and securely stored in the public server directory (/uploads/conferences) with unique, optimized asset paths.",
  },
];

export function HelpView() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <>
      <PageHead
        title="Help Center &amp; Documentation"
        sub="Practical guides, frequently asked questions, and portal administration documentation."
      />

      <div className={s.stack}>
        {/* Quick Tips Cards */}
        <div className={s.analyticsGrid}>
          <div className={cx(s.card, s.span4)} data-gsap="tip-card">
            <div className={s.cardHead}>
              <h3 className={s.cardTitle}>Conferences &amp; Media</h3>
            </div>
            <p className={s.cardSub}>
              Showcase international lectures and presentations with HD photography and rich summaries.
            </p>
          </div>

          <div className={cx(s.card, s.span4)} data-gsap="tip-card">
            <div className={s.cardHead}>
              <h3 className={s.cardTitle}>Publications &amp; DOI</h3>
            </div>
            <p className={s.cardSub}>
              Provide direct DOI links to leading journals (e.g. Games and Economic Behavior) to maximize academic citations.
            </p>
          </div>

          <div className={cx(s.card, s.span4)} data-gsap="tip-card">
            <div className={s.cardHead}>
              <h3 className={s.cardTitle}>Administrator Security</h3>
            </div>
            <p className={s.cardSub}>
              Encrypted credentials and secret registration keys guarantee complete data integrity across the portal.
            </p>
          </div>
        </div>

        {/* FAQ Accordion */}
        <div className={s.card} data-gsap-scroll="">
          <div className={s.cardHead}>
            <h3 className={s.cardTitle}>Frequently Asked Questions</h3>
          </div>

          <div className={s.stack} style={{ gap: 0 }}>
            {FAQS.map((faq, i) => {
              const isOpen = openIndex === i;
              return (
                <div key={i} className={cx(s.faqItem, isOpen && s.faqOpen)} data-gsap="faq-item">
                  <button
                    type="button"
                    className={s.faqQ}
                    onClick={() => setOpenIndex(isOpen ? null : i)}
                    aria-expanded={isOpen}
                  >
                    <span>{faq.q}</span>
                    <Plus size={18} style={{ transform: isOpen ? "rotate(45deg)" : "rotate(0deg)", transition: "transform 0.25s ease" }} />
                  </button>
                  {isOpen && <div className={s.faqA}>{faq.a}</div>}
                </div>
              );
            })}
          </div>
        </div>

        {/* Contact support */}
        <div className={s.card} style={{ background: "var(--db-primary-tint)" }}>
          <div className={s.cardHead}>
            <div>
              <h3 className={s.cardTitle} style={{ color: "var(--db-primary-deep)" }}>
                Need personalized technical assistance?
              </h3>
              <p className={s.cardSub} style={{ color: "var(--db-primary)" }}>
                Contact the portal webmaster or systems administrator.
              </p>
            </div>
            <a
              href="mailto:sighompierre1@gmail.com"
              className={cx(s.btn, s.btnPrimary, s.btnSm)}
            >
              <Mail /> Contact Support
            </a>
          </div>
        </div>
      </div>
    </>
  );
}

