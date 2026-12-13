import React, { useEffect, useRef, useState } from "react"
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
  X,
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
} from "lucide-react"
import {
  type SharedCartItem,
  getProductCoutureSpecs,
} from "@/data/catalog"
import { Input } from "@/components/Input"
import { QuantityStepper } from "@/components/QuantityStepper"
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
  convertEurToXaf,
  detectCameroonMobileOperator,
  initiateAggregatedPayment,
  type PaymentInitResponse,
} from "@/lib/payment-api"

export type PaymentScheduleOption =
  | "ENTIER"
  | "DEUX_TRANCHES"
  | "SELON_COUTURIERE"
  | "AU_DEBUT"
  | "A_LA_FIN"

export type PaymentMethodOption = "CASH" | "MOMO" | "OM" | "AUTRES"

export const PAYMENT_SCHEDULES: {
  id: PaymentScheduleOption
  label: string
  sub: string
  ratio: number
}[] = [
  {
    id: "ENTIER",
    label: "Paiement Entier",
    sub: "100% réglé à la validation du dossier",
    ratio: 1,
  },
  {
    id: "DEUX_TRANCHES",
    label: "Deux Tranches",
    sub: "50% au lancement · 50% à la remise",
    ratio: 0.5,
  },
  {
    id: "SELON_COUTURIERE",
    label: "Selon la Couturière",
    sub: "Échéancier défini avec la couturière phare",
    ratio: 0.4,
  },
  {
    id: "AU_DEBUT",
    label: "Au Début",
    sub: "Versement initial au début de la coupe",
    ratio: 0.6,
  },
  {
    id: "A_LA_FIN",
    label: "À la Fin",
    sub: "Règlement lors de l'essayage final / retrait",
    ratio: 0,
  },
]

export const PAYMENT_METHODS: {
  id: PaymentMethodOption
  label: string
  sub: string
  badge: string
}[] = [
  {
    id: "CASH",
    label: "En Cash",
    sub: "Espèces à l'atelier de Yaoundé",
    badge: "Atelier",
  },
  {
    id: "MOMO",
    label: "MTN MoMo",
    sub: "Agrégateur Mobile Money (*126#)",
    badge: "MoMo API",
  },
  {
    id: "OM",
    label: "Orange Money",
    sub: "Agrégateur Orange Money (#150#)",
    badge: "OM API",
  },
  {
    id: "AUTRES",
    label: "Autres",
    sub: "Virement bancaire, Carte ou International",
    badge: "Passerelle",
  },
]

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

interface CoutureCartOrderModalProps {
  isOpen: boolean
  onClose: () => void
  cartItems: SharedCartItem[]
  onUpdateQty: (itemId: string, delta: number) => void
  onRemoveItem: (itemId: string) => void
  onClearCart: () => void
  onExploreCatalog?: () => void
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
  dueDateDisplay: string
  customNotes: string
  measurements: string
  items: SharedCartItem[]
  mailtoUrl: string
  whatsappUrl: string
  dispatchPayload: WhatsAppOrderPayload
  paymentResponse: PaymentInitResponse
}

export default function CoutureCartOrderModal({
  isOpen,
  onClose,
  cartItems,
  onUpdateQty,
  onRemoveItem,
  onClearCart,
  onExploreCatalog,
}: CoutureCartOrderModalProps) {
  const backdropRef = useRef<HTMLDivElement>(null)
  const modalRef = useRef<HTMLDivElement>(null)
  const seamLineRef = useRef<HTMLDivElement>(null)
  const datePickerRef = useRef<HTMLDivElement>(null)
  const isClosingRef = useRef(false)

  // Champs du formulaire de commande Haute Couture (pré-remplis si cliente connectée)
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
  const [mobileMoneyPhone, setMobileMoneyPhone] = useState("")
  const [otherMethodDetail, setOtherMethodDetail] = useState("")
  const [formError, setFormError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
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

  // Animation GSAP d'ouverture du popup
  useEffect(() => {
    if (!isOpen) return
    isClosingRef.current = false
    setFormError(null)

    const backdrop = backdropRef.current
    const modal = modalRef.current
    const seam = seamLineRef.current
    if (!backdrop || !modal) return

    const leftCards = modal.querySelectorAll(".cart-gsap-left-item")
    const rightBlocks = modal.querySelectorAll(".cart-gsap-right-item")
    const headerItems = modal.querySelectorAll(".cart-gsap-head-item")

    gsap.killTweensOf([
      backdrop,
      modal,
      seam,
      ...Array.from(leftCards),
      ...Array.from(rightBlocks),
      ...Array.from(headerItems),
    ])

    const tl = gsap.timeline({ defaults: { force3D: true } })

    tl.fromTo(
      backdrop,
      { opacity: 0 },
      { opacity: 1, duration: 0.34, ease: "power2.out" },
      0
    )

    tl.fromTo(
      modal,
      {
        opacity: 0,
        scaleX: 0.92,
        scaleY: 0.95,
        y: 22,
        clipPath: "inset(6% 5% 6% 5% round 24px)",
      },
      {
        opacity: 1,
        scaleX: 1,
        scaleY: 1,
        y: 0,
        clipPath: "inset(0% 0% 0% 0% round 24px)",
        duration: 0.56,
        ease: "expo.out",
      },
      0.03
    )

    if (headerItems.length > 0) {
      tl.fromTo(
        headerItems,
        { opacity: 0, y: -10 },
        {
          opacity: 1,
          y: 0,
          duration: 0.38,
          stagger: 0.04,
          ease: "power3.out",
        },
        0.16
      )
    }

    if (seam) {
      tl.fromTo(
        seam,
        { scaleY: 0, transformOrigin: "top center" },
        { scaleY: 1, duration: 0.5, ease: "power3.inOut" },
        0.18
      )
    }

    if (leftCards.length > 0) {
      tl.fromTo(
        leftCards,
        { opacity: 0, x: -18, y: 6 },
        {
          opacity: 1,
          x: 0,
          y: 0,
          duration: 0.44,
          stagger: 0.05,
          ease: "power3.out",
        },
        0.2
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
          duration: 0.44,
          stagger: 0.045,
          ease: "power3.out",
        },
        0.22
      )
    }

    return () => {
      tl.kill()
    }
  }, [isOpen, receipt])

  const handleAnimatedClose = () => {
    if (isClosingRef.current) return
    isClosingRef.current = true
    setIsDatePickerOpen(false)

    const backdrop = backdropRef.current
    const modal = modalRef.current
    if (!backdrop || !modal) {
      setReceipt(null)
      onClose()
      return
    }

    const tl = gsap.timeline({
      onComplete: () => {
        setReceipt(null)
        isClosingRef.current = false
        onClose()
      },
    })

    tl.to(
      modal,
      {
        opacity: 0,
        scaleX: 0.94,
        scaleY: 0.96,
        y: 16,
        clipPath: "inset(5% 4% 5% 4% round 24px)",
        duration: 0.32,
        ease: "power3.inOut",
      },
      0
    )

    tl.to(
      backdrop,
      {
        opacity: 0,
        duration: 0.28,
        ease: "power2.inOut",
      },
      0.04
    )
  }

  useEffect(() => {
    if (!isOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") handleAnimatedClose()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen])

  if (!isOpen) return null

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault()
    const currentAuth = getAuthUser()
    if (!currentAuth) {
      onClose()
      openVisitorWelcomeModal({
        reason: "order",
        next: typeof window !== "undefined" ? window.location.pathname : "/catalog",
      })
      return
    }
    if (isStaffUser(currentAuth)) {
      setFormError(
        `Mode Visite (${roleLabelFr(currentAuth.role)}) — Les commandes sur la vitrine sont réservées aux clientes.`
      )
      return
    }
    setFormError(null)

    if (cartItems.length === 0) {
      setFormError("Votre sélection est vide. Ajoutez au moins un modèle.")
      return
    }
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

    setIsSubmitting(true)

    const dashData = loadData()
    const maxOrderNum = dashData.orders.reduce(
      (m, o) => Math.max(m, Number(o.ref.split("-").pop()) || 0),
      150
    )
    const orderRef = `CMD-${new Date().getFullYear()}-${maxOrderNum + 1}`

    const methodDisplay =
      paymentMethod === "AUTRES" && otherMethodDetail.trim()
        ? `Autres (${otherMethodDetail.trim()})`
        : `${activeMethodObj.label} (${activeGateway.aggregatorName})`

    const primaryItem = cartItems[0]

    // 1. Appel à l'API d'agrégation de paiement (MTN MoMo / Orange Money / Cash / Carte)
    const paymentResponse = await initiateAggregatedPayment({
      orderRef,
      channel: paymentMethod,
      amountEur: initialDeposit,
      clientName: clientName.trim(),
      clientEmail: clientEmail.trim(),
      clientPhone: clientPhone.trim(),
      momoOrOmPhone: effectiveMomoPhone,
      otherMethodDetail: otherMethodDetail.trim(),
      scheduleLabel: activeScheduleObj.label,
      description: `Commande Haute Couture ${orderRef} — ${primaryItem.product.name}`,
    })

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
      `Réf Transaction Agrégateur : ${paymentResponse.transactionId} (${paymentResponse.amountXaf.toLocaleString("fr-FR")} XAF)`,
      `Téléphone cliente : ${clientPhone.trim()}`,
      `Date souhaitée : ${dueDateHuman}`,
      `Mesures : ${measurements.trim() || "À prendre en atelier"}`,
      customNotes.trim()
        ? `Exigences pour la couturière phare : ${customNotes.trim()}`
        : "Exigences : Réalisation selon le modèle choisi et mesures de la cliente.",
      `Image du modèle principal : ${primaryImageAbs}`,
    ].join(" | ")

    const authUser = getClientAuthUser()
    const resolvedName = clientName.trim() || authUser?.fullName || "Cliente Atelier"
    const resolvedEmail = clientEmail.trim() || authUser?.email || ""
    const resolvedPhone = clientPhone.trim() || authUser?.phone || ""

    // 2. Enregistrement en Base de Données PostgreSQL (1 tenue = 1 ligne de suivi)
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
        paymentMethod: `${activeMethodObj.label} · ${paymentResponse.transactionId}`,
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
      `Transaction Paiement : ${paymentResponse.transactionId} (${paymentResponse.aggregatorName})`,
      `------------------------------------------------------------`,
      `1. CLIENTE :`,
      `• Nom complet : ${clientName.trim()}`,
      `• E-mail : ${clientEmail.trim()}`,
      `• Téléphone / WhatsApp : ${clientPhone.trim()}`,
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
      `4. MODALITÉS & AGRÉGATEUR DE PAIEMENT :`,
      `• Échéancier : ${activeScheduleObj.label} (${activeScheduleObj.sub})`,
      `• Moyen de paiement : ${methodDisplay}`,
      `• Réf. Transaction API : ${paymentResponse.transactionId}`,
      `• Montant Total : ${totalAmount.toLocaleString("fr-FR")} XAF (${convertEurToXaf(totalAmount).toLocaleString("fr-FR")} XAF)`,
      `• Versement initial : ${initialDeposit.toLocaleString("fr-FR")} XAF (${paymentResponse.amountXaf.toLocaleString("fr-FR")} XAF)`,
      `• Instruction opérateur : ${paymentResponse.customerInstruction}`,
    ].join("\n")

    await createOrderInDb(createdOrders)

    const updatedDashData = {
      ...dashData,
      orders: [...createdOrders, ...dashData.orders],
    }
    saveData(updatedDashData)
    invalidateFor("orders")

    const mailSubject = encodeURIComponent(
      `Commande ${orderRef} — ${primaryItem.product.name} (${clientName.trim()})`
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
      senderPhone: paymentResponse.senderPhone || resolvedPhone,
      receiverWallet: paymentResponse.receiverWallet || "Maison Incandescence · Atelier Yaoundé",
      operatorConfirmationCode: paymentResponse.transactionId,
      measurements: resolvedMeasurements,
      customNotes: resolvedNotes,
      items: snapshotItems,
    }
    const whatsappUrl = buildMaisonWhatsAppOrderUrl(dispatchPayload)

    setIsSubmitting(false)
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
      dueDateDisplay: dueDateHuman,
      customNotes: resolvedNotes,
      measurements: resolvedMeasurements,
      items: snapshotItems,
      mailtoUrl,
      whatsappUrl,
      dispatchPayload,
      paymentResponse,
    })
    onClearCart()
  }

  return (
    <div
      ref={backdropRef}
      className="couture-cart-modal-backdrop"
      onClick={handleAnimatedClose}
      role="dialog"
      aria-modal="true"
      aria-label="Panier et Dossier de Commande Maison Incandescence"
    >
      <div
        ref={modalRef}
        className="couture-cart-modal-shell"
        onClick={(e) => e.stopPropagation()}
      >
        {/* En-tête épuré du Popup Panier & Commande */}
        <header className="couture-cart-modal-header">
          <div className="cart-modal-brand-block cart-gsap-head-item">
            <div className="cart-modal-logo-badge">
              <img
                src="/logo-maison.jpg"
                alt="Maison Incandescence"
              />
            </div>
            <div>
              <span className="cart-modal-kicker">
                MAISON INCANDESCENCE • ATELIER DE YAOUNDÉ
              </span>
              <h2 className="cart-modal-main-title">
                {receipt
                  ? "Fiche de Confection & Confirmation"
                  : "Votre Sélection & Dossier de Commande"}
              </h2>
            </div>
          </div>

          <div className="cart-modal-header-right cart-gsap-head-item">
            {!receipt && (
              <span className="cart-modal-count-pill">
                <ShoppingBag size={14} />
                <span>
                  {cartItems.reduce((s, i) => s + i.qty, 0)} Modèle(s)
                </span>
              </span>
            )}
            <button
              type="button"
              className="cart-modal-close-btn"
              onClick={handleAnimatedClose}
              aria-label="Fermer la fenêtre du panier"
            >
              <X size={18} />
            </button>
          </div>
        </header>

        {/* ÉTAT 1 : CONFIRMATION & BORDEREAU TRANSMIS PAR EMAIL, API PAIEMENT ET EN BD */}
        {receipt ? (
          <div className="couture-cart-receipt-stage">
            <div className="receipt-banner-box cart-gsap-left-item">
              <div className="receipt-check-badge">
                <CheckCircle2 size={24} />
              </div>
              <div className="receipt-banner-text">
                <span className="receipt-ref-tag">
                  DOSSIER N° {receipt.orderRef} · TRANSACTION{" "}
                  {receipt.paymentResponse.transactionId}
                </span>
                <h3>
                  Merci {receipt.clientName}, votre fiche de confection est prête pour notre couturière phare.
                </h3>
                <p>
                  {receipt.paymentResponse.customerInstruction} Le dossier complet accompagné de la photo du modèle choisi est enregistré dans la base de données de l&apos;Atelier et prêt pour l&apos;envoi e-mail à{" "}
                  <strong>atelier@maisonincandescence.com</strong>.
                </p>
              </div>
            </div>

            <div className="receipt-grid-layout">
              {/* Carte Photo & Modèle pour la Couturière */}
              <div className="receipt-models-col cart-gsap-left-item">
                <div className="receipt-section-title">
                  <Scissors size={15} />
                  <span>Modèle(s) transmis avec photo à la couturière phare</span>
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
                            Réf: {item.product.model} · {item.product.category}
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

              {/* Récapitulatif Financier, API Paiement & Instructions */}
              <div className="receipt-details-col cart-gsap-right-item">
                <div className="receipt-section-title">
                  <FileCheck2 size={15} />
                  <span>Détails du Règlement API &amp; Instructions d&apos;Atelier</span>
                </div>

                <div className="receipt-meta-table">
                  <div className="receipt-meta-row">
                    <span>Cliente</span>
                    <strong>{receipt.clientName}</strong>
                  </div>
                  <div className="receipt-meta-row">
                    <span>Contact</span>
                    <strong>
                      {receipt.clientPhone} · {receipt.clientEmail}
                    </strong>
                  </div>
                  <div className="receipt-meta-row">
                    <span>Livraison souhaitée</span>
                    <strong>{receipt.dueDateDisplay}</strong>
                  </div>
                  <div className="receipt-meta-row">
                    <span>Modalité de paiement</span>
                    <strong className="receipt-highlight-badge">
                      {receipt.scheduleLabel}
                    </strong>
                  </div>
                  <div className="receipt-meta-row">
                    <span>Canal &amp; Agrégateur</span>
                    <strong className="receipt-highlight-badge">
                      {receipt.methodLabel} · {receipt.paymentResponse.aggregatorName}
                    </strong>
                  </div>
                  <div className="receipt-meta-row">
                    <span>Montant total</span>
                    <strong>
                      {receipt.totalAmount.toLocaleString("fr-FR")} XAF (
                      {convertEurToXaf(receipt.totalAmount).toLocaleString("fr-FR")} XAF)
                    </strong>
                  </div>
                  <div className="receipt-meta-row">
                    <span>Versement initial</span>
                    <strong>
                      {receipt.initialDeposit.toLocaleString("fr-FR")} XAF (
                      {receipt.paymentResponse.amountXaf.toLocaleString("fr-FR")} XAF)
                    </strong>
                  </div>
                </div>

                <div className="receipt-notes-box">
                  <span>Exigences transmises à la gérante &amp; couturière phare :</span>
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
                    onClick={handleAnimatedClose}
                  >
                    Retourner au Catalogue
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
              Ouvrez la fiche d&apos;une création du catalogue et cliquez sur{" "}
              <strong>« Ajouter à ma sélection »</strong> pour préparer votre
              commande sur-mesure avec notre couturière phare.
            </p>
            <button
              type="button"
              className="cart-empty-explore-btn"
              onClick={() => {
                handleAnimatedClose()
                onExploreCatalog?.()
              }}
            >
              <Sparkles size={16} />
              <span>Choisir un Modèle dans le Catalogue</span>
            </button>
          </div>
        ) : (
          /* ÉTAT 3 : TRIPTYQUE MODÈLES CHOISIS (GAUCHE) + FORMULAIRE EFFECT-21 & PAIEMENTS (DROITE) */
          <div className="couture-cart-triptych-body">
            {/* COLONNE GAUCHE : Modèles sélectionnés avec Photo & Fiche Technique */}
            <div className="cart-triptych-left">
              <div className="cart-col-section-head cart-gsap-left-item">
                <span className="cart-col-step-num">01</span>
                <div>
                  <h3>Modèle(s) Choisi(s) &amp; Fiche Couturière</h3>
                  <p>
                    L&apos;image et les spécifications de chaque tenue seront jointes au dossier pour la réalisation en atelier.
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
                              onClick={() => onRemoveItem(item.id)}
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

                        <h4 className="cart-model-title">{item.product.name}</h4>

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
                            onDecrement={() => onUpdateQty(item.id, -1)}
                            onIncrement={() => onUpdateQty(item.id, 1)}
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
                  <span>Instructions &amp; Exigences pour la Couturière Phare</span>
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
              className="cart-triptych-right"
              onSubmit={handleSubmitOrder}
              noValidate
            >
              {/* Section 02 : Coordonnées de la Cliente */}
              <div className="cart-col-section-head cart-gsap-right-item">
                <span className="cart-col-step-num">02</span>
                <div>
                  <h3>Coordonnées de la Cliente</h3>
                  <p>
                    Pour l&apos;ouverture de votre dossier de confection et le suivi avec la gérante.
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
                <div className="custom-picker-container" ref={datePickerRef}>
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
                className="cart-col-section-head cart-gsap-right-item"
                style={{ marginTop: "1.35rem" }}
              >
                <span className="cart-col-step-num">03</span>
                <div>
                  <h3>Modalités de Règlement (Échéancier)</h3>
                  <p>
                    Choisissez comment vous souhaitez échelonner le règlement de votre tenue.
                  </p>
                </div>
              </div>

              <div
                className="cart-schedule-cards-grid cart-gsap-right-item"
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
                className="cart-col-section-head cart-gsap-right-item"
                style={{ marginTop: "1.35rem" }}
              >
                <span className="cart-col-step-num">04</span>
                <div>
                  <h3>Mode de Paiement &amp; Passerelle</h3>
                  <p>
                    Sélectionnez votre canal de règlement à Yaoundé ou via nos agrégateurs Mobile Money.
                  </p>
                </div>
              </div>

              <div
                className="cart-method-cards-grid cart-gsap-right-item"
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

              {/* Panneau d'Agrégation Mobile Money (MTN MoMo / Orange Money) avec input effect-21 */}
              {(paymentMethod === "MOMO" || paymentMethod === "OM") && (
                <div className="cart-aggregator-panel cart-gsap-right-item">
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
                    label={`Numéro ${paymentMethod === "MOMO" ? "MTN MoMo" : "Orange Money"} à débiter (${activeGateway.ussdShortcode})`}
                    icon={Smartphone}
                    type="tel"
                    value={mobileMoneyPhone || clientPhone}
                    onChange={(val) =>
                      setMobileMoneyPhone(formatCameroonPhoneDisplay(val))
                    }
                    variant="payment"
                  />

                  <p className="aggregator-helper-note">
                    Passerelle connectée :{" "}
                    <strong>{activeGateway.aggregatorName}</strong>
                    {detectedOperator !== "UNKNOWN" && (
                      <>
                        {" "}
                        · Préfixe détecté :{" "}
                        <strong>
                          {detectedOperator === "MTN_MOMO"
                            ? "MTN Cameroun"
                            : "Orange Cameroun"}
                        </strong>
                      </>
                    )}
                  </p>
                </div>
              )}

              {paymentMethod === "AUTRES" && (
                <div className="cart-aggregator-panel cart-gsap-right-item">
                  <Input
                    label="Moyen de paiement souhaité"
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

              {/* Récapitulatif Financier & Bouton de Validation */}
              <div className="cart-checkout-summary-box cart-gsap-right-item">
                <div className="checkout-summary-metrics">
                  <div className="summary-metric-item">
                    <span>Total de la sélection</span>
                    <strong>
                      {totalAmount.toLocaleString("fr-FR")} XAF{" "}
                      <small className="summary-xaf-sub">
                        ({convertEurToXaf(totalAmount).toLocaleString("fr-FR")} XAF)
                      </small>
                    </strong>
                  </div>
                  <div className="summary-metric-item">
                    <span>
                      Versement ({activeScheduleObj.label} · {activeMethodObj.label})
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
                      ? "Connexion API Paiement & Enregistrement BD..."
                      : "Valider & Envoyer la Fiche de Confection"}
                  </span>
                  <ArrowUpRight size={17} className="cart-submit-icon-arrow" />
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  )
}
