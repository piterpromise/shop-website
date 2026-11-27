import React, { useMemo, useState } from "react";
import { Gem, ImageIcon, Pencil, Plus, Quote, Search, Trash2, User } from "lucide-react";
import { Chips, Confirm, Empty, Field20, Field21, Modal, PageHead, Stars, Switch, cx } from "../ui";
import { uid, useDash, type Review } from "../store";

type Filter = "ALL" | "PUBLISHED" | "DRAFT";
const AVATARS = [
  "/couture/wedding2.webp",
  "/couture/wedding5.webp",
  "/couture/party-dress2.webp",
  "/couture/other-robes10.webp",
  "/couture/other-robes12.webp",
];

const empty = (): Omit<Review, "id"> => ({ client: "", model: "", rating: 5, quote: "", avatar: AVATARS[0], published: true });

export default function Reviews() {
  const { data, update, notify } = useDash();
  const [filter, setFilter] = useState<Filter>("ALL");
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Review | null>(null);
  const [form, setForm] = useState(empty);
  const [toDelete, setToDelete] = useState<Review | null>(null);

  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => setForm((f) => ({ ...f, [k]: v }));

  const openCreate = () => {
    setEditing(null);
    setForm(empty());
    setOpen(true);
  };
  const openEdit = (r: Review) => {
    setEditing(r);
    const { id: _id, ...rest } = r;
    setForm(rest);
    setOpen(true);
  };

  const list = useMemo(() => {
    const lq = query.trim().toLowerCase();
    return data.reviews
      .filter((r) => (filter === "ALL" ? true : filter === "PUBLISHED" ? r.published : !r.published))
      .filter((r) => `${r.client} ${r.model} ${r.quote}`.toLowerCase().includes(lq));
  }, [data.reviews, filter, query]);

  const save = () => {
    if (!form.client.trim() || !form.quote.trim()) return notify("Le nom et le témoignage sont requis", "warn");
    if (editing) {
      update("reviews", (l) => l.map((r) => (r.id === editing.id ? { ...editing, ...form } : r)));
      notify(`Avis de ${form.client} mis à jour`);
    } else {
      update("reviews", (l) => [{ id: uid("rv"), ...form }, ...l]);
      notify(`Avis de ${form.client} ajouté`);
    }
    setOpen(false);
  };

  return (
    <>
      <PageHead kicker="Confidences" title="Avis & témoignages" sub="Retours d'essayage et confidences de nos mariées publiés sur la vitrine.">
        <button type="button" className="cd-btn cd-btn-dark" onClick={openCreate}>
          <Plus size={16} /> Ajouter un avis
        </button>
      </PageHead>

      <div className="cd-toolbar" data-anim>
        <Chips<Filter>
          value={filter}
          onChange={setFilter}
          items={[
            { id: "ALL", label: "Tous", count: data.reviews.length },
            { id: "PUBLISHED", label: "Publiés", count: data.reviews.filter((r) => r.published).length },
            { id: "DRAFT", label: "Masqués", count: data.reviews.filter((r) => !r.published).length },
          ]}
        />
        <Field21 className="cd-toolbar-search" label="Cliente, robe…" icon={Search} value={query} onChange={setQuery} />
      </div>

      {list.length === 0 ? (
        <Empty icon={Quote} title="Aucun témoignage" text="Ajoutez une confidence client pour enrichir le livre d'or." />
      ) : (
        <div className="cd-grid-list">
          {list.map((r) => (
            <article key={r.id} className={cx("cd-card cd-review-card", !r.published && "is-off")} data-anim>
              <div className="cd-row-between">
                <div className="cd-review-author">
                  <img src={r.avatar} alt={r.client} />
                  <div>
                    <h3 className="cd-h3">{r.client}</h3>
                    <small className="cd-muted">{r.model}</small>
                  </div>
                </div>
                <Stars value={r.rating} />
              </div>

              <p className="cd-review-quote">« {r.quote} »</p>

              <div className="cd-row-between cd-card-foot">
                <label className="cd-switch-label">
                  <Switch
                    checked={r.published}
                    label="Publier"
                    onChange={(v) => update("reviews", (l) => l.map((x) => (x.id === r.id ? { ...x, published: v } : x)))}
                  />
                  {r.published ? "Publié" : "Masqué"}
                </label>
                <div className="cd-inline">
                  <button type="button" className="cd-icon-btn cd-icon-btn-sm" onClick={() => openEdit(r)} aria-label="Modifier">
                    <Pencil size={14} />
                  </button>
                  <button type="button" className="cd-icon-btn cd-icon-btn-sm" onClick={() => setToDelete(r)} aria-label="Supprimer">
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      <Modal
        open={open}
        title={editing ? "Modifier le témoignage" : "Nouveau témoignage"}
        sub="Les étoiles utilisent FontAwesome et s'affichent sur la vitrine"
        onClose={() => setOpen(false)}
        onSubmit={save}
        footer={
          <>
            <button type="button" className="cd-btn cd-btn-ghost" onClick={() => setOpen(false)}>
              Annuler
            </button>
            <button type="submit" className="cd-btn cd-btn-dark">
              Enregistrer
            </button>
          </>
        }
      >
        <div className="cd-form-grid">
          <Field21 label="Cliente (ex. Inès M.)" icon={User} value={form.client} onChange={(v) => set("client", v)} required autoFocus />
          <Field21 label="Modèle / Collection" icon={Gem} value={form.model} onChange={(v) => set("model", v)} />
          <div className="cd-span-2 cd-row-between" style={{ padding: "4px 2px" }}>
            <small className="cd-muted">Note attribuée</small>
            <Stars value={form.rating} onChange={(v) => set("rating", v)} size={18} />
          </div>
          <Field20 className="cd-span-2" label="Confidence de la cliente" value={form.quote} onChange={(v) => set("quote", v)} multiline rows={3} />
          <Field21 className="cd-span-2" label="Portrait (URL)" icon={ImageIcon} value={form.avatar} onChange={(v) => set("avatar", v)} />
        </div>
        <div className="cd-thumbs">
          {AVATARS.map((src) => (
            <button key={src} type="button" className={cx(form.avatar === src && "is-active")} onClick={() => set("avatar", src)} aria-label="Choisir ce portrait">
              <img src={src} alt="" loading="lazy" />
            </button>
          ))}
        </div>
        <div className="cd-switch-row">
          <label className="cd-switch-label">
            <Switch checked={form.published} onChange={(v) => set("published", v)} label="Publier" /> Publier sur le site
          </label>
        </div>
      </Modal>

      <Confirm
        open={!!toDelete}
        text={`Supprimer le témoignage de ${toDelete?.client} ?`}
        onCancel={() => setToDelete(null)}
        onConfirm={() => {
          update("reviews", (l) => l.filter((r) => r.id !== toDelete?.id));
          notify("Témoignage supprimé");
          setToDelete(null);
        }}
      />
    </>
  );
}
