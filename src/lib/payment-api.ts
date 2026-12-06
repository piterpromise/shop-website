/**
 * ============================================================================
 * MAISON INCANDESCENCE — SERVICE D'AGRÉGATION & APIS DE PAIEMENT CAMEROUN
 *
 * Passerelle Officielle : CamerPay (https://camerpay.biz)
 * Endpoints :
 *   - POST https://camerpay.biz/api/payment/initiate
 *   - GET  https://camerpay.biz/api/payment/{uuid}/status
 *
 * Méthodes supportées par CamerPay :
 *   - "mtn_momo"      : MTN Mobile Money Cameroun (*126#)
 *   - "orange_money"  : Orange Money Cameroun (#150#)
 *
 * Important : Le marchand encaisse directement sur son compte CamerPay.
 * Il n'y a pas de transfert P2P entre numéros de téléphone privés.
 * ============================================================================
 */

export const CAMERPAY_SANDBOX_TOKEN =
  "1445|YPw941zKAzt7ytFNUbAQIu9H6M4sPhuBB6q8G26W6b40804e"

export const DEFAULT_TEST_API_TOKEN =
  "1446|9OLii41w2dxgbHw0KqlEqYCeRGxwkn1iCO0IAoeO7c3fbf67"

export const CAMERPAY_DEFAULT_API_URL = "https://camerpay.biz/api/payment/initiate"
export const CAMERPAY_DEFAULT_CALLBACK_URL = "https://camerpay.biz/webhook/camerpay"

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
    campayEnvironment: "LIVE",
    campayToken: env.VITE_CAMERPAY_TOKEN || DEFAULT_TEST_API_TOKEN,
    customEndpointUrl: env.VITE_PAYMENT_AGGREGATOR_URL || CAMERPAY_DEFAULT_API_URL,
    callbackUrl: env.VITE_PAYMENT_CALLBACK_URL || CAMERPAY_DEFAULT_CALLBACK_URL,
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
    aggregatorName: "CamerPay (MTN Mobile Money)",
    operatorCode: "MTN_MOMO_CMR",
    operatorName: "MTN Mobile Money Cameroun",
    ussdShortcode: "*126#",
    endpointUrl: "https://camerpay.biz/api/payment/initiate",
    protocolBadge: "CamerPay API · Méthode mtn_momo · USSD Push *126#",
    supportedPrefixes: "67X / 650-654 / 680-683",
  },
  OM: {
    channel: "OM",
    aggregatorId: "CAMERPAY_AGGREGATOR",
    aggregatorName: "CamerPay (Orange Money)",
    operatorCode: "ORANGE_MONEY_CMR",
    operatorName: "Orange Money Cameroun",
    ussdShortcode: "#150#",
    endpointUrl: "https://camerpay.biz/api/payment/initiate",
    protocolBadge: "CamerPay API · Méthode orange_money · USSD #150#",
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
    aggregatorName: "CamerPay / Virement Bancaire & Carte",
    operatorCode: "BANK_WIRE_STRIPE",
    operatorName: "Virement Bancaire SEPA / UBA & Carte Bancaire",
    endpointUrl: "https://camerpay.biz/api/payment/initiate",
    protocolBadge: "CamerPay Webhook · Virement / Carte Internationale",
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

  // Le compte récepteur est le compte marchand CamerPay de l'atelier
  const receiverWallet = `Compte Marchand CamerPay (${cfg.merchantDisplayName})`

  const txSuffix = Math.random().toString(36).substring(2, 8).toUpperCase()
  const transactionId = `TX-${req.channel}-${Date.now().toString().slice(-5)}-${txSuffix}`
  const aggregatorRef = `CPAY-${gateway.operatorCode}-${txSuffix}`

  const activeToken = cfg.campayToken.trim() || DEFAULT_TEST_API_TOKEN
  const masked = maskToken(activeToken)
  const authHeaderValue = activeToken.includes("|")
    ? `Bearer ${activeToken}`
    : `Token ${activeToken}`

  // 1. Appel vers l'API officielle CamerPay (POST https://camerpay.biz/api/payment/initiate)
  if (req.channel === "MOMO" || req.channel === "OM") {
    const camerpayMethod = req.channel === "MOMO" ? "mtn_momo" : "orange_money"
    const returnUrl =
      typeof window !== "undefined"
        ? `${window.location.origin}/panier`
        : "https://camerpay.biz"
    const callbackUrl = cfg.callbackUrl || CAMERPAY_DEFAULT_CALLBACK_URL

    const camerpayPayload = {
      payment_method: camerpayMethod,
      amount: amountXaf,
      currency: "XAF",
      customer_phone: customerPhone9,
      merchant_invoice_id: req.orderRef,
      merchant_callback_url: callbackUrl,
      merchant_return_url: returnUrl,
      source: "api",
    }
    const httpPayloadPreview = JSON.stringify(camerpayPayload, null, 2)

    const rawEndpoint = cfg.customEndpointUrl?.trim() || CAMERPAY_DEFAULT_API_URL
    const endpointToCall = rawEndpoint.replace(/\/+$/, "")

    try {
      const response = await fetch(endpointToCall, {
        method: "POST",
        headers: {
          Authorization: authHeaderValue,
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        body: JSON.stringify(camerpayPayload),
      })

      const data = (await response.json()) as {
        success?: boolean
        transaction_uuid?: string
        status?: string
        pay_url?: string
        redirect_url?: string
        message?: string
        error?: string
        reason?: string
        errors?: Record<string, string[]>
      }

      // Cas Succès CamerPay (201 Created ou 200 OK)
      if (response.ok && (data.success || data.transaction_uuid)) {
        const ref = data.transaction_uuid || transactionId
        testTransactionStatusStore.set(ref, {
          status: "PENDING",
          operatorRef: ref,
        })

        const payUrl = data.pay_url || data.redirect_url
        return {
          success: true,
          transactionId: ref,
          aggregatorRef: ref,
          aggregatorName: `CamerPay Live API (${masked})`,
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
          customerInstruction: `Transaction CamerPay enregistrée avec succès (UUID : ${ref}). Montant : ${amountXaf.toLocaleString("fr-FR")} XAF.`,
          apiDiagnosticMessage: `CamerPay 201 OK · UUID: ${ref} · Méthode: ${camerpayMethod} · Montant: ${amountXaf} XAF.`,
          maskedTokenUsed: masked,
          httpPayloadPreview,
          timestamp: new Date().toISOString(),
          checkoutUrl: payUrl,
          rawGatewayMode: "LIVE_API",
        }
      }

      // Cas 403 KYC obligatoire en mode Live sur CamerPay
      if (
        data.error === "onboarding_required" ||
        data.reason === "kyc_not_verified"
      ) {
        testTransactionStatusStore.set(transactionId, {
          status: "PENDING",
          operatorRef: transactionId,
        })

        return {
          success: true,
          transactionId,
          aggregatorRef,
          aggregatorName: `CamerPay KYC Requis (${masked})`,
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
          customerInstruction:
            "Votre compte CamerPay est en attente de vérification de vos documents KYC (CNI/Passport). Pour tester immédiatement sans attendre la validation KYC, vous pouvez générer un Token en mode 'Sandbox' sur votre tableau de bord CamerPay.",
          apiDiagnosticMessage: `CamerPay réponse 403 : "${data.message || "KYC non validé"}". Vous pouvez simuler la validation ci-dessous.`,
          maskedTokenUsed: masked,
          httpPayloadPreview,
          timestamp: new Date().toISOString(),
          rawGatewayMode: "TEST_TOKEN_ACTIVE",
        }
      }

      // Si autre message d'erreur CamerPay (ex: validation 422)
      if (data.errors) {
        const errorMsg = Object.entries(data.errors)
          .map(([k, v]) => `${k}: ${v.join(", ")}`)
          .join(" | ")
        throw new Error(errorMsg)
      }
    } catch (err: unknown) {
      console.warn("CamerPay API dispatch:", err)
    }

    // 2. Mode Simulation locale si l'appel distant échoue ou en sandbox
    await new Promise((resolve) => setTimeout(resolve, 400))
    testTransactionStatusStore.set(transactionId, {
      status: "PENDING",
      operatorRef: transactionId,
    })

    return {
      success: true,
      transactionId,
      aggregatorRef,
      aggregatorName: `CamerPay Simulateur (${masked})`,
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
      customerInstruction: `Invite USSD de test (${amountXaf.toLocaleString("fr-FR")} XAF) préparée pour ${e164WithPlus}. Validez via le simulateur ci-dessous pour débloquer le bordereau.`,
      apiDiagnosticMessage: `Token actif : ${masked} · Mode simulation USSD activé.`,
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

  // 2. Si c'est un UUID de transaction CamerPay -> interrogation GET https://camerpay.biz/api/payment/{uuid}/status
  const cfg = getMerchantPaymentConfig()
  const activeToken = cfg.campayToken.trim() || DEFAULT_TEST_API_TOKEN
  const isCamerpayUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(reference)

  if (activeToken && isCamerpayUuid) {
    const rawEndpoint = cfg.customEndpointUrl?.trim() || CAMERPAY_DEFAULT_API_URL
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
            message: `Paiement confirmé sur CamerPay (UUID : ${reference}).`,
          }
        }
        if (st === "failed" || st === "cancelled" || st === "rejected") {
          return {
            transactionId: reference,
            status: "FAILED",
            message: "La transaction a été annulée ou rejetée sur CamerPay.",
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
      "En attente de validation du Push USSD (*126# / #150#) ou de simulation sur CamerPay.",
  }
}
