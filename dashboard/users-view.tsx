"use client";

import { useEffect, useState } from "react";
import {
  KeyRound,
  Loader2,
  Mail,
  Pencil,
  Plus,
  Save,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  User,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import s from "./dashboard.module.css";
import { Avatar, ConfirmDialog, Drawer, EmptyState, Field, PageHead, Segmented, TextInput, cx } from "./ui";
import { FloatingInput } from "./form-pickers";
import { fmtDate, useDashboard, type DashUser } from "./dashboard-context";

type Form = {
  name: string;
  email: string;
  password?: string;
  role: "user" | "admin";
};

const empty: Form = {
  name: "",
  email: "",
  password: "",
  role: "user",
};

export function UsersView() {
  const { users, me, api, refresh, intent, clearIntent } = useDashboard();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<DashUser | null>(null);
  const [form, setForm] = useState<Form>(empty);
  const [saving, setSaving] = useState(false);
  const [toDelete, setToDelete] = useState<DashUser | null>(null);
  const [deleting, setDeleting] = useState(false);

  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => ({ ...f, [k]: v }));

  const openCreate = () => {
    setEditing(null);
    setForm(empty);
    setOpen(true);
  };

  const openEdit = (u: DashUser) => {
    setEditing(u);
    setForm({
      name: u.name,
      email: u.email,
      role: (u.role as "user" | "admin") || "user",
    });
    setOpen(true);
  };

  useEffect(() => {
    if (!intent) return;
    if (intent.action === "create") openCreate();
    clearIntent();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [intent]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.email.trim()) {
      toast.error("Name and email are required");
      return;
    }
    if (!editing && (!form.password || form.password.length < 6)) {
      toast.error("Password must be at least 6 characters long");
      return;
    }

    setSaving(true);
    try {
      if (editing) {
        await api(`/api/users/${editing.id}`, "PATCH", {
          name: form.name.trim(),
          role: form.role,
        });
        toast.success("User updated successfully");
      } else {
        await api("/api/users", "POST", {
          name: form.name.trim(),
          email: form.email.trim(),
          password: form.password,
          role: form.role,
        });
        toast.success("User created successfully");
      }
      setOpen(false);
      await refresh("users");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save user");
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!toDelete) return;
    if (toDelete.id === me.id) {
      toast.error("You cannot delete your own admin account");
      return;
    }
    setDeleting(true);
    try {
      await api(`/api/users/${toDelete.id}`, "DELETE");
      toast.success("User account deleted");
      setToDelete(null);
      await refresh("users");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete user");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <>
      <PageHead
        title="User Management &amp; Team"
        sub="Control portal access, assign administrator privileges, and oversee team members."
      >
        <button className={cx(s.btn, s.btnPrimary)} onClick={openCreate}>
          <Plus /> Add an account
        </button>
      </PageHead>

      {users.length === 0 ? (
        <div className={s.card}>
          <EmptyState
            icon={Users}
            title="No users found"
            text="Create user accounts for collaborators or co-authors."
            action={
              <button className={cx(s.btn, s.btnPrimary, s.btnSm)} onClick={openCreate}>
                <Plus /> Create an account
              </button>
            }
          />
        </div>
      ) : (
        <div className={cx(s.card, s.tableCard)} data-gsap="table-card" data-gsap-scroll="">
          <table className={s.table}>
            <thead>
              <tr>
                <th>Member</th>
                <th>Email Address</th>
                <th>Access Role</th>
                <th>Registration Date</th>
                <th style={{ textAlign: "right" }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id} data-gsap="user-row">
                  <td data-label="Member">
                    <div className={s.cellMain}>
                      <span data-gsap="user-avatar">
                        <Avatar name={u.name} src={u.avatar} size="sm" />
                      </span>
                      <div>
                        <div className={s.cellTitle}>
                          {u.name} {u.id === me.id && <span style={{ color: "var(--db-primary)", fontSize: 11 }}>(You)</span>}
                        </div>
                        <div className={s.cellSub}>{u.id}</div>
                      </div>
                    </div>
                  </td>
                  <td data-label="Email">{u.email}</td>
                  <td data-label="Role">
                    <span
                      className={cx(s.pill, u.role === "admin" ? s.pillSuccess : s.pillWarn)}
                      data-gsap="role-badge"
                    >
                      {u.role === "admin" ? <ShieldCheck size={12} /> : <User size={12} />}
                      {u.role === "admin" ? "Administrator" : "Standard User"}
                    </span>
                  </td>
                  <td data-label="Registered">{fmtDate(u.createdAt)}</td>
                  <td>
                    <div className={s.rowActions}>
                      <button className={cx(s.actionBtn, s.actionBtnIcon)} onClick={() => openEdit(u)} title="Edit">
                        <Pencil />
                      </button>
                      {u.id !== me.id && (
                        <button
                          className={cx(s.actionBtn, s.actionBtnIcon, s.actionDanger)}
                          onClick={() => setToDelete(u)}
                          title="Delete"
                        >
                          <Trash2 />
                        </button>
                      )}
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
        title={editing ? "Edit User" : "New User Account"}
        sub={editing ? "Update the profile or role of this member." : "Enter credentials to create a new user account."}
        footer={
          <>
            <button type="button" className={cx(s.btn, s.btnGhost)} onClick={() => setOpen(false)}>
              Cancel
            </button>
            <button type="submit" className={cx(s.btn, s.btnPrimary)} disabled={saving}>
              {saving ? <Loader2 className={s.spin} /> : <Save />}
              {editing ? "Save" : "Create Account"}
            </button>
          </>
        }
      >
        <div style={{ display: "flex", flexDirection: "column", gap: 24, paddingTop: 10 }}>
          <FloatingInput
            label="Full Name"
            icon={User}
            value={form.name}
            onChange={(e) => set("name", e.target.value)}
            required
            isValid={form.name.trim().length > 0}
          />

          <FloatingInput
            label="Email Address"
            icon={Mail}
            type="email"
            value={form.email}
            onChange={(e) => set("email", e.target.value)}
            required
            disabled={!!editing}
            isValid={form.email.includes("@") && form.email.includes(".")}
          />

          {!editing && (
            <FloatingInput
              label="Temporary Password"
              icon={KeyRound}
              type="password"
              value={form.password}
              onChange={(e) => set("password", e.target.value)}
              required
              isValid={!!form.password && form.password.length >= 6}
              isInvalid={!!form.password && form.password.length < 6}
            />
          )}

          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <label style={{ fontSize: 13, fontWeight: 600, color: "var(--db-text)" }}>Access Privileges &amp; Role</label>
            <Segmented
              value={form.role}
              onChange={(v) => set("role", v as "user" | "admin")}
              options={[
                { value: "user", label: "Standard User" },
                { value: "admin", label: "Administrator" },
              ]}
            />
            <span style={{ fontSize: 11.5, color: "var(--db-muted)" }}>
              Administrators have full access to edit and manage portfolio content.
            </span>
          </div>
        </div>
      </Drawer>

      <ConfirmDialog
        open={!!toDelete}
        title="Delete this user?"
        text={`The account for "${toDelete?.name ?? ""}" (${toDelete?.email ?? ""}) will be permanently deleted.`}
        loading={deleting}
        onConfirm={confirmDelete}
        onClose={() => setToDelete(null)}
      />
    </>
  );
}

