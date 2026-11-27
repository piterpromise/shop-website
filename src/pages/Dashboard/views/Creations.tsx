import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Clock3,
  Euro,
  Gem,
  Heart,
  ImageIcon,
  Layers,
  Pencil,
  Plus,
  Search,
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
  "/couture/wedding5.webp",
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

const empty = (defaultCat = "wedding"): Omit<Creation, "id"> => ({
  title: "",
  category: defaultCat,
  price: 0,
  fabric: "",
  hours: 0,
  image: IMAGES[0],
  featured: false,
  available: true,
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
  const fileInputRef = useRef<HTMLInputElement>(null);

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
    setForm(rest);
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
        set("image", dataUrl);
        notify(`Image « ${file.name} » importée depuis votre appareil`);
      }
    };
    reader.readAsDataURL(file);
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
                  price: form.price ? `${form.price} €` : p.price,
                  image: form.image || p.image,
                  description: form.fabric ? `Réalisée en ${form.fabric}` : p.description,
                }
              : p
          );
          saveCatalogProducts(updated);
        } else {
          const newProdId = Math.max(100, ...existingProds.map((p) => p.id)) + 1;
          const newProduct: Product = {
            id: newProdId,
            name: form.title,
            price: `${form.price || 1200} €`,
            category: catName,
            categoryKey: form.category,
            color: "Soie & Dentelle",
            image: form.image,
            badge: form.featured ? "Coup de Cœur" : "Nouvelle Création",
            description: form.fabric
              ? `Étoffes : ${form.fabric}`
              : "Création sur-mesure de l'Atelier Incandescence.",
            longDescription: `Pièce d'exception nécessitant ${form.hours || 40} heures de travail main. ${form.fabric ? `Matières nobles : ${form.fabric}.` : ""}`,
            model: `ATELIER-${newProdId}`,
            sizes: ["34", "36", "38", "40", "42", "Sur-Mesure"],
            colors: [
              { name: "Teinte d'Atelier", hex: "#74634f" },
              { name: "Or Pâle", hex: "#d4af37" },
            ],
            rating: 5,
            reviewsCount: 1,
          };
          saveCatalogProducts([newProduct, ...existingProds]);
        }
      } else {
        const newProdId = Math.max(100, ...existingProds.map((p) => p.id)) + 1;
        const newProduct: Product = {
          id: newProdId,
          name: form.title,
          price: `${form.price || 1200} €`,
          category: catName,
          categoryKey: form.category,
          color: "Soie & Dentelle",
          image: form.image,
          badge: form.featured ? "Coup de Cœur" : "Nouvelle Création",
          description: form.fabric
            ? `Étoffes : ${form.fabric}`
            : "Création sur-mesure de l'Atelier Incandescence.",
          longDescription: `Pièce d'exception nécessitant ${form.hours || 40} heures de travail main. ${form.fabric ? `Matières nobles : ${form.fabric}.` : ""}`,
          model: `ATELIER-${newProdId}`,
          sizes: ["34", "36", "38", "40", "42", "Sur-Mesure"],
          colors: [
            { name: "Teinte d'Atelier", hex: "#74634f" },
            { name: "Or Pâle", hex: "#d4af37" },
          ],
          rating: 5,
          reviewsCount: 1,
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
                    <b>{privateMode ? "•••" : `${euro(c.price)} €`}</b>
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
            label="Prix de départ (€)"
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

        {/* Option d'importation directe de photo depuis l'appareil */}
        <div className="mt-4 p-3.5 rounded-xl border border-[#74634f]/25 bg-[#faf7f2] dark:bg-[#1f1b16] flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#74634f] dark:text-[#c4b5a3]">
              Photo de la tenue
            </span>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleDeviceUpload}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-[#1a1714] text-[#d4af37] hover:bg-[#2c2722] transition-colors border border-[#d4af37]/35 shadow-sm"
            >
              <Upload size={14} />
              Importer depuis l'appareil
            </button>
          </div>

          {form.image && form.image.startsWith("data:") && (
            <div className="flex items-center gap-3 mt-1 p-2 rounded-lg bg-[#d4af37]/10 border border-[#d4af37]/30">
              <img
                src={form.image}
                alt="Aperçu importé"
                className="w-12 h-12 object-cover rounded-md border border-[#d4af37]/40 shadow-sm"
              />
              <div className="flex-1 min-w-0">
                <p className="text-xs font-medium text-[#74634f] dark:text-[#d4af37]">
                  Photo personnalisée importée
                </p>
                <p className="text-[10px] text-neutral-500 truncate">
                  Sera affichée dans le Grand Catalogue sous cette catégorie
                </p>
              </div>
              <button
                type="button"
                onClick={() => set("image", IMAGES[0])}
                className="text-xs text-neutral-400 hover:text-red-500 p-1"
                title="Supprimer la photo importée"
              >
                <X size={14} />
              </button>
            </div>
          )}
        </div>

        <p className="text-xs font-medium text-[#74634f] dark:text-[#c4b5a3] mt-4 mb-2">
          Ou sélectionner parmi les photographies de l'Atelier :
        </p>
        <div className="cd-thumbs">
          {IMAGES.map((src) => (
            <button
              key={src}
              type="button"
              className={cx(form.image === src && "is-active")}
              onClick={() => set("image", src)}
              aria-label="Choisir cette image"
            >
              <img src={src} alt="" loading="lazy" />
            </button>
          ))}
        </div>

        <div className="cd-switch-row">
          <label className="cd-switch-label">
            <Switch
              checked={form.featured}
              onChange={(v) => set("featured", v)}
              label="Coup de cœur"
            />{" "}
            Coup de cœur de la Maison
          </label>
          <label className="cd-switch-label">
            <Switch
              checked={form.available}
              onChange={(v) => set("available", v)}
              label="Disponible"
            />{" "}
            Visible en vitrine
          </label>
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
