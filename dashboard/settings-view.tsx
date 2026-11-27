"use client";

import { useState, useRef } from "react";
import {
  Camera,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  Moon,
  Palette,
  Save,
  ShieldCheck,
  Sun,
  Trash2,
  Upload,
  User,
} from "lucide-react";
import { toast } from "sonner";
import s from "./dashboard.module.css";
import { Avatar, Field, PageHead, TextInput, cx } from "./ui";
import { FloatingInput } from "./form-pickers";
import { useDashboard } from "./dashboard-context";
import { useTheme } from "next-themes";

export function SettingsView() {
  const { me, setMe, api, upload } = useDashboard();
  const { theme, setTheme } = useTheme();

  // Profile form
  const [name, setName] = useState(me.name);
  const [avatar, setAvatar] = useState<string | null>(me.avatar);
  const [savingProfile, setSavingProfile] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const avatarInputRef = useRef<HTMLInputElement>(null);

  // Password form
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);

  const handleProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.error("Name cannot be empty");
      return;
    }
    setSavingProfile(true);
    try {
      const res = await api<{ user: typeof me }>(`/api/users/${me.id}`, "PATCH", {
        name: name.trim(),
        avatar: avatar || null,
      });
      setMe(res.user);
      toast.success("Profile updated successfully");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update profile");
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentPassword) {
      toast.error("Please enter your current password");
      return;
    }
    if (newPassword.length < 6) {
      toast.error("New password must be at least 6 characters long");
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error("Passwords do not match");
      return;
    }

    setSavingPassword(true);
    try {
      await api(`/api/users/${me.id}`, "PATCH", {
        currentPassword,
        newPassword,
      });
      toast.success("Password updated successfully");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update password");
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <>
      <PageHead
        title="Account Settings"
        sub="Manage your personal details, profile picture, security credentials, and visual theme."
      />

      <div className={s.settingsGrid}>
        {/* Left column: Profile card summary & Theme switch */}
        <div className={s.stack} data-gsap="settings-left">
          <div className={cx(s.card, s.profileCard)}>
            <div className={s.avatarEdit}>
              <Avatar name={name || me.name} src={avatar} size="lg" />
            </div>
            <h3 className={s.cardTitle}>{name || me.name}</h3>
            <p className={s.cardSub}>{me.email}</p>
            <div style={{ marginTop: 8 }}>
              <span className={cx(s.pill, me.role === "admin" ? s.pillSuccess : s.pillWarn)}>
                <ShieldCheck size={12} /> {me.role === "admin" ? "Administrator" : "User"}
              </span>
            </div>
          </div>

          <div className={s.card}>
            <div className={s.cardHead}>
              <h3 className={s.cardTitle}>Display Theme</h3>
            </div>
            <p className={s.cardSub} style={{ marginBottom: 14 }}>
              Choose the visual appearance for the interface.
            </p>
            <div className={s.row2}>
              <button
                type="button"
                className={cx(s.btn, theme === "light" ? s.btnPrimary : s.btnGhost, s.btnSm)}
                onClick={() => setTheme("light")}
              >
                <Sun /> Light
              </button>
              <button
                type="button"
                className={cx(s.btn, theme === "dark" ? s.btnPrimary : s.btnGhost, s.btnSm)}
                onClick={() => setTheme("dark")}
              >
                <Moon /> Dark
              </button>
            </div>
          </div>
        </div>

        {/* Right column: Forms */}
        <div className={s.stack}>
          {/* Edit Profile */}
          <div className={s.card} data-gsap="settings-right-card" data-gsap-scroll="">
            <div className={s.cardHead}>
              <h3 className={s.cardTitle}>Personal Information</h3>
            </div>
            <form onSubmit={handleProfileSubmit} className={s.formGrid}>
              <div>
                <label style={{ display: "block", marginBottom: 8, fontSize: 13, fontWeight: 500, color: "var(--db-text)" }}>
                  Profile Picture
                </label>
                <div className={s.avatarSectionCard}>
                  {/* Portrait Avatar Preview: Full face visible without cropping */}
                  <div
                    className={s.avatarFrame}
                    onClick={() => avatarInputRef.current?.click()}
                    title="Click to change profile photo"
                  >
                    {avatar ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={avatar}
                        alt="Profile photo"
                        className={s.avatarPortraitImg}
                      />
                    ) : (
                      <div className={s.avatarFallbackSquare}>
                        {(name || me.name || "AD").slice(0, 2).toUpperCase()}
                      </div>
                    )}
                    <div className={s.avatarHoverOverlay}>
                      <Camera size={20} />
                      <span>Change</span>
                    </div>
                  </div>

                  {/* Information & action buttons */}
                  <div className={s.avatarMeta}>
                    <div className={s.avatarMetaTitle}>Administrator Portrait</div>
                    <div className={s.avatarMetaHint}>
                      Centered face recommended. Square or portrait format (1:1 ratio). PNG, JPG, WEBP — 8 MB max.
                    </div>
                    <div className={s.avatarActionsRow}>
                      <input
                        ref={avatarInputRef}
                        type="file"
                        accept="image/png,image/jpeg,image/webp,image/gif"
                        style={{ display: "none" }}
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          setUploadingAvatar(true);
                          try {
                            const url = await upload(file);
                            setAvatar(url);
                            toast.success("Profile picture updated successfully");
                          } catch (err) {
                            toast.error(err instanceof Error ? err.message : "Upload failed");
                          } finally {
                            setUploadingAvatar(false);
                          }
                        }}
                      />
                      <button
                        type="button"
                        className={cx(s.btn, s.btnPrimary, s.btnSm)}
                        onClick={() => avatarInputRef.current?.click()}
                        disabled={uploadingAvatar}
                      >
                        {uploadingAvatar ? <Loader2 className={s.spin} size={14} /> : <Upload size={14} />}
                        {avatar ? "Replace photo" : "Upload photo"}
                      </button>
                      {avatar && (
                        <button
                          type="button"
                          className={cx(s.btn, s.btnGhost, s.btnSm, s.btnDangerLight)}
                          onClick={() => {
                            setAvatar(null);
                            toast.info("Profile picture removed");
                          }}
                        >
                          <Trash2 size={14} /> Remove
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: 20, marginTop: 10 }}>
                <FloatingInput
                  label="Full Name"
                  icon={User}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  isValid={name.trim().length > 0}
                />

                <FloatingInput
                  label="Email Address"
                  icon={Mail}
                  type="email"
                  value={me.email}
                  disabled
                />
              </div>

              <div className={s.formFoot}>
                <button type="submit" className={cx(s.btn, s.btnPrimary)} disabled={savingProfile}>
                  {savingProfile ? <Loader2 className={s.spin} /> : <Save />}
                  Save Profile
                </button>
              </div>
            </form>
          </div>

          {/* Security & Password */}
          <div className={s.card} data-gsap="settings-right-card" data-gsap-scroll="">
            <div className={s.cardHead}>
              <h3 className={s.cardTitle}>Security &amp; Credentials</h3>
            </div>
            <form onSubmit={handlePasswordSubmit} className={s.formGrid}>
              <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
                <FloatingInput
                  label="Current Password"
                  icon={Lock}
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  required
                />

                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
                  <FloatingInput
                    label="New Password"
                    icon={KeyRound}
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    required
                    isValid={newPassword.length >= 6}
                    isInvalid={newPassword.length > 0 && newPassword.length < 6}
                  />

                  <FloatingInput
                    label="Confirm New Password"
                    icon={KeyRound}
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                    isValid={confirmPassword.length >= 6 && confirmPassword === newPassword}
                    isInvalid={confirmPassword.length > 0 && confirmPassword !== newPassword}
                  />
                </div>
              </div>

              <div className={s.formFoot}>
                <button type="submit" className={cx(s.btn, s.btnPrimary)} disabled={savingPassword}>
                  {savingPassword ? <Loader2 className={s.spin} /> : <Save />}
                  Update Password
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </>
  );
}

