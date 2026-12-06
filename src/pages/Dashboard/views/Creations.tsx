import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { HexColorInput, HexColorPicker } from "react-colorful";
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Check,
  Clock3,
  Euro,
  Eye,
  Gem,
  Hash,
  Heart,
  ImageIcon,
  Layers,
  Palette,
  Pencil,
  Plus,
  Ruler,
  Search,
  Sparkles,
  Tag,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import {
  BtnLearnMore,
  Chips,
  Confirm,
  Empty,
  Field20,
  Field21,
  Modal,
  PageHead,
  Select21,
  Switch,
  cx,
} from "../ui";
import { CATEGORY_LABEL, euro, uid, useDash, type Category, type Creation } from "../store";
import {
  getCatalogCategories,
  getCatalogProducts,
  saveCatalogProducts,
  type DressCategoryTab,
  type Product,
} from "@/data/catalog";

type Filter = "ALL" | Category;

const IMAGES = [
  "/couture/wedding1.webp",
  "/couture/wedding3.webp",
  "/couture/wedding6.webp",
  "/couture/wedding7.webp",
  "/couture/wedding9.webp",
  "/couture/party-dress2.webp",
  "/couture/party-dress4.webp",
  "/couture/party-dress9.webp",
  "/couture/party-dress14.webp",
  "/couture/other-robes1.webp",
  "/couture/other-robes5.webp",
  "/couture/other-robes10.webp",
  "/couture/other-robes18.webp",
];

const PRESET_COLORS = [
  { name: "Ivoire Pur", hex: "#faf6ee" },
  { name: "Champagne", hex: "#ede3d4" },
  { name: "Or Pâle", hex: "#d4af37" },
  { name: "Noir Obsidienne", hex: "#1c1915" },
  { name: "Bordeaux Velours", hex: "#5a1f28" },
  { name: "Émeraude", hex: "#1b4d3e" },
  { name: "Bleu Nuit", hex: "#1c2b45" },
  { name: "Rose Poudré", hex: "#e5c5c0" },
];

const ALL_SIZES = ["Sur-Mesure", "34 / 36", "38 / 40", "42 / 44", "46+"];

const empty = (defaultCat = "wedding"): Omit<Creation, "id"> => ({
  title: "",
  category: defaultCat,
  price: 0,
  fabric: "",
  hours: 0,
  image: IMAGES[0],
  featured: false,
  available: true,
  modelRef: "",
  description: "",
  fittings: "3 Séances Privées",
  leadTime: "Confection sur-mesure sous 4 à 6 semaines",
  structureNote: "",
  colors: [
    { name: "Ivoire Pur", hex: "#faf6ee" },
    { name: "Champagne", hex: "#ede3d4" },
  ],
  sizes: ["Sur-Mesure", "34 / 36", "38 / 40", "42 / 44"],
});

export default function Creations() {
  const { data, update, intent, clearIntent, notify, privateMode } = useDash();
  const [dynamicCategories, setDynamicCategories] = useState<DressCategoryTab[]>(() =>
    getCatalogCategories()
  );
  const [filter, setFilter] = useState<Filter>("ALL");
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<Creation | null>(null);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<Omit<Creation, "id">>(() =>
    empty(dynamicCategories[0]?.key || "wedding")
  );
  const [toDelete, setToDelete] = useState<Creation | null>(null);
  const [newColorName, setNewColorName] = useState("");
  const [newColorHex, setNewColorHex] = useState("#d4af37");
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [palettePos, setPalettePos] = useState<{ top: number; left: number }>({ top: 0, left: 0 });
  const paletteBtnRef = useRef<HTMLButtonElement>(null);
  const palettePopRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const updatePalettePos = () => {
    const btn = paletteBtnRef.current;
    if (!btn) return;
    const rect = btn.getBoundingClientRect();
    const popW = 296;
    const popH = 352;
    const spaceBelow = window.innerHeight - rect.bottom;
    const top =
      spaceBelow < popH + 12 && rect.top > popH + 12
        ? Math.max(12, rect.top - popH - 8)
        : Math.min(window.innerHeight - popH - 12, rect.bottom + 8);
    const left = Math.max(12, Math.min(rect.right - popW, window.innerWidth - popW - 12));
    setPalettePos({ top, left });
  };

  useEffect(() => {
    if (!paletteOpen) return;
    updatePalettePos();
    const onDocDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (!palettePopRef.current?.contains(t) && !paletteBtnRef.current?.contains(t)) {
        setPaletteOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        setPaletteOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocDown);
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("resize", updatePalettePos);
    window.addEventListener("scroll", updatePalettePos, true);
    return () => {
      document.removeEventListener("mousedown", onDocDown);
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("resize", updatePalettePos);
      window.removeEventListener("scroll", updatePalettePos, true);
    };
  }, [paletteOpen]);

  const commitCustomColor = () => {
    const hex = newColorHex.startsWith("#") ? newColorHex : `#${newColorHex}`;
    const name = newColorName.trim() || `Nuance ${hex.toUpperCase()}`;
    set("colors", [...(form.colors || []), { name, hex }]);
    setNewColorName("");
    setPaletteOpen(false);
  };

  useEffect(() => {
    const sync = () => setDynamicCategories(getCatalogCategories());
    window.addEventListener("catalog-categories-updated", sync);
    return () => window.removeEventListener("catalog-categories-updated", sync);
  }, []);

  const openCreate = () => {
    setEditing(null);
    setForm(empty(dynamicCategories[0]?.key || "wedding"));
    setOpen(true);
  };

  const openEdit = (c: Creation) => {
    setEditing(c);
    const { id: _id, ...rest } = c;
    setForm({
      ...empty(c.category),
      ...rest,
      colors: rest.colors && rest.colors.length > 0 ? rest.colors : empty(c.category).colors,
      sizes: rest.sizes && rest.sizes.length > 0 ? rest.sizes : empty(c.category).sizes,
    });
    setOpen(true);
  };

  useEffect(() => {
    if (!intent) return;
    if (intent === "create") openCreate();
    else if (intent.startsWith("search:")) setQuery(intent.slice(7));
    else if (intent.startsWith("open:")) {
      const c = data.creations.find((x) => x.id === intent.slice(5));
      if (c) openEdit(c);
    }
    clearIntent();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [intent]);

  const matchesCategory = (creationCat: string, currentFilter: string) => {
    if (currentFilter === "ALL") return true;
    if (creationCat === currentFilter) return true;
    if (currentFilter === "wedding" && creationCat === "MARIEE") return true;
    if (currentFilter === "party" && creationCat === "GALA") return true;
    if (currentFilter === "cocktail" && creationCat === "COCKTAIL") return true;
    if (currentFilter === "bespoke" && creationCat === "CORTEGE") return true;
    if (currentFilter === "MARIEE" && creationCat === "wedding") return true;
    if (currentFilter === "GALA" && creationCat === "party") return true;
    if (currentFilter === "COCKTAIL" && creationCat === "cocktail") return true;
    if (currentFilter === "CORTEGE" && creationCat === "bespoke") return true;
    return false;
  };

  const list = useMemo(
    () =>
      data.creations.filter(
        (c) =>
          matchesCategory(c.category, filter) &&
          `${c.title} ${c.fabric}`.toLowerCase().includes(query.trim().toLowerCase())
      ),
    [data.creations, filter, query]
  );

  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) =>
    setForm((f) => ({ ...f, [k]: v }));

  const compressImageFile = (file: File, onDone: (dataUrl: string) => void) => {
    const reader = new FileReader();
    reader.onload = (event) => {
      const raw = event.target?.result as string;
      if (!raw) return;
      const img = new Image();
      img.onload = () => {
        const maxDim = 920;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const ratio = Math.min(maxDim / width, maxDim / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) return onDone(raw);
        ctx.drawImage(img, 0, 0, width, height);
        const compressed = canvas.toDataURL("image/webp", 0.82);
        onDone(compressed.startsWith("data:image/webp") ? compressed : canvas.toDataURL("image/jpeg", 0.82));
      };
      img.onerror = () => onDone(raw);
      img.src = raw;
    };
    reader.readAsDataURL(file);
  };

  const handleDeviceUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      notify("Le fichier doit être une image (PNG, JPG, WEBP, etc.)", "warn");
      return;
    }
    compressImageFile(file, (dataUrl) => {
      set("image", dataUrl);
      notify(`Image « ${file.name} » importée et optimisée`);
    });
  };

  const [isDraggingFile, setIsDraggingFile] = useState(false);

  const handleDropFile = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingFile(false);
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      notify("Le fichier doit être une image (PNG, JPG, WEBP, etc.)", "warn");
      return;
    }
    compressImageFile(file, (dataUrl) => {
      set("image", dataUrl);
      notify(`Image « ${file.name} » importée et optimisée`);
    });
  };

  const save = () => {
    if (!form.title.trim()) return notify("Le nom de la création est requis", "warn");

    // 1. Mise à jour du store interne Dashboard
    let creationId = editing?.id;
    if (editing) {
      update("creations", (l) =>
        l.map((c) => (c.id === editing.id ? { ...editing, ...form } : c))
      );
      notify(`« ${form.title} » mise à jour`);
    } else {
      creationId = uid("cr");
      update("creations", (l) => [{ id: creationId!, ...form }, ...l]);
      notify(`« ${form.title} » ajoutée au catalogue`);
    }

    // 2. Synchronisation directe avec le Grand Catalogue public
    try {
      const existingProds = getCatalogProducts();
      const selectedCat = dynamicCategories.find((c) => c.key === form.category);
      const catName =
        selectedCat?.label || CATEGORY_LABEL[form.category] || "Création Haute Couture";

      const resolvedColors =
        form.colors && form.colors.length > 0
          ? form.colors
          : [
              { name: "Ivoire Pur", hex: "#faf6ee" },
              { name: "Champagne", hex: "#ede3d4" },
            ];
      const resolvedSizes =
        form.sizes && form.sizes.length > 0
          ? form.sizes
          : ["Sur-Mesure", "34 / 36", "38 / 40", "42 / 44"];
      const craftHoursLabel = form.hours > 0 ? `${form.hours}h Façon Main` : undefined;
      const customSpecs = {
        fabric: form.fabric?.trim() || undefined,
        craftHours: craftHoursLabel,
        fittings: form.fittings?.trim() || undefined,
        structureNote: form.structureNote?.trim() || undefined,
        leadTime: form.leadTime?.trim() || undefined,
      };
      const resolvedLongDesc =
        form.description?.trim() ||
        `Pièce d'exception nécessitant ${form.hours || 40} heures de travail main. ${form.fabric ? `Matières nobles : ${form.fabric}.` : ""}`;
      const resolvedShortDesc = form.description?.trim()
        ? form.description.trim().slice(0, 120)
        : form.fabric
        ? `Étoffes : ${form.fabric}`
        : "Création sur-mesure de l'Atelier Incandescence.";

      if (editing) {
        const found = existingProds.find(
          (p) =>
            p.name.toLowerCase() === editing.title.toLowerCase() ||
            p.id === Number(editing.id.replace(/\D/g, ""))
        );
        if (found) {
          const updated = existingProds.map((p) =>
            p.id === found.id
              ? {
                  ...p,
                  name: form.title,
                  categoryKey: form.category,
                  category: catName,
                  price: form.price ? `Sur-Mesure · ${form.price} XAF` : p.price,
                  image: form.image || p.image,
                  badge: form.featured ? "Coup de Cœur" : p.badge,
                  description: resolvedShortDesc,
                  longDescription: resolvedLongDesc,
                  model: form.modelRef?.trim() || p.model,
                  sizes: resolvedSizes,
                  colors: resolvedColors,
                  coutureSpecs: { ...p.coutureSpecs, ...customSpecs },
                }
              : p
          );
          saveCatalogProducts(updated);
        } else {
          const newProdId = Math.max(100, ...existingProds.map((p) => p.id)) + 1;
          const newProduct: Product = {
            id: newProdId,
            name: form.title,
            price: `Sur-Mesure · ${form.price || 950} XAF`,
            category: catName,
            categoryKey: form.category,
            color: "bg-gradient-product-1",
            image: form.image,
            badge: form.featured ? "Coup de Cœur" : "Nouvelle Création",
            description: resolvedShortDesc,
            longDescription: resolvedLongDesc,
            model: form.modelRef?.trim() || `ATELIER-${newProdId}`,
            sizes: resolvedSizes,
            colors: resolvedColors,
            rating: 5,
            reviewsCount: 1,
            coutureSpecs: customSpecs,
          };
          saveCatalogProducts([newProduct, ...existingProds]);
        }
      } else {
        const newProdId = Math.max(100, ...existingProds.map((p) => p.id)) + 1;
        const newProduct: Product = {
          id: newProdId,
          name: form.title,
          price: `Sur-Mesure · ${form.price || 950} XAF`,
          category: catName,
          categoryKey: form.category,
          color: "bg-gradient-product-1",
          image: form.image,
          badge: form.featured ? "Coup de Cœur" : "Nouvelle Création",
          description: resolvedShortDesc,
          longDescription: resolvedLongDesc,
          model: form.modelRef?.trim() || `ATELIER-${newProdId}`,
          sizes: resolvedSizes,
          colors: resolvedColors,
          rating: 5,
          reviewsCount: 1,
          coutureSpecs: customSpecs,
        };
        saveCatalogProducts([newProduct, ...existingProds]);
      }
    } catch (err) {
      console.error("Erreur de synchronisation catalogue :", err);
    }

    setOpen(false);
  };

  const countForFilter = (c: Filter) =>
    c === "ALL"
      ? data.creations.length
      : data.creations.filter((x) => matchesCategory(x.category, c)).length;

  const categoryOptions = useMemo(() => {
    const list = dynamicCategories.map((c) => ({
      value: c.key,
      label: c.label,
    }));
    // Assure qu'une éventuelle clé héritée reste sélectionnable si nécessaire
    if (form.category && !list.some((o) => o.value === form.category)) {
      list.unshift({
        value: form.category,
        label: CATEGORY_LABEL[form.category] || form.category,
      });
    }
    return list;
  }, [dynamicCategories, form.category]);

  const chipFilters = useMemo(() => {
    const items: { id: Filter; label: string; count?: number }[] = [
      { id: "ALL", label: "Toutes", count: data.creations.length },
    ];
    dynamicCategories.forEach((c) => {
      items.push({
        id: c.key,
        label: c.label,
        count: countForFilter(c.key),
      });
    });
    return items;
  }, [dynamicCategories, data.creations]);

  const getCategoryDisplayLabel = (catKey: string) => {
    const found = dynamicCategories.find((c) => c.key === catKey);
    if (found) return found.label;
    return CATEGORY_LABEL[catKey] || catKey;
  };

  return (
    <>
      <PageHead
        kicker="Catalogue"
        title="Créations & Collections"
        sub="Les pièces signatures de la Maison, leurs étoffes et leurs heures de travail main."
      >
        <button type="button" className="cd-btn cd-btn-dark" onClick={openCreate}>
          <Plus size={16} /> Nouvelle création
        </button>
      </PageHead>

      <div className="cd-toolbar" data-anim>
        <Chips<Filter>
          value={filter}
          onChange={setFilter}
          items={chipFilters}
        />
        <Field21
          className="cd-toolbar-search"
          label="Rechercher une création"
          icon={Search}
          value={query}
          onChange={setQuery}
        />
      </div>

      {list.length === 0 ? (
        <Empty
          icon={Gem}
          title="Aucune création dans cette catégorie"
          text="Vous pouvez ajouter la première tenue de cette ligne via le bouton « Nouvelle création » ci-dessus."
        />
      ) : (
        <div className="cd-grid-cards">
          {list.map((c) => (
            <article
              key={c.id}
              className={cx("cd-creation", !c.available && "is-off")}
              data-anim
            >
              <img src={c.image} alt={c.title} loading="lazy" />
              <button
                type="button"
                className={cx("cd-heart", c.featured && "is-on")}
                onClick={() =>
                  update("creations", (l) =>
                    l.map((x) => (x.id === c.id ? { ...x, featured: !x.featured } : x))
                  )
                }
                aria-label="Mettre en vitrine"
              >
                <Heart size={16} />
              </button>
              <div className="cd-creation-body">
                <span className="cd-creation-cat">{getCategoryDisplayLabel(c.category)}</span>
                <h3>{c.title}</h3>
                <p>{c.fabric || "Étoffe sur-mesure"}</p>
                <div className="cd-creation-meta">
                  <span>
                    <Tag size={13} /> dès{" "}
                    <b>{privateMode ? "•••" : `${euro(c.price)} XAF`}</b>
                  </span>
                  <span>
                    <Clock3 size={13} /> {c.hours} h
                  </span>
                </div>
                <div className="cd-creation-actions">
                  <label className="cd-switch-label">
                    <Switch
                      checked={c.available}
                      label="Disponible"
                      onChange={(v) =>
                        update("creations", (l) =>
                          l.map((x) => (x.id === c.id ? { ...x, available: v } : x))
                        )
                      }
                    />
                    {c.available ? "En vitrine" : "Masquée"}
                  </label>
                  <div className="cd-inline">
                    <button
                      type="button"
                      className="cd-icon-btn cd-icon-btn-sm cd-glass"
                      onClick={() => openEdit(c)}
                      aria-label="Modifier"
                    >
                      <Pencil size={14} />
                    </button>
                    <button
                      type="button"
                      className="cd-icon-btn cd-icon-btn-sm cd-glass"
                      onClick={() => setToDelete(c)}
                      aria-label="Supprimer"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      <Modal
        open={open}
        title={editing ? "Modifier la création" : "Nouvelle création"}
        sub="Fiche catalogue synchronisée avec le Grand Catalogue et la vitrine publique"
        onClose={() => setOpen(false)}
        onSubmit={save}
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
              {editing ? "Mettre à jour la création" : "Enregistrer la création"}
            </BtnLearnMore>
          </>
        }
      >
        {/* Aperçu en direct de la fiche création */}
        <div className="cd-cr-preview">
          <div className="cd-cr-preview-thumb">
            <img src={form.image || IMAGES[0]} alt={form.title || "Aperçu création"} />
            {form.featured && (
              <span className="cd-cr-preview-heart" aria-label="Coup de cœur">
                <Heart size={11} fill="currentColor" />
              </span>
            )}
          </div>
          <div className="cd-cr-preview-meta">
            <div className="cd-cr-preview-top">
              <span className="cd-cr-preview-cat">
                {categoryOptions.find((c) => c.value === form.category)?.label ?? "Haute Couture"}
              </span>
              <span className={cx("cd-cr-preview-state", form.available ? "is-live" : "is-draft")}>
                <i aria-hidden="true" />
                {form.available ? "Visible en vitrine" : "Brouillon privé"}
              </span>
            </div>
            <strong className="cd-cr-preview-title">
              {form.title.trim() || "Nouvelle pièce sur-mesure"}
            </strong>
            <p className="cd-cr-preview-fabric">
              {form.fabric.trim() || "Soie, dentelle fine & broderies main"}
            </p>
            <div className="cd-cr-preview-stats">
              <span>
                <Euro size={12} />
                <strong>{form.price > 0 ? `${euro(form.price)} XAF` : "Sur devis"}</strong>
              </span>
              <span>
                <Clock3 size={12} />
                <strong>{form.hours > 0 ? `${form.hours} h` : "—"}</strong>
              </span>
            </div>
          </div>
        </div>

        {/* Section 1 : Identité & Tarification */}
        <div className="cd-cr-section">
          <div className="cd-cr-section-head">
            <span>Identité &amp; Savoir-faire</span>
            <i aria-hidden="true" />
          </div>
          <div className="cd-form-grid">
            <Field21
              className="cd-span-2"
              label="Nom de la création"
              icon={Gem}
              value={form.title}
              onChange={(v) => set("title", v)}
              required
              autoFocus
            />
            <Select21
              label="Catégorie / Ligne"
              icon={Layers}
              value={form.category}
              onChange={(v) => set("category", v as Category)}
              options={categoryOptions}
            />
            <Field21
              label="Prix de départ (XAF)"
              icon={Euro}
              type="number"
              min={0}
              value={String(form.price || "")}
              onChange={(v) => set("price", Number(v) || 0)}
            />
            <Field21
              className="cd-span-2"
              label="Étoffes & matières"
              icon={Layers}
              value={form.fabric}
              onChange={(v) => set("fabric", v)}
            />
            <Field21
              label="Heures de travail main"
              icon={Clock3}
              type="number"
              min={0}
              value={String(form.hours || "")}
              onChange={(v) => set("hours", Number(v) || 0)}
            />
            <Field21
              label="Image (URL)"
              icon={ImageIcon}
              value={form.image}
              onChange={(v) => set("image", v)}
            />
          </div>
        </div>

        {/* Section 2 : Fiche Détaillée & Popup Client */}
        <div className="cd-cr-section">
          <div className="cd-cr-section-head">
            <span>Fiche Détaillée &amp; Popup Client</span>
            <i aria-hidden="true" />
          </div>
          <div className="cd-form-grid">
            <Field21
              label="Référence"
              icon={Hash}
              value={form.modelRef || ""}
              onChange={(v) => set("modelRef", v)}
            />
            <Field21
              label="Accompagnement"
              icon={CalendarDays}
              value={form.fittings || ""}
              onChange={(v) => set("fittings", v)}
            />
            <Field21
              className="cd-span-2"
              label="Délai de confection"
              icon={Sparkles}
              value={form.leadTime || ""}
              onChange={(v) => set("leadTime", v)}
            />
          </div>

          <Field20
            label="Description éditoriale"
            multiline
            rows={3}
            value={form.description || ""}
            onChange={(v) => set("description", v)}
          />

          <Field20
            label="Architecture & finitions"
            multiline
            rows={2}
            value={form.structureNote || ""}
            onChange={(v) => set("structureNote", v)}
          />

          {/* Nuancier interactif avec palette react-colorful */}
          <div className="cd-cr-subbox">
            <div className="cd-cr-subbox-head">
              <Palette size={13} />
              <span>Nuancier de la tenue</span>
              <em>{(form.colors || []).length} teinte{(form.colors || []).length > 1 ? "s" : ""}</em>
            </div>

            {(form.colors || []).length > 0 && (
              <div className="cd-cr-swatches">
                {(form.colors || []).map((col, idx) => (
                  <span key={`${col.hex}-${idx}`} className="cd-cr-swatch-chip">
                    <i style={{ backgroundColor: col.hex }} aria-hidden="true" />
                    <span>{col.name}</span>
                    <button
                      type="button"
                      aria-label={`Retirer ${col.name}`}
                      onClick={() =>
                        set(
                          "colors",
                          (form.colors || []).filter((_, i) => i !== idx)
                        )
                      }
                    >
                      <X size={11} />
                    </button>
                  </span>
                ))}
              </div>
            )}

            <div className="cd-cr-preset-bar">
              <div className="cd-cr-preset-row">
                {PRESET_COLORS.map((preset) => {
                  const exists = (form.colors || []).some(
                    (c) => c.hex.toLowerCase() === preset.hex.toLowerCase()
                  );
                  return (
                    <button
                      key={preset.hex}
                      type="button"
                      className={cx("cd-cr-preset-dot", exists && "is-on")}
                      style={{ backgroundColor: preset.hex }}
                      title={exists ? `${preset.name} (ajoutée)` : `Ajouter ${preset.name}`}
                      aria-label={preset.name}
                      onClick={() => {
                        if (exists) {
                          set(
                            "colors",
                            (form.colors || []).filter(
                              (c) => c.hex.toLowerCase() !== preset.hex.toLowerCase()
                            )
                          );
                        } else {
                          set("colors", [...(form.colors || []), preset]);
                        }
                      }}
                    />
                  );
                })}
              </div>

              <button
                ref={paletteBtnRef}
                type="button"
                className={cx("cd-cr-color-btn cd-dd-hoverable", paletteOpen && "is-open")}
                onClick={() => {
                  updatePalettePos();
                  setPaletteOpen((v) => !v);
                }}
              >
                <span className="cd-cr-btn-swatch" style={{ backgroundColor: newColorHex }} aria-hidden="true" />
                <Plus size={13} />
                <span>Ajouter</span>
              </button>
            </div>

            {paletteOpen &&
              createPortal(
                <div
                  ref={palettePopRef}
                  className="cd-cr-palette-pop"
                  role="dialog"
                  aria-label="Palette de couleurs"
                  style={{ top: `${palettePos.top}px`, left: `${palettePos.left}px` }}
                >
                  <div className="cd-cr-palette-head">
                    <span>
                      <Palette size={13} /> Palette Couture
                    </span>
                    <button
                      type="button"
                      className="cd-cr-palette-close"
                      onClick={() => setPaletteOpen(false)}
                      aria-label="Fermer la palette"
                    >
                      <X size={14} />
                    </button>
                  </div>

                  <div className="cd-cr-palette-picker">
                    <HexColorPicker color={newColorHex} onChange={setNewColorHex} />
                  </div>

                  <div className="cd-cr-palette-hex-row">
                    <span className="cd-cr-palette-preview" style={{ backgroundColor: newColorHex }} />
                    <div className="cd-cr-palette-hex-wrap">
                      <label>HEX</label>
                      <HexColorInput
                        prefixed
                        color={newColorHex}
                        onChange={setNewColorHex}
                        aria-label="Code couleur hexadécimal"
                      />
                    </div>
                  </div>

                  <input
                    type="text"
                    className="cd-cr-color-input"
                    placeholder="Nom de la nuance (ex. Ivoire Pur)"
                    value={newColorName}
                    onChange={(e) => setNewColorName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        commitCustomColor();
                      }
                    }}
                  />

                  <button
                    type="button"
                    className="cd-cr-palette-confirm"
                    onClick={commitCustomColor}
                  >
                    <Check size={14} />
                    <span>Ajouter cette teinte</span>
                  </button>
                </div>,
                document.querySelector(".cd-root") ?? document.body
              )}
          </div>

          {/* Tailles / Coupes */}
          <div className="cd-cr-subbox">
            <div className="cd-cr-subbox-head">
              <Ruler size={13} />
              <span>Tailles / Coupes proposées</span>
              <em>{(form.sizes || []).length} sélectionnée{(form.sizes || []).length > 1 ? "s" : ""}</em>
            </div>
            <div className="cd-cr-sizes">
              {ALL_SIZES.map((sz) => {
                const active = (form.sizes || []).includes(sz);
                return (
                  <button
                    key={sz}
                    type="button"
                    className={cx("cd-cr-size-pill cd-dd-hoverable", active && "is-on")}
                    onClick={() => {
                      const curr = form.sizes || [];
                      if (active && curr.length > 1) {
                        set("sizes", curr.filter((x) => x !== sz));
                      } else if (!active) {
                        set("sizes", [...curr, sz]);
                      }
                    }}
                  >
                    <span className="cd-pillselect-dot" aria-hidden="true" />
                    <span>{sz}</span>
                    {active && <Check size={12} />}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Section 2 : Photographie & Galerie de l'Atelier */}
        <div className="cd-cr-section">
          <div className="cd-cr-section-head">
            <span>Photographie de la tenue</span>
            <i aria-hidden="true" />
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            style={{ display: "none" }}
            onChange={handleDeviceUpload}
          />

          <div
            className={cx("cd-cr-dropzone cd-dd-hoverable", isDraggingFile && "is-dragging")}
            role="button"
            tabIndex={0}
            onClick={() => fileInputRef.current?.click()}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                fileInputRef.current?.click();
              }
            }}
            onDragOver={(e) => {
              e.preventDefault();
              setIsDraggingFile(true);
            }}
            onDragLeave={() => setIsDraggingFile(false)}
            onDrop={handleDropFile}
          >
            <span className="cd-cr-drop-ico" aria-hidden="true">
              <Upload size={17} />
            </span>
            <div className="cd-cr-drop-copy">
              <strong>
                {form.image.startsWith("data:")
                  ? "Photo personnalisée importée"
                  : "Importer une photo depuis l'appareil"}
              </strong>
              <small>
                {form.image.startsWith("data:")
                  ? "Cliquer ou déposer une nouvelle image pour la remplacer"
                  : "Glisser-déposer ici ou parcourir · JPG, PNG, WEBP"}
              </small>
            </div>
            <div className="cd-cr-drop-actions">
              {form.image.startsWith("data:") && (
                <button
                  type="button"
                  className="cd-cr-drop-reset"
                  onClick={(e) => {
                    e.stopPropagation();
                    set("image", IMAGES[0]);
                  }}
                  title="Réinitialiser l'image"
                  aria-label="Réinitialiser l'image"
                >
                  <X size={13} />
                </button>
              )}
              <span className="cd-cr-drop-pill">Parcourir</span>
            </div>
          </div>

          <div className="cd-cr-gallery-wrap">
            <span className="cd-cr-gallery-label">Ou sélectionner dans la galerie de l&apos;Atelier</span>
            <div className="cd-cr-gallery">
              {IMAGES.map((src) => {
                const active = form.image === src;
                return (
                  <button
                    key={src}
                    type="button"
                    className={cx("cd-cr-thumb", active && "is-active")}
                    onClick={() => set("image", src)}
                    aria-label="Choisir cette photographie"
                    aria-pressed={active}
                  >
                    <img src={src} alt="" loading="lazy" />
                    {active && (
                      <span className="cd-cr-thumb-check" aria-hidden="true">
                        <Check size={12} strokeWidth={2.6} />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Section 3 : Mise en avant & Visibilité */}
        <div className="cd-cr-section">
          <div className="cd-cr-section-head">
            <span>Publication &amp; Vitrine</span>
            <i aria-hidden="true" />
          </div>
          <div className="cd-cr-options">
            <div
              className={cx("cd-cr-opt-card cd-dd-hoverable", form.featured && "is-on")}
              onClick={() => set("featured", !form.featured)}
            >
              <span className="cd-cr-opt-ico" aria-hidden="true">
                <Heart size={15} />
              </span>
              <div className="cd-cr-opt-copy">
                <strong>Coup de cœur de la Maison</strong>
                <small>Mise en avant prioritaire dans le catalogue</small>
              </div>
              <div onClick={(e) => e.stopPropagation()}>
                <Switch
                  checked={form.featured}
                  onChange={(v) => set("featured", v)}
                  label="Coup de cœur"
                />
              </div>
            </div>

            <div
              className={cx("cd-cr-opt-card cd-dd-hoverable", form.available && "is-on")}
              onClick={() => set("available", !form.available)}
            >
              <span className="cd-cr-opt-ico" aria-hidden="true">
                <Eye size={15} />
              </span>
              <div className="cd-cr-opt-copy">
                <strong>Visible en vitrine</strong>
                <small>Accessible aux clientes dans le Grand Catalogue</small>
              </div>
              <div onClick={(e) => e.stopPropagation()}>
                <Switch
                  checked={form.available}
                  onChange={(v) => set("available", v)}
                  label="Disponible"
                />
              </div>
            </div>
          </div>
        </div>
      </Modal>

      <Confirm
        open={!!toDelete}
        text={`Retirer « ${toDelete?.title} » du catalogue ?`}
        onCancel={() => setToDelete(null)}
        onConfirm={() => {
          update("creations", (l) => l.filter((c) => c.id !== toDelete?.id));
          notify("Création retirée du catalogue");
          setToDelete(null);
        }}
      />
    </>
  );
}
