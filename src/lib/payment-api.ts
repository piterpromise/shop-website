/**
 * ============================================================================
 * MAISON INCANDESCENCE — MODULE DE PAIEMENT (EN ATTENTE DES CLÉS API OFFICIELLES)
 *
 * Les appels distants vers les agrégateurs tiers sont volontairement mis en pause
 * (`LIVE_AGGREGATOR_GATEWAY_ENABLED = false`) jusqu'à l'activation de nos
 * propres clés API officielles (MTN MoMo / Orange Money / Carte).
 * ============================================================================
 */

export const LIVE_AGGREGATOR_GATEWAY_ENABLED = false
export const DEFAULT_TEST_API_TOKEN = ""

export type AggregatorProviderId =
  | "CAMERPAY_AGGREGATOR"
  | "CAMPAY_AGGREGATOR"
  | "CINETPAY_AGGREGATOR"
  | "ATELIER_CASH_DESK"
  | "STRIPE_BANK_GATEWAY"

export type PaymentChannelCode = "CASH" | "MOMO" | "OM" | "AUTRES"

export interface MerchantPaymentConfig {
  merchantDisplayName: string
  provider: "CAMERPAY" | "CAMPAY" | "CINETPAY"
  campayEnvironment: "DEMO" | "LIVE"
  campayToken: string
  customEndpointUrl?: string
  callbackUrl?: string
  receiverMomoNumber?: string
  receiverOmNumber?: string
  campayAppUsername?: string
  campayAppPassword?: string
  cinetpayApiKey?: string
  cinetpaySiteId?: string
}

const MERCHANT_CONFIG_STORAGE_KEY = "maison_incandescence_payment_config_v4"

export function getMerchantPaymentConfig(): MerchantPaymentConfig {
  const env =
    (typeof import.meta !== "undefined" &&
      (import.meta as unknown as { env?: Record<string, string> }).env) ||
    {}

  const defaults: MerchantPaymentConfig = {
    merchantDisplayName:
      env.VITE_MERCHANT_NAME || "Maison Incandescence · Atelier Yaoundé",
    provider: "CAMERPAY",
    campayEnvironment: "DEMO",
    campayToken: env.VITE_PAYMENT_API_TOKEN || "",
    customEndpointUrl: env.VITE_PAYMENT_API_URL || "",
    callbackUrl: env.VITE_PAYMENT_CALLBACK_URL || "",
    receiverMomoNumber: "+237 6 78 11 00 14",
    receiverOmNumber: "+237 6 90 00 00 00",
    campayAppUsername: "",
    campayAppPassword: "",
    cinetpayApiKey: "",
    cinetpaySiteId: "",
  }

  if (typeof window === "undefined") return defaults
  try {
    const raw = window.localStorage.getItem(MERCHANT_CONFIG_STORAGE_KEY)
    if (!raw) return defaults
    const parsed = JSON.parse(raw) as Partial<MerchantPaymentConfig>
    return {
      ...defaults,
      ...parsed,
      campayToken: parsed.campayToken?.trim()
        ? parsed.campayToken.trim()
        : defaults.campayToken,
      customEndpointUrl: parsed.customEndpointUrl?.trim()
        ? parsed.customEndpointUrl.trim()
        : defaults.customEndpointUrl,
    }
  } catch {
    return defaults
  }
}

export function saveMerchantPaymentConfig(
  config: Partial<MerchantPaymentConfig>
): MerchantPaymentConfig {
  const merged = { ...getMerchantPaymentConfig(), ...config }
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(
        MERCHANT_CONFIG_STORAGE_KEY,
        JSON.stringify(merged)
      )
    } catch {
      // ignore
    }
  }
  return merged
}

export interface PaymentGatewayDescriptor {
  channel: PaymentChannelCode
  aggregatorId: AggregatorProviderId
  aggregatorName: string
  operatorCode: string
  operatorName: string
  ussdShortcode?: string
  endpointUrl: string
  protocolBadge: string
  supportedPrefixes?: string
}

export interface PaymentInitRequest {
  orderRef: string
  channel: PaymentChannelCode
  amountEur: number
  overrideAmountXaf?: number
  clientName: string
  clientEmail: string
  clientPhone: string
  momoOrOmPhone?: string
  otherMethodDetail?: string
  scheduleLabel: string
  description: string
}

export interface PaymentInitResponse {
  success: boolean
  transactionId: string
  aggregatorRef: string
  aggregatorName: string
  operatorName: string
  channel: PaymentChannelCode
  senderPhone: string
  receiverName: string
  receiverWallet: string
  amountEur: number
  amountXaf: number
  currency: "EUR" | "XAF"
  status:
    | "AWAITING_USSD_APPROVAL"
    | "PENDING_ATELIER_CASH"
    | "CHECKOUT_READY"
    | "CONFIRMED"
    | "API_ERROR"
  ussdCode?: string
  customerInstruction: string
  apiDiagnosticMessage: string
  maskedTokenUsed: string
  httpPayloadPreview: string
  timestamp: string
  checkoutUrl?: string
  rawGatewayMode: "LIVE_API" | "TEST_TOKEN_ACTIVE" | "SANDBOX_NO_KEY"
}

export interface PaymentVerifyResponse {
  transactionId: string
  status: "PENDING" | "SUCCESSFUL" | "FAILED"
  operatorTxCode?: string
  message: string
}

export const EUR_TO_XAF_RATE = 655.957

export const PAYMENT_GATEWAY_REGISTRY: Record<
  PaymentChannelCode,
  PaymentGatewayDescriptor
> = {
  MOMO: {
    channel: "MOMO",
    aggregatorId: "CAMERPAY_AGGREGATOR",
    aggregatorName: "MTN Mobile Money (Direct)",
    operatorCode: "MTN_MOMO_CMR",
    operatorName: "MTN Mobile Money Cameroun",
    ussdShortcode: "*126#",
    endpointUrl: "",
    protocolBadge: "MTN Mobile Money · USSD *126# (Vérification manuelle)",
    supportedPrefixes: "67X / 650-654 / 680-683",
  },
  OM: {
    channel: "OM",
    aggregatorId: "CAMERPAY_AGGREGATOR",
    aggregatorName: "Orange Money (Direct)",
    operatorCode: "ORANGE_MONEY_CMR",
    operatorName: "Orange Money Cameroun",
    ussdShortcode: "#150#",
    endpointUrl: "",
    protocolBadge: "Orange Money · USSD #150# (Vérification manuelle)",
    supportedPrefixes: "69X / 655-659 / 686-689",
  },
  CASH: {
    channel: "CASH",
    aggregatorId: "ATELIER_CASH_DESK",
    aggregatorName: "Caisse Atelier Maison Incandescence (Yaoundé)",
    operatorCode: "CASH_YAOUNDE",
    operatorName: "Règlement Espèces en Atelier",
    endpointUrl: "/api/atelier/cash-voucher",
    protocolBadge: "Espèces directes · Reçu physique & Bordereau",
  },
  AUTRES: {
    channel: "AUTRES",
    aggregatorId: "STRIPE_BANK_GATEWAY",
    aggregatorName: "Virement Bancaire / Carte",
    operatorCode: "BANK_WIRE_STRIPE",
    operatorName: "Virement Bancaire SEPA / UBA & Carte Bancaire",
    endpointUrl: "",
    protocolBadge: "Virement Bancaire / Carte Internationale",
  },
}

export function convertEurToXaf(amount: number): number {
  if (!Number.isFinite(amount) || amount <= 0) return 0
  // Si le montant est déjà exprimé en XAF (>= 10 000), on le retourne tel quel sans double conversion
  if (amount >= 10000) return Math.round(amount)
  return Math.round(amount * EUR_TO_XAF_RATE)
}

export function normalizeCameroonE164(phone: string): string {
  const digits = phone.replace(/\D/g, "")
  if (!digits) return ""
  if (digits.startsWith("237")) return digits
  if (digits.length === 9 && (digits.startsWith("6") || digits.startsWith("2"))) {
    return `237${digits}`
  }
  return digits
}

export function detectCameroonMobileOperator(
  phone: string
): "MTN_MOMO" | "ORANGE_MONEY" | "UNKNOWN" {
  const digits = phone.replace(/\D/g, "")
  const local = digits.startsWith("237") ? digits.slice(3) : digits
  if (!local || local.length < 2) return "UNKNOWN"

  if (
    local.startsWith("67") ||
    /^65[0-4]/.test(local) ||
    /^68[0-3]/.test(local)
  ) {
    return "MTN_MOMO"
  }
  if (
    local.startsWith("69") ||
    /^65[5-9]/.test(local) ||
    /^68[6-9]/.test(local)
  ) {
    return "ORANGE_MONEY"
  }
  return "UNKNOWN"
}

function maskToken(token: string): string {
  const t = token.trim()
  if (!t) return "Aucun token"
  if (t.length <= 14) return t
  return `${t.slice(0, 10)}••••••••••••${t.slice(-6)}`
}

// Registre en mémoire des transactions simulées/testées avec le token de test
const testTransactionStatusStore = new Map<
  string,
  { status: "PENDING" | "SUCCESSFUL" | "FAILED"; operatorRef: string }
>()

export function setTestTransactionSimulatedStatus(
  transactionId: string,
  status: "PENDING" | "SUCCESSFUL" | "FAILED"
): string {
  const opRef = `MOMO-CM-${Math.floor(1000000000 + Math.random() * 9000000000)}`
  testTransactionStatusStore.set(transactionId, { status, operatorRef: opRef })
  return opRef
}

/**
 * Initialise le règlement Mobile Money via CamerPay (ou la caisse de l'Atelier)
 */
export async function initiateAggregatedPayment(
  req: PaymentInitRequest
): Promise<PaymentInitResponse> {
  const gateway = PAYMENT_GATEWAY_REGISTRY[req.channel]
  const cfg = getMerchantPaymentConfig()

  const amountXaf =
    typeof req.overrideAmountXaf === "number" && req.overrideAmountXaf > 0
      ? Math.round(req.overrideAmountXaf)
      : convertEurToXaf(req.amountEur)
  const amountEur =
    typeof req.overrideAmountXaf === "number" && req.overrideAmountXaf > 0
      ? Number((req.overrideAmountXaf / EUR_TO_XAF_RATE).toFixed(2))
      : req.amountEur

  const targetPhone = (req.momoOrOmPhone || req.clientPhone || "").trim()
  const e164NoPlus = normalizeCameroonE164(targetPhone)
  const customerPhone9 = e164NoPlus.replace(/^237/, "").slice(-9)
  const e164WithPlus = customerPhone9 ? `+237 ${customerPhone9}` : targetPhone

  // Le compte récepteur officiel de la Maison
  const receiverWallet = `${cfg.merchantDisplayName}`

  const txSuffix = Math.random().toString(36).substring(2, 8).toUpperCase()
  const transactionId = `TX-${req.channel}-${Date.now().toString().slice(-5)}-${txSuffix}`
  const aggregatorRef = `ATELIER-${gateway.operatorCode}-${txSuffix}`

  const activeToken = cfg.campayToken.trim()
  const masked = activeToken ? maskToken(activeToken) : "EN_ATTENTE_CLE_API"
  const authHeaderValue = activeToken.includes("|")
    ? `Bearer ${activeToken}`
    : `Token ${activeToken}`

  // 1. Passerelle API distante (en pause tant que LIVE_AGGREGATOR_GATEWAY_ENABLED === false)
  if (LIVE_AGGREGATOR_GATEWAY_ENABLED && activeToken && cfg.customEndpointUrl?.trim() && (req.channel === "MOMO" || req.channel === "OM")) {
    const methodKey = req.channel === "MOMO" ? "mtn_momo" : "orange_money"
    const returnUrl =
      typeof window !== "undefined"
        ? `${window.location.origin}/panier`
        : ""
    const callbackUrl = cfg.callbackUrl || ""

    const apiPayload = {
      payment_method: methodKey,
      amount: amountXaf,
      currency: "XAF",
      customer_phone: customerPhone9,
      merchant_invoice_id: req.orderRef,
      merchant_callback_url: callbackUrl,
      merchant_return_url: returnUrl,
      source: "api",
    }
    const httpPayloadPreview = JSON.stringify(apiPayload, null, 2)
    const endpointToCall = cfg.customEndpointUrl.trim().replace(/\/+$/, "")

    try {
      const response = await fetch(endpointToCall, {
        method: "POST",
        headers: {
          Authorization: authHeaderValue,
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        body: JSON.stringify(apiPayload),
      })

      const data = (await response.json()) as {
        success?: boolean
        transaction_uuid?: string
        status?: string
        pay_url?: string
        redirect_url?: string
      }

      if (response.ok && (data.success || data.transaction_uuid)) {
        const ref = data.transaction_uuid || transactionId
        testTransactionStatusStore.set(ref, {
          status: "PENDING",
          operatorRef: ref,
        })

        return {
          success: true,
          transactionId: ref,
          aggregatorRef: ref,
          aggregatorName: `${gateway.aggregatorName} (${masked})`,
          operatorName: gateway.operatorName,
          channel: req.channel,
          senderPhone: e164WithPlus,
          receiverName: cfg.merchantDisplayName,
          receiverWallet,
          amountEur,
          amountXaf,
          currency: "XAF",
          status: "AWAITING_USSD_APPROVAL",
          ussdCode: gateway.ussdShortcode,
          customerInstruction: `Transaction enregistrée (Réf : ${ref}). Montant : ${amountXaf.toLocaleString("fr-FR")} XAF.`,
          apiDiagnosticMessage: `API 201 OK · Réf: ${ref} · Méthode: ${methodKey} · Montant: ${amountXaf} XAF.`,
          maskedTokenUsed: masked,
          httpPayloadPreview,
          timestamp: new Date().toISOString(),
          checkoutUrl: data.pay_url || data.redirect_url,
          rawGatewayMode: "LIVE_API",
        }
      }
    } catch (err: unknown) {
      console.warn("Payment API dispatch:", err)
    }
  }

  // 2. Mode Encaissement Direct (en attente de nos propres clés API officielles)
  if (req.channel === "MOMO" || req.channel === "OM") {
    const httpPayloadPreview = JSON.stringify(
      {
        channel: req.channel,
        amount_xaf: amountXaf,
        currency: "XAF",
        customer_phone: customerPhone9 || e164WithPlus,
        order_ref: req.orderRef,
        gateway_status: "PAUSED_AWAITING_OFFICIAL_API_KEYS",
      },
      null,
      2
    )
    testTransactionStatusStore.set(transactionId, {
      status: "PENDING",
      operatorRef: transactionId,
    })

    return {
      success: true,
      transactionId,
      aggregatorRef,
      aggregatorName: gateway.aggregatorName,
      operatorName: gateway.operatorName,
      channel: req.channel,
      senderPhone: e164WithPlus,
      receiverName: cfg.merchantDisplayName,
      receiverWallet,
      amountEur,
      amountXaf,
      currency: "XAF",
      status: "AWAITING_USSD_APPROVAL",
      ussdCode: gateway.ussdShortcode,
      customerInstruction: `Effectuez le transfert de ${amountXaf.toLocaleString("fr-FR")} XAF via ${gateway.ussdShortcode} puis saisissez votre référence SMS opérateur ci-dessous pour débloquer votre bordereau.`,
      apiDiagnosticMessage: `Passerelle API automatique en pause (en attente de nos clés API officielles).`,
      maskedTokenUsed: masked,
      httpPayloadPreview,
      timestamp: new Date().toISOString(),
      rawGatewayMode: "TEST_TOKEN_ACTIVE",
    }
  }

  // 3. Mode Cash ou Autres
  const httpPayloadPreview = JSON.stringify(
    {
      channel: req.channel,
      amount_xaf: amountXaf,
      client_name: req.clientName,
      client_phone: req.clientPhone,
      order_ref: req.orderRef,
      receiver: receiverWallet,
    },
    null,
    2
  )

  await new Promise((resolve) => setTimeout(resolve, 250))
  return {
    success: true,
    transactionId,
    aggregatorRef,
    aggregatorName: gateway.aggregatorName,
    operatorName: gateway.operatorName,
    channel: req.channel,
    senderPhone: e164WithPlus,
    receiverName: cfg.merchantDisplayName,
    receiverWallet,
    amountEur,
    amountXaf,
    currency: "XAF",
    status:
      req.channel === "CASH" ? "PENDING_ATELIER_CASH" : "CHECKOUT_READY",
    ussdCode: gateway.ussdShortcode,
    customerInstruction: `Dossier de commande prêt. Versement prévu de ${amountXaf.toLocaleString("fr-FR")} XAF à la caisse de l'Atelier.`,
    apiDiagnosticMessage: `Règlement comptoir atelier Yaoundé.`,
    maskedTokenUsed: masked,
    httpPayloadPreview,
    timestamp: new Date().toISOString(),
    rawGatewayMode: "TEST_TOKEN_ACTIVE",
  }
}

/**
 * Vérifie le statut de la transaction (API distante CamerPay ou Simulateur de Test)
 */
export async function checkRealCampayTransactionStatus(
  reference: string
): Promise<PaymentVerifyResponse> {
  // 1. Vérifie d'abord l'état dans le store local
  const localState = testTransactionStatusStore.get(reference)
  if (localState) {
    if (localState.status === "SUCCESSFUL") {
      return {
        transactionId: reference,
        status: "SUCCESSFUL",
        operatorTxCode: localState.operatorRef,
        message: `Paiement validé avec succès (Réf: ${localState.operatorRef}).`,
      }
    }
    if (localState.status === "FAILED") {
      return {
        transactionId: reference,
        status: "FAILED",
        message: "Paiement refusé ou annulé.",
      }
    }
  }

  // 2. Si passerelle distante réactivée avec nos propres clés API -> interrogation statut
  const cfg = getMerchantPaymentConfig()
  const activeToken = cfg.campayToken.trim()
  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(reference)

  if (LIVE_AGGREGATOR_GATEWAY_ENABLED && activeToken && cfg.customEndpointUrl?.trim() && isUuid) {
    const rawEndpoint = cfg.customEndpointUrl.trim()
    const base = rawEndpoint.replace(/\/api\/payment\/initiate\/?$/, "").replace(/\/+$/, "")
    const statusUrl = `${base}/api/payment/${reference}/status`

    try {
      const res = await fetch(statusUrl, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${activeToken}`,
          Accept: "application/json",
        },
      })

      if (res.ok) {
        const data = (await res.json()) as {
          success?: boolean
          status?: string
          paid_at?: string | null
          transaction_uuid?: string
        }
        const st = (data.status || "").toLowerCase()
        if (st === "completed" || st === "successful" || st === "paid" || data.paid_at) {
          testTransactionStatusStore.set(reference, {
            status: "SUCCESSFUL",
            operatorRef: reference,
          })
          return {
            transactionId: reference,
            status: "SUCCESSFUL",
            operatorTxCode: reference,
            message: `Paiement confirmé (Réf : ${reference}).`,
          }
        }
        if (st === "failed" || st === "cancelled" || st === "rejected") {
          return {
            transactionId: reference,
            status: "FAILED",
            message: "La transaction a été annulée ou rejetée.",
          }
        }
      }
    } catch {
      // ignore
    }
  }

  return {
    transactionId: reference,
    status: "PENDING",
    message:
      "En attente de votre référence de transaction SMS opérateur.",
  }
}
