import { getAuthUser } from "@/lib/authSession"

export interface ColorOption {
  name: string
  hex: string
}

export type DressCategoryKey = string

export interface DressCategoryTab {
  key: DressCategoryKey
  label: string
  subtitle: string
  accent: string
  count: number
  image?: string
  kicker?: string
  btnText?: string
}

export const DRESS_CATEGORIES: DressCategoryTab[] = [
  {
    key: "wedding",
    label: "Mariage & Nuptial",
    subtitle: "Robes de mariée d'exception, voiles cathédrale, traînes amovibles & parures",
    accent: "#74634f",
    count: 8,
    image: "/couture/wedding8.webp",
    kicker: "Haute Couture Nuptiale",
    btnText: "Explorer les Robes de Mariée",
  },
  {
    key: "party",
    label: "Gala & Prestige",
    subtitle: "Silhouettes de gala, fourreaux perlés, drapés de soie & corseterie d'art",
    accent: "#3f2028",
    count: 8,
    image: "/couture/party-dress18.webp",
    kicker: "Soirée & Red Carpet",
    btnText: "Découvrir la Ligne Gala",
  },
  {
    key: "bespoke",
    label: "Souveraineté & Tradition",
    subtitle: "Pagnes culturels, broderies royales au fil d'or & créations patrimoniales",
    accent: "#29251c",
    count: 8,
    image: "/couture/other-robes3.webp",
    kicker: "Créations Royales & Culturelles",
    btnText: "Voir les Pièces Royales",
  },
  {
    key: "cocktail",
    label: "Cortège & Cérémonie",
    subtitle: "Tenues de cocktail, demoiselles d'honneur, réceptions & ensembles fluides",
    accent: "#575046",
    count: 8,
    image: "/couture/party-dress19.webp",
    kicker: "Cocktail & Réceptions",
    btnText: "Explorer le Cortège",
  },
]


export interface Product {

  id: number
  name: string
  price: string
  category: string
  categoryKey: DressCategoryKey
  color: string
  image: string
  badge?: string
  description: string
  longDescription: string
  model: string
  sizes: string[]
  colors: ColorOption[]
  rating: number
  reviewsCount: number
  coutureSpecs?: Partial<CoutureSpecs>
}



export const products: Product[] = [

  // CATÉGORIE 1 : ROBES DE MARIÉE (wedding7 .. wedding10)
  {
    id: 1,
    name: 'Robe de Mariée "Céleste"',
    price: "Sur-Mesure · 585 000 XAF",
    category: "Robes de Mariée",
    categoryKey: "wedding",
    color: "bg-gradient-product-1",
    image: "/couture/wedding7.webp",
    badge: "Nouvelle Collection",
    description: "Bustier cœur en dentelle fine rebrodée à la main et jupe vaporeuse à traîne cathédrale.",
    longDescription: "Façonnée dans notre atelier pour sublimer le port de tête et la taille, la robe Céleste associe un corset baleiné invisible à des appliqués floraux cousus point par point sur un tulle illusion d'une légèreté absolue.",
    model: "MARIÉE-CEL-01",
    sizes: ["Sur-Mesure", "34 / 36", "38 / 40", "42 / 44", "46+"],
    colors: [
      { name: "Blanc Ivoire", hex: "#fdfbf7" },
      { name: "Champagne Rosé", hex: "#f3e5dc" },
      { name: "Perle Nacrée", hex: "#e5e7eb" },
    ],
    rating: 5.0,
    reviewsCount: 94,
  },
  {
    id: 2,
    name: 'Robe Sirène "Aurore Boréale"',
    price: "Sur-Mesure · 625 000 XAF",
    category: "Robes de Mariée",
    categoryKey: "wedding",
    color: "bg-gradient-product-2",
    image: "/couture/wedding8.webp",
    badge: "Coup de Cœur",
    description: "Coupe sirène sculptante en crêpe de soie lourd et dos nu plongeant orné de perles fines.",
    longDescription: "Pensée pour épouser les courbes avec une fluidité couture, Aurore Boréale révèle un travail d'incrustation de guipure sur les hanches et une godille en dentelle qui s'ouvre à chaque pas.",
    model: "MARIÉE-AUR-02",
    sizes: ["Sur-Mesure", "34 / 36", "38 / 40", "42 / 44"],
    colors: [
      { name: "Ivoire Pur", hex: "#fcfaf2" },
      { name: "Crème de Soie", hex: "#f5efe6" },
    ],
    rating: 4.9,
    reviewsCount: 118,
  },
  {
    id: 3,
    name: 'Robe Princesse "Éternité"',
    price: "Sur-Mesure · 735 000 XAF",
    category: "Robes de Mariée",
    categoryKey: "wedding",
    color: "bg-gradient-product-3",
    image: "/couture/wedding9.webp",
    badge: "Haute Couture",
    description: "Volume royal en satin duchesse et superposition d'organza brodé de cristaux scintillants.",
    longDescription: "Une pièce magistrale dotée d'un jupon structuré à plis creux et d'un corsage drapé main. Chaque motif de broderie est placé sur mannequin pour allonger harmonieusement la silhouette.",
    model: "MARIÉE-ETE-03",
    sizes: ["Sur-Mesure", "34 / 36", "38 / 40", "42 / 44", "46+"],
    colors: [
      { name: "Blanc Optique", hex: "#ffffff" },
      { name: "Ivoire Doré", hex: "#f7f1e3" },
    ],
    rating: 5.0,
    reviewsCount: 86,
  },
  {
    id: 4,
    name: 'Robe Bohème "Souveraine"',
    price: "Sur-Mesure · 520 000 XAF",
    category: "Robes de Mariée",
    categoryKey: "wedding",
    color: "bg-gradient-product-4",
    image: "/couture/wedding10.webp",
    description: "Manches vaporeuses en mousseline de soie et taille empire soulignée d'un galon ajouré.",
    longDescription: "Alliance de romantisme et de confort absolu, cette création légère accompagne chaque mouvement avec grâce du cortège jusqu'à la première danse.",
    model: "MARIÉE-SOU-04",
    sizes: ["Sur-Mesure", "34 / 36", "38 / 40", "42 / 44"],
    colors: [
      { name: "Ivoire Naturel", hex: "#faf6f0" },
      { name: "Nude Poudré", hex: "#ead7c8" },
    ],
    rating: 4.9,
    reviewsCount: 72,
  },

  // CATÉGORIE 2 : SOIRÉE & GALA (party-dress5 .. party-dress8)
  {
    id: 5,
    name: 'Robe de Gala "Obsidienne Royale"',
    price: "Sur-Mesure · 355 000 XAF",
    category: "Soirée & Gala",
    categoryKey: "party",
    color: "bg-gradient-product-1",
    image: "/couture/party-dress5.webp",
    badge: "Best Seller",
    description: "Fourreau long à fente haute, drapé asymétrique à la taille et épaule structurée couture.",
    longDescription: "Réalisée dans un satin envers crêpe au tombé liquide, cette robe de gala sculpte la silhouette tout en offrant une liberté de mouvement remarquable.",
    model: "GALA-OBS-05",
    sizes: ["Sur-Mesure", "34 / 36", "38 / 40", "42 / 44", "46+"],
    colors: [
      { name: "Noir Obsidienne", hex: "#111827" },
      { name: "Bordeaux Velours", hex: "#7f1d1d" },
      { name: "Émeraude Nuit", hex: "#064e3b" },
    ],
    rating: 4.9,
    reviewsCount: 142,
  },
  {
    id: 6,
    name: 'Robe Fourreau "Éclat Stellaire"',
    price: "Sur-Mesure · 405 000 XAF",
    category: "Soirée & Gala",
    categoryKey: "party",
    color: "bg-gradient-product-2",
    image: "/couture/party-dress6.webp",
    badge: "Édition Gala",
    description: "Broderie intégrale de sequins et perles tubulaires captant la lumière à chaque pas.",
    longDescription: "Entièrement doublée de pongé de soie extensible pour une douceur incomparable sur la peau, Éclat Stellaire est la pièce maîtresse des grandes réceptions.",
    model: "GALA-ECL-06",
    sizes: ["Sur-Mesure", "34 / 36", "38 / 40", "42 / 44"],
    colors: [
      { name: "Or Champagne", hex: "#d4af37" },
      { name: "Argent Lunaire", hex: "#cbd5e1" },
      { name: "Bronze Impérial", hex: "#92400e" },
    ],
    rating: 5.0,
    reviewsCount: 109,
  },
  {
    id: 7,
    name: 'Robe Bustier "Vénus Drapée"',
    price: "Sur-Mesure · 320 000 XAF",
    category: "Soirée & Gala",
    categoryKey: "party",
    color: "bg-gradient-product-3",
    image: "/couture/party-dress7.webp",
    description: "Bustier plissé main à maintien interne et jupe longue fluide coupée dans le biais.",
    longDescription: "Le travail de coupe en biais permet à l'étoffe d'onduler naturellement autour des jambes sans jamais marquer, mettant en valeur le décolleté et les épaules.",
    model: "GALA-VEN-07",
    sizes: ["Sur-Mesure", "34 / 36", "38 / 40", "42 / 44", "46+"],
    colors: [
      { name: "Rubis Intense", hex: "#be123c" },
      { name: "Bleu Minuit", hex: "#1e3a8a" },
      { name: "Noir Couture", hex: "#18181b" },
    ],
    rating: 4.8,
    reviewsCount: 88,
  },
  {
    id: 8,
    name: 'Robe Longue "Saphir d\'Orient"',
    price: "Sur-Mesure · 380 000 XAF",
    category: "Soirée & Gala",
    categoryKey: "party",
    color: "bg-gradient-product-4",
    image: "/couture/party-dress8.webp",
    badge: "Exclusivité",
    description: "Corsage travaillé en dentelle perlée et traîne fluide en mousseline de soie plissée soleil.",
    longDescription: "Une création sophistiquée alliant maintien parfait du buste et ampleur aérienne, idéale pour les galas, fiançailles et cérémonies prestigieuses.",
    model: "GALA-SAP-08",
    sizes: ["Sur-Mesure", "34 / 36", "38 / 40", "42 / 44"],
    colors: [
      { name: "Bleu Saphir", hex: "#1d4ed8" },
      { name: "Prune Impériale", hex: "#581c87" },
    ],
    rating: 4.9,
    reviewsCount: 131,
  },

  // CATÉGORIE 3 : COCKTAIL & CÉRÉMONIE (party-dress9 .. party-dress12)
  {
    id: 9,
    name: 'Robe Cocktail "Orchidée Impériale"',
    price: "Sur-Mesure · 250 000 XAF",
    category: "Cocktail & Cérémonie",
    categoryKey: "cocktail",
    color: "bg-gradient-product-1",
    image: "/couture/party-dress9.webp",
    badge: "Tendance",
    description: "Encolure asymétrique sculpturale et coupe cintrée soulignant la finesse de la taille.",
    longDescription: "Taillée dans un crêpe couture à haute tenue, Orchidée Impériale offre une allure contemporaine et raffinée pour vos cocktails, réceptions et mariages civils.",
    model: "COCK-ORC-09",
    sizes: ["Sur-Mesure", "34 / 36", "38 / 40", "42 / 44"],
    colors: [
      { name: "Rose Poudré", hex: "#f4bbc9" },
      { name: "Corail Soie", hex: "#fb7185" },
      { name: "Ivoire", hex: "#fafaf9" },
    ],
    rating: 4.9,
    reviewsCount: 79,
  },
  {
    id: 10,
    name: 'Robe Midi "Rosée d\'Or"',
    price: "Sur-Mesure · 270 000 XAF",
    category: "Cocktail & Cérémonie",
    categoryKey: "cocktail",
    color: "bg-gradient-product-2",
    image: "/couture/party-dress10.webp",
    badge: "Nouveau",
    description: "Jupe midi évasée en Mikado de soie et décolleté carré flatteur aux finitions gansées.",
    longDescription: "Le Mikado de soie confère à cette robe une tenue architecturale lumineuse tout en restant légère et agréable à porter tout au long de la journée et de la soirée.",
    model: "COCK-ROS-10",
    sizes: ["Sur-Mesure", "34 / 36", "38 / 40", "42 / 44", "46+"],
    colors: [
      { name: "Doré Satin", hex: "#eab308" },
      { name: "Sauge Pastel", hex: "#a7f3d0" },
    ],
    rating: 4.8,
    reviewsCount: 64,
  },
  {
    id: 11,
    name: 'Robe "Camélia" Corset & Organza',
    price: "Sur-Mesure · 280 000 XAF",
    category: "Cocktail & Cérémonie",
    categoryKey: "cocktail",
    color: "bg-gradient-product-3",
    image: "/couture/party-dress11.webp",
    description: "Bustier à baleines apparentes recouvertes de soie et volants superposés en organza aérien.",
    longDescription: "Un jeu de transparences subtiles et de volumes vaporeux entièrement montés à la main dans notre atelier pour une silhouette pleine de caractère.",
    model: "COCK-CAM-11",
    sizes: ["Sur-Mesure", "34 / 36", "38 / 40", "42 / 44"],
    colors: [
      { name: "Lilas Couture", hex: "#c084fc" },
      { name: "Noir Velouté", hex: "#1f2937" },
    ],
    rating: 4.9,
    reviewsCount: 92,
  },
  {
    id: 12,
    name: 'Robe "Velours d\'Ambre" Cérémonie',
    price: "Sur-Mesure · 260 000 XAF",
    category: "Cocktail & Cérémonie",
    categoryKey: "cocktail",
    color: "bg-gradient-product-4",
    image: "/couture/party-dress12.webp",
    badge: "Série Limitée",
    description: "Drapé croisé au buste, manches délicates et tombé fluide qui flatte toutes les morphologies.",
    longDescription: "Conçue pour les invitées d'honneur et les demoiselles d'honneur exigeantes, cette pièce est personnalisable en longueur comme en nuance de tissu.",
    model: "COCK-VEL-12",
    sizes: ["Sur-Mesure", "34 / 36", "38 / 40", "42 / 44", "46+"],
    colors: [
      { name: "Ambre Doré", hex: "#d97706" },
      { name: "Terracotta Soie", hex: "#c2410c" },
    ],
    rating: 5.0,
    reviewsCount: 105,
  },

  // CATÉGORIE 4 : CRÉATIONS SUR-MESURE (other-robes4 .. other-robes7)
  {
    id: 13,
    name: 'Création Signature "Reine de Saba"',
    price: "Sur-Mesure · 445 000 XAF",
    category: "Créations Sur-Mesure",
    categoryKey: "bespoke",
    color: "bg-gradient-product-1",
    image: "/couture/other-robes4.webp",
    badge: "Pièce Unique",
    description: "Broderies dorées fil à fil, coupe majestueuse et finitions haute couture réalisées sur patron individuel.",
    longDescription: "Chaque exemplaire est dessiné avec vous lors du premier rendez-vous et ajusté au millimètre lors de trois séances d'essayage privées.",
    model: "SURM-SAB-13",
    sizes: ["100% Sur-Mesure", "Essayage Atelier"],
    colors: [
      { name: "Or & Ivoire", hex: "#d4af37" },
      { name: "Émeraude & Or", hex: "#047857" },
      { name: "Rubis & Or", hex: "#9f1239" },
    ],
    rating: 5.0,
    reviewsCount: 154,
  },
  {
    id: 14,
    name: 'Robe Couture "Drapé Byzantin"',
    price: "Sur-Mesure · 340 000 XAF",
    category: "Créations Sur-Mesure",
    categoryKey: "bespoke",
    color: "bg-gradient-product-2",
    image: "/couture/other-robes5.webp",
    badge: "Atelier",
    description: "Jeu de plissés sculptés sur buste, ceinture ornementale et tombé d'une élégance intemporelle.",
    longDescription: "Inspirée des drapés antiques revisités par la couture moderne, cette robe met en valeur le port de tête et affine la silhouette avec naturel.",
    model: "SURM-BYZ-14",
    sizes: ["100% Sur-Mesure", "34 / 36", "38 / 40", "42 / 44"],
    colors: [
      { name: "Sable Doré", hex: "#d6d3d1" },
      { name: "Bleu Roi", hex: "#1d4ed8" },
    ],
    rating: 4.9,
    reviewsCount: 83,
  },
  {
    id: 15,
    name: 'Robe d\'Exception "Fleur de Lys"',
    price: "Sur-Mesure · 385 000 XAF",
    category: "Créations Sur-Mesure",
    categoryKey: "bespoke",
    color: "bg-gradient-product-3",
    image: "/couture/other-robes6.webp",
    description: "Manches travaillées en dentelle fine, encolure bijou et jupe ample à godets fluides.",
    longDescription: "Un modèle d'exception pensé pour les grandes occasions familiales et cérémonies, alliant pudeur élégante, raffinement des matières et confort absolu.",
    model: "SURM-LYS-15",
    sizes: ["100% Sur-Mesure", "34 / 36", "38 / 40", "42 / 44", "46+"],
    colors: [
      { name: "Perle d'Orient", hex: "#e2e8f0" },
      { name: "Vieux Rose", hex: "#fda4af" },
    ],
    rating: 4.9,
    reviewsCount: 97,
  },
  {
    id: 16,
    name: 'Silhouette "Mille et Une Nuits"',
    price: "Sur-Mesure · 485 000 XAF",
    category: "Créations Sur-Mesure",
    categoryKey: "bespoke",
    color: "bg-gradient-product-4",
    image: "/couture/other-robes7.webp",
    badge: "Prestige",
    description: "Parure de perles cousues main, cape vaporeuse amovible et traîne brodée sur-mesure.",
    longDescription: "Véritable chef-d'œuvre de notre atelier de couture, cette création offre deux allures en une grâce à sa traîne et son voile d'épaules amovibles.",
    model: "SURM-MIL-16",
    sizes: ["100% Sur-Mesure", "Essayage Privé"],
    colors: [
      { name: "Nuit Étoilée", hex: "#1e293b" },
      { name: "Champagne Impérial", hex: "#f59e0b" },
    ],
    rating: 5.0,
    reviewsCount: 128,
  },

  // CATÉGORIE 5 : VOILES & TRAÎNES (wedding11 .. wedding14)
  {
    id: 17,
    name: 'Voile Cathédrale "Dentelle d\'Alençon"',
    price: "Sur-Mesure · 210 000 XAF",
    category: "Voiles & Traînes · Mariage",
    categoryKey: "wedding",
    color: "bg-gradient-product-1",
    image: "/couture/wedding11.webp",
    badge: "Fait Main",
    description: "Tulle de soie aérien bordé d'une guipure florale incrustée point par point à l'atelier.",
    longDescription: "Un voile de 3,20 mètres d'une transparence cristalline, dont chaque fleur de dentelle est découpée et appliquée à la main sans couture visible.",
    model: "VOIL-ALE-17",
    sizes: ["3m20 Cathédrale", "2m40 Chapelle", "Sur-Mesure"],
    colors: [
      { name: "Ivoire Pur", hex: "#fcfaf2" },
      { name: "Linen Mist", hex: "#d8c8b8" },
    ],
    rating: 5.0,
    reviewsCount: 64,
  },
  {
    id: 18,
    name: 'Traîne Amovible "Duchesse Royale"',
    price: "Sur-Mesure · 295 000 XAF",
    category: "Voiles & Traînes · Mariage",
    categoryKey: "wedding",
    color: "bg-gradient-product-2",
    image: "/couture/wedding12.webp",
    badge: "2-en-1 Couture",
    description: "Sur-jupe à plis creux en satin duchesse se fixant invisiblement à la taille pour la cérémonie.",
    longDescription: "Offrez-vous l'amplitude spectaculaire d'une traîne royale lors de votre entrée, puis détachez-la en un geste pour révéler votre robe fourreau en soirée.",
    model: "VOIL-DUC-18",
    sizes: ["Sur-Mesure", "34 / 36", "38 / 40", "42 / 44"],
    colors: [
      { name: "Ivoire Satin", hex: "#fdfbf7" },
      { name: "Champagne Doux", hex: "#e8dfd5" },
    ],
    rating: 4.9,
    reviewsCount: 58,
  },
  {
    id: 19,
    name: 'Cape Nuptiale "Brume d\'Organza"',
    price: "Sur-Mesure · 255 000 XAF",
    category: "Voiles & Traînes · Mariage",
    categoryKey: "wedding",
    color: "bg-gradient-product-3",
    image: "/couture/wedding13.webp",
    description: "Cape d'épaules fluide en organza de soie rebrodé de perles nacrées sur l'encolure.",
    longDescription: "Alternative contemporaine au voile traditionnel, cette cape vaporeuse enlace les épaules avec délicatesse et ondule au moindre souffle.",
    model: "VOIL-CAP-19",
    sizes: ["Sur-Mesure", "Longueur Sol", "Longueur Traîne"],
    colors: [
      { name: "Perle d'Ivoire", hex: "#f8f5f0" },
      { name: "Taupe Rosé", hex: "#d8c8b8" },
    ],
    rating: 5.0,
    reviewsCount: 49,
  },
  {
    id: 20,
    name: 'Voile Perlé "Pluie d\'Étoiles"',
    price: "Sur-Mesure · 235 000 XAF",
    category: "Voiles & Traînes · Mariage",
    categoryKey: "wedding",
    color: "bg-gradient-product-4",
    image: "/couture/wedding14.webp",
    badge: "Atelier",
    description: "Semis de perles d'eau douce et cristaux sertis à la main sur tulle illusion ultra-souple.",
    longDescription: "Chaque perle est fixée individuellement pour capter la lumière naturelle et entourer le visage d'un halo doux et précieux.",
    model: "VOIL-ETO-20",
    sizes: ["Sur-Mesure", "Chapelle", "Cathédrale"],
    colors: [
      { name: "Ivoire Lumière", hex: "#ffffff" },
      { name: "Sable Nacré", hex: "#e6dcd2" },
    ],
    rating: 4.9,
    reviewsCount: 73,
  },

  // CATÉGORIE 6 : HENNÉ & ORIENT (other-robes17 .. other-robes20)
  {
    id: 21,
    name: 'Création Henné "Sultane d\'Or"',
    price: "Sur-Mesure · 510 000 XAF",
    category: "Parures & Broderies · Tradition",
    categoryKey: "bespoke",
    color: "bg-gradient-product-1",
    image: "/couture/other-robes17.webp",
    badge: "Orfèvrerie Textile",
    description: "Velours profond rebrodé au fil d'or véritable, ceinture sculptée et manches drapées.",
    longDescription: "Une pièce d'apparat conjuguant le savoir-faire ancestral de la broderie au fil d'or et le cintrage haute couture de notre atelier.",
    model: "HENN-SUL-21",
    sizes: ["100% Sur-Mesure", "34 / 36", "38 / 40", "42 / 44"],
    colors: [
      { name: "Mulberry Wine", hex: "#3f2028" },
      { name: "Olive Oscuro", hex: "#29251c" },
    ],
    rating: 5.0,
    reviewsCount: 112,
  },
  {
    id: 22,
    name: 'Robe d\'Apparat "Palais d\'Ambre"',
    price: "Sur-Mesure · 470 000 XAF",
    category: "Parures & Broderies · Tradition",
    categoryKey: "bespoke",
    color: "bg-gradient-product-2",
    image: "/couture/other-robes18.webp",
    badge: "Pièce Maîtresse",
    description: "Brocart de soie tressé, cape impériale amovible et incrustations de cristaux ambrés.",
    longDescription: "Dessinée pour illuminer votre cérémonie de henné ou de fiançailles, cette silhouette offre une allure royale tout en préservant une aisance parfaite.",
    model: "HENN-PAL-22",
    sizes: ["100% Sur-Mesure", "Essayage Privé"],
    colors: [
      { name: "Moss Taupe & Or", hex: "#74634f" },
      { name: "Linen Mist", hex: "#d8c8b8" },
    ],
    rating: 4.9,
    reviewsCount: 95,
  },
  {
    id: 23,
    name: 'Silhouette "Jardin de Grenade"',
    price: "Sur-Mesure · 455 000 XAF",
    category: "Parures & Broderies · Tradition",
    categoryKey: "bespoke",
    color: "bg-gradient-product-3",
    image: "/couture/other-robes19.webp",
    description: "Corsage ajusté à arabesques perlées et jupe à godets fluides en satin duchesse.",
    longDescription: "Les motifs floraux orientaux sont tracés sur-mesure selon votre morphologie puis brodés au crochet de Lunéville.",
    model: "HENN-GRE-23",
    sizes: ["100% Sur-Mesure", "34 / 36", "38 / 40", "42 / 44"],
    colors: [
      { name: "Velvet Plum", hex: "#2a171d" },
      { name: "Or Antique", hex: "#b89b72" },
    ],
    rating: 5.0,
    reviewsCount: 88,
  },
  {
    id: 24,
    name: 'Parure Royale "Zéphyr d\'Orient"',
    price: "Sur-Mesure · 530 000 XAF",
    category: "Parures & Broderies · Tradition",
    categoryKey: "bespoke",
    color: "bg-gradient-product-4",
    image: "/couture/other-robes20.webp",
    badge: "Haute Broderie",
    description: "Ensemble deux pièces sur-mesure en soie sauvage et tulle brodé de perles fines.",
    longDescription: "Une création lumineuse aux finitions gansées main, accompagnée de son voile d'épaules assorti pour une entrée inoubliable.",
    model: "HENN-ZEP-24",
    sizes: ["100% Sur-Mesure", "Essayage Atelier"],
    colors: [
      { name: "Olive Smoke", hex: "#3f3d30" },
      { name: "Champagne Doré", hex: "#d8c8b8" },
    ],
    rating: 5.0,
    reviewsCount: 104,
  },

  // CATÉGORIE 7 : CORTÈGE & DEMOISELLES (party-dress13 .. party-dress16)
  {
    id: 25,
    name: 'Robe Demoiselle "Harmonie de Soie"',
    price: "Sur-Mesure · 225 000 XAF",
    category: "Cortège & Demoiselles · Cérémonie",
    categoryKey: "cocktail",
    color: "bg-gradient-product-1",
    image: "/couture/party-dress13.webp",
    badge: "Nuancier Cortège",
    description: "Drapé fluide en crêpe Georgette avec encolure personnalisable selon chaque morphologie.",
    longDescription: "Coupées dans le même bain de teinture pour une unité chromatique absolue, tout en permettant à chaque demoiselle d'honneur de choisir son décolleté.",
    model: "CORT-HAR-25",
    sizes: ["Sur-Mesure", "34 / 36", "38 / 40", "42 / 44", "46+"],
    colors: [
      { name: "Linen Mist", hex: "#d8c8b8" },
      { name: "Moss Taupe", hex: "#74634f" },
      { name: "Mulberry Wine", hex: "#3f2028" },
    ],
    rating: 5.0,
    reviewsCount: 91,
  },
  {
    id: 26,
    name: 'Robe Longue "Sauge & Velours"',
    price: "Sur-Mesure · 235 000 XAF",
    category: "Cortège & Demoiselles · Cérémonie",
    categoryKey: "cocktail",
    color: "bg-gradient-product-2",
    image: "/couture/party-dress14.webp",
    description: "Taille empire délicatement froncée, dos goutte d'eau et jupe aérienne coupée dans le biais.",
    longDescription: "Légère et infroissable, cette robe accompagne vos témoins et demoiselles d'honneur du matin jusqu'au bout de la nuit.",
    model: "CORT-SAU-26",
    sizes: ["Sur-Mesure", "34 / 36", "38 / 40", "42 / 44"],
    colors: [
      { name: "Olive Smoke", hex: "#3f3d30" },
      { name: "Sable Chaud", hex: "#d8c8b8" },
    ],
    rating: 4.9,
    reviewsCount: 67,
  },
  {
    id: 27,
    name: 'Silhouette "Rose d\'Atelier"',
    price: "Sur-Mesure · 230 000 XAF",
    category: "Cortège & Demoiselles · Cérémonie",
    categoryKey: "cocktail",
    color: "bg-gradient-product-3",
    image: "/couture/party-dress15.webp",
    badge: "Coup de Cœur",
    description: "Bustier cache-cœur drapé main et ceinture ruban en satin duchesse coordonné.",
    longDescription: "Un modèle universellement flatteur qui souligne la taille en douceur et s'adapte à toutes les silhouettes de votre cortège.",
    model: "CORT-ROS-27",
    sizes: ["Sur-Mesure", "34 / 36", "38 / 40", "42 / 44", "46+"],
    colors: [
      { name: "Rose Brume", hex: "#d8c8b8" },
      { name: "Prune Douce", hex: "#3f2028" },
    ],
    rating: 4.9,
    reviewsCount: 82,
  },
  {
    id: 28,
    name: 'Robe Cortège "Aube Dorée"',
    price: "Sur-Mesure · 245 000 XAF",
    category: "Cortège & Demoiselles · Cérémonie",
    categoryKey: "cocktail",
    color: "bg-gradient-product-4",
    image: "/couture/party-dress16.webp",
    description: "Encolure bateau raffinée, manches papillon en mousseline et tombé fluide.",
    longDescription: "Pensée pour les mariages champêtres comme pour les réceptions en château, avec essayage groupé privatisé au boudoir.",
    model: "CORT-AUB-28",
    sizes: ["Sur-Mesure", "34 / 36", "38 / 40", "42 / 44"],
    colors: [
      { name: "Taupe Doré", hex: "#74634f" },
      { name: "Ivoire Chaud", hex: "#f5efe6" },
    ],
    rating: 5.0,
    reviewsCount: 74,
  },

  // CATÉGORIE 8 : CORSETERIE D'ART (party-dress17 .. party-dress20)
  {
    id: 29,
    name: 'Bustier Sculpté "Maison d\'Or"',
    price: "Sur-Mesure · 300 000 XAF",
    category: "Corseterie d'Art · Gala",
    categoryKey: "party",
    color: "bg-gradient-product-1",
    image: "/couture/party-dress17.webp",
    badge: "Savoir-Faire",
    description: "Corset à 14 baleines spirales souples, entoilage soie et laçage dos au ruban de satin.",
    longDescription: "Façonné selon les règles de la haute corseterie d'atelier, ce bustier galbe la taille sans jamais comprimer et soutient le port de tête.",
    model: "CORS-MAI-29",
    sizes: ["100% Sur-Mesure", "34 / 36", "38 / 40", "42 / 44"],
    colors: [
      { name: "Noir Earth", hex: "#111312" },
      { name: "Linen Mist", hex: "#d8c8b8" },
    ],
    rating: 5.0,
    reviewsCount: 96,
  },
  {
    id: 30,
    name: 'Robe Corset "Dentelle & Baleinage"',
    price: "Sur-Mesure · 385 000 XAF",
    category: "Corseterie d'Art · Gala",
    categoryKey: "party",
    color: "bg-gradient-product-2",
    image: "/couture/party-dress18.webp",
    badge: "Haute Précision",
    description: "Jeu de transparence en tulle illusion, goussets debaleines gansés de satin et jupe drapée.",
    longDescription: "L'architecture intérieure du vêtement devient un élément esthétique majeur, soulignant chaque ligne du buste avec une finesse d'orfèvre.",
    model: "CORS-DEN-30",
    sizes: ["100% Sur-Mesure", "34 / 36", "38 / 40", "42 / 44"],
    colors: [
      { name: "Mulberry Wine", hex: "#3f2028" },
      { name: "Olive Oscuro", hex: "#29251c" },
    ],
    rating: 4.9,
    reviewsCount: 84,
  },
  {
    id: 31,
    name: 'Fourreau Bustier "Galbe Impérial"',
    price: "Sur-Mesure · 415 000 XAF",
    category: "Corseterie d'Art · Gala",
    categoryKey: "party",
    color: "bg-gradient-product-3",
    image: "/couture/party-dress19.webp",
    description: "Décolleté cœur architectural en crêpe lourd et boutonnage dos recouvert de perles de soie.",
    longDescription: "Grâce à sa ceinture de maintien interne invisible, cette robe bustier reste parfaitement en place tout au long de votre réception.",
    model: "CORS-GAL-31",
    sizes: ["100% Sur-Mesure", "34 / 36", "38 / 40", "42 / 44", "46+"],
    colors: [
      { name: "Moss Taupe", hex: "#74634f" },
      { name: "Noir Couture", hex: "#111312" },
    ],
    rating: 5.0,
    reviewsCount: 110,
  },
  {
    id: 32,
    name: 'Création Corsetée "Velours & Guipure"',
    price: "Sur-Mesure · 440 000 XAF",
    category: "Corseterie d'Art · Gala",
    categoryKey: "party",
    color: "bg-gradient-product-4",
    image: "/couture/party-dress20.webp",
    badge: "Pièce Signature",
    description: "Bustier en velours de soie rebrodé de guipure ancienne et jupe fendue à drapé asymétrique.",
    longDescription: "Alliance d'un maintien sculptural et d'une douceur seconde peau grâce à sa doublure intégrale en pongé de soie naturelle.",
    model: "CORS-VEL-32",
    sizes: ["100% Sur-Mesure", "Essayage Privé"],
    colors: [
      { name: "Velvet Plum", hex: "#2a171d" },
      { name: "Linen Mist", hex: "#d8c8b8" },
    ],
    rating: 5.0,
    reviewsCount: 99,
  },
]


export interface CoutureSpecs {
  fabric: string
  craftHours: string
  fittings: string
  structureNote: string
  leadTime: string
}

export const getProductCoutureSpecs = (product: Product): CoutureSpecs => {
  const base: CoutureSpecs = (() => {
    switch (product.categoryKey) {
      case "wedding":
        return {
          fabric: "Dentelle Fine & Soie",
          craftHours: "75 à 95h Façon Main",
          fittings: "3 Séances Privées",
          structureNote: "Corset interne baleiné invisible, doublure en pongé de soie pure et traîne rebrodée au point d'esprit.",
          leadTime: "Confection sur-mesure sous 4 à 6 semaines",
        }
      case "party":
        return {
          fabric: "Satin Duchesse & Perles",
          craftHours: "60 à 75h d'Atelier",
          fittings: "2 à 3 Essayages",
          structureNote: "Drapé biais sculpté sur mannequin de bois, perlage cristal cousu main et fente architecturale.",
          leadTime: "Confection sur-mesure sous 3 à 4 semaines",
        }
      case "cocktail":
        return {
          fabric: "Crêpe Georgette & Organza",
          craftHours: "45 à 60h d'Atelier",
          fittings: "2 Essayages Privés",
          structureNote: "Bustier structuré haute tenue, volants aériens coupés au fil et ourlet roulotté à la main.",
          leadTime: "Confection sur-mesure sous 2 à 3 semaines",
        }
      case "veil":
        return {
          fabric: "Tulle Illusion de Soie & Dentelle",
          craftHours: "50 à 70h de Broderie",
          fittings: "2 Séances d'Ajustement",
          structureNote: "Bordure festonnée rebrodée au fil de soie, peigne d'orfèvre dissimulé et chute cathédrale aérienne.",
          leadTime: "Confection sur-mesure sous 2 à 4 semaines",
        }
      case "henna":
        return {
          fabric: "Velours Impérial & Fil d'Or",
          craftHours: "85 à 110h d'Orfèvrerie Textile",
          fittings: "3 Séances Privées",
          structureNote: "Broderie sfifa et maâlem façonnée main, doublure satinée fluide et ceinture sculptée sur-mesure.",
          leadTime: "Confection sur-mesure sous 4 à 6 semaines",
        }
      case "cortege":
        return {
          fabric: "Mousseline & Crêpe de Soie",
          craftHours: "40 à 55h d'Atelier",
          fittings: "2 Essayages Harmonie",
          structureNote: "Drapé fluide harmonisé au cortège nuptial, maintien interne discret et finitions couture main.",
          leadTime: "Confection sur-mesure sous 2 à 3 semaines",
        }
      case "corsetry":
        return {
          fabric: "Satin Duchesse & Baleines Acier",
          craftHours: "65 à 80h de Corseterie",
          fittings: "3 Séances Techniques",
          structureNote: "14 baleines spiralées gainées de soie, laçage dos réglable au millimètre et galbe architectural.",
          leadTime: "Confection sur-mesure sous 3 à 5 semaines",
        }
      default:
        return {
          fabric: "Soie Sauvage & Guipure",
          craftHours: "65 à 85h Sur-Mesure",
          fittings: "3 Séances Privées",
          structureNote: "Toile d'étude dédiée à votre morphologie, broderies haute couture et finitions intérieures gansées.",
          leadTime: "Confection sur-mesure sous 3 à 5 semaines",
        }
    }
  })()

  const custom = product.coutureSpecs
  if (!custom) return base
  return {
    fabric: custom.fabric?.trim() || base.fabric,
    craftHours: custom.craftHours?.trim() || base.craftHours,
    fittings: custom.fittings?.trim() || base.fittings,
    structureNote: custom.structureNote?.trim() || base.structureNote,
    leadTime: custom.leadTime?.trim() || base.leadTime,
  }
}

const CATEGORIES_STORAGE_KEY = "maison-incandescence-categories-v1"
const LEGACY_CART_STORAGE_KEY = "maison-incandescence-cart-v1"

function getUserCartKey(): string | null {
  const user = getAuthUser()
  if (!user?.id) return null
  return `maison-incandescence-cart-u-${user.id}`
}

export const slugifyCategoryKey = (label: string): string =>
  label
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "") || `cat-${Date.now()}`

export const getCatalogCategories = (): DressCategoryTab[] => {
  if (typeof window === "undefined") return DRESS_CATEGORIES
  try {
    const raw = window.localStorage.getItem(CATEGORIES_STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as DressCategoryTab[]
      if (Array.isArray(parsed) && parsed.length > 0) {
        const fallbackImages = [
          "/couture/wedding8.webp",
          "/couture/party-dress18.webp",
          "/couture/other-robes3.webp",
          "/couture/party-dress19.webp",
          "/couture/party-dress14.webp",
          "/couture/wedding7.webp",
          "/couture/other-robes4.webp",
          "/couture/party-dress22.webp",
        ]
        return parsed.map((cat, i) => {
          const defaultCat = DRESS_CATEGORIES.find((d) => d.key === cat.key)
          return {
            ...cat,
            image: cat.image || defaultCat?.image || fallbackImages[i % fallbackImages.length],
            kicker: cat.kicker || defaultCat?.kicker || "Ligne Haute Couture",
            btnText: cat.btnText || defaultCat?.btnText || `Explorer « ${cat.label} »`,
          }
        })
      }
    }
  } catch {
    // ignore
  }
  return DRESS_CATEGORIES
}

export const saveCatalogCategories = (categories: DressCategoryTab[]): void => {
  if (typeof window === "undefined") return
  try {
    window.localStorage.setItem(CATEGORIES_STORAGE_KEY, JSON.stringify(categories))
    window.dispatchEvent(new CustomEvent("catalog-categories-updated"))
  } catch {
    // ignore
  }
}

const PRODUCTS_STORAGE_KEY = "maison-incandescence-catalog-products-v1"

export const getCatalogProducts = (): Product[] => {
  if (typeof window === "undefined") return products
  try {
    const raw = window.localStorage.getItem(PRODUCTS_STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as Product[]
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed
      }
    }
  } catch {
    // ignore
  }
  return products
}

export const saveCatalogProducts = (prods: Product[]): void => {
  if (typeof window === "undefined") return
  try {
    window.localStorage.setItem(PRODUCTS_STORAGE_KEY, JSON.stringify(prods))
    window.dispatchEvent(new CustomEvent("catalog-products-updated"))
  } catch {
    // ignore quota errors — PostgreSQL `site` reste la source de vérité
  }
}

type RemoteCreationRow = {
  id: string
  title: string
  category: string
  modelRef?: string
  price: number
  fabric: string
  hours: number
  image: string
  description?: string
  fittings?: string
  leadTime?: string
  structureNote?: string
  colors?: ColorOption[]
  sizes?: string[]
  featured?: boolean
  available?: boolean
}

/**
 * Fusionne en direct les créations enregistrées en base PostgreSQL (`site`)
 * avec le catalogue public (Accueil & Grand Catalogue), les plus récentes en tête.
 */
export const fetchLiveCatalogProducts = async (): Promise<Product[]> => {
  const localBase = getCatalogProducts()
  if (typeof window === "undefined") return localBase
  try {
    const res = await fetch("/api/site/dashboard", { headers: { Accept: "application/json" } })
    if (!res.ok) return localBase
    const json = (await res.json()) as { ok?: boolean; data?: { creations?: RemoteCreationRow[] } }
    const remote = json.ok && Array.isArray(json.data?.creations) ? json.data!.creations : []
    if (remote.length === 0) return localBase

    const cats = getCatalogCategories()
    const mapped: Product[] = remote
      .filter((c) => c.available !== false)
      .map((c, idx) => {
        const catObj = cats.find((x) => x.key === c.category)
        const catLabel = catObj?.label || c.category || "Création Haute Couture"
        const numId = 5000 + idx
        const descShort = c.description?.trim()
          ? c.description.trim().slice(0, 120)
          : c.fabric
          ? `Étoffes : ${c.fabric}`
          : "Création sur-mesure de l'Atelier Incandescence."
        const descLong =
          c.description?.trim() ||
          `Pièce d'exception nécessitant ${c.hours || 40} heures de travail main.${c.fabric ? ` Matières nobles : ${c.fabric}.` : ""}`

        return {
          id: numId,
          name: c.title,
          price: c.price > 0 ? `Sur-Mesure · ${c.price} XAF` : "Sur Devis",
          category: catLabel,
          categoryKey: c.category,
          color: "bg-gradient-product-1",
          image: c.image || "/couture/wedding1.webp",
          badge: c.featured ? "Coup de Cœur" : "Nouvelle Création",
          description: descShort,
          longDescription: descLong,
          model: c.modelRef?.trim() || `ATELIER-${c.id.slice(-5).toUpperCase()}`,
          sizes: c.sizes && c.sizes.length > 0 ? c.sizes : ["Sur-Mesure", "34 / 36", "38 / 40", "42 / 44"],
          colors:
            c.colors && c.colors.length > 0
              ? c.colors
              : [
                  { name: "Ivoire Pur", hex: "#faf6ee" },
                  { name: "Champagne", hex: "#ede3d4" },
                ],
          rating: 5,
          reviewsCount: 1,
          coutureSpecs: {
            fabric: c.fabric?.trim() || undefined,
            craftHours: c.hours > 0 ? `${c.hours}h Façon Main` : undefined,
            fittings: c.fittings?.trim() || undefined,
            structureNote: c.structureNote?.trim() || undefined,
            leadTime: c.leadTime?.trim() || undefined,
          },
        }
      })

    const remoteNames = new Set(mapped.map((m) => m.name.trim().toLowerCase()))
    const merged = [
      ...mapped,
      ...localBase.filter((p) => !remoteNames.has(p.name.trim().toLowerCase())),
    ]
    return merged
  } catch {
    return localBase
  }
}

export interface SharedCartItem {
  id: string
  product: Product
  colorName: string
  size: string
  qty: number
}

export const getSharedCart = (): SharedCartItem[] => {
  if (typeof window === "undefined") return []
  try {
    // Purge définitive de l'ancien panier global fictif
    if (window.localStorage.getItem(LEGACY_CART_STORAGE_KEY)) {
      window.localStorage.removeItem(LEGACY_CART_STORAGE_KEY)
      window.localStorage.removeItem("atelier-cart-count")
    }
    const key = getUserCartKey()
    if (!key) return []
    const raw = window.localStorage.getItem(key)
    if (raw) {
      const parsed = JSON.parse(raw) as SharedCartItem[]
      if (Array.isArray(parsed)) return parsed
    }
  } catch {
    // ignore
  }
  return []
}

export const saveSharedCart = (items: SharedCartItem[]): void => {
  if (typeof window === "undefined") return
  try {
    const user = getAuthUser()
    const key = getUserCartKey()
    if (!key || !user?.id) return
    window.localStorage.setItem(key, JSON.stringify(items))
    const total = items.reduce((s, i) => s + i.qty, 0)
    window.localStorage.setItem("atelier-cart-count", String(total))
    window.dispatchEvent(new CustomEvent("maison-cart-updated"))
    void fetch("/api/site/cart", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId: user.id, items }),
      keepalive: true,
    }).catch(() => {})
  } catch {
    // ignore
  }
}

/** Synchronise le panier du compte connecté depuis PostgreSQL (multi-appareils) */
export const syncSharedCartFromDb = async (): Promise<SharedCartItem[]> => {
  if (typeof window === "undefined") return []
  const user = getAuthUser()
  const key = getUserCartKey()
  if (!user?.id || !key) return []
  try {
    const res = await fetch(`/api/site/cart?userId=${encodeURIComponent(user.id)}`, {
      method: "GET",
      headers: { Accept: "application/json" },
      cache: "no-store",
    })
    if (!res.ok) return getSharedCart()
    const json = (await res.json()) as { ok?: boolean; items?: SharedCartItem[] }
    if (!json.ok || !Array.isArray(json.items)) return getSharedCart()
    const remoteJson = JSON.stringify(json.items)
    const localRaw = window.localStorage.getItem(key)
    if (localRaw !== remoteJson) {
      window.localStorage.setItem(key, remoteJson)
      const total = json.items.reduce((s, i) => s + (i.qty || 1), 0)
      window.localStorage.setItem("atelier-cart-count", String(total))
      window.dispatchEvent(new CustomEvent("maison-cart-updated"))
    }
    return json.items
  } catch {
    return getSharedCart()
  }
}

export const addToSharedCart = (
  product: Product,
  colorName: string,
  size: string
): SharedCartItem[] => {
  if (!getUserCartKey()) return []
  const current = getSharedCart()
  const itemId = `${product.id}-${colorName}-${size}`
  const existing = current.find((i) => i.id === itemId)
  const next = existing
    ? current.map((i) => (i.id === itemId ? { ...i, qty: i.qty + 1 } : i))
    : [...current, { id: itemId, product, colorName, size, qty: 1 }]
  saveSharedCart(next)
  return next
}


