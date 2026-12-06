export type UserRole = "cliente" | "couturiere" | "admin"

export interface AuthUser {
  id: string
  fullName: string
  email: string
  phone: string
  role: UserRole
  accessCode?: string | null
  avatar: string
  createdAt?: string
  lastLoginAt?: string
}

const SESSION_KEY = "maison-incandescence-auth-user-v1"
export const AUTH_SESSION_EVENT = "maison-incandescence-auth-updated"

export function getAuthUser(): AuthUser | null {
  if (typeof window === "undefined") return null
  try {
    const raw = window.localStorage.getItem(SESSION_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<AuthUser>
    if (!parsed?.id || !parsed?.email) return null
    return {
      id: parsed.id,
      fullName: parsed.fullName ?? "",
      email: parsed.email,
      phone: parsed.phone ?? "",
      role: (parsed.role as UserRole) ?? "cliente",
      accessCode: parsed.accessCode ?? null,
      avatar: parsed.avatar ?? "",
      createdAt: parsed.createdAt,
      lastLoginAt: parsed.lastLoginAt,
    }
  } catch {
    return null
  }
}

export function setAuthUser(user: AuthUser) {
  if (typeof window === "undefined") return
  try {
    window.localStorage.setItem(SESSION_KEY, JSON.stringify(user))
    window.dispatchEvent(new CustomEvent(AUTH_SESSION_EVENT, { detail: user }))
    window.dispatchEvent(new CustomEvent("maison-cart-updated"))
  } catch {
    /* ignore */
  }
}

export function clearAuthUser() {
  if (typeof window === "undefined") return
  try {
    window.localStorage.removeItem(SESSION_KEY)
    window.dispatchEvent(new CustomEvent(AUTH_SESSION_EVENT, { detail: null }))
    window.dispatchEvent(new CustomEvent("maison-cart-updated"))
  } catch {
    /* ignore */
  }
}

export function roleLabelFr(role: UserRole): string {
  if (role === "admin") return "Administrateur"
  if (role === "couturiere") return "Couturière"
  return "Cliente"
}
