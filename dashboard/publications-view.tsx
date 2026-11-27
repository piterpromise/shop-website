"use client";

import { useEffect, useMemo, useState } from "react";
import {
  BookOpen,
  Calendar,
  ExternalLink,
  FileText,
  Globe,
  Loader2,
  Pencil,
  Plus,
  Save,
  Search,
  Trash2,
  User,
  X,
} from "lucide-react";
import { toast } from "sonner";
import s from "./dashboard.module.css";
import { ConfirmDialog, Drawer, EmptyState, Field, PageHead, Segmented, TextInput, TextArea, cx } from "./ui";
import { FloatingInput, FloatingTextArea } from "./form-pickers";
import {
  STATUS_META,
  useDashboard,
  type Publication,
  type PublicationStatus,
} from "./dashboard-context";

type Filter = "all" | "published" | "review" | "working";

type Form = {
  title: string;
  authors: string;
  venue: string;
  year: string;
  status: PublicationStatus;
  url: string;
  abstract: string;
};

const empty: Form = {
  title: "",
  authors: "Jean Baptiste Tondji",
  venue: "",
  year: new Date().getFullYear().toString(),
  status: "working",
  url: "",
  abstract: "",
};

export function PublicationsView() {
  const { publications, api, refresh, intent, clearIntent } = useDashboard();
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Publication | null>(null);
  const [form, setForm] = useState<Form>(empty);
  const [saving, setSaving] = useState(false);
  const [toDelete, setToDelete] = useState<Publication | null>(null);
  const [deleting, setDeleting] = useState(false);

  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => ({ ...f, [k]: v }));

  const openCreate = () => {
    setEditing(null);
    setForm(empty);
    setOpen(true);
  };

  const openEdit = (p: Publication) => {
    setEditing(p);
    setForm({
      title: p.title,
      authors: p.authors,
      venue: p.venue ?? "",
      year: p.year ? p.year.toString() : "",
      status: (p.status as PublicationStatus) || "working",
      url: p.url ?? "",
      abstract: p.abstract ?? "",
    });
    setOpen(true);
  };

  useEffect(() => {
    if (!intent) return;
    if (intent.action === "create") openCreate();
    if (intent.action === "edit") {
      const p = publications.find((x) => x.id === intent.id);
      if (p) openEdit(p);
    }
    clearIntent();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [intent]);

  const counts = useMemo(() => {
    return {
      all: publications.length,
      published: publications.filter((p) => p.status === "published").length,
      review: publications.filter((p) => p.status === "review").length,
      working: publications.filter((p) => p.status === "working").length,
    };
  }, [publications]);

  const list = publications.filter((p) => {
    if (filter !== "all" && p.status !== filter) return false;
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return [p.title, p.authors, p.venue, p.abstract].some((v) => v?.toLowerCase().includes(q));
  });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim() || !form.authors.trim()) {
      toast.error("Paper title and authors are required");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        title: form.title.trim(),
        authors: form.authors.trim(),
        venue: form.venue.trim() || null,
        year: form.year ? parseInt(form.year, 10) : null,
        status: form.status,
        url: form.url.trim() || null,
        abstract: form.abstract.trim() || null,
      };
      if (editing) await api(`/api/publications/${editing.id}`, "PUT", payload);
      else await api("/api/publications", "POST", payload);
      toast.success(editing ? "Publication updated" : "Publication created");
      setOpen(false);
      await refresh("publications");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save publication");
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!toDelete) return;
    setDeleting(true);
    try {
      await api(`/api/publications/${toDelete.id}`, "DELETE");
      toast.success("Publication deleted");
      setToDelete(null);
      await refresh("publications");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete publication");
    } finally {
      setDeleting(false);
    }
  };

  const chips: { id: Filter; label: string }[] = [
    { id: "all", label: "All" },
    { id: "published", label: "Published" },
    { id: "review", label: "In review" },
    { id: "working", label: "Working papers" },
  ];

  return (
    <>
      <PageHead title="Publications & Research" sub="Manage your research articles, working papers and academic publications.">
        <button className={cx(s.btn, s.btnPrimary)} onClick={openCreate}>
          <Plus /> Add a publication
        </button>
      </PageHead>

      <div className={s.toolbar} data-gsap="toolbar">
        <div className={s.chips}>
          {chips.map((c) => (
            <button
              key={c.id}
              className={cx(s.chip, filter === c.id && s.chipActive)}
              onClick={() => setFilter(c.id)}
              data-gsap="chip"
            >
              {c.label}
              <span className={s.chipCount}>{counts[c.id]}</span>
            </button>
          ))}
        </div>
        <div className={s.toolbarSearchWrap}>
          <div className={cx(s.searchEffect21Container, "input-effect")}>
            <Search className={s.searchIconInside} />
            <input
              id="publication-table-search"
              type="text"
              className={cx("effect-21", s.searchEffectInput, query ? "has-content" : "")}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              autoComplete="off"
            />
            <label htmlFor="publication-table-search" className={s.searchEffectLabel}>
              Search by title, co-author, journal…
            </label>
            <span className="focus-border">
              <i></i>
            </span>
            {query && (
              <button
                type="button"
                className={s.clearSearchBtn}
                onClick={() => setQuery("")}
                title="Clear search"
              >
                <X size={13} />
              </button>
            )}
          </div>
        </div>
      </div>

      {list.length === 0 ? (
        <div className={s.card}>
          <EmptyState
            icon={BookOpen}
            title={publications.length ? "No results" : "No publications"}
            text={publications.length ? "Adjust your search or active filter." : "Add your first research papers to showcase them."}
            action={
              !publications.length && (
                <button className={cx(s.btn, s.btnPrimary, s.btnSm)} onClick={openCreate}>
                  <Plus /> Add
                </button>
              )
            }
          />
        </div>
      ) : (
        <div className={cx(s.card, s.tableCard)} data-gsap="table-card" data-gsap-scroll="">
          <table className={s.table}>
            <thead>
              <tr>
                <th>Title &amp; Authors</th>
                <th>Journal / Outlet</th>
                <th>Year</th>
                <th>Status</th>
                <th style={{ textAlign: "right" }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {list.map((p) => (
                <tr key={p.id}>
                  <td data-label="Title & Authors">
                    <div className={s.cellMain}>
                      <span className={cx(s.projIcon, s.barTone2)} style={{ color: "#fff" }}>
                        <FileText />
                      </span>
                      <div>
                        <div className={s.cellTitle}>{p.title}</div>
                        <div className={s.cellSub}>{p.authors}</div>
                      </div>
                    </div>
                  </td>
                  <td data-label="Journal">{p.venue || "—"}</td>
                  <td data-label="Year">{p.year || "—"}</td>
                  <td data-label="Status">
                    <span
                      className={cx(s.pill, s[STATUS_META[p.status]?.pill || "pillInfo"])}
                      data-gsap="status-pill"
                    >
                      {STATUS_META[p.status]?.label || p.status}
                    </span>
                  </td>
                  <td>
                    <div className={s.rowActions}>
                      {p.url && (
                        <a
                          href={p.url}
                          target="_blank"
                          rel="noreferrer"
                          className={cx(s.actionBtn, s.actionBtnIcon)}
                          title="View article"
                        >
                          <ExternalLink />
                        </a>
                      )}
                      <button className={cx(s.actionBtn, s.actionBtnIcon)} onClick={() => openEdit(p)} title="Edit">
                        <Pencil />
                      </button>
                      <button
                        className={cx(s.actionBtn, s.actionBtnIcon, s.actionDanger)}
                        onClick={() => setToDelete(p)}
                        title="Delete"
                      >
                        <Trash2 />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Drawer
        open={open}
        onClose={() => setOpen(false)}
        onSubmit={submit}
        title={editing ? "Edit Publication" : "New Publication"}
        sub={editing ? "Update research paper information." : "Add a new publication to the portfolio."}
        footer={
          <>
            <button type="button" className={cx(s.btn, s.btnGhost)} onClick={() => setOpen(false)}>
              Cancel
            </button>
            <button type="submit" className={cx(s.btn, s.btnPrimary)} disabled={saving}>
              {saving ? <Loader2 className={s.spin} /> : <Save />}
              {editing ? "Save" : "Create"}
            </button>
          </>
        }
      >
        <div style={{ display: "flex", flexDirection: "column", gap: 24, paddingTop: 10 }}>
          <FloatingInput
            label="Paper Title"
            icon={FileText}
            value={form.title}
            onChange={(e) => set("title", e.target.value)}
            required
            isValid={form.title.trim().length > 0}
          />

          <FloatingInput
            label="Author(s)"
            icon={User}
            value={form.authors}
            onChange={(e) => set("authors", e.target.value)}
            required
            isValid={form.authors.trim().length > 0}
          />

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
            <FloatingInput
              label="Journal or Venue"
              icon={BookOpen}
              value={form.venue}
              onChange={(e) => set("venue", e.target.value)}
            />
            <FloatingInput
              label="Publication Year"
              icon={Calendar}
              type="number"
              value={form.year}
              onChange={(e) => set("year", e.target.value)}
            />
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <label style={{ fontSize: 13, fontWeight: 600, color: "var(--db-text)" }}>Publication Status</label>
            <Segmented
              value={form.status}
              onChange={(v) => set("status", v as PublicationStatus)}
              options={[
                { value: "published", label: "Published" },
                { value: "review", label: "In review" },
                { value: "working", label: "Working Paper" },
              ]}
            />
          </div>

          <FloatingInput
            label="External Link / DOI"
            icon={Globe}
            type="url"
            value={form.url}
            onChange={(e) => set("url", e.target.value)}
            isValid={form.url.startsWith("http://") || form.url.startsWith("https://")}
            isInvalid={form.url.length > 0 && !form.url.startsWith("http://") && !form.url.startsWith("https://")}
          />

          <FloatingTextArea
            label="Abstract & Summary"
            value={form.abstract}
            onChange={(e) => set("abstract", e.target.value)}
            rows={4}
            isValid={form.abstract.trim().length >= 10}
          />
        </div>
      </Drawer>

      <ConfirmDialog
        open={!!toDelete}
        title="Delete this publication?"
        text={`"${toDelete?.title ?? ""}" will be permanently removed from the database.`}
        loading={deleting}
        onConfirm={confirmDelete}
        onClose={() => setToDelete(null)}
      />
    </>
  );
}

