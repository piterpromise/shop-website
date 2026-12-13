import { type SharedCartItem, getProductCoutureSpecs } from "@/data/catalog"

export const MAISON_WHATSAPP_NUMBER = "237672415718"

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
 * Génère un message WhatsApp ultra-lisible pour la Maison & la couturière phare.
 * Utilise uniquement des symboles BMP universels (aucun emoji 4-octets qui se transforme en « ? »)
 * et le formatage natif WhatsApp (*gras*, _italique_, ```code```).
 */
export function buildMaisonWhatsAppOrderText(
  payload: WhatsAppOrderPayload,
  imageHint = "Photo(s) du modèle jointe(s) ci-dessous"
): string {
  const remainingXaf = Math.max(0, payload.totalAmountXaf - payload.paidAmountXaf)

  const lines: string[] = [
    `*✦ MAISON INCANDESCENCE — FICHE DE CONFECTION ✦*`,
    `────────────────────────`,
    `◆ *DOSSIER N° :* \`\`\`${payload.orderRef}\`\`\``,
    `▸ *PREUVE PAIEMENT :* \`\`\`${payload.operatorConfirmationCode}\`\`\``,
    ``,
    `*1. COORDONNÉES CLIENTE*`,
    `• *Nom complet :* *${payload.clientName}*`,
    `• *Téléphone / WhatsApp :* *${payload.clientPhone}*`,
    `• *E-mail :* ${payload.clientEmail || "Non renseigné"}`,
    `• *Date de livraison souhaitée :* *${payload.dueDateDisplay}*`,
    ``,
    `*2. MODÈLE(S) À CONFECTIONNER (${payload.items.length})*`,
  ]

  payload.items.forEach((item, idx) => {
    const specs = getProductCoutureSpecs(item.product)
    lines.push(
      ``,
      `▸ *Modèle #${idx + 1} : ${item.product.name}*`,
      `• *Référence Atelier :* \`\`\`${item.product.model}\`\`\``,
      `• *Catégorie :* ${item.product.category}`,
      `• *Quantité :* *×${item.qty}*`,
      `• *Nuance / Couleur :* *${item.colorName}*`,
      `• *Patronage / Taille :* *${item.size}*`,
      `• *Étoffe & Façonnage :* ${specs.fabric} _(${specs.craftHours})_`,
      `• *Prix unitaire :* *${item.product.price}*`,
      `• *Visuel :* _${imageHint}_`
    )
  })

  lines.push(
    ``,
    `*3. MESURES & EXIGENCES COUTURE*`,
    `• *Mensurations :* *${payload.measurements}*`,
    `• *Instructions pour la couturière :* *${payload.customNotes}*`,
    ``,
    `*4. RÈGLEMENT & TRAÇABILITÉ*`,
    `• *Échéancier :* *${payload.scheduleLabel}*`,
    `• *Moyen de paiement :* *${payload.methodLabel}*`,
    `• *Total commande :* *${payload.totalAmountXaf.toLocaleString("fr-FR")} XAF*`,
    `• *Montant réglé :* *${payload.paidAmountXaf.toLocaleString("fr-FR")} XAF*`,
    `• *Reste à régler :* *${remainingXaf.toLocaleString("fr-FR")} XAF*`,
    `• *Émetteur :* ${payload.senderPhone}`,
    `• *Récepteur :* ${payload.receiverWallet}`,
    `────────────────────────`,
    `_Fiche transmise depuis Maison Incandescence._`
  )

  return lines.join("\n")
}

export function buildMaisonWhatsAppOrderUrl(payload: WhatsAppOrderPayload): string {
  const text = buildMaisonWhatsAppOrderText(payload)
  return `https://wa.me/${MAISON_WHATSAPP_NUMBER}?text=${encodeURIComponent(text)}`
}

async function imageUrlToPngBlob(imageUrl: string): Promise<Blob | null> {
  try {
    const res = await fetch(imageUrl)
    if (!res.ok) return null
    const srcBlob = await res.blob()
    const bitmap = await createImageBitmap(srcBlob)
    const canvas = document.createElement("canvas")
    canvas.width = bitmap.width
    canvas.height = bitmap.height
    const ctx = canvas.getContext("2d")
    if (!ctx) return null
    ctx.drawImage(bitmap, 0, 0)
    bitmap.close()
    return await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), "image/png", 0.95)
    )
  } catch {
    return null
  }
}

export async function dispatchOrderToWhatsAppWithPhotos(
  payload: WhatsAppOrderPayload
): Promise<"shared-files" | "clipboard" | "text-only"> {
  const text = buildMaisonWhatsAppOrderText(payload)
  const firstItem = payload.items[0]

  // 1. Copie synchrone avec Promise<Blob> dans ClipboardItem (préserve le geste utilisateur sur Chrome/Edge)
  let copiedToClipboard = false
  if (
    firstItem &&
    typeof navigator !== "undefined" &&
    navigator.clipboard &&
    typeof ClipboardItem !== "undefined"
  ) {
    try {
      const pngPromise = imageUrlToPngBlob(firstItem.product.image).then((b) => {
        if (!b) throw new Error("image-load-failed")
        return b
      })
      await navigator.clipboard.write([new ClipboardItem({ "image/png": pngPromise })])
      copiedToClipboard = true
    } catch {
      copiedToClipboard = false
    }
  }

  // 2. Web Share API avec fichiers réels sur mobile (iOS/Android) uniquement si écran tactile
  const isTouchMobile =
    typeof window !== "undefined" && window.matchMedia?.("(pointer: coarse)").matches
  if (
    isTouchMobile &&
    typeof navigator !== "undefined" &&
    typeof navigator.share === "function" &&
    typeof navigator.canShare === "function"
  ) {
    const files: File[] = []
    for (let i = 0; i < payload.items.length; i++) {
      const item = payload.items[i]
      const blob = await imageUrlToPngBlob(item.product.image)
      if (blob) {
        const safeName = `${item.product.model || `modele_${i + 1}`}`.replace(/[^a-zA-Z0-9_-]/g, "_")
        files.push(new File([blob], `${safeName}.png`, { type: "image/png" }))
      }
    }
    if (files.length > 0 && navigator.canShare({ files })) {
      try {
        await navigator.share({
          title: `Fiche Confection ${payload.orderRef}`,
          text,
          files,
        })
        return "shared-files"
      } catch {
        /* fallback wa.me */
      }
    }
  }

  const url = `https://wa.me/${MAISON_WHATSAPP_NUMBER}?text=${encodeURIComponent(text)}`
  window.open(url, "_blank", "noopener,noreferrer")
  return copiedToClipboard ? "clipboard" : "text-only"
}

export async function downloadOrderModelImages(items: SharedCartItem[]) {
  for (let i = 0; i < items.length; i++) {
    const item = items[i]
    const blob = await imageUrlToPngBlob(item.product.image)
    if (!blob) continue
    const blobUrl = URL.createObjectURL(blob)
    const a = document.createElement("a")
    const safeName = `${item.product.model || `modele_${i + 1}`}`.replace(/[^a-zA-Z0-9_-]/g, "_")
    a.href = blobUrl
    a.download = `${safeName}.png`
    document.body.appendChild(a)
    a.click()
    a.remove()
    URL.revokeObjectURL(blobUrl)
  }
}

export async function sendOrderEmailWithImages(
  payload: WhatsAppOrderPayload
): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await fetch("/api/site/send-order-email", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...payload,
        items: payload.items.map((item) => {
          const specs = getProductCoutureSpecs(item.product)
          return {
            name: item.product.name,
            model: item.product.model,
            category: item.product.category,
            colorName: item.colorName,
            size: item.size,
            qty: item.qty,
            price: item.product.price,
            fabric: specs.fabric,
            craftHours: specs.craftHours,
            image: item.product.image,
          }
        }),
      }),
    })
    const json = (await res.json()) as { ok?: boolean; error?: string }
    return { ok: Boolean(json.ok), error: json.error }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Erreur réseau" }
  }
}
