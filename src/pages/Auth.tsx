import { useState, useEffect, useLayoutEffect, useRef } from "react"
import { createPortal } from "react-dom"
import gsap from "gsap"
import { motion, AnimatePresence } from "framer-motion"
import { Eye, EyeOff, ArrowLeft, Sun, Moon } from "lucide-react"
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome"
import {
  faCamera,
  faCheck,
  faChevronDown,
  faCircleExclamation,
  faCrown,
  faEnvelope,
  faKey,
  faLock,
  faPhone,
  faPlus,
  faScissors,
  faUser,
} from "@fortawesome/free-solid-svg-icons"
import type { IconDefinition } from "@fortawesome/fontawesome-svg-core"
import { useNavigate, useSearchParams } from "react-router-dom"
import AvatarCropModal from "@/components/AvatarCropModal"
import { setAuthUser, type UserRole } from "@/lib/authSession"
import "./Auth.css"

const ROLE_OPTIONS: { value: UserRole; label: string; desc: string; icon: IconDefinition }[] = [
  { value: "cliente", label: "Cliente", desc: "Essayages, commandes & suivi sur-mesure", icon: faUser },
  { value: "couturiere", label: "Couturière", desc: "Accès atelier (code COUT- requis)", icon: faScissors },
  { value: "admin", label: "Admin", desc: "Direction Maison (code HOST- requis)", icon: faCrown },
]

const PHONE_COUNTRIES: {
  code: string
  tag: string
  group: (rest: string) => string
}[] = [
  {
    code: "237",
    tag: "🇨🇲 +237",
    group: (r) => {
      const d = r.slice(0, 9)
      return [d.slice(0, 1), d.slice(1, 3), d.slice(3, 5), d.slice(5, 7), d.slice(7, 9)]
        .filter(Boolean)
        .join(" ")
    },
  },
  {
    code: "225",
    tag: "🇨🇮 +225",
    group: (r) => (r.slice(0, 10).match(/.{1,2}/g) || []).join(" "),
  },
  {
    code: "221",
    tag: "🇸🇳 +221",
    group: (r) => [r.slice(0, 2), r.slice(2, 5), r.slice(5, 7), r.slice(7, 9)].filter(Boolean).join(" "),
  },
  {
    code: "241",
    tag: "🇬🇦 +241",
    group: (r) => (r.slice(0, 8).match(/.{1,2}/g) || []).join(" "),
  },
  {
    code: "242",
    tag: "🇨🇬 +242",
    group: (r) => [r.slice(0, 2), r.slice(2, 5), r.slice(5, 9)].filter(Boolean).join(" "),
  },
  {
    code: "243",
    tag: "🇨🇩 +243",
    group: (r) => [r.slice(0, 3), r.slice(3, 6), r.slice(6, 9)].filter(Boolean).join(" "),
  },
  {
    code: "228",
    tag: "🇹🇬 +228",
    group: (r) => (r.slice(0, 8).match(/.{1,2}/g) || []).join(" "),
  },
  {
    code: "229",
    tag: "🇧🇯 +229",
    group: (r) => (r.slice(0, 10).match(/.{1,2}/g) || []).join(" "),
  },
  {
    code: "212",
    tag: "🇲🇦 +212",
    group: (r) => {
      const c = r.startsWith("0") ? r.slice(1) : r
      return [c.slice(0, 1), ...(c.slice(1, 9).match(/.{1,2}/g) || [])].filter(Boolean).join(" ")
    },
  },
  {
    code: "32",
    tag: "🇧🇪 +32",
    group: (r) => [r.slice(0, 3), r.slice(3, 5), r.slice(5, 7), r.slice(7, 9)].filter(Boolean).join(" "),
  },
  {
    code: "41",
    tag: "🇨🇭 +41",
    group: (r) => [r.slice(0, 2), r.slice(2, 5), r.slice(5, 7), r.slice(7, 9)].filter(Boolean).join(" "),
  },
  {
    code: "44",
    tag: "🇬🇧 +44",
    group: (r) => [r.slice(0, 4), r.slice(4, 7), r.slice(7, 10)].filter(Boolean).join(" "),
  },
  {
    code: "1",
    tag: "🇨🇦 +1",
    group: (r) => [r.slice(0, 3), r.slice(3, 6), r.slice(6, 10)].filter(Boolean).join(" "),
  },
]

function formatAuthPhone(raw: string): { formatted: string; countryTag: string } {
  const digits = raw.replace(/\D/g, "")
  if (!digits) return { formatted: "", countryTag: "" }

  // Détection directe d'un indicatif pays connu
  for (const country of PHONE_COUNTRIES) {
    if (digits.startsWith(country.code)) {
      const rest = digits.slice(country.code.length)
      const grouped = country.group(rest)
      return {
        formatted: grouped ? `+${country.code} ${grouped}` : `+${country.code} `,
        countryTag: country.tag,
      }
    }
  }

  // Numéro local camerounais commençant par 6 ou 2 -> auto +237
  if (/^[62]\d{0,8}$/.test(digits)) {
    const cam = PHONE_COUNTRIES[0]
    const grouped = cam.group(digits)
    return {
      formatted: `+237 ${grouped}`,
      countryTag: cam.tag,
    }
  }

  const fallback = (digits.slice(0, 15).match(/.{1,3}/g) || []).join(" ")
  return { formatted: `+${fallback}`, countryTag: "🌍 Intl" }
}

type ValidationState = "neutral" | "invalid" | "warning" | "valid"

interface AnimatedInputProps {
  label: string
  type?: string
  value: string
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void
  onKeyDown?: (e: React.KeyboardEvent<HTMLInputElement>) => void
  inputMode?: React.HTMLAttributes<HTMLInputElement>["inputMode"]
  rightBadge?: string
  isPassword?: boolean
  icon: IconDefinition
  validationState: ValidationState
  validationHint?: string
}

// Composant Input basé sur field.html (effect-21) + FontAwesome + Validation couleur + Animation Password Eye
const AnimatedInput = ({
  label,
  type = "text",
  value,
  onChange,
  onKeyDown,
  inputMode,
  rightBadge,
  isPassword = false,
  icon,
  validationState,
  validationHint,
}: AnimatedInputProps) => {
  const [showPassword, setShowPassword] = useState(false)
  const [isAnimatingToggle, setIsAnimatingToggle] = useState(false)
  const [toggleCycle, setToggleCycle] = useState(0)

  const hasContent = value.length > 0
  const inputType = isPassword ? (showPassword ? "text" : "password") : type

  const togglePassword = () => {
    setIsAnimatingToggle(true)
    setShowPassword((prev) => !prev)
    setToggleCycle((c) => c + 1)
    setTimeout(() => {
      setIsAnimatingToggle(false)
    }, 520)
  }

  const displayChars = value
    .split("")
    .map((ch) => (showPassword ? ch : "•"))

  return (
    <div className={`col-3 input-effect state-${validationState}`}>
      {/* Icône FontAwesome devant le champ */}
      <span className="input-fa-icon" aria-hidden="true">
        <FontAwesomeIcon icon={icon} />
      </span>

      <input
        className={`effect-21 ${hasContent ? "has-content" : ""} ${
          rightBadge ? "has-right-badge" : ""
        } ${isPassword && !showPassword ? "font-mono-spaced" : ""} ${
          isPassword && isAnimatingToggle && hasContent ? "text-transparent" : "text-black"
        }`}
        type={inputType}
        inputMode={inputMode}
        value={value}
        onChange={onChange}
        onKeyDown={onKeyDown}
        placeholder=""
        autoComplete="off"
      />

      <label>{label}</label>

      {rightBadge && hasContent && (
        <span className="auth-input-country-badge" aria-hidden="true">
          {rightBadge}
        </span>
      )}

      <span className="focus-border">
        <i></i>
      </span>

      {validationHint && hasContent && (
        <span className={`input-validation-hint state-${validationState}`}>
          {validationHint}
        </span>
      )}

      {isPassword && (
        <button
          type="button"
          onClick={togglePassword}
          className={`auth-password-toggle ${showPassword ? "is-visible" : ""}`}
          aria-label={showPassword ? "Masquer le mot de passe" : "Afficher le mot de passe"}
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.span
              key={showPassword ? "eye-off" : "eye-on"}
              initial={{ opacity: 0, scale: 0.6, rotate: -25 }}
              animate={{ opacity: 1, scale: 1, rotate: 0 }}
              exit={{ opacity: 0, scale: 0.6, rotate: 25 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              className="auth-eye-icon-wrap"
            >
              {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
            </motion.span>
          </AnimatePresence>
        </button>
      )}

      {/* Animation caractère par caractère au clic sur le toggle eye (masqué <-> visible) */}
      {isPassword && isAnimatingToggle && hasContent && (
        <div key={toggleCycle} className="auth-reveal-text" aria-hidden="true">
          {displayChars.map((char: string, i: number) => (
            <motion.span
              key={`${toggleCycle}-${i}`}
              initial={{
                y: showPassword ? 14 : -14,
                opacity: 0,
                filter: "blur(4px)",
                scale: 0.85,
              }}
              animate={{
                y: 0,
                opacity: 1,
                filter: "blur(0px)",
                scale: 1,
              }}
              transition={{
                delay: i * 0.026,
                type: "spring",
                stiffness: 260,
                damping: 18,
              }}
              className={`auth-reveal-char ${!showPassword ? "is-bullet" : ""}`}
            >
              {char}
            </motion.span>
          ))}
        </div>
      )}
    </div>
  )
}

export default function Auth() {
  const [searchParams] = useSearchParams()
  const [theme, setTheme] = useState<"dark" | "light">(() => {
    if (typeof window === "undefined") return "dark"
    const saved = window.localStorage.getItem("atelier-theme")
    return saved === "light" ? "light" : "dark"
  })
  const initialIsLogin = searchParams.get("mode") !== "register"
  const [isLogin, setIsLogin] = useState(initialIsLogin)
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [name, setName] = useState("")
  const [phone, setPhone] = useState("")
  const [phoneCountryTag, setPhoneCountryTag] = useState("")
  const [role, setRole] = useState<UserRole>("cliente")
  const [roleOpen, setRoleOpen] = useState(false)
  const [roleMenuCoords, setRoleMenuCoords] = useState<{ top: number; left: number; width: number }>({
    top: 0,
    left: 0,
    width: 320,
  })
  const [accessCode, setAccessCode] = useState("")
  const [avatar, setAvatar] = useState("")
  const [cropOpen, setCropOpen] = useState(false)
  const [authError, setAuthError] = useState("")
  const [acceptedTerms, setAcceptedTerms] = useState(true)
  const [rememberSession, setRememberSession] = useState(false)
  const [submitPhase, setSubmitPhase] = useState<"idle" | "loading" | "success">("idle")
  const roleRef = useRef<HTMLDivElement>(null)
  const roleTriggerRef = useRef<HTMLButtonElement>(null)
  const roleMenuRef = useRef<HTMLDivElement>(null)
  const roleHoverRef = useRef<HTMLSpanElement>(null)
  const navigate = useNavigate()

  const authReason = searchParams.get("reason")
  const nextPath = searchParams.get("next") || "/home"

  const updateRoleMenuPos = () => {
    if (!roleTriggerRef.current) return
    const rect = roleTriggerRef.current.getBoundingClientRect()
    const spaceBelow = window.innerHeight - rect.bottom
    const estHeight = 200
    const top = spaceBelow < estHeight && rect.top > estHeight ? rect.top - estHeight - 8 : rect.bottom + 8
    setRoleMenuCoords({ top, left: rect.left, width: rect.width })
  }

  useEffect(() => {
    if (!roleOpen) return
    updateRoleMenuPos()
    const onOutside = (e: MouseEvent) => {
      const target = e.target as Node
      if (roleRef.current?.contains(target) || roleMenuRef.current?.contains(target)) return
      setRoleOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setRoleOpen(false)
    }
    window.addEventListener("mousedown", onOutside)
    window.addEventListener("keydown", onKey)
    window.addEventListener("resize", updateRoleMenuPos, { passive: true })
    window.addEventListener("scroll", updateRoleMenuPos, { passive: true, capture: true })
    return () => {
      window.removeEventListener("mousedown", onOutside)
      window.removeEventListener("keydown", onKey)
      window.removeEventListener("resize", updateRoleMenuPos)
      window.removeEventListener("scroll", updateRoleMenuPos, true)
    }
  }, [roleOpen])

  useLayoutEffect(() => {
    if (!roleOpen || !roleMenuRef.current) return
    const menu = roleMenuRef.current
    const rows = menu.querySelectorAll(".auth-role-option")
    const tl = gsap.timeline({ defaults: { force3D: true } })
    tl.fromTo(
      menu,
      { opacity: 0, y: -8, scale: 0.96, transformOrigin: "top center" },
      { opacity: 1, y: 0, scale: 1, duration: 0.22, ease: "power3.out", clearProps: "transform" }
    ).fromTo(
      rows,
      { opacity: 0, y: 6 },
      { opacity: 1, y: 0, duration: 0.18, stagger: 0.03, ease: "power3.out", clearProps: "transform,opacity" },
      0.04
    )
    return () => {
      tl.kill()
    }
  }, [roleOpen])

  const moveRoleHoverRibbon = (target: HTMLElement | null) => {
    const ribbon = roleHoverRef.current
    if (!ribbon) return
    if (!target) {
      gsap.to(ribbon, { opacity: 0, duration: 0.16, ease: "power2.out" })
      return
    }
    gsap.to(ribbon, {
      y: target.offsetTop,
      height: target.offsetHeight,
      opacity: 1,
      duration: 0.2,
      ease: "power3.out",
      force3D: true,
    })
  }

  useEffect(() => {
    if (typeof window !== "undefined") {
      window.localStorage.setItem("atelier-theme", theme)
      document.documentElement.setAttribute("data-theme", theme)
    }
  }, [theme])

  const [serverCodeStatus, setServerCodeStatus] = useState<{ state: ValidationState; hint: string }>({
    state: "neutral",
    hint: "",
  })

  useEffect(() => {
    if (isLogin || role === "cliente") {
      setServerCodeStatus({ state: "neutral", hint: "" })
      return
    }
    const up = accessCode.trim().toUpperCase()
    if (!up) {
      setServerCodeStatus({ state: "neutral", hint: "" })
      return
    }
    if (up.length < 10) {
      setServerCodeStatus({ state: "neutral", hint: "Saisissez le code complet" })
      return
    }
    let cancelled = false
    setServerCodeStatus({ state: "neutral", hint: "Vérification..." })
    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch("/api/site/auth/verify-access-code", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ role, accessCode: up }),
        })
        const json = (await res.json()) as { valid?: boolean; hint?: string }
        if (cancelled) return
        if (json.valid) {
          setServerCodeStatus({ state: "valid", hint: json.hint || "Code reconnu" })
        } else {
          setServerCodeStatus({
            state: "invalid",
            hint: json.hint || "Code non reconnu par le système",
          })
        }
      } catch {
        if (!cancelled) {
          setServerCodeStatus({ state: "warning", hint: "Vérification serveur impossible" })
        }
      }
    }, 320)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [accessCode, role, isLogin])

  // Validation dynamique de la concordance des données saisies
  const getNameValidation = (): { state: ValidationState; hint: string } => {
    if (!name) return { state: "neutral", hint: "" }
    const trimmed = name.trim()
    if (trimmed.length < 3) {
      return { state: "invalid", hint: "Minimum 3 caractères" }
    }
    return { state: "valid", hint: "Nom valide" }
  }

  const getEmailValidation = (): { state: ValidationState; hint: string } => {
    if (!email) return { state: "neutral", hint: "" }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
    if (!emailRegex.test(email.trim())) {
      return { state: "invalid", hint: "Format e-mail incomplet" }
    }
    return { state: "valid", hint: "Adresse vérifiée" }
  }

  const getPhoneValidation = (): { state: ValidationState; hint: string } => {
    if (!phone) return { state: "neutral", hint: "" }
    const digitsOnly = phone.replace(/\D/g, "")
    if (digitsOnly.length < 8) {
      return { state: "invalid", hint: "Numéro incomplet" }
    }
    if (digitsOnly.length > 15) {
      return { state: "warning", hint: "Vérifiez l'indicatif" }
    }
    return { state: "valid", hint: "Numéro valide" }
  }

  const getPasswordValidation = (): { state: ValidationState; hint: string } => {
    if (!password) return { state: "neutral", hint: "" }
    if (password.length < 6) {
      return { state: "invalid", hint: "Trop court (min. 6)" }
    }
    const hasNumberOrSymbol = /[0-9!@#$%^&*(),.?":{}|<>_\-+=]/.test(password)
    if (password.length < 8 || !hasNumberOrSymbol) {
      return { state: "warning", hint: "Concordance moyenne" }
    }
    return { state: "valid", hint: "Sécurité optimale" }
  }

  const getAccessCodeValidation = (): { state: ValidationState; hint: string } => {
    if (role === "cliente" || !accessCode) return { state: "neutral", hint: "" }
    return serverCodeStatus
  }

  const nameVal = getNameValidation()
  const emailVal = getEmailValidation()
  const phoneVal = getPhoneValidation()
  const passwordVal = getPasswordValidation()
  const codeVal = getAccessCodeValidation()

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (submitPhase !== "idle") return

    setAuthError("")
    setSubmitPhase("loading")

    try {
      const endpoint = isLogin ? "/api/site/auth/login" : "/api/site/auth/register"
      const payload = isLogin
        ? { email: email.trim(), password }
        : {
            fullName: name.trim(),
            email: email.trim(),
            phone: phone.trim(),
            password,
            role,
            accessCode: role === "cliente" ? undefined : accessCode.trim().toUpperCase(),
            avatar,
          }

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })
      const json = (await res.json()) as {
        ok?: boolean
        error?: string
        user?: Parameters<typeof setAuthUser>[0]
      }

      if (!res.ok || !json.ok || !json.user) {
        setSubmitPhase("idle")
        setAuthError(json.error || "Impossible de finaliser l'opération.")
        return
      }

      setAuthUser(json.user)
      setSubmitPhase("success")

      const dest =
        json.user.role === "admin" || json.user.role === "couturiere"
          ? "/dashboard"
          : nextPath.startsWith("/")
            ? nextPath
            : "/home"

      setTimeout(() => {
        navigate(dest)
      }, 650)
    } catch {
      setSubmitPhase("idle")
      setAuthError("Erreur de connexion au serveur de l'atelier.")
    }
  }

  return (
    <div className="auth-page" data-theme={theme}>
      {/* Background Photo Global pour tout l'ecran */}
      <div className="auth-bg">
        <img
          src="/couture/wedding3.webp"
          alt="Création Haute Couture Sur-Mesure"
          className="auth-bg-img"
        />
        <div className="auth-bg-overlay"></div>
      </div>

      {/* Colonne de gauche (Conteneur transparent ajusté à 40% de l'écran) */}
      <div className="auth-left-col">
        <motion.div
          layout
          initial={{ opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
          className={`auth-form-card ${isLogin ? "is-login-mode" : "is-register-mode"}`}
        >
          {/* Barre supérieure interne : Flèche de retour + Switch Sign In/Sign Up + Toggle Thème */}
          <div className="auth-card-topbar">
            <motion.button
              type="button"
              onClick={() => navigate("/home")}
              className="auth-back-btn-inline"
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              aria-label="Retour à l'accueil"
            >
              <ArrowLeft size={19} />
            </motion.button>

            <div className="auth-topbar-right">
              <div className="auth-mode-pill-switch">
                <button
                  type="button"
                  className={`auth-mode-pill-tab ${isLogin ? "active" : ""}`}
                  onClick={() => {
                    setIsLogin(true)
                    setSubmitPhase("idle")
                  }}
                >
                  {isLogin && (
                    <motion.span
                      layoutId="authModePillBg"
                      className="auth-mode-pill-slider"
                      transition={{ type: "spring", stiffness: 400, damping: 32 }}
                    />
                  )}
                  <span className="auth-mode-pill-label">Sign In</span>
                </button>
                <button
                  type="button"
                  className={`auth-mode-pill-tab ${!isLogin ? "active" : ""}`}
                  onClick={() => {
                    setIsLogin(false)
                    setSubmitPhase("idle")
                    setAuthError("")
                  }}
                >
                  {!isLogin && (
                    <motion.span
                      layoutId="authModePillBg"
                      className="auth-mode-pill-slider"
                      transition={{ type: "spring", stiffness: 400, damping: 32 }}
                    />
                  )}
                  <span className="auth-mode-pill-label">Create Account</span>
                </button>
              </div>

              <motion.button
                type="button"
                onClick={() => setTheme((prev) => (prev === "dark" ? "light" : "dark"))}
                className="auth-theme-toggle-btn"
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.94 }}
                aria-label={theme === "dark" ? "Passer au thème clair" : "Passer au thème sombre"}
              >
                {theme === "dark" ? <Sun size={17} /> : <Moon size={17} />}
              </motion.button>
            </div>
          </div>

          {authReason && (
            <div className="auth-reason-banner">
              <FontAwesomeIcon icon={faCircleExclamation} />
              <span>
                Créez un compte ou connectez-vous pour finaliser votre{" "}
                {authReason === "fitting"
                  ? "demande d'essayage"
                  : authReason === "order"
                    ? "commande sur-mesure"
                    : "demande à l'atelier"}
                .
              </span>
            </div>
          )}

          <div className={`auth-title ${!isLogin ? "is-register-split" : ""}`}>
            <div className="auth-title-copy">
              <h1>{isLogin ? "Welcome Back" : "Create Account"}</h1>
              <p>
                {isLogin
                  ? "Accédez à votre carnet de mesures et vos essayages."
                  : "Rejoignez l'atelier et créez votre robe sur-mesure."}
              </p>
            </div>

            {!isLogin && (
              <button
                type="button"
                className={`auth-avatar-bubble ${avatar ? "has-photo" : ""}`}
                onClick={() => setCropOpen(true)}
                title="Ajouter ou cadrer votre photo de profil"
                aria-label="Uploader une photo de profil"
              >
                {avatar ? (
                  <img src={avatar} alt="Photo de profil" />
                ) : (
                  <FontAwesomeIcon icon={faCamera} className="auth-avatar-cam" />
                )}
                <span className="auth-avatar-plus" aria-hidden="true">
                  <FontAwesomeIcon icon={avatar ? faCheck : faPlus} />
                </span>
              </button>
            )}
          </div>

          <form onSubmit={handleFormSubmit} className="auth-form">
            <AnimatePresence mode="popLayout">
              {!isLogin && (
                <motion.div
                  key="field-name"
                  initial={{ opacity: 0, height: 0, y: -14 }}
                  animate={{ opacity: 1, height: "auto", y: 0 }}
                  exit={{ opacity: 0, height: 0, y: -14 }}
                  transition={{ duration: 0.25 }}
                >
                  <AnimatedInput
                    label="Full Name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    icon={faUser}
                    validationState={nameVal.state}
                    validationHint={nameVal.hint}
                  />
                </motion.div>
              )}
            </AnimatePresence>

            <AnimatedInput
              label="Email Address"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              icon={faEnvelope}
              validationState={emailVal.state}
              validationHint={emailVal.hint}
            />

            <AnimatePresence mode="popLayout">
              {!isLogin && (
                <motion.div
                  key="field-phone"
                  initial={{ opacity: 0, height: 0, y: -14 }}
                  animate={{ opacity: 1, height: "auto", y: 0 }}
                  exit={{ opacity: 0, height: 0, y: -14 }}
                  transition={{ duration: 0.25 }}
                >
                  <AnimatedInput
                    label="Phone Number"
                    type="tel"
                    inputMode="tel"
                    value={phone}
                    rightBadge={phoneCountryTag}
                    onKeyDown={(e) => {
                      if (e.ctrlKey || e.metaKey || e.altKey) return
                      const allowed = [
                        "Backspace",
                        "Delete",
                        "Tab",
                        "ArrowLeft",
                        "ArrowRight",
                        "Home",
                        "End",
                        "Enter",
                        "+",
                        " ",
                      ]
                      if (!allowed.includes(e.key) && !/^\d$/.test(e.key)) {
                        e.preventDefault()
                      }
                    }}
                    onChange={(e) => {
                      const res = formatAuthPhone(e.target.value)
                      setPhone(res.formatted)
                      setPhoneCountryTag(res.countryTag)
                    }}
                    icon={faPhone}
                    validationState={phoneVal.state}
                    validationHint={phoneVal.hint}
                  />
                </motion.div>
              )}
            </AnimatePresence>

            <AnimatePresence mode="popLayout">
              {!isLogin && (
                <motion.div
                  key="field-role"
                  initial={{ opacity: 0, height: 0, y: -12 }}
                  animate={{ opacity: 1, height: "auto", y: 0 }}
                  exit={{ opacity: 0, height: 0, y: -12 }}
                  transition={{ duration: 0.2 }}
                  className="auth-role-wrap"
                  ref={roleRef}
                >
                  <span className="auth-role-kicker">Rôle sur la plateforme</span>
                  <button
                    ref={roleTriggerRef}
                    type="button"
                    className={`auth-role-trigger ${roleOpen ? "is-open" : ""}`}
                    onClick={() => setRoleOpen((o) => !o)}
                    aria-expanded={roleOpen}
                  >
                    <span className="auth-role-trigger-ico">
                      <FontAwesomeIcon
                        icon={ROLE_OPTIONS.find((r) => r.value === role)?.icon ?? faUser}
                      />
                    </span>
                    <span className="auth-role-trigger-copy">
                      <strong>{ROLE_OPTIONS.find((r) => r.value === role)?.label}</strong>
                      <small>{ROLE_OPTIONS.find((r) => r.value === role)?.desc}</small>
                    </span>
                    <FontAwesomeIcon icon={faChevronDown} className="auth-role-caret" />
                  </button>

                  {roleOpen &&
                    createPortal(
                      <div
                        ref={roleMenuRef}
                        className="auth-role-menu auth-role-menu-portal"
                        style={{
                          top: roleMenuCoords.top,
                          left: roleMenuCoords.left,
                          width: roleMenuCoords.width,
                        }}
                        role="listbox"
                        onMouseLeave={() => moveRoleHoverRibbon(null)}
                      >
                        <span ref={roleHoverRef} className="auth-role-hover-ribbon" aria-hidden="true" />
                        {ROLE_OPTIONS.map((opt) => {
                          const active = role === opt.value
                          return (
                            <button
                              key={opt.value}
                              type="button"
                              role="option"
                              aria-selected={active}
                              className={`auth-role-option ${active ? "is-active" : ""}`}
                              onMouseEnter={(e) => moveRoleHoverRibbon(active ? null : e.currentTarget)}
                              onFocus={(e) => moveRoleHoverRibbon(active ? null : e.currentTarget)}
                              onClick={() => {
                                setRole(opt.value)
                                setRoleOpen(false)
                                if (opt.value === "cliente") setAccessCode("")
                              }}
                            >
                              <span className="auth-role-opt-ico">
                                <FontAwesomeIcon icon={opt.icon} />
                              </span>
                              <span className="auth-role-opt-copy">
                                <strong>{opt.label}</strong>
                                <small>{opt.desc}</small>
                              </span>
                              {active && <FontAwesomeIcon icon={faCheck} className="auth-role-opt-check" />}
                            </button>
                          )
                        })}
                      </div>,
                      document.body
                    )}
                </motion.div>
              )}
            </AnimatePresence>

            <AnimatePresence mode="popLayout">
              {!isLogin && (role === "couturiere" || role === "admin") && (
                <motion.div
                  key="field-access-code"
                  initial={{ opacity: 0, height: 0, y: -12 }}
                  animate={{ opacity: 1, height: "auto", y: 0 }}
                  exit={{ opacity: 0, height: 0, y: -12 }}
                  transition={{ duration: 0.2 }}
                >
                  <AnimatedInput
                    label={role === "admin" ? "Code Admin (HOST-…)" : "Code Couturière (COUT-…)"}
                    value={accessCode}
                    onChange={(e) => setAccessCode(e.target.value.toUpperCase())}
                    icon={faKey}
                    validationState={codeVal.state}
                    validationHint={codeVal.hint}
                  />
                </motion.div>
              )}
            </AnimatePresence>

            <AnimatedInput
              label="Password"
              isPassword={true}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              icon={faLock}
              validationState={passwordVal.state}
              validationHint={passwordVal.hint}
            />

            {authError && (
              <div className="auth-error-banner" role="alert">
                <FontAwesomeIcon icon={faCircleExclamation} />
                <span>{authError}</span>
              </div>
            )}

            {isLogin && (
              <div className="auth-login-enrichment">
                <div className="auth-forgot">
                  <a href="#forgot" onClick={(e) => e.preventDefault()}>
                    Forgot Password?
                  </a>
                </div>

                {/* Menu Toggle pour accepter les Conditions d'Utilisation & Session */}
                <div className="auth-toggles-menu">
                  <div
                    role="switch"
                    aria-checked={acceptedTerms}
                    tabIndex={0}
                    className={`auth-toggle-row ${acceptedTerms ? "is-on" : ""}`}
                    onClick={() => setAcceptedTerms((v) => !v)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault()
                        setAcceptedTerms((v) => !v)
                      }
                    }}
                  >
                    <div className="auth-toggle-text">
                      <span className="auth-toggle-title">Accept Terms &amp; Privacy Policy</span>
                      <span className="auth-toggle-sub">
                        Agree to Maison Incandescence member guidelines &amp; data protection
                      </span>
                    </div>
                    <span className={`auth-switch-track ${acceptedTerms ? "active" : ""}`}>
                      <span className="auth-switch-thumb" />
                    </span>
                  </div>

                  <div
                    role="switch"
                    aria-checked={rememberSession}
                    tabIndex={0}
                    className={`auth-toggle-row ${rememberSession ? "is-on" : ""}`}
                    onClick={() => setRememberSession((v) => !v)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault()
                        setRememberSession((v) => !v)
                      }
                    }}
                  >
                    <div className="auth-toggle-text">
                      <span className="auth-toggle-title">Trusted Device · 30 Days</span>
                      <span className="auth-toggle-sub">
                        Skip two-factor verification on this browser
                      </span>
                    </div>
                    <span className={`auth-switch-track ${rememberSession ? "active" : ""}`}>
                      <span className="auth-switch-thumb" />
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* Bouton Submit Personnalisé avec Loading Épuré puis Validation par Check */}
            <motion.button
              type="submit"
              disabled={submitPhase !== "idle"}
              whileHover={submitPhase === "idle" ? { scale: 1.015 } : {}}
              whileTap={submitPhase === "idle" ? { scale: 0.985 } : {}}
              className={`auth-submit-btn is-${submitPhase}`}
            >
              {/* Barre de progression fine pendant le loading */}
              {submitPhase === "loading" && (
                <motion.span
                  className="auth-submit-progress-line"
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: 1 }}
                  transition={{ duration: 1.5, ease: [0.22, 1, 0.36, 1] }}
                />
              )}

              <AnimatePresence mode="wait" initial={false}>
                {submitPhase === "idle" && (
                  <motion.span
                    key="idle"
                    className="auth-submit-inner"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.22 }}
                  >
                    <span>{isLogin ? "Sign In" : "Sign Up"}</span>
                  </motion.span>
                )}

                {submitPhase === "loading" && (
                  <motion.span
                    key="loading"
                    className="auth-submit-inner"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    transition={{ duration: 0.25 }}
                  >
                    <svg className="auth-minimal-spinner" viewBox="0 0 24 24" fill="none">
                      <circle
                        cx="12"
                        cy="12"
                        r="9"
                        stroke="currentColor"
                        strokeOpacity="0.22"
                        strokeWidth="1.75"
                      />
                      <path
                        d="M12 3a9 9 0 0 1 9 9"
                        stroke="currentColor"
                        strokeWidth="1.75"
                        strokeLinecap="round"
                      />
                    </svg>
                    <span className="auth-submit-status-text">
                      {isLogin ? "Authenticating..." : "Creating account..."}
                    </span>
                  </motion.span>
                )}

                {submitPhase === "success" && (
                  <motion.span
                    key="success"
                    className="auth-submit-inner"
                    initial={{ opacity: 0, scale: 0.88 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                  >
                    <span className="auth-check-badge">
                      <svg className="auth-check-svg" viewBox="0 0 24 24" fill="none">
                        <motion.path
                          d="M5 12.5L9.5 17L19 7.5"
                          stroke="currentColor"
                          strokeWidth="2.2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          initial={{ pathLength: 0 }}
                          animate={{ pathLength: 1 }}
                          transition={{ duration: 0.38, ease: "easeOut" }}
                        />
                      </svg>
                    </span>
                    <span className="auth-submit-status-text">
                      {isLogin ? "Verified" : "Account Created"}
                    </span>
                  </motion.span>
                )}
              </AnimatePresence>
            </motion.button>
          </form>

          {/* Séparateur & Connexion Sociale (uniquement en mode Sign In) */}
          {isLogin && (
            <div className="auth-social-section">
              <div className="auth-divider">
                <span>Or continue with</span>
              </div>

              <div className="auth-social-grid">
                <button
                  type="button"
                  className="auth-social-btn"
                  onClick={handleFormSubmit}
                  aria-label="Continue with Google"
                >
                  <svg className="auth-social-icon" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#EA4335"
                      d="M12 10.2v3.9h5.5c-.24 1.26-.96 2.33-2.04 3.05l3.3 2.56c1.92-1.77 3.03-4.38 3.03-7.49 0-.72-.06-1.41-.19-2.07H12z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.27 14.29l-.74.57-2.64 2.05C3.56 20.23 7.46 22.5 12 22.5c2.97 0 5.46-.98 7.28-2.66l-3.3-2.56c-.98.66-2.23 1.06-3.98 1.06-3.06 0-5.66-2.06-6.59-4.84l-.14-.21z"
                    />
                    <path
                      fill="#4285F4"
                      d="M1.89 7.09C1.19 8.56.8 10.23.8 12c0 1.77.39 3.44 1.09 4.91l3.52-2.73c-.22-.66-.35-1.36-.35-2.18 0-.82.13-1.52.35-2.18L1.89 7.09z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 5.76c1.68 0 3.18.58 4.37 1.71l3.27-3.27C17.45 2.16 14.97 1 12 1 7.46 1 3.56 3.27 1.89 7.09l3.52 2.73C6.34 7.82 8.94 5.76 12 5.76z"
                    />
                  </svg>
                  <span>Google</span>
                </button>

                <button
                  type="button"
                  className="auth-social-btn"
                  onClick={handleFormSubmit}
                  aria-label="Continue with Apple"
                >
                  <svg className="auth-social-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d="M17.05 20.28c-.98.95-2.05.8-3.08.35-1.09-.46-2.09-.48-3.24 0-1.44.62-2.2.44-3.06-.35C2.79 15.25 3.51 7.59 9.05 7.31c1.35.07 2.29.74 3.08.8 1.18-.24 2.31-.93 3.57-.84 1.51.12 2.65.72 3.4 1.8-3.12 1.87-2.38 5.98.48 7.13-.57 1.5-1.31 2.99-2.54 4.09l.01-.01zM12.03 7.25c-.15-2.23 1.66-4.07 3.74-4.25.29 2.58-2.34 4.5-3.74 4.25z" />
                  </svg>
                  <span>Apple</span>
                </button>

                <button
                  type="button"
                  className="auth-social-btn"
                  onClick={handleFormSubmit}
                  aria-label="Continue with Facebook"
                >
                  <svg className="auth-social-icon" viewBox="0 0 24 24" fill="#1877F2" aria-hidden="true">
                    <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
                  </svg>
                  <span>Facebook</span>
                </button>
              </div>
            </div>
          )}

          <div className="auth-switch">
            <span>
              {isLogin
                ? "Don't have an account? "
                : "Already have an account? "}
            </span>
            <button
              type="button"
              onClick={() => {
                setIsLogin(!isLogin)
                setSubmitPhase("idle")
              }}
            >
              {isLogin ? "Sign Up" : "Sign In"}
            </button>
          </div>
        </motion.div>
      </div>

      {/* Colonne de droite (Texte / Visual — 60% de l'écran) */}
      <div className="auth-right-col">
        <div className="auth-right-content">
          <div className="auth-icon-box">
            <svg
              width="32"
              height="32"
              viewBox="0 0 24 24"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path
                d="M12 22C17.5228 22 22 17.5228 22 12C22 6.47715 17.5228 2 12 2C6.47715 2 2 6.47715 2 12C2 17.5228 6.47715 22 12 22Z"
                stroke="white"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M12 16V12"
                stroke="white"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M12 8H12.01"
                stroke="white"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
          <h2 className="auth-right-title">
            Sublimez Votre <br />{" "}
            <span>Allure.</span>
          </h2>
          <p className="auth-right-desc">
            Chaque robe est une œuvre unique, dessinée et cousue sur-mesure pour illuminer vos moments les plus précieux.
          </p>
        </div>
      </div>

      <AvatarCropModal
        open={cropOpen}
        initialImage={avatar}
        onClose={() => setCropOpen(false)}
        onConfirm={(cropped) => {
          setAvatar(cropped)
          setCropOpen(false)
        }}
      />
    </div>
  )
}

