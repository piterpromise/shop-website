"use client";

import { useMemo } from "react";
import {
  BookOpen,
  Calendar,
  CheckCircle2,
  FileCheck,
  GraduationCap,
  LineChart,
  Presentation,
  TrendingUp,
  Users,
} from "lucide-react";
import s from "./dashboard.module.css";
import { Gauge, PillBars } from "./charts";
import { PageHead, cx } from "./ui";
import { useDashboard } from "./dashboard-context";
import { monthlyActivity } from "./overview-view";

export function AnalyticsView() {
  const { conferences, publications, events, users } = useDashboard();

  const activity12 = useMemo(() => {
    return monthlyActivity(12, conferences, publications, events);
  }, [conferences, publications, events]);

  const pubStatusStats = useMemo(() => {
    const published = publications.filter((p) => p.status === "published").length;
    const review = publications.filter((p) => p.status === "review").length;
    const working = publications.filter((p) => p.status === "working").length;
    const total = publications.length || 1;
    return {
      published,
      review,
      working,
      total: publications.length,
      publishedPct: Math.round((published / total) * 100),
      reviewPct: Math.round((review / total) * 100),
      workingPct: Math.round((working / total) * 100),
    };
  }, [publications]);

  const confStats = useMemo(() => {
    const featured = conferences.filter((c) => c.featured).length;
    const withImages = conferences.filter((c) => !!c.imageUrl).length;
    return {
      total: conferences.length,
      featured,
      withImages,
    };
  }, [conferences]);

  return (
    <>
      <PageHead
        title="Analytics &amp; Performance"
        sub="Analytical overview of research activity, publications and international interventions."
      />

      {/* KPI Cards Row */}
      <div className={s.analyticsGrid}>
        <div className={cx(s.card, s.span3)} data-gsap="kpi-card">
          <div className={s.kpi}>
            <span className={s.kpiIcon}>
              <Presentation />
            </span>
            <div>
              <div className={s.kpiValue} data-counter-val={conferences.length}>{conferences.length}</div>
              <div className={s.kpiLabel}>Delivered Conferences</div>
            </div>
          </div>
        </div>

        <div className={cx(s.card, s.span3)} data-gsap="kpi-card">
          <div className={s.kpi}>
            <span className={s.kpiIcon} style={{ background: "var(--db-success-tint)", color: "var(--db-success)" }}>
              <BookOpen />
            </span>
            <div>
              <div className={s.kpiValue} data-counter-val={publications.length}>{publications.length}</div>
              <div className={s.kpiLabel}>Articles &amp; Papers</div>
            </div>
          </div>
        </div>

        <div className={cx(s.card, s.span3)} data-gsap="kpi-card">
          <div className={s.kpi}>
            <span className={s.kpiIcon} style={{ background: "var(--db-warn-tint)", color: "var(--db-warn)" }}>
              <Calendar />
            </span>
            <div>
              <div className={s.kpiValue} data-counter-val={events.length}>{events.length}</div>
              <div className={s.kpiLabel}>Scheduled Events</div>
            </div>
          </div>
        </div>

        <div className={cx(s.card, s.span3)} data-gsap="kpi-card">
          <div className={s.kpi}>
            <span className={s.kpiIcon} style={{ background: "var(--db-primary-tint-2)", color: "var(--db-primary-deep)" }}>
              <Users />
            </span>
            <div>
              <div className={s.kpiValue} data-counter-val={users.length}>{users.length}</div>
              <div className={s.kpiLabel}>Registered Members</div>
            </div>
          </div>
        </div>

        {/* Annual Bar Chart */}
        <div className={cx(s.card, s.span8)} data-gsap="chart-card" data-gsap-scroll="">
          <div className={s.cardHead}>
            <div>
              <h3 className={s.cardTitle}>Academic Activity Volume (Last 12 Months)</h3>
              <p className={s.cardSub}>Cumulative conferences, submissions, and meetings</p>
            </div>
          </div>
          <PillBars data={activity12} minHeight={200} />
        </div>

        {/* Progress gauge breakdown */}
        <div className={cx(s.card, s.span4)} data-gsap="gauge-card" data-gsap-scroll="">
          <div className={s.cardHead}>
            <h3 className={s.cardTitle}>Publication Ratio</h3>
          </div>
          <Gauge
            value={`${pubStatusStats.publishedPct}%`}
            label="Published Papers"
            segments={[
              { value: pubStatusStats.published, color: "var(--db-primary)" },
              { value: pubStatusStats.review, color: "var(--db-primary-deep)" },
              { value: pubStatusStats.working, color: "", striped: true },
            ]}
          />
          <div className={s.legend}>
            <span className={s.legendItem}>
              <span className={s.legendDot} style={{ background: "var(--db-primary)" }} /> {pubStatusStats.published} Published
            </span>
            <span className={s.legendItem}>
              <span className={s.legendDot} style={{ background: "var(--db-primary-deep)" }} /> {pubStatusStats.review} Under Review
            </span>
            <span className={s.legendItem}>
              <span className={cx(s.legendDot, s.barStriped)} /> {pubStatusStats.working} Working
            </span>
          </div>
        </div>

        {/* Breakdown bars */}
        <div className={cx(s.card, s.span6)} data-gsap="summary-card" data-gsap-scroll="">
          <div className={s.cardHead}>
            <h3 className={s.cardTitle}>Breakdown of Scientific Work</h3>
          </div>
          <div className={s.progressList}>
            <div className={s.progressRow}>
              <div className={s.progressTop}>
                <span>Articles published in peer-reviewed journals</span>
                <span>{pubStatusStats.published} ({pubStatusStats.publishedPct}%)</span>
              </div>
              <div className={s.progressTrack}>
                <div
                  className={s.progressFill}
                  data-gsap="progress-fill"
                  data-target-pct={`${pubStatusStats.publishedPct}%`}
                  style={{ width: `${pubStatusStats.publishedPct}%`, background: "var(--db-success)" }}
                />
              </div>
            </div>

            <div className={s.progressRow}>
              <div className={s.progressTop}>
                <span>Submissions in peer-review process</span>
                <span>{pubStatusStats.review} ({pubStatusStats.reviewPct}%)</span>
              </div>
              <div className={s.progressTrack}>
                <div
                  className={s.progressFill}
                  data-gsap="progress-fill"
                  data-target-pct={`${pubStatusStats.reviewPct}%`}
                  style={{ width: `${pubStatusStats.reviewPct}%`, background: "var(--db-warn)" }}
                />
              </div>
            </div>

            <div className={s.progressRow}>
              <div className={s.progressTop}>
                <span>Active manuscripts and working papers</span>
                <span>{pubStatusStats.working} ({pubStatusStats.workingPct}%)</span>
              </div>
              <div className={s.progressTrack}>
                <div
                  className={s.progressFill}
                  data-gsap="progress-fill"
                  data-target-pct={`${pubStatusStats.workingPct}%`}
                  style={{ width: `${pubStatusStats.workingPct}%`, background: "var(--db-primary)" }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Conference Highlights */}
        <div className={cx(s.card, s.span6)} data-gsap="summary-card" data-gsap-scroll="">
          <div className={s.cardHead}>
            <h3 className={s.cardTitle}>Conference Coverage</h3>
          </div>
          <div className={s.progressList}>
            <div className={s.progressRow}>
              <div className={s.progressTop}>
                <span>Featured conferences highlighted on homepage</span>
                <span>{confStats.featured} of {confStats.total}</span>
              </div>
              <div className={s.progressTrack}>
                <div
                  className={s.progressFill}
                  data-gsap="progress-fill"
                  data-target-pct={confStats.total ? `${(confStats.featured / confStats.total) * 100}%` : "0%"}
                  style={{
                    width: confStats.total ? `${(confStats.featured / confStats.total) * 100}%` : "0%",
                    background: "var(--db-primary)",
                  }}
                />
              </div>
            </div>

            <div className={s.progressRow}>
              <div className={s.progressTop}>
                <span>Presentations documented with HD photos</span>
                <span>{confStats.withImages} of {confStats.total}</span>
              </div>
              <div className={s.progressTrack}>
                <div
                  className={s.progressFill}
                  data-gsap="progress-fill"
                  data-target-pct={confStats.total ? `${(confStats.withImages / confStats.total) * 100}%` : "0%"}
                  style={{
                    width: confStats.total ? `${(confStats.withImages / confStats.total) * 100}%` : "0%",
                    background: "var(--db-primary-soft)",
                  }}
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
