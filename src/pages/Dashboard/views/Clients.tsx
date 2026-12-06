import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import gsap from "gsap";
import {
  CalendarHeart,
  Crown,
  KeyRound,
  Mail,
  MessageSquareHeart,
  Phone,
  RefreshCw,
  Scissors,
  Search,
  ShoppingBag,
  Users,
} from "lucide-react";
import { Chips, Empty, Field21, PageHead, cx } from "../ui";
import { euro } from "../store";
import { roleLabelFr, type UserRole } from "@/lib/authSession";

type ClientRow = {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  role: UserRole;
  accessCode?: string | null;
  avatar: string;
  createdAt: string;
  lastLoginAt: string;
  fittingsCount: number;
  ordersCount: number;
  messagesCount: number;
  totalSpent: number;
};

type AccessCodeRow = {
  code: string;
  role: UserRole;
  assignedUserId: string | null;
  usedAt: string | null;
};

type RoleFilter = "ALL" | UserRole;

function fmtDateTime(iso?: string): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("fr-FR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function Clients() {
  const [users, setUsers] = useState<ClientRow[]>([]);
  const [codes, setCodes] = useState<AccessCodeRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<RoleFilter>("ALL");
  const [query, setQuery] = useState("");
  const [showCodes, setShowCodes] = useState(false);
  const [codesMounted, setCodesMounted] = useState(false);
  const pageRef = useRef<HTMLDivElement>(null);
  const codesPanelRef = useRef<HTMLElement>(null);
  const tbodyRef = useRef<HTMLTableSectionElement>(null);
  const closingCodesRef = useRef(false);

  const toggleCodesPanel = useCallback(() => {
    if (!showCodes) {
      closingCodesRef.current = false;
      setCodesMounted(true);
      setShowCodes(true);
      return;
    }
    if (closingCodesRef.current) return;
    const panel = codesPanelRef.current;
    if (!panel) {
      setShowCodes(false);
      setCodesMounted(false);
      return;
    }
    closingCodesRef.current = true;
    const chips = panel.querySelectorAll<HTMLElement>(".cd-code-chip");
    const tl = gsap.timeline({
      onComplete: () => {
        closingCodesRef.current = false;
        setShowCodes(false);
        setCodesMounted(false);
      },
    });
    if (chips.length > 0) {
      tl.to(chips, {
        opacity: 0,
        y: -8,
        scale: 0.93,
        duration: 0.14,
        stagger: { each: 0.006, from: "end" },
        ease: "power2.in",
        force3D: true,
      }, 0);
    }
    tl.to(panel, {
      opacity: 0,
      y: -10,
      clipPath: "inset(0% 0% 100% 0% round 18px)",
      duration: 0.22,
      ease: "power3.in",
      force3D: true,
    }, 0.05);
  }, [showCodes]);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/site/users");
      const json = (await res.json()) as {
        ok?: boolean;
        users?: ClientRow[];
        accessCodes?: AccessCodeRow[];
      };
      if (json.ok) {
        setUsers(Array.isArray(json.users) ? json.users : []);
        setCodes(Array.isArray(json.accessCodes) ? json.accessCodes : []);
      }
    } catch {
      /* ignore */
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  const counts = useMemo(
    () => ({
      ALL: users.length,
      cliente: users.filter((u) => u.role === "cliente").length,
      couturiere: users.filter((u) => u.role === "couturiere").length,
      admin: users.filter((u) => u.role === "admin").length,
    }),
    [users]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return users
      .filter((u) => (filter === "ALL" ? true : u.role === filter))
      .filter((u) =>
        `${u.fullName} ${u.email} ${u.phone} ${u.role} ${u.accessCode ?? ""}`
          .toLowerCase()
          .includes(q)
      );
  }, [users, filter, query]);

  // Chorégraphie GSAP d'entrée de la page Clients & Comptes (rapide, fluide, 100% GPU)
  useLayoutEffect(() => {
    const root = pageRef.current;
    if (!root) return;
    const ctx = gsap.context(() => {
      const blocks = root.querySelectorAll<HTMLElement>(".cd-pagehead, .cd-toolbar, .cd-clients-table-card");
      if (blocks.length > 0) {
        gsap.fromTo(
          blocks,
          { opacity: 0, y: 16, scale: 0.99 },
          {
            opacity: 1,
            y: 0,
            scale: 1,
            duration: 0.34,
            stagger: 0.055,
            ease: "power3.out",
            force3D: true,
            clearProps: "transform,opacity",
          }
        );
      }
    }, root);
    return () => ctx.revert();
  }, []);

  // Animation GSAP d'ouverture du panneau des 22 codes secrets (vague domino rapide)
  useLayoutEffect(() => {
    if (!codesMounted || !showCodes || !codesPanelRef.current) return;
    const panel = codesPanelRef.current;
    const ctx = gsap.context(() => {
      const chips = panel.querySelectorAll<HTMLElement>(".cd-code-chip");
      const tl = gsap.timeline();
      tl.fromTo(
        panel,
        { opacity: 0, y: -12, clipPath: "inset(0% 0% 100% 0% round 18px)" },
        {
          opacity: 1,
          y: 0,
          clipPath: "inset(0% 0% 0% 0% round 18px)",
          duration: 0.32,
          ease: "power3.out",
          force3D: true,
          clearProps: "clipPath,transform",
        },
        0
      );
      if (chips.length > 0) {
        tl.fromTo(
          chips,
          { opacity: 0, y: 14, scale: 0.9 },
          {
            opacity: 1,
            y: 0,
            scale: 1,
            duration: 0.28,
            stagger: { each: 0.015, from: "start" },
            ease: "back.out(1.45)",
            force3D: true,
            clearProps: "transform,opacity",
          },
          0.06
        );
      }
    }, panel);
    return () => ctx.revert();
  }, [codesMounted, showCodes, codes.length]);

  // Animation GSAP fluide des lignes du tableau à chaque filtre / chargement
  useLayoutEffect(() => {
    const tbody = tbodyRef.current;
    if (!tbody || loading) return;
    const rows = tbody.querySelectorAll<HTMLElement>("tr");
    if (rows.length === 0) return;
    gsap.killTweensOf(rows);
    gsap.fromTo(
      rows,
      { opacity: 0, y: 12, x: -6 },
      {
        opacity: 1,
        y: 0,
        x: 0,
        duration: 0.26,
        stagger: 0.03,
        ease: "power3.out",
        force3D: true,
        clearProps: "transform,opacity",
      }
    );
  }, [filtered.length, filter, loading]);

  return (
    <div ref={pageRef} className="cd-clients-page-wrap">
      <PageHead
        kicker="Répertoire sécurisé"
        title="Clients & Comptes"
        sub="Toutes les informations des clientes, couturières et administrateurs enregistrés (mots de passe protégés)."
      >
        <div className="cd-inline">
          <button
            type="button"
            className="cd-btn cd-btn-ghost"
            onClick={toggleCodesPanel}
          >
            <KeyRound size={15} /> {showCodes ? "Masquer les codes" : "Codes d'accès"}
          </button>
          <button
            type="button"
            className="cd-btn cd-btn-dark"
            onClick={() => void loadUsers()}
            disabled={loading}
          >
            <RefreshCw size={15} className={loading ? "cd-spin" : ""} /> Actualiser
          </button>
        </div>
      </PageHead>

      {codesMounted && (
        <section ref={codesPanelRef} className="cd-card cd-codes-panel">
          <div className="cd-row-between" style={{ marginBottom: 12 }}>
            <div>
              <h3 className="cd-h3">Codes secrets d&apos;inscription (20 Couturières · 2 Admins)</h3>
              <small className="cd-muted">
                Chaque code est lié définitivement au premier compte qui l&apos;utilise.
              </small>
            </div>
            <span className="cd-badge is-info">
              {codes.filter((c) => !c.assignedUserId).length} / {codes.length} disponibles
            </span>
          </div>
          <div className="cd-codes-grid">
            {codes.map((c) => (
              <div
                key={c.code}
                className={cx(
                  "cd-code-chip",
                  c.role === "admin" ? "is-admin" : "is-cout",
                  c.assignedUserId && "is-used"
                )}
              >
                <span className="cd-code-tag">
                  {c.role === "admin" ? <Crown size={11} /> : <Scissors size={11} />}
                  {c.role === "admin" ? "Admin" : "Couturière"}
                </span>
                <code>{c.code}</code>
                <small>{c.assignedUserId ? "Assigné" : "Disponible"}</small>
              </div>
            ))}
          </div>
        </section>
      )}

      <div className="cd-toolbar" data-anim>
        <Chips<RoleFilter>
          value={filter}
          onChange={setFilter}
          items={[
            { id: "ALL", label: "Tous", count: counts.ALL },
            { id: "cliente", label: "Clientes", count: counts.cliente },
            { id: "couturiere", label: "Couturières", count: counts.couturiere },
            { id: "admin", label: "Admins", count: counts.admin },
          ]}
        />
        <Field21
          className="cd-toolbar-search"
          label="Nom, e-mail, téléphone…"
          icon={Search}
          value={query}
          onChange={setQuery}
        />
      </div>

      {!loading && filtered.length === 0 ? (
        <Empty
          icon={Users}
          title="Aucun compte enregistré"
          text="Dès qu'une cliente, couturière ou admin crée son compte sur la page de connexion, toutes ses informations apparaissent ici."
        />
      ) : (
        <div className="cd-card cd-clients-table-card" data-anim>
          <div className="cd-clients-table-scroll">
            <table className="cd-clients-table">
              <thead>
                <tr>
                  <th>Membre</th>
                  <th>Rôle</th>
                  <th>E-mail</th>
                  <th>Téléphone</th>
                  <th>Code d&apos;accès</th>
                  <th>Activité atelier</th>
                  <th>Inscription</th>
                  <th>Dernière connexion</th>
                </tr>
              </thead>
              <tbody ref={tbodyRef}>
                {filtered.map((u) => {
                  const initials = u.fullName
                    .split(" ")
                    .map((p) => p[0])
                    .slice(0, 2)
                    .join("")
                    .toUpperCase();

                  return (
                    <tr key={u.id}>
                      <td>
                        <div className="cd-client-cell">
                          <div className="cd-client-avatar">
                            {u.avatar ? <img src={u.avatar} alt={u.fullName} /> : <span>{initials}</span>}
                          </div>
                          <div className="cd-client-name-wrap">
                            <strong>{u.fullName}</strong>
                            <small className="cd-muted">ID {u.id.slice(0, 10)}</small>
                          </div>
                        </div>
                      </td>
                      <td>
                        <span
                          className={cx(
                            "cd-badge",
                            u.role === "admin"
                              ? "is-bad"
                              : u.role === "couturiere"
                                ? "is-info"
                                : "is-ok"
                          )}
                        >
                          {roleLabelFr(u.role)}
                        </span>
                      </td>
                      <td>
                        <a href={`mailto:${u.email}`} className="cd-client-link">
                          <Mail size={12} /> {u.email}
                        </a>
                      </td>
                      <td>
                        {u.phone ? (
                          <a href={`tel:${u.phone.replace(/\s/g, "")}`} className="cd-client-link">
                            <Phone size={12} /> {u.phone}
                          </a>
                        ) : (
                          <span className="cd-muted">—</span>
                        )}
                      </td>
                      <td>
                        {u.accessCode ? (
                          <code className="cd-client-code">{u.accessCode}</code>
                        ) : (
                          <span className="cd-muted">—</span>
                        )}
                      </td>
                      <td>
                        <div className="cd-client-stats">
                          <span title="Essayages">
                            <CalendarHeart size={12} /> {u.fittingsCount}
                          </span>
                          <span title="Commandes">
                            <ShoppingBag size={12} /> {u.ordersCount}
                          </span>
                          <span title="Messages">
                            <MessageSquareHeart size={12} /> {u.messagesCount}
                          </span>
                          {u.totalSpent > 0 && (
                            <strong className="cd-client-spent">{euro(u.totalSpent)} XAF</strong>
                          )}
                        </div>
                      </td>
                      <td className="cd-client-date">{fmtDateTime(u.createdAt)}</td>
                      <td className="cd-client-date">{fmtDateTime(u.lastLoginAt)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
