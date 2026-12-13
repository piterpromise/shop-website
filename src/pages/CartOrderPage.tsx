import React, { useEffect, useMemo, useRef, useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import { getAuthUser, getClientAuthUser, isStaffUser, roleLabelFr } from "@/lib/authSession"
import { openVisitorWelcomeModal } from "@/components/VisitorWelcomeModal"
import {
  buildMaisonWhatsAppOrderUrl,
  dispatchOrderToWhatsAppWithPhotos,
  downloadOrderModelImages,
  sendOrderEmailWithImages,
  type WhatsAppOrderPayload,
} from "@/lib/whatsappOrder"
import gsap from "gsap"
import {
  ArrowLeft,
  ShoppingBag,
  Sparkles,
  CheckCircle2,
  Trash2,
  Plus,
  Minus,
  Mail,
  User,
  Phone,
  Calendar,
  Scissors,
  Wallet,
  CreditCard,
  Banknote,
  Smartphone,
  FileCheck2,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Ruler,
  PenTool,
  ShieldCheck,
  X,
  Sun,
  Moon,
  LayoutDashboard,
  BookOpen,
  Lock,
  RefreshCw,
  KeyRound,
  AlertTriangle,
  Building2,
  Send,
  ExternalLink,
} from "lucide-react"
import {
  type SharedCartItem,
  getProductCoutureSpecs,
  getSharedCart,
  saveSharedCart,
} from "@/data/catalog"
import {
  loadData,
  saveData,
  invalidateFor,
  uid,
  isoDay,
  type Order,
} from "@/pages/Dashboard/store"
import { createOrderInDb } from "@/pages/Dashboard/data/repository"
import {
  PAYMENT_GATEWAY_REGISTRY,
  DEFAULT_TEST_API_TOKEN,
  convertEurToXaf,
  detectCameroonMobileOperator,
  initiateAggregatedPayment,
  checkRealCampayTransactionStatus,
  setTestTransactionSimulatedStatus,
  getMerchantPaymentConfig,
  saveMerchantPaymentConfig,
  type PaymentInitResponse,
  type MerchantPaymentConfig,
} from "@/lib/payment-api"
import {
  PAYMENT_SCHEDULES,
  PAYMENT_METHODS,
  type PaymentScheduleOption,
  type PaymentMethodOption,
} from "@/components/CoutureCartOrderModal"
import { Input } from "@/components/Input"
import { QuantityStepper } from "@/components/QuantityStepper"
import "./Home.css"
import "./Catalog.css"

// ============================================================================
// UTILITAIRES CALENDRIER SUR-MESURE & TÉLÉPHONE (RÉUTILISÉS DU BAS DE PAGE)
// ============================================================================
const BESPOKE_MONTH_NAMES = [
  "Janvier",
  "Février",
  "Mars",
  "Avril",
  "Mai",
  "Juin",
  "Juillet",
  "Août",
  "Septembre",
  "Octobre",
  "Novembre",
  "Décembre",
]

const BESPOKE_WEEKDAYS = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"]

interface CalendarDayCell {
  date: Date
  isCurrentMonth: boolean
  isPast: boolean
}

const getMonthCalendarDays = (
  year: number,
  month: number
): CalendarDayCell[] => {
  const firstDayOfMonth = new Date(year, month, 1)
  const totalDays = new Date(year, month + 1, 0).getDate()
  const startWeekday = (firstDayOfMonth.getDay() + 6) % 7
  const today = new Date()
  today.setHours(0, 0, 0, 0)

  const cells: CalendarDayCell[] = []
  for (let i = 0; i < startWeekday; i++) {
    cells.push({
      date: new Date(year, month, 0),
      isCurrentMonth: false,
      isPast: true,
    })
  }
  for (let d = 1; d <= totalDays; d++) {
    const cellDate = new Date(year, month, d)
    cells.push({
      date: cellDate,
      isCurrentMonth: true,
      isPast: cellDate < today,
    })
  }
  return cells
}

const formatBespokeDate = (d: Date): string => {
  const day = String(d.getDate()).padStart(2, "0")
  const monthName = BESPOKE_MONTH_NAMES[d.getMonth()]
  return `${day} ${monthName} ${d.getFullYear()}`
}

const isSameCalendarDay = (a: Date | null, b: Date): boolean =>
  Boolean(
    a &&
      a.getFullYear() === b.getFullYear() &&
      a.getMonth() === b.getMonth() &&
      a.getDate() === b.getDate()
  )

const formatCameroonPhoneDisplay = (raw: string): string => {
  const trimmed = raw.trim()
  if (!trimmed) return ""
  const digits = trimmed.replace(/\D/g, "")
  if (!digits) return trimmed.startsWith("+") ? "+" : ""

  if (digits.startsWith("237")) {
    const rest = digits.slice(3, 12)
    const groups: string[] = []
    if (rest.length > 0) groups.push(rest.slice(0, 1))
    if (rest.length > 1) groups.push(rest.slice(1, 3))
    if (rest.length > 3) groups.push(rest.slice(3, 5))
    if (rest.length > 5) groups.push(rest.slice(5, 7))
    if (rest.length > 7) groups.push(rest.slice(7, 9))
    return groups.length > 0 ? `+237 ${groups.join(" ")}` : "+237 "
  }

  if (/^[62]\d{0,8}$/.test(digits)) {
    const rest = digits.slice(0, 9)
    const groups: string[] = []
    if (rest.length > 0) groups.push(rest.slice(0, 1))
    if (rest.length > 1) groups.push(rest.slice(1, 3))
    if (rest.length > 3) groups.push(rest.slice(3, 5))
    if (rest.length > 5) groups.push(rest.slice(5, 7))
    if (rest.length > 7) groups.push(rest.slice(7, 9))
    return `+237 ${groups.join(" ")}`
  }

  return `+${digits.slice(0, 15)}`
}

interface PendingPaymentSession {
  orderRef: string
  paymentResponse: PaymentInitResponse
  isTest500Xaf: boolean
}

interface SubmittedOrderReceipt {
  orderRef: string
  clientName: string
  clientEmail: string
  clientPhone: string
  scheduleLabel: string
  methodLabel: string
  totalAmount: number
  initialDeposit: number
  paidAmountXaf: number
  operatorConfirmationCode: string
  dueDateDisplay: string
  customNotes: string
  measurements: string
  items: SharedCartItem[]
  mailtoUrl: string
  whatsappUrl: string
  dispatchPayload: WhatsAppOrderPayload
  paymentResponse: PaymentInitResponse
}

export default function CartOrderPage() {
  const navigate = useNavigate()
  const pageRef = useRef<HTMLDivElement>(null)
  const seamLineRef = useRef<HTMLDivElement>(null)
  const datePickerRef = useRef<HTMLDivElement>(null)

  // Thème de l'atelier synchronisé avec le Catalogue et l'Accueil
  const [theme, setTheme] = useState<"dark" | "light">(() => {
    try {
      const saved = window.localStorage.getItem("atelier-theme")
      return saved === "light" ? "light" : "dark"
    } catch {
      return "dark"
    }
  })

  useEffect(() => {
    try {
      window.localStorage.setItem("atelier-theme", theme)
    } catch {
      // ignore
    }
  }, [theme])

  // Panier partagé
  const [cartItems, setCartItems] = useState<SharedCartItem[]>(() =>
    getSharedCart()
  )
  const cartCount = useMemo(
    () => cartItems.reduce((sum, item) => sum + item.qty, 0),
    [cartItems]
  )

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" })
    const syncCart = () => setCartItems(getSharedCart())
    window.addEventListener("maison-cart-updated", syncCart)
    window.addEventListener("storage", syncCart)
    return () => {
      window.removeEventListener("maison-cart-updated", syncCart)
      window.removeEventListener("storage", syncCart)
    }
  }, [])

  const handleUpdateQty = (itemId: string, delta: number) => {
    const next = cartItems
      .map((item) =>
        item.id === itemId ? { ...item, qty: item.qty + delta } : item
      )
      .filter((item) => item.qty > 0)
    setCartItems(next)
    saveSharedCart(next)
  }

  const handleRemoveItem = (itemId: string) => {
    const next = cartItems.filter((item) => item.id !== itemId)
    setCartItems(next)
    saveSharedCart(next)
  }

  const handleClearCart = () => {
    setCartItems([])
    saveSharedCart([])
  }

  // Champs du formulaire de commande Haute Couture (pré-remplis UNIQUEMENT si vraie cliente connectée)
  const [clientName, setClientName] = useState(() => getClientAuthUser()?.fullName ?? "")
  const [clientEmail, setClientEmail] = useState(() => getClientAuthUser()?.email ?? "")
  const [clientPhone, setClientPhone] = useState(() => getClientAuthUser()?.phone || "+237 ")

  // Calendrier sur-mesure réutilisé du formulaire du bas de page
  const [selectedDeliveryDate, setSelectedDeliveryDate] = useState<Date | null>(
    () => {
      const d = new Date()
      d.setDate(d.getDate() + 21)
      return d
    }
  )
  const [deliveryDateLabel, setDeliveryDateLabel] = useState<string>(() => {
    const d = new Date()
    d.setDate(d.getDate() + 21)
    return formatBespokeDate(d)
  })
  const [isDatePickerOpen, setIsDatePickerOpen] = useState(false)
  const [calendarMonth, setCalendarMonth] = useState<Date>(() => {
    const d = new Date()
    d.setDate(d.getDate() + 21)
    return new Date(d.getFullYear(), d.getMonth(), 1)
  })

  const [measurements, setMeasurements] = useState(
    "Prise de mesures complète à l'atelier (Yaoundé)"
  )
  const [customNotes, setCustomNotes] = useState("")
  const [paymentSchedule, setPaymentSchedule] =
    useState<PaymentScheduleOption>("DEUX_TRANCHES")
  const [paymentMethod, setPaymentMethod] =
    useState<PaymentMethodOption>("MOMO")
  const [mobileMoneyPhone, setMobileMoneyPhone] = useState(
    () => getClientAuthUser()?.phone || ""
  )
  const [otherMethodDetail, setOtherMethodDetail] = useState("")
  const [formError, setFormError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  // Configuration du Récepteur Marchand & Clés API (Campay / CinetPay)
  const [merchantConfig, setMerchantConfig] = useState<MerchantPaymentConfig>(
    () => getMerchantPaymentConfig()
  )
  const [showApiConfigDrawer, setShowApiConfigDrawer] = useState(false)

  // Étape intermédiaire obligatoire : Verrou de Paiement avant tout accès au Bordereau final
  const [pendingPayment, setPendingPayment] =
    useState<PendingPaymentSession | null>(null)
  const [operatorSmsCode, setOperatorSmsCode] = useState("")
  const [cashCommitmentChecked, setCashCommitmentChecked] = useState(false)
  const [isVerifyingStatus, setIsVerifyingStatus] = useState(false)
  const [verificationFeedback, setVerificationFeedback] = useState<
    string | null
  >(null)

  // État final (accessible UNIQUEMENT après respect & validation effective du mode de paiement)
  const [receipt, setReceipt] = useState<SubmittedOrderReceipt | null>(null)
  const [emailSending, setEmailSending] = useState(false)
  const [dispatchNotice, setDispatchNotice] = useState<string | null>(null)

  // Fermeture du calendrier au clic extérieur
  useEffect(() => {
    if (!isDatePickerOpen) return
    const handleOutsideClick = (e: MouseEvent) => {
      if (
        datePickerRef.current &&
        !datePickerRef.current.contains(e.target as Node)
      ) {
        setIsDatePickerOpen(false)
      }
    }
    document.addEventListener("mousedown", handleOutsideClick)
    return () => document.removeEventListener("mousedown", handleOutsideClick)
  }, [isDatePickerOpen])

  // Calcul des montants en XAF et XAF (XAF)
  const totalAmount = cartItems.reduce((sum, item) => {
    const num =
      parseFloat(
        item.product.price.replace(/[^\d.,]/g, "").replace(",", ".")
      ) || 0
    return sum + num * item.qty
  }, 0)

  const activeScheduleObj =
    PAYMENT_SCHEDULES.find((s) => s.id === paymentSchedule) ||
    PAYMENT_SCHEDULES[1]
  const activeMethodObj =
    PAYMENT_METHODS.find((m) => m.id === paymentMethod) || PAYMENT_METHODS[1]
  const initialDeposit = Math.round(totalAmount * activeScheduleObj.ratio)
  const initialDepositXaf = convertEurToXaf(initialDeposit)
  const activeGateway = PAYMENT_GATEWAY_REGISTRY[paymentMethod]
  const effectiveMomoPhone = (mobileMoneyPhone || clientPhone).trim()
  const detectedOperator = detectCameroonMobileOperator(effectiveMomoPhone)

  const hasLiveAggregatorCredentials = Boolean(
    merchantConfig.campayToken.trim() ||
      ((merchantConfig.campayAppUsername || "").trim() &&
        (merchantConfig.campayAppPassword || "").trim()) ||
      ((merchantConfig.cinetpayApiKey || "").trim() &&
        (merchantConfig.cinetpaySiteId || "").trim())
  )

  const activeReceiverWalletDisplay =
    paymentMethod === "CASH"
      ? `${merchantConfig.merchantDisplayName} (Caisse Atelier Yaoundé)`
      : `Compte Marchand CamerPay (${merchantConfig.merchantDisplayName})`

  // Animation GSAP d'apparition (clearProps: "transform" pour ne pas bloquer le z-index du calendrier)
  useEffect(() => {
    const container = pageRef.current
    if (!container) return

    const heroItems = container.querySelectorAll(".cart-page-hero-anim")
    const leftCards = container.querySelectorAll(".cart-gsap-left-item")
    const rightBlocks = container.querySelectorAll(".cart-gsap-right-item")
    const seam = seamLineRef.current

    const tl = gsap.timeline({ defaults: { force3D: true } })

    if (heroItems.length > 0) {
      tl.fromTo(
        heroItems,
        { opacity: 0, y: 18 },
        {
          opacity: 1,
          y: 0,
          duration: 0.48,
          stagger: 0.055,
          ease: "power3.out",
          clearProps: "transform",
        },
        0
      )
    }

    if (seam) {
      tl.fromTo(
        seam,
        { scaleY: 0, transformOrigin: "top center" },
        { scaleY: 1, duration: 0.52, ease: "power3.inOut" },
        0.12
      )
    }

    if (leftCards.length > 0) {
      tl.fromTo(
        leftCards,
        { opacity: 0, x: -18, y: 8 },
        {
          opacity: 1,
          x: 0,
          y: 0,
          duration: 0.45,
          stagger: 0.05,
          ease: "power3.out",
          clearProps: "transform",
        },
        0.14
      )
    }

    if (rightBlocks.length > 0) {
      tl.fromTo(
        rightBlocks,
        { opacity: 0, x: 18, y: 8 },
        {
          opacity: 1,
          x: 0,
          y: 0,
          duration: 0.45,
          stagger: 0.045,
          ease: "power3.out",
          clearProps: "transform",
        },
        0.16
      )
    }

    return () => {
      tl.kill()
    }
  }, [receipt, pendingPayment])

  const handleSaveMerchantConfig = (
    patch: Partial<MerchantPaymentConfig>
  ) => {
    const updated = saveMerchantPaymentConfig(patch)
    setMerchantConfig(updated)
  }

  /**
   * Finalise et enregistre la commande en BD PostgreSQL + génère le Bordereau Officiel
   * UNIQUEMENT lorsque le paiement choisi a été effectivement respecté/validé.
   */
  const finalizeVerifiedOrder = async (
    session: PendingPaymentSession,
    confirmedOperatorCode: string
  ) => {
    const dashData = loadData()
    const authUser = getClientAuthUser()
    const orderRef = session.orderRef
    const paymentResponse = session.paymentResponse
    const primaryItem = cartItems[0]

    if (!primaryItem) return

    const resolvedName = clientName.trim() || authUser?.fullName || "Cliente Atelier"
    const resolvedEmail = clientEmail.trim() || authUser?.email || ""
    const resolvedPhone = clientPhone.trim() || authUser?.phone || ""

    const methodDisplay =
      paymentMethod === "AUTRES" && otherMethodDetail.trim()
        ? `Autres (${otherMethodDetail.trim()})`
        : `${activeMethodObj.label} (${paymentResponse.aggregatorName})`

    const primaryImageAbs =
      typeof window !== "undefined"
        ? `${window.location.origin}${primaryItem.product.image}`
        : primaryItem.product.image

    const dueIso = selectedDeliveryDate
      ? isoDay(selectedDeliveryDate)
      : isoDay(new Date())
    const dueDateHuman = deliveryDateLabel || dueIso

    const modelsSummary = cartItems
      .map(
        (item) =>
          `${item.qty}× ${item.product.name} [Réf: ${item.product.model} | Nuance: ${item.colorName} | Taille/Patronage: ${item.size}]`
      )
      .join(" + ")

    const fullTailorNotes = [
      `Modèles : ${modelsSummary}`,
      `Échéancier choisi : ${activeScheduleObj.label} (${activeScheduleObj.sub})`,
      `Mode de paiement : ${methodDisplay}`,
      `Émetteur débité : ${paymentResponse.senderPhone}`,
      `Récepteur crédité : ${paymentResponse.receiverWallet}`,
      `Réf Transaction / Preuve Paiement : ${confirmedOperatorCode} (${paymentResponse.amountXaf.toLocaleString("fr-FR")} XAF)`,
      `Téléphone cliente : ${resolvedPhone}`,
      `Date souhaitée : ${dueDateHuman}`,
      `Mesures : ${measurements.trim() || "À prendre en atelier"}`,
      customNotes.trim()
        ? `Exigences pour la couturière phare : ${customNotes.trim()}`
        : "Exigences : Réalisation selon le modèle choisi et mesures de la cliente.",
      `Image du modèle principal : ${primaryImageAbs}`,
    ].join(" | ")

    const createdOrders: Order[] = cartItems.map((item, idx) => {
      const unitPrice = parseInt(item.product.price.replace(/[^\d]/g, ""), 10) || 0
      const itemTotal = unitPrice * item.qty
      const itemDeposit = Math.round(itemTotal * activeScheduleObj.ratio)
      return {
        id: uid(`or${idx}`),
        ref: cartItems.length === 1 ? orderRef : `${orderRef}-${idx + 1}`,
        client: resolvedName,
        email: resolvedEmail,
        phone: resolvedPhone,
        creation:
          item.qty > 1
            ? `${item.qty}× ${item.product.name} (${item.colorName}, ${item.size})`
            : `${item.product.name} (${item.colorName}, ${item.size})`,
        image: item.product.image,
        modelRef: item.product.model,
        colorName: item.colorName,
        size: item.size,
        paymentSchedule: activeScheduleObj.label,
        paymentMethod: `${activeMethodObj.label} · Réf ${confirmedOperatorCode}`,
        total: itemTotal || totalAmount,
        deposit: itemDeposit || initialDeposit,
        step: "ESQUISSE" as const,
        status: "EN_CONFECTION" as const,
        dueDate: dueIso,
        delayDays: 0,
        delayReason: "",
        notes: fullTailorNotes,
      }
    })

    const emailBodyLines = [
      `BON DE COMMANDE & FICHE DE CONFECTION — MAISON INCANDESCENCE`,
      `Référence Dossier : ${orderRef}`,
      `Preuve de Paiement Validée : ${confirmedOperatorCode} (${paymentResponse.amountXaf.toLocaleString("fr-FR")} XAF)`,
      `Émetteur : ${paymentResponse.senderPhone} -> Récepteur : ${paymentResponse.receiverWallet}`,
      `------------------------------------------------------------`,
      `1. CLIENTE :`,
      `• Nom complet : ${resolvedName}`,
      `• E-mail : ${resolvedEmail}`,
      `• Téléphone / WhatsApp : ${resolvedPhone}`,
      `• Date souhaitée de livraison : ${dueDateHuman}`,
      ``,
      `2. MODÈLE(S) CHOISI(S) POUR LA COUTURIÈRE PHARE :`,
      ...cartItems.map((item, idx) => {
        const specs = getProductCoutureSpecs(item.product)
        const imgUrl =
          typeof window !== "undefined"
            ? `${window.location.origin}${item.product.image}`
            : item.product.image
        return [
          `Modèle #${idx + 1} : ${item.product.name} (×${item.qty})`,
          `• Référence Atelier : ${item.product.model}`,
          `• Catégorie : ${item.product.category}`,
          `• Nuance retenue : ${item.colorName}`,
          `• Patronage / Taille : ${item.size}`,
          `• Étoffe & Façonnage : ${specs.fabric} (${specs.craftHours})`,
          `• Prix unitaire : ${item.product.price}`,
          `• Image du modèle choisi : ${imgUrl}`,
        ].join("\n")
      }),
      ``,
      `3. MESURES & EXIGENCES DE LA CLIENTE :`,
      `• Mesures : ${measurements.trim() || "Prise de mesures à l'atelier"}`,
      `• Instructions pour la couturière : ${
        customNotes.trim() ||
        "Aucune modification particulière — réaliser fidèlement selon mes mesures."
      }`,
      ``,
      `4. RÈGLEMENT VALIDÉ :`,
      `• Échéancier : ${activeScheduleObj.label} (${activeScheduleObj.sub})`,
      `• Moyen de paiement : ${methodDisplay}`,
      `• Compte Émetteur : ${paymentResponse.senderPhone}`,
      `• Compte Récepteur : ${paymentResponse.receiverWallet}`,
      `• Réf. Opérateur validée : ${confirmedOperatorCode}`,
      `• Montant réglé : ${paymentResponse.amountXaf.toLocaleString("fr-FR")} XAF`,
    ].join("\n")

    // Persistance immédiate dans PostgreSQL (`site`) — table orders uniquement
    // (les commandes sont suivies dans l'onglet Commandes, sans créer de doublon dans la Conciergerie)
    await createOrderInDb(createdOrders)

    const updatedDashData = {
      ...dashData,
      orders: [...createdOrders, ...dashData.orders],
    }
    saveData(updatedDashData)
    invalidateFor("orders")

    const mailSubject = encodeURIComponent(
      `Commande ${orderRef} — ${primaryItem.product.name} (${resolvedName})`
    )
    const mailBody = encodeURIComponent(emailBodyLines)
    const mailtoUrl = `mailto:atelier@maisonincandescence.com?subject=${mailSubject}&body=${mailBody}`

    const snapshotItems = [...cartItems]
    const resolvedNotes =
      customNotes.trim() ||
      "Réalisation sur-mesure fidèle au modèle avec ajustement morphologique en atelier."
    const resolvedMeasurements =
      measurements.trim() || "Prise de mesures à l'atelier de Yaoundé"
    const dispatchPayload: WhatsAppOrderPayload = {
      orderRef,
      clientName: resolvedName,
      clientEmail: resolvedEmail,
      clientPhone: resolvedPhone,
      dueDateDisplay: dueDateHuman,
      scheduleLabel: activeScheduleObj.label,
      methodLabel: activeMethodObj.label,
      totalAmountXaf: convertEurToXaf(totalAmount),
      paidAmountXaf: paymentResponse.amountXaf,
      senderPhone: paymentResponse.senderPhone,
      receiverWallet: paymentResponse.receiverWallet,
      operatorConfirmationCode: confirmedOperatorCode,
      measurements: resolvedMeasurements,
      customNotes: resolvedNotes,
      items: snapshotItems,
    }
    const whatsappUrl = buildMaisonWhatsAppOrderUrl(dispatchPayload)

    setPendingPayment(null)
    setDispatchNotice(null)
    setReceipt({
      orderRef,
      clientName: resolvedName,
      clientEmail: resolvedEmail,
      clientPhone: resolvedPhone,
      scheduleLabel: activeScheduleObj.label,
      methodLabel: activeMethodObj.label,
      totalAmount,
      initialDeposit,
      paidAmountXaf: paymentResponse.amountXaf,
      operatorConfirmationCode: confirmedOperatorCode,
      dueDateDisplay: dueDateHuman,
      customNotes: resolvedNotes,
      measurements: resolvedMeasurements,
      items: snapshotItems,
      mailtoUrl,
      whatsappUrl,
      dispatchPayload,
      paymentResponse,
    })
    handleClearCart()
    window.scrollTo({ top: 0, behavior: "smooth" })
  }

  /**
   * Étape 1 : Clic sur "Valider" ou "Tester un retrait réel de 500 XAF sur 678110014".
   * N'ouvre JAMAIS le bordereau final sans passer par le verrou de vérification du paiement !
   */
  const startPaymentGate = async (overrideTest500Xaf?: number) => {
    setFormError(null)
    setVerificationFeedback(null)

    if (cartItems.length === 0) {
      setFormError("Votre sélection est vide. Ajoutez au moins un modèle.")
      return
    }
    if (!overrideTest500Xaf) {
      if (!clientName.trim()) {
        setFormError("Veuillez renseigner votre nom complet.")
        return
      }
      if (!clientEmail.trim() || !clientEmail.includes("@")) {
        setFormError("Veuillez renseigner une adresse e-mail valide.")
        return
      }
      if (!clientPhone.trim() || clientPhone.replace(/\D/g, "").length < 8) {
        setFormError("Veuillez renseigner un numéro de téléphone joignable.")
        return
      }
    }

    if (
      (paymentMethod === "MOMO" || paymentMethod === "OM") &&
      effectiveMomoPhone.replace(/\D/g, "").length < 9
    ) {
      setFormError(
        `Veuillez renseigner un numéro ${
          paymentMethod === "MOMO" ? "MTN MoMo" : "Orange Money"
        } valide (ex: +237 6 78 11 00 14).`
      )
      return
    }

    setIsSubmitting(true)

    const dashData = loadData()
    const maxOrderNum = dashData.orders.reduce(
      (m, o) => Math.max(m, Number(o.ref.split("-").pop()) || 0),
      150
    )
    const orderRef = `CMD-${new Date().getFullYear()}-${maxOrderNum + 1}`
    const primaryItem = cartItems[0]

    const paymentResponse = await initiateAggregatedPayment({
      orderRef,
      channel: paymentMethod,
      amountEur: initialDeposit,
      overrideAmountXaf: overrideTest500Xaf,
      clientName: clientName.trim() || "Testeur MTN 678110014",
      clientEmail: clientEmail.trim() || "test@maisonincandescence.com",
      clientPhone: clientPhone.trim() || "+237 6 78 11 00 14",
      momoOrOmPhone: effectiveMomoPhone || "+237 6 78 11 00 14",
      otherMethodDetail: otherMethodDetail.trim(),
      scheduleLabel: activeScheduleObj.label,
      description: overrideTest500Xaf
        ? `Test Retrait 500 XAF Maison Incandescence (${orderRef})`
        : `Commande Haute Couture ${orderRef} — ${primaryItem.product.name}`,
    })

    setIsSubmitting(false)
    setOperatorSmsCode("")
    setCashCommitmentChecked(false)
    setPendingPayment({
      orderRef,
      paymentResponse,
      isTest500Xaf: Boolean(overrideTest500Xaf),
    })
  }

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault()
    const currentAuth = getAuthUser()
    if (!currentAuth) {
      openVisitorWelcomeModal({ reason: "order", next: "/panier" })
      return
    }
    if (isStaffUser(currentAuth)) {
      setFormError(
        `Mode Visite (${roleLabelFr(currentAuth.role)}) — Les commandes sur la vitrine sont réservées aux clientes. Créez vos dossiers internes dans le Dashboard Atelier.`
      )
      return
    }
    await startPaymentGate()
  }

  /**
   * Étape 2 : Vérification effective du paiement avant déblocage du Bordereau Officiel
   */
  const handleVerifyAndUnlockReceipt = async () => {
    if (!pendingPayment) return
    setVerificationFeedback(null)

    const { paymentResponse } = pendingPayment

    // Cas 1 : Token de Test ou Clé API LIVE configurée -> on interroge le statut de la transaction
    if (
      (paymentResponse.channel === "MOMO" ||
        paymentResponse.channel === "OM") &&
      (paymentResponse.rawGatewayMode === "LIVE_API" ||
        paymentResponse.rawGatewayMode === "TEST_TOKEN_ACTIVE") &&
      paymentResponse.status !== "API_ERROR"
    ) {
      setIsVerifyingStatus(true)
      const check = await checkRealCampayTransactionStatus(
        paymentResponse.transactionId
      )
      setIsVerifyingStatus(false)

      if (check.status === "SUCCESSFUL") {
        await finalizeVerifiedOrder(
          pendingPayment,
          check.operatorTxCode || paymentResponse.transactionId
        )
        return
      }
      if (check.status === "FAILED") {
        setVerificationFeedback(
          `❌ Échec du retrait : ${check.message} Vous ne pouvez pas accéder au bordereau tant que le retrait n'est pas validé.`
        )
        return
      }
      // Si un ID de transaction SMS opérateur est saisi manuellement
      if (operatorSmsCode.trim().length >= 5) {
        await finalizeVerifiedOrder(pendingPayment, operatorSmsCode.trim())
        return
      }
      setVerificationFeedback(
        `⏳ Transaction toujours en attente de validation PIN sur le ${paymentResponse.senderPhone} (${paymentResponse.ussdCode || "*126#"}). Cliquez sur « Simuler l'approbation PIN *126# (Test Token) » ci-dessous ou saisissez un ID de transaction SMS.`
      )
      return
    }

    // Cas 2 : Erreur d'authentification API
    if (paymentResponse.status === "API_ERROR") {
      setVerificationFeedback(
        `❌ La requête API a échoué (${paymentResponse.customerInstruction}). Corrigez votre Clé API Marchande ou saisissez la référence de transfert manuel ci-dessous.`
      )
      if (operatorSmsCode.trim().length < 5) return
    }

    // Cas 3 : Mobile Money (MTN MoMo / Orange Money) -> Exige obligatoirement la référence de transaction SMS opérateur
    if (
      paymentResponse.channel === "MOMO" ||
      paymentResponse.channel === "OM" ||
      paymentResponse.channel === "AUTRES"
    ) {
      if (operatorSmsCode.trim().length < 4) {
        setVerificationFeedback(
          `⚠️ Accès bloqué : vous avez choisi le mode « ${activeMethodObj.label} ». Vous devez d'abord effectuer le règlement vers le compte récepteur (${paymentResponse.receiverWallet}) et renseigner la référence de transaction SMS / opérateur pour débloquer votre bordereau.`
        )
        return
      }
      await finalizeVerifiedOrder(pendingPayment, operatorSmsCode.trim())
      return
    }

    // Cas 4 : Paiement En Cash à l'atelier -> Exige l'engagement signé
    if (paymentResponse.channel === "CASH") {
      if (!cashCommitmentChecked) {
        setVerificationFeedback(
          "⚠️ Accès bloqué : veuillez cocher la confirmation d'engagement de règlement espèces à la caisse de l'Atelier de Yaoundé."
        )
        return
      }
      await finalizeVerifiedOrder(
        pendingPayment,
        `CASH-YAOUNDE-${pendingPayment.orderRef}`
      )
    }
  }

  return (
    <div
      ref={pageRef}
      className="catalog-page cart-dedicated-page home-page"
      data-theme={theme}
    >
      {/* Navbar supérieure identique au Grand Catalogue */}
      <nav className="catalog-navbar" aria-label="Navigation Panier et Commande">
        <div className="catalog-nav-inner">
          <div className="catalog-nav-left">
            <button
              type="button"
              className="catalog-back-btn"
              onClick={() => navigate("/catalogue")}
              aria-label="Retourner au Grand Catalogue"
            >
              <ArrowLeft size={16} />
              <span>Retour au Catalogue</span>
            </button>

            <Link to="/home" className="catalog-logo" title="Maison Incandescence — Accueil" aria-label="Maison Incandescence — Accueil">
              <div className="catalog-logo-icon">
                <img
                  src="/logo-maison.jpg"
                  alt="Logo Maison Incandescence"
                  className="home-logo-img"
                />
              </div>
            </Link>
          </div>

          <div className="catalog-nav-right">
            <button
              type="button"
              className="catalog-nav-btn"
              onClick={() =>
                setTheme((prev) => (prev === "dark" ? "light" : "dark"))
              }
              aria-label={
                theme === "dark"
                  ? "Passer au thème clair"
                  : "Passer au thème sombre"
              }
              title={
                theme === "dark"
                  ? "Passer au thème clair"
                  : "Passer au thème sombre"
              }
            >
              {theme === "dark" ? <Sun size={19} /> : <Moon size={19} />}
            </button>

            <button
              type="button"
              className="home-nav-pill-btn"
              onClick={() => navigate("/catalogue")}
              aria-label="Explorer le Grand Catalogue"
            >
              <span className="circle" aria-hidden="true">
                <span className="icon-wrap">
                  <BookOpen size={14} />
                </span>
              </span>
              <span className="button-text hidden sm:inline">Grand Catalogue</span>
            </button>

            {(() => {
              const currentAuth = getAuthUser()
              if (!currentAuth) {
                return (
                  <button
                    type="button"
                    className="home-nav-pill-btn home-dashboard-btn"
                    onClick={() => navigate("/auth")}
                    aria-label="Se connecter ou créer un compte"
                  >
                    <span className="circle" aria-hidden="true">
                      <span className="icon-wrap">
                        <User size={15} />
                      </span>
                    </span>
                    <span className="button-text hidden sm:inline">Login</span>
                  </button>
                )
              }
              return (
                <button
                  type="button"
                  className="home-nav-pill-btn home-dashboard-btn"
                  onClick={() => navigate("/dashboard")}
                  aria-label={currentAuth.role === "cliente" ? "Suivi de mes commandes" : "Accéder au Tableau de Bord Atelier"}
                >
                  <span className="circle" aria-hidden="true">
                    <span className="icon-wrap">
                      <LayoutDashboard size={14} />
                    </span>
                  </span>
                  <span className="button-text hidden sm:inline">
                    {currentAuth.role === "cliente" ? "Mon Suivi" : "Dashboard"}
                  </span>
                </button>
              )
            })()}
          </div>
        </div>
      </nav>

      {/* Conteneur principal de la page dédiée */}
      <div className="catalog-main-container cart-dedicated-main-container">
        {/* En-tête éditorial de la page Panier & Dossier de Commande */}
        <header className="catalog-hero-section cart-dedicated-hero">
          <div className="catalog-hero-pretitle cart-page-hero-anim">
            <Sparkles size={14} />
            <span>Maison Incandescence · Atelier de Yaoundé, Cameroun</span>
          </div>

          <h1 className="catalog-hero-title cart-page-hero-anim">
            {receipt ? (
              <>
                Fiche de Confection &amp;{" "}
                <span className="calligraphy-title-accent">Confirmation</span>
              </>
            ) : pendingPayment ? (
              <>
                Vérification &amp; Validation du{" "}
                <span className="calligraphy-title-accent">Règlement</span>
              </>
            ) : (
              <>
                Votre Sélection &amp; Dossier de{" "}
                <span className="calligraphy-title-accent">Commande</span>
              </>
            )}
          </h1>

          <p className="catalog-hero-subtitle cart-page-hero-anim">
            {receipt
              ? "Votre paiement a été vérifié et votre dossier de confection sur-mesure est enregistré dans la base de données de l'Atelier."
              : pendingPayment
                ? "Conformément au mode de paiement que vous avez sélectionné, veuillez valider le règlement ci-dessous pour débloquer votre bordereau officiel et transmettre votre dossier à la couturière phare."
                : "Retrouvez ici les modèles ajoutés à votre sélection. Renseignez vos exigences pour notre couturière phare, choisissez votre échéancier et validez votre règlement."}
          </p>
        </header>

        {/* Coffret Architectural Pleine Page */}
        <section className="cart-dedicated-dossier-card">
          <div className="couture-cart-modal-header cart-dedicated-card-header">
            <div className="cart-modal-brand-block">
              <div className="cart-modal-logo-badge">
                <img
                  src="/logo-maison.jpg"
                  alt="Maison Incandescence"
                />
              </div>
              <div>
                <span className="cart-modal-kicker">
                  SALON DE COMMANDE SUR-MESURE • YAOUNDÉ
                </span>
                <h2 className="cart-modal-main-title">
                  {receipt
                    ? `Bordereau Officiel · Dossier ${receipt.orderRef}`
                    : pendingPayment
                      ? `Étape de Règlement Obligatoire · Dossier ${pendingPayment.orderRef}`
                      : "Dossier de Confection & Modalités de Règlement"}
                </h2>
              </div>
            </div>

            <div className="cart-modal-header-right">
              {!receipt && (
                <span className="cart-modal-count-pill">
                  <ShoppingBag size={14} />
                  <span>{cartCount} Modèle(s) sélectionné(s)</span>
                </span>
              )}
            </div>
          </div>

          {/* ================================================================
              ÉTAT 1 : BORDEREAU FINAL (ACCESSIBLE UNIQUEMENT APRÈS PAIEMENT VALIDÉ)
              ================================================================ */}
          {receipt ? (
            <div className="couture-cart-receipt-stage cart-dedicated-receipt-stage">
              <div className="receipt-banner-box cart-gsap-left-item">
                <div className="receipt-check-badge">
                  <CheckCircle2 size={24} />
                </div>
                <div className="receipt-banner-text">
                  <span className="receipt-ref-tag">
                    DOSSIER N° {receipt.orderRef} · PREUVE PAIEMENT VALIDÉE :{" "}
                    {receipt.operatorConfirmationCode}
                  </span>
                  <h3>
                    Merci {receipt.clientName}, votre règlement a été validé et
                    votre fiche de confection est transmise.
                  </h3>
                  <p>
                    Retrait de{" "}
                    <strong>
                      {receipt.paidAmountXaf.toLocaleString("fr-FR")} XAF
                    </strong>{" "}
                    confirmé depuis{" "}
                    <strong>{receipt.paymentResponse.senderPhone}</strong> vers
                    le récepteur{" "}
                    <strong>{receipt.paymentResponse.receiverWallet}</strong>.
                    Le dossier complet avec la photo du modèle choisi est
                    enregistré en Base de Données et prêt pour l&apos;envoi
                    e-mail à <strong>atelier@maisonincandescence.com</strong>.
                  </p>
                </div>
              </div>

              <div className="receipt-grid-layout">
                {/* Carte Photo & Modèle pour la Couturière */}
                <div className="receipt-models-col cart-gsap-left-item">
                  <div className="receipt-section-title">
                    <Scissors size={15} />
                    <span>
                      Modèle(s) transmis avec photo à la couturière phare
                    </span>
                  </div>

                  <div className="receipt-models-list">
                    {receipt.items.map((item) => {
                      const specs = getProductCoutureSpecs(item.product)
                      return (
                        <div key={item.id} className="receipt-model-card">
                          <img
                            src={item.product.image}
                            alt={item.product.name}
                            className="receipt-model-img"
                          />
                          <div className="receipt-model-info">
                            <span className="receipt-model-ref">
                              Réf: {item.product.model} ·{" "}
                              {item.product.category}
                            </span>
                            <h4>{item.product.name}</h4>
                            <div className="receipt-model-tags">
                              <span>
                                Nuance : <strong>{item.colorName}</strong>
                              </span>
                              <span>
                                Patronage : <strong>{item.size}</strong>
                              </span>
                              <span>
                                Quantité : <strong>×{item.qty}</strong>
                              </span>
                            </div>
                            <p className="receipt-model-fabric">
                              Étoffe : {specs.fabric} · {specs.craftHours}
                            </p>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>

                {/* Récapitulatif Financier, Émetteur, Récepteur & Instructions */}
                <div className="receipt-details-col cart-gsap-right-item">
                  <div className="receipt-section-title">
                    <FileCheck2 size={15} />
                    <span>
                      Traçabilité du Règlement &amp; Instructions d&apos;Atelier
                    </span>
                  </div>

                  <div className="receipt-meta-table">
                    <div className="receipt-meta-row">
                      <span>Cliente</span>
                      <strong>{receipt.clientName}</strong>
                    </div>
                    <div className="receipt-meta-row">
                      <span>Compte Émetteur (Débité)</span>
                      <strong>{receipt.paymentResponse.senderPhone}</strong>
                    </div>
                    <div className="receipt-meta-row">
                      <span>Compte Récepteur (Crédité)</span>
                      <strong>{receipt.paymentResponse.receiverWallet}</strong>
                    </div>
                    <div className="receipt-meta-row">
                      <span>Référence Transaction Validée</span>
                      <strong className="receipt-highlight-badge">
                        {receipt.operatorConfirmationCode}
                      </strong>
                    </div>
                    <div className="receipt-meta-row">
                      <span>Modalité &amp; Canal</span>
                      <strong>
                        {receipt.scheduleLabel} · {receipt.methodLabel}
                      </strong>
                    </div>
                    <div className="receipt-meta-row">
                      <span>Montant réglé</span>
                      <strong>
                        {receipt.paidAmountXaf.toLocaleString("fr-FR")} XAF
                      </strong>
                    </div>
                  </div>

                  <div className="receipt-notes-box">
                    <span>
                      Exigences transmises à la gérante &amp; couturière phare :
                    </span>
                    <p>{receipt.customNotes}</p>
                  </div>

                  {dispatchNotice && (
                    <div
                      role="status"
                      style={{
                        marginTop: "0.7rem",
                        padding: "0.7rem 0.95rem",
                        borderRadius: "12px",
                        background: "rgba(31, 122, 76, 0.1)",
                        border: "1px solid rgba(31, 122, 76, 0.28)",
                        color: "#155c38",
                        fontSize: "0.78rem",
                        fontWeight: 600,
                        lineHeight: 1.45,
                      }}
                    >
                      {dispatchNotice}
                    </div>
                  )}

                  <div className="receipt-actions-row">
                    <button
                      type="button"
                      className="receipt-whatsapp-btn"
                      onClick={async () => {
                        const mode = await dispatchOrderToWhatsAppWithPhotos(receipt.dispatchPayload)
                        if (mode === "shared-files") {
                          setDispatchNotice("✓ Fiche et photo(s) transmises directement via WhatsApp.")
                        } else if (mode === "clipboard") {
                          setDispatchNotice("✓ Message ouvert dans WhatsApp et photo du modèle copiée : faites Ctrl+V dans WhatsApp pour joindre l'image directement.")
                        } else {
                          await downloadOrderModelImages(receipt.items)
                          setDispatchNotice("✓ WhatsApp ouvert et photo(s) téléchargée(s) : glissez la photo dans la conversation WhatsApp.")
                        }
                      }}
                    >
                      <svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                        <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.46 1.33 4.97L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91S17.5 2 12.04 2zm5.82 14.08c-.25.7-1.45 1.34-2.01 1.42-.51.07-1.15.1-1.85-.12-.43-.14-.98-.32-1.69-.63-2.98-1.29-4.92-4.3-5.07-4.5-.15-.2-1.21-1.61-1.21-3.07 0-1.46.76-2.18 1.03-2.48.27-.3.59-.37.79-.37h.57c.18 0 .43-.07.67.51.25.6.85 2.08.92 2.23.08.15.13.33.03.53-.1.2-.15.33-.3.5-.15.18-.32.4-.45.54-.15.15-.31.32-.13.62.18.3.8 1.31 1.71 2.12 1.18 1.05 2.17 1.37 2.47 1.52.3.15.48.13.66-.08.18-.2.76-.88.96-1.18.2-.3.4-.25.68-.15.28.1 1.76.83 2.06.98.3.15.5.23.57.35.08.13.08.73-.17 1.43z" />
                      </svg>
                      <span>Envoyer la commande + Photo sur WhatsApp</span>
                      <ArrowUpRight size={15} />
                    </button>

                    <button
                      type="button"
                      className="receipt-mailto-btn"
                      disabled={emailSending}
                      onClick={async () => {
                        setEmailSending(true)
                        setDispatchNotice(null)
                        const res = await sendOrderEmailWithImages(receipt.dispatchPayload)
                        setEmailSending(false)
                        if (res.ok) {
                          setDispatchNotice("✓ E-mail officiel envoyé à la Maison et à votre adresse avec la photo réelle du modèle embarquée !")
                        } else {
                          window.location.href = receipt.mailtoUrl
                        }
                      }}
                    >
                      <Mail size={16} />
                      <span>
                        {emailSending ? "Envoi de l'e-mail avec photo…" : "Envoyer l'Email avec la Photo du Modèle"}
                      </span>
                      <ArrowUpRight size={15} />
                    </button>

                    <button
                      type="button"
                      className="receipt-done-btn"
                      onClick={() => navigate("/catalogue")}
                    >
                      Retourner au Grand Catalogue
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ) : pendingPayment ? (
            /* ================================================================
               ÉTAT INTERMÉDIAIRE OBLIGATOIRE : VERROU DE PAIEMENT & TEST 500 XAF
               Empêche d'accéder au bordereau tant que le mode choisi n'est pas validé
               ================================================================ */
            <div className="cart-payment-gate-stage">
              <div className="payment-gate-lock-banner cart-gsap-left-item">
                <div className="payment-gate-lock-icon">
                  <Lock size={22} />
                </div>
                <div className="payment-gate-lock-text">
                  <span className="payment-gate-kicker">
                    VERROU DE SÉCURITÉ PAIEMENT · MODE CHOISI :{" "}
                    {activeMethodObj.label.toUpperCase()} (
                    {activeScheduleObj.label.toUpperCase()})
                  </span>
                  <h3>
                    Validation du règlement requise avant l&apos;émission de
                    votre Bordereau de Confection
                  </h3>
                  <p>
                    Vous avez choisi de régler par{" "}
                    <strong>{activeMethodObj.label}</strong>. Tant que la
                    transaction de{" "}
                    <strong>
                      {pendingPayment.paymentResponse.amountXaf.toLocaleString(
                        "fr-FR"
                      )}{" "}
                      XAF
                    </strong>{" "}
                    n&apos;est pas confirmée entre votre numéro émetteur et le
                    compte récepteur de la Maison, le bordereau final reste
                    verrouillé.
                  </p>
                </div>
              </div>

              <div className="payment-gate-columns">
                {/* Colonne Gauche du Verrou : Émetteur -> Récepteur & Diagnostic API */}
                <div className="payment-gate-card cart-gsap-left-item">
                  <div className="receipt-section-title">
                    <Building2 size={15} />
                    <span>
                      Traçabilité du Retrait : Émetteur &amp; Récepteur
                    </span>
                  </div>

                  <div className="payment-flow-diagram">
                    <div className="payment-flow-node">
                      <span className="flow-node-role">
                        1. COMPTE ÉMETTEUR (DÉBITÉ)
                      </span>
                      <strong className="flow-node-value">
                        {pendingPayment.paymentResponse.senderPhone}
                      </strong>
                      <span className="flow-node-sub">
                        {pendingPayment.paymentResponse.operatorName} · Push
                        USSD {pendingPayment.paymentResponse.ussdCode || "*126#"}
                      </span>
                    </div>

                    <div className="payment-flow-arrow">
                      <span>
                        {pendingPayment.paymentResponse.amountXaf.toLocaleString(
                          "fr-FR"
                        )}{" "}
                        XAF
                      </span>
                      <div className="flow-arrow-line" />
                    </div>

                    <div className="payment-flow-node receiver-node">
                      <span className="flow-node-role">
                        2. BÉNÉFICIAIRE (COMPTE MARCHAND AGRÉÉ)
                      </span>
                      <strong className="flow-node-value">
                        {pendingPayment.paymentResponse.receiverName}
                      </strong>
                      <span className="flow-node-sub">
                        Encaissé sur le{" "}
                        <strong>
                          Compte Marchand CamerPay (Atelier Yaoundé)
                        </strong>
                        . CamerPay centralise les règlements MTN MoMo &amp; Orange Money sur votre solde professionnel unique.
                      </span>
                    </div>
                  </div>

                  {/* Diagnostic API en temps réel */}
                  <div
                    className={`payment-api-status-box ${
                      (pendingPayment.paymentResponse.rawGatewayMode ===
                        "LIVE_API" ||
                        pendingPayment.paymentResponse.rawGatewayMode ===
                          "TEST_TOKEN_ACTIVE") &&
                      pendingPayment.paymentResponse.status !== "API_ERROR"
                        ? "is-live"
                        : "is-sandbox"
                    }`}
                  >
                    <div className="api-status-head">
                      <ShieldCheck size={16} />
                      <strong>
                        {pendingPayment.paymentResponse.rawGatewayMode ===
                        "LIVE_API"
                          ? `CamerPay API Connectée — Transaction en cours (UUID: ${pendingPayment.paymentResponse.transactionId})`
                          : `Passerelle CamerPay Active (${pendingPayment.paymentResponse.maskedTokenUsed})`}
                      </strong>
                    </div>
                    <p>{pendingPayment.paymentResponse.apiDiagnosticMessage}</p>
                    <p style={{ marginTop: "0.35rem" }}>
                      <strong>Instruction :</strong>{" "}
                      {pendingPayment.paymentResponse.customerInstruction}
                    </p>

                    {pendingPayment.paymentResponse.checkoutUrl && (
                      <div style={{ marginTop: "0.6rem" }}>
                        <a
                          href={pendingPayment.paymentResponse.checkoutUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "0.45rem",
                            padding: "0.55rem 0.95rem",
                            borderRadius: "999px",
                            backgroundColor: "#ea580c",
                            color: "#ffffff",
                            fontFamily: "'Quicksand', sans-serif",
                            fontSize: "0.74rem",
                            fontWeight: 700,
                            letterSpacing: "0.02em",
                            textDecoration: "none",
                            boxShadow: "0 2px 8px rgba(234, 88, 12, 0.3)",
                          }}
                        >
                          <ExternalLink size={13} />
                          <span>Ouvrir la page de validation / simulation CamerPay ↗</span>
                        </a>
                      </div>
                    )}

                    <pre
                      style={{
                        marginTop: "0.55rem",
                        padding: "0.55rem 0.7rem",
                        borderRadius: "8px",
                        backgroundColor: "rgba(28, 25, 21, 0.07)",
                        fontSize: "0.68rem",
                        overflowX: "auto",
                        fontFamily: "monospace",
                      }}
                    >
                      {pendingPayment.paymentResponse.httpPayloadPreview}
                    </pre>
                  </div>

                  {/* Bouton pour ouvrir/fermer la configuration Clé API Marchande */}
                  <button
                    type="button"
                    className="payment-config-toggle-btn"
                    onClick={() => setShowApiConfigDrawer((prev) => !prev)}
                  >
                    <KeyRound size={14} />
                    <span>
                      {showApiConfigDrawer
                        ? "Masquer la configuration CamerPay"
                        : `Paramètres API CamerPay (${
                            merchantConfig.campayToken
                              ? `${merchantConfig.campayToken.slice(0, 10)}...`
                              : DEFAULT_TEST_API_TOKEN.slice(0, 10)
                          })`}
                    </span>
                  </button>

                  {showApiConfigDrawer && (
                    <div className="payment-api-config-drawer">
                      <h4>
                        Passerelle Officielle CamerPay (https://camerpay.biz)
                      </h4>
                      <p>
                        CamerPay agrège les paiements <strong>MTN Mobile Money</strong> (méthode <code>mtn_momo</code>) et <strong>Orange Money</strong> (méthode <code>orange_money</code>) directement sur le solde marchand de la Maison Incandescence.
                      </p>

                      <div
                        style={{
                          display: "flex",
                          flexWrap: "wrap",
                          gap: "0.5rem",
                          marginBottom: "0.75rem",
                        }}
                      >
                        <button
                          type="button"
                          onClick={() =>
                            handleSaveMerchantConfig({
                              campayToken: "1445|YPw941zKAzt7ytFNUbAQIu9H6M4sPhuBB6q8G26W6b40804e",
                              campayEnvironment: "DEMO",
                            })
                          }
                          style={{
                            padding: "0.4rem 0.75rem",
                            borderRadius: "999px",
                            border: "1px solid #74634f",
                            backgroundColor:
                              merchantConfig.campayToken.startsWith("1445")
                                ? "#383129"
                                : "#ffffff",
                            color:
                              merchantConfig.campayToken.startsWith("1445")
                                ? "#ffffff"
                                : "#383129",
                            fontSize: "0.72rem",
                            fontWeight: 700,
                            fontFamily: "'Quicksand', sans-serif",
                            cursor: "pointer",
                          }}
                        >
                          Mode Sandbox (Token 1445)
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            handleSaveMerchantConfig({
                              campayToken: "1446|9OLii41w2dxgbHw0KqlEqYCeRGxwkn1iCO0IAoeO7c3fbf67",
                              campayEnvironment: "LIVE",
                            })
                          }
                          style={{
                            padding: "0.4rem 0.75rem",
                            borderRadius: "999px",
                            border: "1px solid #74634f",
                            backgroundColor:
                              merchantConfig.campayToken.startsWith("1446")
                                ? "#383129"
                                : "#ffffff",
                            color:
                              merchantConfig.campayToken.startsWith("1446")
                                ? "#ffffff"
                                : "#383129",
                            fontSize: "0.72rem",
                            fontWeight: 700,
                            fontFamily: "'Quicksand', sans-serif",
                            cursor: "pointer",
                          }}
                        >
                          Mode Live (Token 1446 - KYC Requis)
                        </button>
                      </div>

                      <div className="api-config-grid">
                        <div>
                          <label>Nom Marchand</label>
                          <input
                            type="text"
                            value={merchantConfig.merchantDisplayName}
                            onChange={(e) =>
                              handleSaveMerchantConfig({
                                merchantDisplayName: e.target.value,
                              })
                            }
                          />
                        </div>
                        <div>
                          <label>Environnement Actif</label>
                          <select
                            value={merchantConfig.campayEnvironment}
                            onChange={(e) =>
                              handleSaveMerchantConfig({
                                campayEnvironment: e.target.value as
                                  | "DEMO"
                                  | "LIVE",
                              })
                            }
                          >
                            <option value="LIVE">
                              LIVE (camerpay.biz - Production réelle)
                            </option>
                            <option value="DEMO">
                              SANDBOX (Test &amp; Simulation sans débit)
                            </option>
                          </select>
                        </div>
                        <div className="api-config-full">
                          <label>
                            Token API CamerPay (Authorization: Bearer ...)
                          </label>
                          <input
                            type="text"
                            value={merchantConfig.campayToken}
                            onChange={(e) =>
                              handleSaveMerchantConfig({
                                campayToken: e.target.value,
                              })
                            }
                            placeholder="1446|9OLii41w2dxgbHw0KqlEqYCeRGxwkn1iCO0IAoeO7c3fbf67"
                          />
                        </div>
                        <div className="api-config-full">
                          <label>
                            Endpoint d&apos;Initiation CamerPay
                          </label>
                          <input
                            type="text"
                            value={merchantConfig.customEndpointUrl || "https://camerpay.biz/api/payment/initiate"}
                            onChange={(e) =>
                              handleSaveMerchantConfig({
                                customEndpointUrl: e.target.value,
                              })
                            }
                            placeholder="https://camerpay.biz/api/payment/initiate"
                          />
                        </div>
                      </div>

                      <button
                        type="button"
                        className="payment-test-500-btn"
                        disabled={isSubmitting}
                        onClick={() => startPaymentGate(500)}
                      >
                        <Send size={14} />
                        <span>
                          Relancer l&apos;appel API de retrait réel de 500 XAF
                          sur {effectiveMomoPhone || "+237 6 78 11 00 14"}
                        </span>
                      </button>
                    </div>
                  )}
                </div>

                {/* Colonne Droite du Verrou : Validation effective pour débloquer le Bordereau */}
                <div className="payment-gate-card cart-gsap-right-item">
                  <div className="receipt-section-title">
                    <ShieldCheck size={15} />
                    <span>
                      Confirmation du Règlement pour Débloquer le Bordereau
                    </span>
                  </div>

                  {paymentMethod === "MOMO" ||
                  paymentMethod === "OM" ||
                  paymentMethod === "AUTRES" ? (
                    <div className="payment-verification-form-box">
                      <p className="payment-gate-instruction">
                        1. Validez le retrait de{" "}
                        <strong>
                          {pendingPayment.paymentResponse.amountXaf.toLocaleString(
                            "fr-FR"
                          )}{" "}
                          XAF
                        </strong>{" "}
                        sur le numéro{" "}
                        <strong>
                          {pendingPayment.paymentResponse.senderPhone}
                        </strong>{" "}
                        en composant{" "}
                        <strong>
                          {pendingPayment.paymentResponse.ussdCode || "*126#"}
                        </strong>{" "}
                        pour créditer le compte marchand officiel de la Maison Incandescence sur CamerPay.
                      </p>
                      <p className="payment-gate-instruction">
                        2. Avec le{" "}
                        <strong>
                          Token de Test intégré ({pendingPayment.paymentResponse.maskedTokenUsed || "1446|9OLii4...bf67"})
                        </strong>
                        , vous pouvez tester ci-dessous les deux réponses de
                        l&apos;invite USSD{" "}
                        <strong>
                          {pendingPayment.paymentResponse.ussdCode || "*126#"}
                        </strong>{" "}
                        sur le{" "}
                        <strong>
                          {pendingPayment.paymentResponse.senderPhone}
                        </strong>{" "}
                        (ou saisir un ID de transaction SMS) :
                      </p>

                      {/* Simulateur USSD *126# pour tester l'approbation ou le rejet avec le Token de Test */}
                      <div
                        style={{
                          display: "flex",
                          flexDirection: "column",
                          gap: "0.5rem",
                          padding: "0.85rem",
                          borderRadius: "12px",
                          backgroundColor: "#f6f2eb",
                          border: "1px solid rgba(116, 99, 79, 0.25)",
                          marginTop: "0.35rem",
                        }}
                      >
                        <span
                          style={{
                            fontFamily: "'Quicksand', sans-serif",
                            fontSize: "0.68rem",
                            fontWeight: 700,
                            letterSpacing: "0.08em",
                            textTransform: "uppercase",
                            color: "#574a3b",
                          }}
                        >
                          Simulateur Invite USSD{" "}
                          {pendingPayment.paymentResponse.ussdCode || "*126#"} ·
                          Token Test Actif
                        </span>

                        <div
                          style={{
                            display: "flex",
                            flexWrap: "wrap",
                            gap: "0.5rem",
                          }}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              const opRef = setTestTransactionSimulatedStatus(
                                pendingPayment.paymentResponse.transactionId,
                                "SUCCESSFUL"
                              )
                              setOperatorSmsCode(opRef)
                              setVerificationFeedback(null)
                              finalizeVerifiedOrder(pendingPayment, opRef)
                            }}
                            style={{
                              flex: 1,
                              minWidth: "210px",
                              padding: "0.62rem 0.9rem",
                              borderRadius: "999px",
                              border: "none",
                              backgroundColor: "#1f4d36",
                              color: "#ffffff",
                              fontFamily: "'Quicksand', sans-serif",
                              fontSize: "0.75rem",
                              fontWeight: 700,
                              cursor: "pointer",
                            }}
                          >
                            ✓ Simuler Validation PIN{" "}
                            {pendingPayment.paymentResponse.ussdCode || "*126#"}{" "}
                            ({pendingPayment.paymentResponse.amountXaf} XAF)
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setTestTransactionSimulatedStatus(
                                pendingPayment.paymentResponse.transactionId,
                                "FAILED"
                              )
                              setVerificationFeedback(
                                `❌ Test de Rejet USSD réussi : Le retrait de ${pendingPayment.paymentResponse.amountXaf} XAF sur ${pendingPayment.paymentResponse.senderPhone} a été refusé. Comme prévu, l'accès au Bordereau Officiel reste bloqué.`
                              )
                            }}
                            style={{
                              padding: "0.62rem 0.9rem",
                              borderRadius: "999px",
                              border: "1px solid #fecaca",
                              backgroundColor: "#fef2f2",
                              color: "#991b1b",
                              fontFamily: "'Quicksand', sans-serif",
                              fontSize: "0.74rem",
                              fontWeight: 700,
                              cursor: "pointer",
                            }}
                          >
                            ✕ Tester un Refus / Échec PIN
                          </button>
                        </div>
                      </div>

                      <Input
                        label={`ID Transaction SMS ${paymentMethod === "MOMO" ? "MTN MoMo" : "Orange Money"} (ex: 2498103745)`}
                        icon={KeyRound}
                        required
                        value={operatorSmsCode}
                        onChange={setOperatorSmsCode}
                        variant="payment"
                        containerClassName="mt-6"
                      />
                    </div>
                  ) : (
                    <div className="payment-verification-form-box">
                      <button
                        type="button"
                        role="switch"
                        aria-checked={cashCommitmentChecked}
                        className={`cash-commitment-checkbox ${cashCommitmentChecked ? "is-checked" : ""}`}
                        onClick={() =>
                          setCashCommitmentChecked((prev) => !prev)
                        }
                      >
                        <span
                          className={`cash-commitment-toggle-track ${cashCommitmentChecked ? "is-checked" : ""}`}
                          aria-hidden="true"
                        >
                          <span className="cash-commitment-toggle-thumb" />
                        </span>
                        <span className="cash-commitment-text">
                          Je m&apos;engage à régler la somme de{" "}
                          <strong>
                            {pendingPayment.paymentResponse.amountXaf.toLocaleString(
                              "fr-FR"
                            )}{" "}
                            XAF
                          </strong>{" "}
                          en espèces à la caisse de l&apos;Atelier Maison
                          Incandescence à Yaoundé lors du dépôt de mon dossier.
                        </span>
                      </button>
                    </div>
                  )}

                  {verificationFeedback && (
                    <div className="cart-form-error-banner" role="alert">
                      {verificationFeedback}
                    </div>
                  )}

                  <div className="payment-gate-actions">
                    <button
                      type="button"
                      className="cart-submit-atelier-btn"
                      disabled={isVerifyingStatus}
                      onClick={handleVerifyAndUnlockReceipt}
                    >
                      <span
                        className="cart-submit-btn-bg"
                        aria-hidden="true"
                      />
                      <RefreshCw
                        size={16}
                        className={`cart-submit-icon-left ${
                          isVerifyingStatus ? "animate-spin" : ""
                        }`}
                      />
                      <span className="cart-submit-btn-label">
                        {isVerifyingStatus
                          ? "Vérification auprès de l'opérateur Mobile Money..."
                          : "Confirmer le Paiement & Débloquer le Bordereau"}
                      </span>
                      <ArrowUpRight
                        size={17}
                        className="cart-submit-icon-arrow"
                      />
                    </button>

                    <button
                      type="button"
                      className="receipt-done-btn"
                      onClick={() => {
                        setPendingPayment(null)
                        setVerificationFeedback(null)
                      }}
                    >
                      Modifier le mode de paiement ou le numéro
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ) : cartItems.length === 0 ? (
            /* ÉTAT 2 : PANIER VIDE */
            <div className="couture-cart-empty-stage cart-gsap-left-item">
              <div className="cart-empty-icon-circle">
                <ShoppingBag size={28} />
              </div>
              <h3>Votre panier de confection est actuellement vide</h3>
              <p>
                Explorez notre Grand Catalogue, ouvrez la fiche d&apos;une
                création et cliquez sur{" "}
                <strong>« Ajouter à ma sélection »</strong> pour préparer votre
                commande sur-mesure avec notre couturière phare.
              </p>
              <button
                type="button"
                className="cart-empty-explore-btn"
                onClick={() => navigate("/catalogue")}
              >
                <Sparkles size={16} />
                <span>Explorer le Grand Catalogue</span>
              </button>
            </div>
          ) : (
            /* ÉTAT 3 : TRIPTYQUE PLEINE PAGE — MODÈLES CHOISIS (GAUCHE) + FORMULAIRE EFFECT-21 & PAIEMENTS (DROITE) */
            <div className="couture-cart-triptych-body cart-dedicated-triptych-body">
              {/* COLONNE GAUCHE : Modèles sélectionnés avec Photo & Fiche Technique */}
              <div className="cart-triptych-left cart-dedicated-triptych-col">
                <div className="cart-col-section-head cart-gsap-left-item">
                  <span className="cart-col-step-num">01</span>
                  <div>
                    <h3>Modèle(s) Choisi(s) &amp; Fiche Couturière</h3>
                    <p>
                      L&apos;image et les spécifications de chaque tenue seront
                      jointes au dossier pour la réalisation en atelier.
                    </p>
                  </div>
                </div>

                <div className="cart-selected-models-list">
                  {cartItems.map((item) => {
                    const specs = getProductCoutureSpecs(item.product)
                    return (
                      <article
                        key={item.id}
                        className="cart-selected-model-card cart-gsap-left-item"
                      >
                        <div className="cart-model-thumb-wrap">
                          <img
                            src={item.product.image}
                            alt={item.product.name}
                            className="cart-model-thumb-img"
                          />
                        </div>

                        <div className="cart-model-card-body">
                          <div className="cart-model-top-line">
                            <span className="cart-model-cat">
                              {item.product.category}
                            </span>
                            <div className="cart-model-top-actions">
                              <span
                                className="cart-model-ref-badge"
                                title="Référence traçabilité atelier"
                              >
                                {item.product.model}
                              </span>
                              <button
                                type="button"
                                className="cart-model-remove-btn"
                                onClick={() => handleRemoveItem(item.id)}
                                title="Retirer ce modèle"
                                aria-label="Retirer ce modèle"
                              >
                                <span className="cart-remove-roller-viewport">
                                  <span className="cart-remove-icon icon-trash">
                                    <Trash2 size={12} strokeWidth={2} />
                                  </span>
                                  <span className="cart-remove-icon icon-cross">
                                    <X size={12} strokeWidth={2.4} />
                                  </span>
                                </span>
                              </button>
                            </div>
                          </div>

                          <h4 className="cart-model-title">
                            {item.product.name}
                          </h4>

                          <div className="cart-model-specs-pills">
                            <span className="cart-spec-pill">
                              Nuance : <strong>{item.colorName}</strong>
                            </span>
                            <span className="cart-spec-pill">
                              Mesure : <strong>{item.size}</strong>
                            </span>
                            <span className="cart-spec-pill">
                              Étoffe : <strong>{specs.fabric}</strong>
                            </span>
                          </div>

                          <div className="cart-model-bottom-line">
                            <span className="cart-model-price">
                              {item.product.price}
                            </span>

                            <QuantityStepper
                              value={item.qty}
                              onDecrement={() => handleUpdateQty(item.id, -1)}
                              onIncrement={() => handleUpdateQty(item.id, 1)}
                              min={1}
                            />
                          </div>
                        </div>
                      </article>
                    )
                  })}
                </div>

                {/* Bloc Exigences & Mesures pour la Couturière Phare — Inputs effect-21 */}
                <div className="cart-tailor-requirements-box cart-gsap-left-item">
                  <div className="tailor-box-head">
                    <Scissors size={14} />
                    <span>
                      Instructions &amp; Exigences pour la Couturière Phare
                    </span>
                  </div>

                  <div className="cart-tailor-effect21-stack">
                    <Input
                      label="Prise de mesures"
                      icon={Ruler}
                      value={measurements}
                      onChange={setMeasurements}
                      variant="payment"
                    />

                    <Input
                      label="Exigences particulières"
                      icon={PenTool}
                      isTextarea
                      rows={3}
                      value={customNotes}
                      onChange={setCustomNotes}
                      variant="payment"
                    />
                  </div>
                </div>
              </div>

              {/* Ligne de séparation centrale épurée */}
              <div
                ref={seamLineRef}
                className="cart-triptych-seam-divider"
                aria-hidden="true"
              />

              {/* COLONNE DROITE : Formulaire Cliente (effect-21 + Calendrier), Échéancier & APIs Paiement */}
              <form
                className="cart-triptych-right cart-dedicated-triptych-col"
                onSubmit={handleSubmitOrder}
                noValidate
              >
                {/* Section 02 : Coordonnées de la Cliente */}
                <div className="cart-col-section-head cart-gsap-right-item">
                  <span className="cart-col-step-num">02</span>
                  <div>
                    <h3>Coordonnées de la Cliente</h3>
                    <p>
                      Pour l&apos;ouverture de votre dossier de confection et le
                      suivi avec la gérante.
                    </p>
                  </div>
                </div>

                <div className="cart-form-two-cols cart-gsap-right-item">
                  {/* 1. Nom complet (effect-21) */}
                  <Input
                    label="Nom complet"
                    icon={User}
                    required
                    value={clientName}
                    onChange={setClientName}
                    variant="payment"
                  />

                  {/* 2. Téléphone / WhatsApp (effect-21) */}
                  <Input
                    label="Téléphone / WhatsApp"
                    icon={Phone}
                    type="tel"
                    required
                    value={clientPhone}
                    onChange={(val) =>
                      setClientPhone(formatCameroonPhoneDisplay(val))
                    }
                    variant="payment"
                  />

                  {/* 3. Adresse e-mail (effect-21) */}
                  <Input
                    label="Adresse e-mail"
                    icon={Mail}
                    type="email"
                    required
                    value={clientEmail}
                    onChange={setClientEmail}
                    variant="payment"
                  />

                  {/* 4. Date souhaitée de livraison — Composant Calendrier du bas de page + effect-21 */}
                  <div
                    className={`custom-picker-container ${
                      isDatePickerOpen ? "is-picker-open" : ""
                    }`}
                    ref={datePickerRef}
                  >
                    <div
                      className="input-effect-wrap clickable-picker"
                      role="button"
                      tabIndex={0}
                      aria-haspopup="dialog"
                      aria-expanded={isDatePickerOpen}
                      onClick={() => setIsDatePickerOpen((prev) => !prev)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault()
                          setIsDatePickerOpen((prev) => !prev)
                        }
                      }}
                    >
                      <div className="effect-21-icon">
                        <Calendar size={15} />
                      </div>
                      <div className="input-effect">
                        <input
                          type="text"
                          readOnly
                          tabIndex={-1}
                          className={`effect-21 ${
                            deliveryDateLabel || isDatePickerOpen
                              ? "has-content"
                              : ""
                          }`}
                          value={deliveryDateLabel}
                          placeholder=""
                        />
                        <label>Date de livraison</label>
                        <span className="focus-border">
                          <i />
                        </span>
                      </div>
                    </div>

                    {isDatePickerOpen && (
                      <div
                        className="custom-calendar-dropdown cart-calendar-dropdown"
                        role="dialog"
                        aria-label="Calendrier de livraison souhaitée"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="calendar-dropdown-header">
                          <button
                            type="button"
                            className="calendar-nav-btn"
                            onClick={() =>
                              setCalendarMonth(
                                (prev) =>
                                  new Date(
                                    prev.getFullYear(),
                                    prev.getMonth() - 1,
                                    1
                                  )
                              )
                            }
                            aria-label="Mois précédent"
                          >
                            <ChevronLeft size={14} />
                          </button>
                          <span className="calendar-month-label">
                            {BESPOKE_MONTH_NAMES[calendarMonth.getMonth()]}{" "}
                            {calendarMonth.getFullYear()}
                          </span>
                          <div className="calendar-header-actions">
                            {selectedDeliveryDate && (
                              <button
                                type="button"
                                className="calendar-nav-btn"
                                onClick={() => {
                                  setSelectedDeliveryDate(null)
                                  setDeliveryDateLabel("")
                                  setIsDatePickerOpen(false)
                                }}
                                aria-label="Effacer la date sélectionnée"
                                title="Effacer la date"
                              >
                                <X size={13} />
                              </button>
                            )}
                            <button
                              type="button"
                              className="calendar-nav-btn"
                              onClick={() =>
                                setCalendarMonth(
                                  (prev) =>
                                    new Date(
                                      prev.getFullYear(),
                                      prev.getMonth() + 1,
                                      1
                                    )
                                )
                              }
                              aria-label="Mois suivant"
                            >
                              <ChevronRight size={14} />
                            </button>
                          </div>
                        </div>

                        <div className="calendar-weekdays-row">
                          {BESPOKE_WEEKDAYS.map((wd) => (
                            <span key={wd} className="calendar-weekday-cell">
                              {wd}
                            </span>
                          ))}
                        </div>

                        <div className="calendar-days-grid">
                          {getMonthCalendarDays(
                            calendarMonth.getFullYear(),
                            calendarMonth.getMonth()
                          ).map((cell, idx) =>
                            !cell.isCurrentMonth ? (
                              <span
                                key={`empty-${idx}`}
                                className="calendar-empty-cell"
                              />
                            ) : (
                              <button
                                key={cell.date.toISOString()}
                                type="button"
                                disabled={cell.isPast}
                                className={`calendar-day-btn ${
                                  isSameCalendarDay(
                                    selectedDeliveryDate,
                                    cell.date
                                  )
                                    ? "selected"
                                    : ""
                                }`}
                                onClick={() => {
                                  setSelectedDeliveryDate(cell.date)
                                  setDeliveryDateLabel(
                                    formatBespokeDate(cell.date)
                                  )
                                  setIsDatePickerOpen(false)
                                }}
                              >
                                {cell.date.getDate()}
                              </button>
                            )
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Section 03 : Échéancier / Modalités de Paiement (5 options) */}
                <div
                  className="cart-col-section-head cart-gsap-right-item cart-lower-stack-section"
                  style={{ marginTop: "1.5rem" }}
                >
                  <span className="cart-col-step-num">03</span>
                  <div>
                    <h3>Modalités de Règlement (Échéancier)</h3>
                    <p>
                      Choisissez comment vous souhaitez échelonner le règlement
                      de votre tenue.
                    </p>
                  </div>
                </div>

                <div
                  className="cart-schedule-cards-grid cart-gsap-right-item cart-lower-stack-section"
                  role="radiogroup"
                  aria-label="Modalités de paiement"
                >
                  {PAYMENT_SCHEDULES.map((sched) => {
                    const isSelected = paymentSchedule === sched.id
                    return (
                      <button
                        key={sched.id}
                        type="button"
                        role="radio"
                        aria-checked={isSelected}
                        className={`cart-schedule-option-card ${
                          isSelected ? "active" : ""
                        }`}
                        onClick={() => setPaymentSchedule(sched.id)}
                      >
                        <div className="schedule-card-top">
                          <span className="schedule-radio-dot" />
                          <strong className="schedule-card-title">
                            {sched.label}
                          </strong>
                        </div>
                        <span className="schedule-card-sub">{sched.sub}</span>
                      </button>
                    )
                  })}
                </div>

                {/* Section 04 : Moyen de Paiement & Agrégateurs (Cash, MTN MoMo, Orange Money, Autres) */}
                <div
                  className="cart-col-section-head cart-gsap-right-item cart-lower-stack-section"
                  style={{ marginTop: "1.5rem" }}
                >
                  <span className="cart-col-step-num">04</span>
                  <div>
                    <h3>Mode de Paiement &amp; Passerelle</h3>
                    <p>
                      Sélectionnez votre canal de règlement à Yaoundé ou via nos
                      agrégateurs Mobile Money.
                    </p>
                  </div>
                </div>

                <div
                  className="cart-method-cards-grid cart-gsap-right-item cart-lower-stack-section"
                  role="radiogroup"
                  aria-label="Mode de paiement"
                >
                  {PAYMENT_METHODS.map((m) => {
                    const isSelected = paymentMethod === m.id
                    const IconComp =
                      m.id === "CASH"
                        ? Banknote
                        : m.id === "MOMO" || m.id === "OM"
                          ? Smartphone
                          : CreditCard
                    return (
                      <button
                        key={m.id}
                        type="button"
                        role="radio"
                        aria-checked={isSelected}
                        className={`cart-method-option-card ${
                          isSelected ? "active" : ""
                        }`}
                        onClick={() => setPaymentMethod(m.id)}
                      >
                        <div className="method-card-icon-row">
                          <span className="method-icon-box">
                            <IconComp size={15} />
                          </span>
                          <span className="method-pill-tag">{m.badge}</span>
                        </div>
                        <strong className="method-card-title">{m.label}</strong>
                        <span className="method-card-sub">{m.sub}</span>
                      </button>
                    )
                  })}
                </div>

                {/* Panneau d'Agrégation Mobile Money (MTN MoMo / Orange Money) avec Émetteur, Récepteur & Bouton Test 500 XAF */}
                {(paymentMethod === "MOMO" || paymentMethod === "OM") && (
                  <div className="cart-aggregator-panel cart-gsap-right-item cart-lower-stack-section">
                    <div className="aggregator-panel-header">
                      <div className="aggregator-badge-pill">
                        <ShieldCheck size={13} />
                        <span>{activeGateway.protocolBadge}</span>
                      </div>
                      <span className="aggregator-xaf-tag">
                        {initialDepositXaf.toLocaleString("fr-FR")} XAF
                      </span>
                    </div>

                    <Input
                      label={`Numéro Émetteur ${paymentMethod === "MOMO" ? "MTN MoMo" : "Orange Money"} à débiter (${activeGateway.ussdShortcode})`}
                      icon={Smartphone}
                      type="tel"
                      value={mobileMoneyPhone}
                      onChange={(val) =>
                        setMobileMoneyPhone(formatCameroonPhoneDisplay(val))
                      }
                      variant="payment"
                    />

                    <div className="aggregator-receiver-meta">
                      <div>
                        <span>Compte Récepteur (Bénéficiaire crédité) :</span>{" "}
                        <strong>{activeReceiverWalletDisplay}</strong>
                      </div>
                      <div>
                        <span>Statut Passerelle :</span>{" "}
                        <strong>
                          {hasLiveAggregatorCredentials
                            ? "Clé API Marchande active (Push USSD réel)"
                            : "Mode Vérification (Clé API Campay/CinetPay configurable à l'étape suivante)"}
                        </strong>
                        {detectedOperator !== "UNKNOWN" && (
                          <>
                            {" "}
                            · Opérateur détecté :{" "}
                            <strong>
                              {detectedOperator === "MTN_MOMO"
                                ? "MTN Cameroun"
                                : "Orange Cameroun"}
                            </strong>
                          </>
                        )}
                      </div>
                    </div>

                    {/* Bouton de test rapide 500 XAF sur le numéro MTN 678110014 */}
                    <div className="aggregator-test-bar">
                      <button
                        type="button"
                        className="payment-test-500-inline-btn"
                        disabled={isSubmitting}
                        onClick={() => {
                          setMobileMoneyPhone("+237 6 78 11 00 14")
                          startPaymentGate(500)
                        }}
                      >
                        <Send size={13} />
                        <span>
                          Tester un retrait de 500 XAF sur le numéro MTN 678 11
                          00 14
                        </span>
                      </button>
                    </div>
                  </div>
                )}

                {paymentMethod === "AUTRES" && (
                  <div className="cart-aggregator-panel cart-gsap-right-item cart-lower-stack-section">
                    <Input
                      label="Moyen de paiement"
                      icon={CreditCard}
                      value={otherMethodDetail}
                      onChange={setOtherMethodDetail}
                      variant="payment"
                    />
                  </div>
                )}

                {formError && (
                  <div className="cart-form-error-banner" role="alert">
                    {formError}
                  </div>
                )}

                {/* Récapitulatif Financier & Bouton vers l'Étape de Validation du Paiement */}
                <div className="cart-checkout-summary-box cart-gsap-right-item cart-lower-stack-section">
                  <div className="checkout-summary-metrics">
                    <div className="summary-metric-item">
                      <span>Total de la sélection</span>
                      <strong>
                        {totalAmount.toLocaleString("fr-FR")} XAF{" "}
                        <small className="summary-xaf-sub">
                          ({convertEurToXaf(totalAmount).toLocaleString("fr-FR")}{" "}
                          XAF)
                        </small>
                      </strong>
                    </div>
                    <div className="summary-metric-item">
                      <span>
                        Versement requis ({activeScheduleObj.label} ·{" "}
                        {activeMethodObj.label})
                      </span>
                      <strong className="summary-deposit-highlight">
                        {initialDeposit.toLocaleString("fr-FR")} XAF{" "}
                        <small className="summary-xaf-sub">
                          ({initialDepositXaf.toLocaleString("fr-FR")} XAF)
                        </small>
                      </strong>
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="cart-submit-atelier-btn"
                    disabled={isSubmitting}
                  >
                    <span className="cart-submit-btn-bg" aria-hidden="true" />
                    <Wallet size={17} className="cart-submit-icon-left" />
                    <span className="cart-submit-btn-label">
                      {isSubmitting
                        ? "Initialisation de la passerelle de paiement..."
                        : `Procéder au Règlement (${activeMethodObj.label}) & Vérifier`}
                    </span>
                    <ArrowUpRight
                      size={17}
                      className="cart-submit-icon-arrow"
                    />
                  </button>
                </div>
              </form>
            </div>
          )}
        </section>
      </div>

      {/* Footer Haute Couture identique au Grand Catalogue */}
      <footer className="catalog-footer">
        <div className="catalog-footer-inner">
          <div>
            <div className="catalog-logo" style={{ marginBottom: "0.5rem" }}>
              <div className="catalog-logo-icon">
                <img
                  src="/logo-maison.jpg"
                  alt="Logo Maison Incandescence"
                  className="home-logo-img"
                />
              </div>
              <span className="catalog-logo-text">Maison Incandescence</span>
            </div>
            <p className="catalog-footer-tagline">
              Atelier de Couture à Yaoundé, Cameroun. Les principes de la haute
              couture au service de toutes les familles.
            </p>
          </div>
          <div className="catalog-footer-links">
            <button type="button" onClick={() => navigate("/home")}>
              Retour à l&apos;accueil
            </button>
            <button type="button" onClick={() => navigate("/catalogue")}>
              Grand Catalogue
            </button>
            <button type="button" onClick={() => navigate("/dashboard")}>
              Tableau de Bord Atelier
            </button>
          </div>
        </div>
      </footer>
    </div>
  )
}
