import React, { useState } from "react";
import { Building2, Database, Eye, EyeOff, Mail, Moon, Phone, Plus, RotateCcw, Save, Sparkles, Sun, Trash2, User, UserPlus, Zap } from "lucide-react";
import { cache } from "@/lib/cache/redis";
import { Confirm, Field21, Modal, PageHead, Switch, cx } from "../ui";
import { uid, useDash, type Member } from "../store";

export default function Settings() {
  const { data, update, notify, theme, setTheme, resetData } = useDash();
  const [profile, setProfile] = useState(data.profile);
  const [memberOpen, setMemberOpen] = useState(false);
  const [memberForm, setMemberForm] = useState({ name: "", role: "", email: "", avatar: "/couture/other-robes8.webp" });
  const [toRemove, setToRemove] = useState<Member | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [flushing, setFlushing] = useState(false);

  const saveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile.name.trim()) return notify("Le nom est requis", "warn");
    update("profile", () => profile);
    notify("Profil de la Maison enregistré");
  };

  const addMember = () => {
    if (!memberForm.name.trim()) return notify("Le nom du membre est requis", "warn");
    update("team", (l) => [...l, { id: uid("tm"), ...memberForm }]);
    notify(`${memberForm.name} rejoint l'équipe`);
    setMemberOpen(false);
    setMemberForm({ name: "", role: "", email: "", avatar: "/couture/other-robes8.webp" });
  };

  const flushRedis = async () => {
    setFlushing(true);
    await cache.flush();
    setFlushing(false);
    notify("Cache Redis purgé — lectures resynchronisées sur PostgreSQL");
  };

  const showEventsSection = Boolean(data.showEventsSection);
  const toggleEventsSection = (nextValue?: boolean) => {
    const next = typeof nextValue === "boolean" ? nextValue : !showEventsSection;
    update("showEventsSection", () => next);
    notify(
      next
        ? "Section « Essayages & défilés » désormais visible sur le site"
        : "Section « Essayages & défilés » masquée aux visiteurs"
    );
  };

  const showSilhouetteSection = Boolean(data.showSilhouetteSection);
  const toggleSilhouetteSection = (nextValue?: boolean) => {
    const next = typeof nextValue === "boolean" ? nextValue : !showSilhouetteSection;
    update("showSilhouetteSection", () => next);
    notify(
      next
        ? "Section « Façonné pour votre Silhouette » désormais visible sur le site"
        : "Section « Façonné pour votre Silhouette » masquée aux visiteurs"
    );
  };

  return (
    <>
      <PageHead kicker="Maison & système" title="Paramètres" sub="Identité du salon, équipe d'artisans, apparence et couche cache PostgreSQL / Redis." />

      <div className="cd-settings-grid">
        {/* Profil de direction */}
        <form className="cd-card cd-settings-card" onSubmit={saveProfile} data-anim>
          <div className="cd-row-between">
            <h2 className="cd-h3">Profil de direction</h2>
            <span className="cd-badge is-ok">Actif</span>
          </div>
          <div className="cd-profile-top">
            <img src={profile.avatar} alt={profile.name} />
            <div>
              <strong>{profile.name}</strong>
              <small className="cd-muted">{profile.role}</small>
            </div>
          </div>
          <div className="cd-form-grid">
            <Field21 label="Nom complet" icon={User} value={profile.name} onChange={(v) => setProfile((p) => ({ ...p, name: v }))} required />
            <Field21 label="Fonction" icon={User} value={profile.role} onChange={(v) => setProfile((p) => ({ ...p, role: v }))} />
            <Field21 label="E-mail" icon={Mail} type="email" value={profile.email} onChange={(v) => setProfile((p) => ({ ...p, email: v }))} />
            <Field21 label="Téléphone" icon={Phone} type="tel" value={profile.phone} onChange={(v) => setProfile((p) => ({ ...p, phone: v }))} />
            <Field21 className="cd-span-2" label="Adresse du salon" icon={Building2} value={profile.atelier} onChange={(v) => setProfile((p) => ({ ...p, atelier: v }))} />
          </div>
          <div className="cd-row-end">
            <button type="submit" className="cd-btn cd-btn-dark">
              <Save size={15} /> Enregistrer le profil
            </button>
          </div>
        </form>

        {/* Thème & Infrastructure */}
        <div className="cd-settings-col">
          <article className="cd-card cd-settings-card" data-anim>
            <h2 className="cd-h3">Apparence du dashboard</h2>
            <p className="cd-muted">Palette inspirée du salon : lin ivoire le jour, ébène & or taupe la nuit.</p>
            <div className="cd-theme-pick">
              <button type="button" className={cx("cd-theme-opt", theme === "light" && "is-active")} onClick={() => setTheme("light")}>
                <Sun size={18} />
                <div>
                  <strong>Lin & Ivoire</strong>
                  <small>Thème clair</small>
                </div>
              </button>
              <button type="button" className={cx("cd-theme-opt", theme === "dark" && "is-active")} onClick={() => setTheme("dark")}>
                <Moon size={18} />
                <div>
                  <strong>Ébène & Or</strong>
                  <small>Thème sombre</small>
                </div>
              </button>
            </div>
          </article>

          <article className="cd-card cd-settings-card" data-anim>
            <div className="cd-row-between">
              <h2 className="cd-h3">Visibilité des sections de la vitrine</h2>
              <span className={cx("cd-badge", showEventsSection || showSilhouetteSection ? "is-ok" : "is-warn")}>
                {(showEventsSection ? 1 : 0) + (showSilhouetteSection ? 1 : 0)} / 2 actives
              </span>
            </div>
            <div className="cd-visibility-box">
              <div className="cd-visibility-info">
                <div className="cd-row-between">
                  <div className="cd-inline">
                    <Sparkles size={15} />
                    <strong>Section « Essayages &amp; défilés »</strong>
                  </div>
                  <span className={cx("cd-badge", showEventsSection ? "is-ok" : "is-warn")}>
                    {showEventsSection ? "Visible" : "Masquée"}
                  </span>
                </div>
                <p className="cd-muted">
                  Présente les essayages, défilés et inscriptions aux événements de la Maison. Actuellement masquée tant qu&apos;aucun défilé n&apos;est prévu ; pensez à mettre à jour les textes et les dates lors de son activation.
                </p>
              </div>
              <div className="cd-row-between" style={{ marginTop: 6 }}>
                <label className="cd-switch-label">
                  <Switch
                    checked={showEventsSection}
                    onChange={(v) => toggleEventsSection(v)}
                    label="Afficher ou masquer la section Essayages & défilés"
                  />
                  <span>{showEventsSection ? "Affichée aux visiteurs" : "Masquée sur la vitrine"}</span>
                </label>
                <button
                  type="button"
                  className={cx("cd-btn cd-btn-sm", showEventsSection ? "cd-btn-ghost" : "cd-btn-dark")}
                  onClick={() => toggleEventsSection()}
                >
                  {showEventsSection ? (
                    <>
                      <EyeOff size={14} /> Masquer cette section
                    </>
                  ) : (
                    <>
                      <Eye size={14} /> Afficher cette section
                    </>
                  )}
                </button>
              </div>
            </div>

            <div className="cd-visibility-box" style={{ marginTop: 12 }}>
              <div className="cd-visibility-info">
                <div className="cd-row-between">
                  <div className="cd-inline">
                    <Sparkles size={15} />
                    <strong>Section « Façonné pour votre Silhouette »</strong>
                  </div>
                  <span className={cx("cd-badge", showSilhouetteSection ? "is-ok" : "is-warn")}>
                    {showSilhouetteSection ? "Visible" : "Masquée"}
                  </span>
                </div>
                <p className="cd-muted">
                  Galerie horizontale dédiée au patronage individuel et au sur-mesure atelier. Masquée par défaut pour alléger le défilement de la page d&apos;accueil.
                </p>
              </div>
              <div className="cd-row-between" style={{ marginTop: 6 }}>
                <label className="cd-switch-label">
                  <Switch
                    checked={showSilhouetteSection}
                    onChange={(v) => toggleSilhouetteSection(v)}
                    label="Afficher ou masquer la section Façonné pour votre Silhouette"
                  />
                  <span>{showSilhouetteSection ? "Affichée aux visiteurs" : "Masquée sur la vitrine"}</span>
                </label>
                <button
                  type="button"
                  className={cx("cd-btn cd-btn-sm", showSilhouetteSection ? "cd-btn-ghost" : "cd-btn-dark")}
                  onClick={() => toggleSilhouetteSection()}
                >
                  {showSilhouetteSection ? (
                    <>
                      <EyeOff size={14} /> Masquer cette section
                    </>
                  ) : (
                    <>
                      <Eye size={14} /> Afficher cette section
                    </>
                  )}
                </button>
              </div>
            </div>
          </article>

          <article className="cd-card cd-settings-card" data-anim>
            <div className="cd-row-between">
              <h2 className="cd-h3">PostgreSQL &amp; Cache Redis</h2>
              <span className="cd-badge is-info">Read-Through</span>
            </div>
            <ul className="cd-infra-list">
              <li>
                <Database size={16} />
                <div>
                  <strong>PostgreSQL + Prisma</strong>
                  <small>Source de vérité transactionnelle &amp; indexation B-tree</small>
                </div>
              </li>
              <li>
                <Zap size={16} />
                <div>
                  <strong>Redis Cache Layer</strong>
                  <small>Accélérateur de lecture (créations, profils, essayages, KPIs)</small>
                </div>
              </li>
            </ul>
            <div className="cd-row-between">
              <button type="button" className="cd-btn cd-btn-ghost cd-btn-sm" onClick={() => setConfirmReset(true)}>
                <RotateCcw size={14} /> Réinitialiser la démo
              </button>
              <button type="button" className="cd-btn cd-btn-accent cd-btn-sm" onClick={flushRedis} disabled={flushing}>
                <Zap size={14} /> {flushing ? "Purge…" : "Purger le cache"}
              </button>
            </div>
          </article>
        </div>

        {/* Équipe d'atelier */}
        <article className="cd-card cd-settings-card cd-span-2" data-anim>
          <div className="cd-row-between">
            <div>
              <h2 className="cd-h3">Équipe &amp; maîtres artisans</h2>
              <p className="cd-muted">Modélistes et stylistes disponibles lors des essayages.</p>
            </div>
            <button type="button" className="cd-btn cd-btn-dark cd-btn-sm" onClick={() => setMemberOpen(true)}>
              <Plus size={15} /> Ajouter
            </button>
          </div>

          <div className="cd-team-grid">
            {data.team.map((m) => (
              <div key={m.id} className="cd-member">
                <img src={m.avatar} alt={m.name} />
                <div>
                  <strong>{m.name}</strong>
                  <small>{m.role}</small>
                  <span>{m.email}</span>
                </div>
                <button type="button" className="cd-icon-btn cd-icon-btn-sm" onClick={() => setToRemove(m)} aria-label="Retirer">
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
          </div>
        </article>
      </div>

      <Modal
        open={memberOpen}
        title="Nouveau membre de l'atelier"
        sub="Disponible immédiatement dans le planning des essayages"
        onClose={() => setMemberOpen(false)}
        onSubmit={addMember}
        footer={
          <>
            <button type="button" className="cd-btn cd-btn-ghost" onClick={() => setMemberOpen(false)}>
              Annuler
            </button>
            <button type="submit" className="cd-btn cd-btn-dark">
              <UserPlus size={14} /> Ajouter
            </button>
          </>
        }
      >
        <div className="cd-form-grid">
          <Field21 label="Nom complet" icon={User} value={memberForm.name} onChange={(v) => setMemberForm((f) => ({ ...f, name: v }))} required autoFocus />
          <Field21 label="Spécialité / Rôle" icon={User} value={memberForm.role} onChange={(v) => setMemberForm((f) => ({ ...f, role: v }))} />
          <Field21 className="cd-span-2" label="E-mail" icon={Mail} type="email" value={memberForm.email} onChange={(v) => setMemberForm((f) => ({ ...f, email: v }))} />
        </div>
      </Modal>

      <Confirm
        open={!!toRemove}
        text={`Retirer ${toRemove?.name} de l'équipe ?`}
        onCancel={() => setToRemove(null)}
        onConfirm={() => {
          update("team", (l) => l.filter((x) => x.id !== toRemove?.id));
          notify("Membre retiré");
          setToRemove(null);
        }}
      />

      <Confirm
        open={confirmReset}
        text="Restaurer toutes les données de démonstration ?"
        onCancel={() => setConfirmReset(false)}
        onConfirm={() => {
          resetData();
          setConfirmReset(false);
        }}
      />
    </>
  );
}
