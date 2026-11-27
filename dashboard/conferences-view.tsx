"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  CalendarDays,
  ImageIcon,
  Loader2,
  MapPin,
  Pencil,
  Plus,
  Presentation,
  Save,
  Search,
  Star,
  Tag,
  Trash2,
  Type,
  UploadCloud,
  X,
} from "lucide-react";
import { toast } from "sonner";
import s from "./dashboard.module.css";
import { ConfirmDialog, Drawer, EmptyState, Field, ImageDrop, PageHead, Switch, TextInput, TextArea, cx } from "./ui";
import {
  FloatingInput,
  FloatingTextArea,
  CustomDatePicker,
  CustomLocationInput,
} from "./form-pickers";
import { fmtDate, parseDate, startOfDay, toISODate, useDashboard, type Conference } from "./dashboard-context";
import { parseGallery } from "@/lib/conference-types";

type Filter = "all" | "featured" | "upcoming" | "past";

type Form = {
  title: string;
  theme: string;
  description: string;
  location: string;
  date: string;
  featured: boolean;
  imageUrl: string | null;
  gallery: string[];
};

const empty: Form = {
  title: "",
  theme: "",
  description: "",
  location: "",
  date: "",
  featured: false,
  imageUrl: null,
  gallery: [],
};

export function ConferencesView() {
  const { conferences, api, upload, refresh, intent, clearIntent } = useDashboard();
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Conference | null>(null);
  const [form, setForm] = useState<Form>(empty);
  const [saving, setSaving] = useState(false);
  const [toDelete, setToDelete] = useState<Conference | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [galleryBusy, setGalleryBusy] = useState(false);
  const galleryInputRef = useRef<HTMLInputElement>(null);

  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => ({ ...f, [k]: v }));

  const openCreate = () => {
    setEditing(null);
    setForm(empty);
    setOpen(true);
  };

  const openEdit = (c: Conference) => {
    const d = parseDate(c.date);
    setEditing(c);
    setForm({
      title: c.title,
      theme: c.theme,
      description: c.description,
      location: c.location ?? "",
      date: d ? toISODate(d) : "",
      featured: c.featured,
      imageUrl: c.imageUrl || null,
      gallery: parseGallery(c.gallery),
    });
    setOpen(true);
  };

  useEffect(() => {
    if (!intent) return;
    if (intent.action === "create") openCreate();
    if (intent.action === "edit") {
      const c = conferences.find((x) => x.id === intent.id);
      if (c) openEdit(c);
    }
    clearIntent();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [intent]);

  const today = startOfDay(new Date());
  const counts = useMemo(() => {
    const upcoming = conferences.filter((c) => {
      const d = parseDate(c.date);
      return d && d >= today;
    }).length;
    const dated = conferences.filter((c) => parseDate(c.date)).length;
    return {
      all: conferences.length,
      featured: conferences.filter((c) => c.featured).length,
      upcoming,
      past: dated - upcoming,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conferences]);

  const list = conferences.filter((c) => {
    const d = parseDate(c.date);
    if (filter === "featured" && !c.featured) return false;
    if (filter === "upcoming" && !(d && d >= today)) return false;
    if (filter === "past" && !(d && d < today)) return false;
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return [c.title, c.theme, c.location, c.description].some((v) => v?.toLowerCase().includes(q));
  });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim() || !form.theme.trim() || !form.description.trim()) {
      toast.error("Title, theme and description are required");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        title: form.title.trim(),
        theme: form.theme.trim(),
        description: form.description.trim(),
        location: form.location.trim(),
        date: form.date,
        imageUrl: form.imageUrl ?? "",
        gallery: form.gallery.length ? form.gallery : null,
        featured: form.featured,
      };
      if (editing) await api(`/api/conferences/${editing.id}`, "PUT", payload);
      else await api("/api/conferences", "POST", payload);
      toast.success(editing ? "Conference updated" : "Conference created");
      setOpen(false);
      await refresh("conferences");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Enregistrement impossible");
    } finally {
      setSaving(false);
    }
  };

  const toggleFeatured = async (c: Conference) => {
    try {
      await api(`/api/conferences/${c.id}`, "PUT", { featured: !c.featured });
      toast.success(c.featured ? "Removed from featured" : "Set as featured");
      await refresh("conferences");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Action impossible");
    }
  };

  const confirmDelete = async () => {
    if (!toDelete) return;
    setDeleting(true);
    try {
      await api(`/api/conferences/${toDelete.id}`, "DELETE");
      toast.success("Conference deleted");
      setToDelete(null);
      await refresh("conferences");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Suppression impossible");
    } finally {
      setDeleting(false);
    }
  };

  const addGallery = async (files: FileList | null) => {
    if (!files?.length) return;
    setGalleryBusy(true);
    try {
      const urls: string[] = [];
      for (const f of Array.from(files)) urls.push(await upload(f));
      set("gallery", [...form.gallery, ...urls]);
      toast.success(`${urls.length} image(s) added to gallery`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setGalleryBusy(false);
    }
  };

  const chips: { id: Filter; label: string }[] = [
    { id: "all", label: "All" },
    { id: "featured", label: "Featured" },
    { id: "upcoming", label: "Upcoming" },
    { id: "past", label: "Past" },
  ];

  return (
    <>
      <PageHead title="Conferences" sub="Manage conferences, seminars and keynotes displayed on the public site.">
        <button className={cx(s.btn, s.btnPrimary)} onClick={openCreate}>
          <Plus /> New conference
        </button>
      </PageHead>

      <div className={s.toolbar}>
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
        <div className={s.toolbarSearchWrap} data-gsap="toolbar-search">
          <div className={cx(s.searchEffect21Container, "input-effect")}>
            <Search className={s.searchIconInside} />
            <input
              id="conference-table-search"
              type="text"
              className={cx("effect-21", s.searchEffectInput, query ? "has-content" : "")}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              autoComplete="off"
            />
            <label htmlFor="conference-table-search" className={s.searchEffectLabel}>
              Search by title, theme, location…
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
            icon={Presentation}
            title={conferences.length ? "No results" : "No conferences"}
            text={conferences.length ? "Try another filter or keyword." : "Create your first conference to display it on the site."}
            action={
              !conferences.length && (
                <button className={cx(s.btn, s.btnPrimary, s.btnSm)} onClick={openCreate}>
                  <Plus /> Create
                </button>
              )
            }
          />
        </div>
      ) : (
        <div className={s.confGrid}>
          {list.map((c) => (
            <article key={c.id} className={cx(s.card, s.confCard)} data-gsap="conf-card" data-gsap-scroll="">
              <div className={s.confMedia}>
                {c.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={c.imageUrl} alt={c.title} />
                ) : (
                  <span className={s.confMediaEmpty}>
                    <ImageIcon size={36} />
                  </span>
                )}
                <div className={s.confBadges}>
                  <span className={s.glassPill}>
                    <Tag /> {c.theme}
                  </span>
                  {c.featured && (
                    <span className={s.glassPill} data-gsap="conf-star">
                      <Star className={s.starOn} /> À la une
                    </span>
                  )}
                </div>
              </div>
              <div className={s.confBody}>
                <h3 className={s.confTitle}>{c.title}</h3>
                <p className={s.confDesc}>{c.description}</p>
                <div className={s.metaRow}>
                  {c.date && (
                    <span>
                      <CalendarDays /> {fmtDate(c.date)}
                    </span>
                  )}
                  {c.location && (
                    <span>
                      <MapPin /> {c.location}
                    </span>
                  )}
                </div>
                <div className={s.cardActions}>
                  <button className={s.actionBtn} onClick={() => openEdit(c)}>
                    <Pencil /> Edit
                  </button>
                  <button
                    className={cx(s.actionBtn, s.actionBtnIcon)}
                    onClick={() => toggleFeatured(c)}
                    aria-label="Feature"
                    title={c.featured ? "Unfeature" : "Feature"}
                  >
                    <Star className={c.featured ? s.starOn : undefined} />
                  </button>
                  <button
                    className={cx(s.actionBtn, s.actionBtnIcon, s.actionDanger)}
                    onClick={() => setToDelete(c)}
                    aria-label="Delete"
                  >
                    <Trash2 />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      <Drawer
        open={open}
        onClose={() => setOpen(false)}
        onSubmit={submit}
        title={editing ? "Edit conference" : "New conference"}
        sub={editing ? "Update the information displayed on the site." : "Enter the event details."}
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
        <div style={{ display: "flex", flexDirection: "column", gap: 24, paddingTop: 6 }}>
          {/* Cover image dropzone */}
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <label style={{ fontSize: 13, fontWeight: 600, color: "var(--db-text)" }}>Cover Image</label>
            <ImageDrop
              value={form.imageUrl}
              onChange={(v) => set("imageUrl", v)}
              upload={upload}
              label="Drag & drop a cover image here, or click to browse"
            />
          </div>

          <FloatingInput
            label="Conference Title"
            icon={Type}
            value={form.title}
            onChange={(e) => set("title", e.target.value)}
            required
            isValid={form.title.trim().length > 0}
          />

          <FloatingInput
            label="Theme / Academic Field"
            icon={Tag}
            value={form.theme}
            onChange={(e) => set("theme", e.target.value)}
            required
            isValid={form.theme.trim().length > 0}
          />

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
            <CustomDatePicker
              label="Conference Date"
              value={form.date}
              onChange={(d) => set("date", d)}
              required
            />
            <CustomLocationInput
              label="Venue or City"
              value={form.location}
              onChange={(loc) => set("location", loc)}
            />
          </div>

          <FloatingTextArea
            label="Presentation Summary & Description"
            value={form.description}
            onChange={(e) => set("description", e.target.value)}
            rows={4}
            required
            isValid={form.description.trim().length >= 5}
            isInvalid={form.description.length > 0 && form.description.trim().length < 5}
          />

          {/* SPACIOUS & MODERN GALLERY DROPZONE */}
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <label style={{ fontSize: 13, fontWeight: 600, color: "var(--db-text)" }}>
                Photo Gallery
              </label>
              {form.gallery.length > 0 && (
                <span style={{ fontSize: 12, color: "var(--db-muted)", fontWeight: 500 }}>
                  {form.gallery.length} photo{form.gallery.length > 1 ? "s" : ""} selected
                </span>
              )}
            </div>

            {/* Dedicated spacious upload box with clearly legible button */}
            <div
              className={s.galleryDropzone}
              onClick={() => galleryInputRef.current?.click()}
              onDragOver={(e) => {
                e.preventDefault();
                e.stopPropagation();
              }}
              onDrop={(e) => {
                e.preventDefault();
                e.stopPropagation();
                if (e.dataTransfer.files) addGallery(e.dataTransfer.files);
              }}
            >
              <input
                ref={galleryInputRef}
                type="file"
                multiple
                accept="image/png,image/jpeg,image/webp,image/gif"
                style={{ display: "none" }}
                onChange={(e) => addGallery(e.target.files)}
              />
              <div className={s.galleryDropzoneIcon}>
                {galleryBusy ? <Loader2 className={s.spin} size={22} /> : <UploadCloud size={24} />}
              </div>
              <div className={s.galleryActionBtn}>
                <ImageIcon size={15} /> Choose Files to Upload
              </div>
              <div className={s.galleryDropzoneHint}>
                PNG, JPG, WEBP — up to 8 MB each · Multi-selection supported
              </div>
            </div>

            {/* Gallery thumbnails grid */}
            {form.gallery.length > 0 && (
              <div className={s.galleryGrid}>
                {form.gallery.map((url) => (
                  <div key={url} className={s.galleryThumb}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={url} alt="Gallery item" />
                    <button
                      type="button"
                      className={s.galleryRemove}
                      onClick={(e) => {
                        e.stopPropagation();
                        set("gallery", form.gallery.filter((g) => g !== url));
                      }}
                      title="Remove image"
                    >
                      <X />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className={s.switchRow}>
            <div>
              <div className={s.label}>Feature on Homepage</div>
              <div className={s.hint}>Highlight this conference prominently in the hero and featured events.</div>
            </div>
            <Switch checked={form.featured} onChange={(v) => set("featured", v)} label="Featured" />
          </div>
        </div>
      </Drawer>

      <ConfirmDialog
        open={!!toDelete}
        title="Delete this conference?"
        text={`"${toDelete?.title ?? ""}" will be permanently deleted, along with its image.`}
        loading={deleting}
        onConfirm={confirmDelete}
        onClose={() => setToDelete(null)}
      />
    </>
  );
}

