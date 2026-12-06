import React, { useEffect, useRef, useState } from "react";
import { Building2, Camera, Crown, Database, Eye, EyeOff, KeyRound, Mail, MapPin, Moon, Phone, Plus, RotateCcw, Save, Scissors, ShieldCheck, Sparkles, Sun, Trash2, User, UserPlus, Zap } from "lucide-react";
import { cache } from "@/lib/cache/redis";
import { AUTH_SESSION_EVENT, getAuthUser, roleLabelFr, setAuthUser, type AuthUser } from "@/lib/authSession";
import AvatarCropModal from "@/components/AvatarCropModal";
import { Confirm, Field21, Modal, PageHead, Switch, cx } from "../ui";
import { uid, useDash, type Member } from "../store";

export default function Settings() {
  const { data, update, notify, theme, setTheme, resetData } = useDash();
  const [authUser, setLocalAuthUser] = useState<AuthUser | null>(() => getAuthUser());
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [cropSrc, setCropSrc] = useState<string | null>(null);
  const [savingAvatar, setSavingAvatar] = useState(false);

  const buildHydratedProfile = (p: typeof data.profile, u: AuthUser | null) => ({
    name: p.name?.trim() || u?.fullName || "",
    role: p.role?.trim() || (u ? roleLabelFr(u.role) : "Direction Maison"),
    email: p.email?.trim() || u?.email || "",
    phone: p.phone?.trim() || u?.phone || "",
    avatar: p.avatar?.trim() || u?.avatar || "",
    atelier: p.atelier?.trim() || "Maison Incandescence · Yaoundé, Cameroun",
  });

  const [profile, setProfile] = useState(() => buildHydratedProfile(data.profile, getAuthUser()));
  const [memberOpen, setMemberOpen] = useState(false);
  const [memberForm, setMemberForm] = useState({ name: "", role: "", email: "", avatar: "/couture/other-robes8.webp" });
  const [toRemove, setToRemove] = useState<Member | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [flushing, setFlushing] = useState(false);

  useEffect(() => {
    setProfile((prev) => ({
      name: data.profile.name?.trim() || prev.name || authUser?.fullName || "",
      role: data.profile.role?.trim() || prev.role || (authUser ? roleLabelFr(authUser.role) : "Direction Maison"),
      email: data.profile.email?.trim() || prev.email || authUser?.email || "",
      phone: data.profile.phone?.trim() || prev.phone || authUser?.phone || "",
      avatar: data.profile.avatar?.trim() || prev.avatar || authUser?.avatar || "",
      atelier: data.profile.atelier?.trim() || prev.atelier || "Maison Incandescence · Yaoundé, Cameroun",
    }));
  }, [data.profile, authUser]);

  useEffect(() => {
    const sync = () => setLocalAuthUser(getAuthUser());
    window.addEventListener(AUTH_SESSION_EVENT, sync);
    return () => window.removeEventListener(AUTH_SESSION_EVENT, sync);
  }, []);

  const handleAvatarFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") setCropSrc(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleAvatarCropped = async (croppedDataUrl: string) => {
    setCropSrc(null);
    const nextProfile = { ...profile, avatar: croppedDataUrl };
    setProfile(nextProfile);
    update("profile", () => nextProfile);

    if (authUser) {
      setSavingAvatar(true);
      try {
        const res = await fetch("/api/site/auth/update-avatar", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ userId: authUser.id, avatar: croppedDataUrl }),
        });
        const json = (await res.json()) as { ok?: boolean; user?: AuthUser };
        if (json.ok && json.user) {
          setAuthUser(json.user);
          setLocalAuthUser(json.user);
        } else {
          const updated = { ...authUser, avatar: croppedDataUrl };
          setAuthUser(updated);
          setLocalAuthUser(updated);
        }
      } catch {
        const updated = { ...authUser, avatar: croppedDataUrl };
        setAuthUser(updated);
        setLocalAuthUser(updated);
      } finally {
        setSavingAvatar(false);
      }
    }
    notify("Photo de profil mise à jour");
  };

  const saveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile.name.trim()) return notify("Le nom est requis", "warn");
    update("profile", () => profile);
    if (authUser) {
      const updatedUser: AuthUser = {
        ...authUser,
        fullName: profile.name.trim(),
        phone: profile.phone.trim() || authUser.phone,
        avatar: profile.avatar || authUser.avatar,
      };
      setAuthUser(updatedUser);
      setLocalAuthUser(updatedUser);
    }
    notify("Profil de la Maison enregistré");
  };

  const profileInitials = (profile.name || authUser?.fullName || "MI")
    .split(" ")
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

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
        {/* Colonne Gauche : Profil de direction + Équipe & maîtres artisans */}
        <div className="cd-settings-col">
        {/* Profil de direction — Studio Exécutif Haute Couture */}
        <form className="cd-card cd-settings-card cd-profile-studio" onSubmit={saveProfile} data-anim>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            style={{ display: "none" }}
            onChange={handleAvatarFile}
          />

          {/* Bannière éditoriale sombre avec avatar + identité live */}
          <div className="cd-profile-banner">
            <div className="cd-profile-banner-top">
              <span className="cd-profile-kicker">
                <ShieldCheck size={13} /> Profil de Direction &amp; Atelier
              </span>
              <span className="cd-profile-live-badge">
                <i aria-hidden="true" /> Compte actif
              </span>
            </div>

            <div className="cd-profile-hero-row">
              <div className="cd-profile-avatar-wrap">
                {profile.avatar ? (
                  <img src={profile.avatar} alt={profile.name || "Profil"} className="cd-profile-avatar-img" />
                ) : (
                  <div className="cd-profile-avatar-fallback" aria-hidden="true">
                    {profileInitials}
                  </div>
                )}
                <button
                  type="button"
                  className="cd-profile-avatar-edit"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={savingAvatar}
                  title="Changer la photo de profil"
                  aria-label="Changer la photo de profil"
                >
                  <Camera size={14} />
                </button>
              </div>

              <div className="cd-profile-hero-meta">
                <h2>{profile.name || "Direction Maison"}</h2>
                <div className="cd-profile-badges">
                  <span className="cd-profile-role-pill">
                    {authUser?.role === "couturiere" ? <Scissors size={12} /> : <Crown size={12} />}
                    {profile.role || (authUser ? roleLabelFr(authUser.role) : "Administrateur")}
                  </span>
                  {authUser?.accessCode && (
                    <span className="cd-profile-code-pill">
                      <KeyRound size={11} />
                      {authUser.accessCode}
                    </span>
                  )}
                </div>
                <p className="cd-profile-location">
                  <MapPin size={13} />
                  <span>{profile.atelier || "Maison Incandescence · Yaoundé, Cameroun"}</span>
                </p>
              </div>
            </div>

            <div className="cd-profile-stats">
              <div className="cd-profile-stat">
                <strong>{data.creations.length}</strong>
                <span>Créations</span>
              </div>
              <div className="cd-profile-stat">
                <strong>{data.orders.length}</strong>
                <span>Commandes</span>
              </div>
              <div className="cd-profile-stat">
                <strong>{data.fittings.length}</strong>
                <span>Essayages</span>
              </div>
            </div>
          </div>

          <div className="cd-profile-form-section">
            <div className="cd-profile-section-title">Coordonnées &amp; Identité du salon</div>
            <div className="cd-form-grid">
              <Field21 label="Nom complet" icon={User} value={profile.name} onChange={(v) => setProfile((p) => ({ ...p, name: v }))} required />
              <Field21 label="Fonction / Titre" icon={Crown} value={profile.role} onChange={(v) => setProfile((p) => ({ ...p, role: v }))} />
              <Field21 label="Adresse e-mail" icon={Mail} type="email" value={profile.email} onChange={(v) => setProfile((p) => ({ ...p, email: v }))} />
              <Field21 label="Téléphone / WhatsApp" icon={Phone} type="tel" value={profile.phone} onChange={(v) => setProfile((p) => ({ ...p, phone: v }))} />
              <Field21 className="cd-span-2" label="Nom & Adresse du salon" icon={Building2} value={profile.atelier} onChange={(v) => setProfile((p) => ({ ...p, atelier: v }))} />
            </div>
          </div>

          <div className="cd-profile-footer">
            <button
              type="button"
              className="cd-btn cd-btn-ghost cd-btn-sm"
              onClick={() => fileInputRef.current?.click()}
            >
              <Camera size={14} /> Changer la photo
            </button>
            <button type="submit" className="cd-btn cd-btn-dark">
              <Save size={15} /> Enregistrer le profil
            </button>
          </div>
        </form>

        {/* Équipe & maîtres artisans — Redesignée directement sous le Profil */}
        <article className="cd-card cd-settings-card cd-team-studio" data-anim>
          <div className="cd-team-studio-head">
            <div>
              <span className="cd-team-kicker">
                <Scissors size={12} /> Atelier Yaoundé
              </span>
              <h2 className="cd-h3">Équipe &amp; maîtres artisans</h2>
              <p className="cd-muted">Modélistes, brodeuses et stylistes disponibles lors des essayages.</p>
            </div>
            <div className="cd-inline">
              <span className="cd-badge is-info">
                {data.team.length} {data.team.length > 1 ? "artisans" : "artisan"}
              </span>
              <button type="button" className="cd-btn cd-btn-dark cd-btn-sm" onClick={() => setMemberOpen(true)}>
                <Plus size={15} /> Ajouter
              </button>
            </div>
          </div>

          {data.team.length === 0 ? (
            <div className="cd-team-empty">
              <div className="cd-team-empty-ico" aria-hidden="true">
                <UserPlus size={20} />
              </div>
              <div className="cd-team-empty-copy">
                <strong>Aucun artisan assigné pour le moment</strong>
                <small>
                  Ajoutez vos couturières, modélistes ou stylistes afin de les affecter directement aux rendez-vous d&apos;essayage.
                </small>
              </div>
              <button type="button" className="cd-btn cd-btn-ghost cd-btn-sm" onClick={() => setMemberOpen(true)}>
                <Plus size={14} /> Ajouter un artisan
              </button>
            </div>
          ) : (
            <div className="cd-team-roster">
              {data.team.map((m) => (
                <div key={m.id} className="cd-artisan-card">
                  <img src={m.avatar} alt={m.name} className="cd-artisan-avatar" />
                  <div className="cd-artisan-meta">
                    <div className="cd-artisan-top">
                      <strong>{m.name}</strong>
                      <span className="cd-artisan-role">{m.role || "Artisan Atelier"}</span>
                    </div>
                    <span className="cd-artisan-email">
                      <Mail size={12} /> {m.email || "—"}
                    </span>
                  </div>
                  <button
                    type="button"
                    className="cd-icon-btn cd-icon-btn-sm"
                    onClick={() => setToRemove(m)}
                    aria-label={`Retirer ${m.name}`}
                    title="Retirer de l'équipe"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </article>
        </div>

        {/* Colonne Droite : Thème & Infrastructure */}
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

      <AvatarCropModal
        open={Boolean(cropSrc)}
        initialImage={cropSrc ?? undefined}
        onClose={() => setCropSrc(null)}
        onConfirm={(url) => void handleAvatarCropped(url)}
      />
    </>
  );
}
