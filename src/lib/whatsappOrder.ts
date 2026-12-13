import { type SharedCartItem, getProductCoutureSpecs } from "@/data/catalog"

export const MAISON_WHATSAPP_NUMBER = "236640927576"

export interface WhatsAppOrderPayload {
  orderRef: string
  clientName: string
  clientEmail: string
  clientPhone: string
  dueDateDisplay: string
  scheduleLabel: string
  methodLabel: string
  totalAmountXaf: number
  paidAmountXaf: number
  senderPhone: string
  receiverWallet: string
  operatorConfirmationCode: string
  measurements: string
  customNotes: string
  items: SharedCartItem[]
}

/**
 * Génère un message WhatsApp ultra-lisible pour la Maison & la couturière phare,
 * utilisant le formatage natif WhatsApp (*gras*, _italique_, ```code```)
 * sur tous les mots-clés et informations critiques de confection.
 */
export function buildMaisonWhatsAppOrderText(payload: WhatsAppOrderPayload): string {
  const origin =
    typeof window !== "undefined" ? window.location.origin : ""
  const remainingXaf = Math.max(0, payload.totalAmountXaf - payload.paidAmountXaf)

  const lines: string[] = [
    `✨ *MAISON INCANDESCENCE — FICHE DE CONFECTION* ✨`,
    `━━━━━━━━━━━━━━━━━━━━━━`,
    `📌 *DOSSIER N° :* \`\`\`${payload.orderRef}\`\`\``,
    `✅ *PREUVE PAIEMENT :* \`\`\`${payload.operatorConfirmationCode}\`\`\``,
    ``,
    `👤 *1. COORDONNÉES CLIENTE*`,
    `• *Nom complet :* *${payload.clientName}*`,
    `• *Téléphone / WhatsApp :* *${payload.clientPhone}*`,
    `• *E-mail :* ${payload.clientEmail || "Non renseigné"}`,
    `• *Date de livraison souhaitée :* *${payload.dueDateDisplay}*`,
    ``,
    `👗 *2. MODÈLE(S) À CONFECTIONNER (${payload.items.length})*`,
  ]

  payload.items.forEach((item, idx) => {
    const specs = getProductCoutureSpecs(item.product)
    const imgUrl = origin ? `${origin}${item.product.image}` : item.product.image
    lines.push(
      ``,
      `*Modèle #${idx + 1} : ${item.product.name}*`,
      `• *Référence Atelier :* \`\`\`${item.product.model}\`\`\``,
      `• *Catégorie :* ${item.product.category}`,
      `• *Quantité :* *×${item.qty}*`,
      `• *Nuance / Couleur :* *${item.colorName}*`,
      `• *Patronage / Taille :* *${item.size}*`,
      `• *Étoffe & Façonnage :* ${specs.fabric} _(${specs.craftHours})_`,
      `• *Prix unitaire :* *${item.product.price}*`,
      `• *Photo du modèle :* ${imgUrl}`
    )
  })

  lines.push(
    ``,
    `📏 *3. MESURES & EXIGENCES COUTURE*`,
    `• *Mensurations :* *${payload.measurements}*`,
    `• *Instructions pour la couturière :* *${payload.customNotes}*`,
    ``,
    `💳 *4. RÈGLEMENT & TRAÇABILITÉ*`,
    `• *Échéancier :* *${payload.scheduleLabel}*`,
    `• *Moyen de paiement :* *${payload.methodLabel}*`,
    `• *Total commande :* *${payload.totalAmountXaf.toLocaleString("fr-FR")} XAF*`,
    `• *Montant réglé :* *${payload.paidAmountXaf.toLocaleString("fr-FR")} XAF*`,
    `• *Reste à régler :* *${remainingXaf.toLocaleString("fr-FR")} XAF*`,
    `• *Émetteur :* ${payload.senderPhone}`,
    `• *Récepteur :* ${payload.receiverWallet}`,
    `━━━━━━━━━━━━━━━━━━━━━━`,
    `_Message généré automatiquement depuis le Bordereau Officiel Maison Incandescence._`
  )

  return lines.join("\n")
}

export function buildMaisonWhatsAppOrderUrl(payload: WhatsAppOrderPayload): string {
  const text = buildMaisonWhatsAppOrderText(payload)
  return `https://wa.me/${MAISON_WHATSAPP_NUMBER}?text=${encodeURIComponent(text)}`
}
