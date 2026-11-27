import React, { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Image as ImageIcon, Layers, Pencil, Plus, RotateCcw, Sparkles, Tag, Trash2, Upload, X } from "lucide-react";
import { BtnLearnMore, Confirm, Empty, Field21, Modal, PageHead } from "../ui";
import { useDash } from "../store";
import {
  DRESS_CATEGORIES,
  getCatalogCategories,
  getCatalogProducts,
  saveCatalogCategories,
  slugifyCategoryKey,
  products as allCatalogProducts,
  type DressCategoryTab,
} from "@/data/catalog";

const ACCENT_PRESETS = [
  { label: "Taupe Olive", hex: "#74634f" },
  { label: "Mulberry Wine", hex: "#3f2028" },
  { label: "Olive Oscuro", hex: "#29251c" },
  { label: "Pierre Douce", hex: "#575046" },
  { label: "Sable Doré", hex: "#9f8a74" },
];

const ATELIER_IMAGE_PRESETS = [
  { label: "Mariée Sirène Aurore", path: "/couture/wedding8.webp" },
  { label: "Robe Nuptiale Céleste", path: "/couture/wedding7.webp" },
  { label: "Silhouette Palais d'Apparat", path: "/couture/party-dress18.webp" },
  { label: "Grâce Minimaliste Émeraude", path: "/couture/party-dress19.webp" },
  { label: "Gala Étoile d'Or", path: "/couture/party-dress14.webp" },
  { label: "Pagne Royal & Or", path: "/couture/other-robes3.webp" },
  { label: "Cocktail Rubis Impérial", path: "/couture/party-dress12.webp" },
  { label: "Voile Brodé Cathédrale", path: "/couture/wedding11.webp" },
];

export default function Categories() {
  const { notify } = useDash();
  const [categories, setCategories] = useState<DressCategoryTab[]>(() =>
    getCatalogCategories()
  );
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<DressCategoryTab | null>(null);
  const [toDelete, setToDelete] = useState<DressCategoryTab | null>(null);

  const [label, setLabel] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [accent, setAccent] = useState(ACCENT_PRESETS[0].hex);
  const [image, setImage] = useState(ATELIER_IMAGE_PRESETS[0].path);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleDeviceUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      notify("Le fichier doit être une image (PNG, JPG, WEBP, etc.)", "warn");
      return;
    }
    const reader = new FileReader();
    reader.onload = (event) => {
      const dataUrl = event.target?.result as string;
      if (dataUrl) {
        setImage(dataUrl);
        notify(`Image « ${file.name} » importée depuis votre appareil`);
      }
    };
    reader.readAsDataURL(file);
  };

  useEffect(() => {
    const sync = () => setCategories(getCatalogCategories());
    window.addEventListener("catalog-categories-updated", sync);
    return () => window.removeEventListener("catalog-categories-updated", sync);
  }, []);

  const openCreate = () => {
    setEditing(null);
    setLabel("");
    setSubtitle("");
    setAccent(ACCENT_PRESETS[0].hex);
    setImage(ATELIER_IMAGE_PRESETS[Math.min(categories.length, ATELIER_IMAGE_PRESETS.length - 1)].path);
    setOpen(true);
  };

  const openEdit = (cat: DressCategoryTab) => {
    setEditing(cat);
    setLabel(cat.label);
    setSubtitle(cat.subtitle);
    setAccent(cat.accent || ACCENT_PRESETS[0].hex);
    setImage(cat.image || ATELIER_IMAGE_PRESETS[0].path);
    setOpen(true);
  };

  const handleSave = () => {
    if (!label.trim()) {
      return notify("Le nom de la catégorie est requis", "warn");
    }
    const cleanSubtitle =
      subtitle.trim() ||
      "Différents types de tenues sur-mesure réalisées par l'atelier";
    const cleanImage = image.trim() || ATELIER_IMAGE_PRESETS[0].path;

    if (editing) {
      const next = categories.map((c) =>
        c.key === editing.key
          ? { ...c, label: label.trim(), subtitle: cleanSubtitle, accent, image: cleanImage }
          : c
      );
      setCategories(next);
      saveCatalogCategories(next);
      notify(`Catégorie « ${label.trim()} » mise à jour dans le Grand Catalogue et le Carrousel`);
    } else {
      let key = slugifyCategoryKey(label.trim());
      if (categories.some((c) => c.key === key)) {
        key = `${key}-${Date.now().toString(36).slice(-3)}`;
      }
      const newCat: DressCategoryTab = {
        key,
        label: label.trim(),
        subtitle: cleanSubtitle,
        accent,
        image: cleanImage,
        count: 4,
        btnText: `Explorer « ${label.trim()} »`,
      };
      const next = [...categories, newCat];
      setCategories(next);
      saveCatalogCategories(next);
      notify(
        `Catégorie « ${label.trim()} » ajoutée au catalogue et au carrousel des collections`
      );
    }
    setOpen(false);
  };

  const handleResetDefaults = () => {
    setCategories(DRESS_CATEGORIES);
    saveCatalogCategories(DRESS_CATEGORIES);
    notify("Les 4 catégories principales ont été restaurées");
  };

  const getCountForCategory = (cat: DressCategoryTab) => {
    const prods = getCatalogProducts();
    return prods.filter((p) => p.categoryKey === cat.key).length;
  };

  return (
    <>
      <PageHead
        kicker="Grand Catalogue"
        title="Catégories de Réalisations"
        sub="Gérez les catégories qui s'affichent directement dans la barre de filtres du Grand Catalogue."
      >
        <div className="cd-inline">
          <button
            type="button"
            className="cd-btn cd-btn-ghost"
            onClick={handleResetDefaults}
            title="Restaurer les 4 catégories par défaut"
          >
            <RotateCcw size={15} /> 4 Catégories par défaut
          </button>
          <button type="button" className="cd-btn cd-btn-dark" onClick={openCreate}>
            <Plus size={16} /> Ajouter une catégorie
          </button>
        </div>
      </PageHead>

      {categories.length === 0 ? (
        <Empty
          icon={Layers}
          title="Aucune catégorie"
          text="Ajoutez une catégorie pour l'afficher dans le Grand Catalogue."
        />
      ) : (
        <div className="cd-excellence-grid">
          {categories.map((cat, idx) => {
            const count = getCountForCategory(cat);
            const imageSrc =
              cat.image ||
              ATELIER_IMAGE_PRESETS[idx % ATELIER_IMAGE_PRESETS.length].path;

            return (
              <article
                key={cat.key}
                className="cd-excellence-card"
                data-anim
                onClick={() => openEdit(cat)}
              >
                {/* 1. Couche Média avec expansion dynamique 100% au survol */}
                <div className="cd-excellence-media">
                  <img
                    src={imageSrc}
                    alt={cat.label}
                    className="cd-excellence-img"
                    loading="lazy"
                    decoding="async"
                  />
                  <div className="cd-excellence-shade" />
                </div>

                {/* 2. Badges supérieurs en verre dépoli (Frosted Glass) */}
                <div className="cd-excellence-top-bar">
                  <span className="cd-excellence-pill">
                    <Sparkles size={12} />
                    <span>Catégorie 0{idx + 1}</span>
                  </span>
                  <span className="cd-excellence-count-pill">
                    {count} {count > 1 ? "créations" : "création"}
                  </span>
                </div>

                {/* 3. Zone de contenu inférieure façon « L'Excellence du Sur-Mesure » */}
                <div className="cd-excellence-content">
                  <div className="cd-excellence-text-group">
                    <h3 className="cd-excellence-heading">{cat.label}</h3>
                    <p className="cd-excellence-sub">
                      {cat.subtitle ||
                        "Créations sur-mesure de haute couture conçues par l'atelier"}
                    </p>
                  </div>

                  <div className="cd-excellence-meta">
                    <code className="cd-excellence-key">clé: {cat.key}</code>
                    <span style={{ fontSize: "0.75rem", opacity: 0.85 }}>
                      Maison Incandescence
                    </span>
                  </div>

                  <div className="cd-excellence-actions">
                    <button
                      type="button"
                      className="cd-excellence-btn-edit"
                      onClick={(e) => {
                        e.stopPropagation();
                        openEdit(cat);
                      }}
                    >
                      <Pencil size={14} />
                      <span>Modifier la catégorie</span>
                    </button>

                    {categories.length > 1 && (
                      <button
                        type="button"
                        className="cd-excellence-btn-del"
                        onClick={(e) => {
                          e.stopPropagation();
                          setToDelete(cat);
                        }}
                        aria-label="Supprimer la catégorie"
                        title="Supprimer la catégorie"
                      >
                        <Trash2 size={15} />
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <Modal
        open={open}
        title={
          editing
            ? `Modifier « ${editing.label} »`
            : "Nouvelle catégorie du Grand Catalogue"
        }
        sub="Apparaît instantanément dans la ligne réservée aux noms des catégories sur la page Catalogue"
        onClose={() => setOpen(false)}
        onSubmit={handleSave}
        footer={
          <>
            <BtnLearnMore
              type="button"
              variant="ghost"
              icon={ArrowLeft}
              onClick={() => setOpen(false)}
            >
              Annuler
            </BtnLearnMore>
            <BtnLearnMore
              type="submit"
              variant="dark"
              icon={ArrowRight}
            >
              Enregistrer la catégorie
            </BtnLearnMore>
          </>
        }
      >
        <div className="cd-form-grid">
          <Field21
            className="cd-span-2"
            label="Nom de la catégorie (affiché dans la barre du catalogue et le carrousel)"
            icon={Tag}
            value={label}
            onChange={setLabel}
            required
            autoFocus
          />
          <Field21
            className="cd-span-2"
            label="Types de tenues réalisées dans cette catégorie"
            icon={Layers}
            value={subtitle}
            onChange={setSubtitle}
          />
          <div className="cd-span-2">
            <Field21
              label="Image de la catégorie (affichée dans le carrousel 3D d'accueil)"
              icon={ImageIcon}
              value={image.startsWith("data:") ? "[Image importée depuis l'appareil]" : image}
              onChange={setImage}
              placeholder="/couture/wedding8.webp ou URL d'image"
            />

            {/* Input fichier caché pour importer depuis l'appareil */}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              style={{ display: "none" }}
              onChange={handleDeviceUpload}
            />

            {/* Zone d'importation appareil & aperçu */}
            <div className="cd-upload-device-zone">
              <button
                type="button"
                className="cd-btn-device-upload"
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload size={16} />
                <span>Importer une photo directement depuis votre appareil</span>
              </button>

              {image && (
                <div className="cd-image-preview-badge">
                  <div className="cd-image-preview-thumb">
                    <img src={image} alt="Aperçu sélectionné" />
                  </div>
                  <div className="cd-image-preview-info">
                    <span className="cd-image-preview-title">
                      {image.startsWith("data:")
                        ? "Photo importée depuis votre appareil"
                        : image.split("/").pop()}
                    </span>
                    <span className="cd-image-preview-sub">
                      Affichée dans la vignette et le carrousel 3D
                    </span>
                  </div>
                  <button
                    type="button"
                    className="cd-image-preview-clear"
                    onClick={() => setImage("")}
                    title="Retirer cette image"
                  >
                    <X size={14} />
                  </button>
                </div>
              )}
            </div>

            {/* Suggestions rapides d'étoffes et tenues de l'atelier */}
            <div style={{ marginTop: "1.2rem" }}>
              <span
                style={{
                  display: "block",
                  fontSize: "0.76rem",
                  fontWeight: 600,
                  marginBottom: "0.45rem",
                  opacity: 0.8,
                }}
              >
                Ou sélectionner parmi les créations phares de l&apos;atelier :
              </span>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fill, minmax(72px, 1fr))",
                  gap: "0.5rem",
                }}
              >
                {ATELIER_IMAGE_PRESETS.map((preset) => {
                  const isSelected = image === preset.path;
                  return (
                    <button
                      key={preset.path}
                      type="button"
                      onClick={() => setImage(preset.path)}
                      title={preset.label}
                      style={{
                        position: "relative",
                        aspectRatio: "3/4",
                        borderRadius: "8px",
                        overflow: "hidden",
                        border: isSelected
                          ? "2px solid #d8c8b8"
                          : "1px solid rgba(116,99,79,0.25)",
                        boxShadow: isSelected
                          ? "0 0 0 2px #74634f"
                          : "none",
                        cursor: "pointer",
                        padding: 0,
                        background: "#181512",
                        transition: "transform 0.18s ease, border-color 0.18s ease",
                      }}
                    >
                      <img
                        src={preset.path}
                        alt={preset.label}
                        style={{
                          width: "100%",
                          height: "100%",
                          objectFit: "cover",
                        }}
                      />
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        <div style={{ marginTop: "1rem" }}>
          <span
            style={{
              display: "block",
              fontSize: "0.78rem",
              fontWeight: 600,
              marginBottom: "0.5rem",
              opacity: 0.8,
            }}
          >
            Nuance d&apos;accentuation :
          </span>
          <div style={{ display: "flex", gap: "0.6rem", flexWrap: "wrap" }}>
            {ACCENT_PRESETS.map((preset) => (
              <button
                key={preset.hex}
                type="button"
                onClick={() => setAccent(preset.hex)}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "0.45rem",
                  padding: "0.38rem 0.75rem",
                  borderRadius: "999px",
                  border:
                    accent === preset.hex
                      ? "2px solid #29251c"
                      : "1px solid rgba(116,99,79,0.25)",
                  background:
                    accent === preset.hex
                      ? "rgba(116,99,79,0.16)"
                      : "transparent",
                  cursor: "pointer",
                  fontSize: "0.78rem",
                  fontWeight: 600,
                }}
              >
                <span
                  style={{
                    width: 14,
                    height: 14,
                    borderRadius: "50%",
                    backgroundColor: preset.hex,
                    display: "inline-block",
                  }}
                />
                <span>{preset.label}</span>
              </button>
            ))}
          </div>
        </div>
      </Modal>

      <Confirm
        open={!!toDelete}
        text={`Retirer la catégorie « ${toDelete?.label} » de la barre du Grand Catalogue ?`}
        onCancel={() => setToDelete(null)}
        onConfirm={() => {
          if (toDelete) {
            const next = categories.filter((c) => c.key !== toDelete.key);
            setCategories(next);
            saveCatalogCategories(next);
            notify(`Catégorie « ${toDelete.label} » retirée`);
          }
          setToDelete(null);
        }}
      />
    </>
  );
}
