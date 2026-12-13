import React, { useState, useEffect, useRef, useMemo, useCallback } from "react"
import { useNavigate, useSearchParams, Link } from "react-router-dom"
import gsap from "gsap"
import { ScrollTrigger } from "gsap/ScrollTrigger"
import {
  ArrowLeft,
  Search,
  ShoppingBag,
  Sun,
  Moon,
  Sparkles,
  X,
  Scissors,
  CalendarHeart,
  CheckCircle2,
  LayoutDashboard,
  User,
  Plus,
} from "lucide-react"
import {
  products as allCatalogProducts,
  fetchLiveCatalogProducts,
  getCatalogCategories,
  getCatalogProducts,
  getSharedCart,
  saveSharedCart,
  addToSharedCart,
  syncSharedCartFromDb,
  type DressCategoryTab,
  type SharedCartItem,
  type Product,
} from "@/data/catalog"
import GsapCoutureCard from "@/components/GsapCoutureCard"
import CoutureProductModal, { type ModalOrigin } from "@/components/CoutureProductModal"
import CoutureCartOrderModal from "@/components/CoutureCartOrderModal"
import CoutureTransitionVeil from "@/components/CoutureTransitionVeil"
import FittingMorphButton from "@/components/FittingMorphButton"
import { Input } from "@/components/Input"
import { getAuthUser, isStaffUser, roleLabelFr } from "@/lib/authSession"
import { openVisitorWelcomeModal } from "@/components/VisitorWelcomeModal"
import { CoutureToast } from "@/components/CoutureToast"
import "./Home.css"
import "./Catalog.css"

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger)
}

type SortOption = "featured" | "price-desc" | "price-asc" | "rating"

export default function Catalog() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const initialCat = searchParams.get("category") || "all"

  // Thème de l'atelier
  const [theme, setTheme] = useState<"dark" | "light">(() => {
    try {
      const saved = window.localStorage.getItem("atelier-theme")
      return saved === "light" ? "light" : "dark"
    } catch {
      return "dark"
    }
  })

  // Catégorie sélectionnée ("all" pour tout voir, sinon la clé)
  const [activeCategory, setActiveCategory] = useState<string>(initialCat)
  const [searchQuery, setSearchQuery] = useState<string>("")
  const [sortBy, setSortBy] = useState<SortOption>("featured")

  // Synchronisation avec les paramètres d'URL (redirection depuis le carrousel d'accueil)
  useEffect(() => {
    const urlCategory = searchParams.get("category")
    if (urlCategory && urlCategory !== activeCategory) {
      setActiveCategory(urlCategory)
    }
  }, [searchParams])

  // Modal Produit
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null)
  const [modalOrigin, setModalOrigin] = useState<ModalOrigin | null>(null)
  const [bookedFittingIds, setBookedFittingIds] = useState<number[]>(() => {
    try {
      const saved = window.localStorage.getItem("atelier-booked-fittings")
      return saved ? JSON.parse(saved) : []
    } catch {
      return []
    }
  })

  // Catégories dynamiques synchronisées avec le Dashboard
  const [dynamicCategories, setDynamicCategories] = useState<DressCategoryTab[]>(
    () => getCatalogCategories()
  )

  // Produits du catalogue synchronisés avec le Dashboard
  const [catalogProducts, setCatalogProducts] = useState<Product[]>(
    () => getCatalogProducts()
  )

  // Panier partagé & Popup de commande Haute Couture
  const [cartItems, setCartItems] = useState<SharedCartItem[]>(() =>
    getSharedCart()
  )
  const [isCartModalOpen, setIsCartModalOpen] = useState<boolean>(false)
  const cartCount = useMemo(
    () => cartItems.reduce((sum, item) => sum + item.qty, 0),
    [cartItems]
  )

  useEffect(() => {
    let active = true
    const refreshFromDb = () => {
      fetchLiveCatalogProducts().then((live) => {
        if (active) setCatalogProducts(live)
      })
    }
    refreshFromDb()
    const syncCats = () => setDynamicCategories(getCatalogCategories())
    const syncProds = () => {
      setCatalogProducts(getCatalogProducts())
      refreshFromDb()
    }
    const syncCart = () => setCartItems(getSharedCart())
    void syncSharedCartFromDb().then((items) => setCartItems(items))
    const onFocusSync = () => void syncSharedCartFromDb().then((items) => setCartItems(items))
    window.addEventListener("focus", onFocusSync)
    const onStorage = (e: StorageEvent) => {
      if (!e.key || e.key.includes("categories")) syncCats()
      if (!e.key || e.key.includes("products") || e.key.includes("dashboard")) syncProds()
      if (!e.key || e.key.includes("cart")) syncCart()
    }
    window.addEventListener("catalog-categories-updated", syncCats)
    window.addEventListener("catalog-products-updated", syncProds)
    window.addEventListener("maison-cart-updated", syncCart)
    window.addEventListener("storage", onStorage)
    return () => {
      active = false
      window.removeEventListener("catalog-categories-updated", syncCats)
      window.removeEventListener("catalog-products-updated", syncProds)
      window.removeEventListener("maison-cart-updated", syncCart)
      window.removeEventListener("focus", onFocusSync)
      window.removeEventListener("storage", onStorage)
    }
  }, [])

  // Toast notification
  const [toastMessage, setToastMessage] = useState<string | null>(null)

  // Refs pour animations GSAP ScrollTrigger
  const pageContainerRef = useRef<HTMLDivElement>(null)
  const heroRef = useRef<HTMLElement>(null)
  const filterSecRef = useRef<HTMLElement>(null)
  const toolbarRef = useRef<HTMLElement>(null)
  const bespokeRef = useRef<HTMLElement>(null)
  const footerRef = useRef<HTMLElement>(null)

  const tabsNavRef = useRef<HTMLDivElement>(null)
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([])
  const [gliderStyle, setGliderStyle] = useState<{ left: number; width: number }>({
    left: 4,
    width: 140,
  })

  // Détection de la continuité du Voile Haute Couture depuis le bouton de la page d'accueil
  const [hasVeilHandoff] = useState<boolean>(() => {
    try {
      return window.sessionStorage.getItem("couture-veil-handoff") === "active"
    } catch {
      return false
    }
  })

  // Déclenche les animations GSAP de la page Catalogue uniquement après la fin complète du rideau
  const [isCurtainComplete, setIsCurtainComplete] = useState<boolean>(
    () => !hasVeilHandoff
  )

  // Défilement au sommet de page et levée soyeuse du Voile Haute Couture à l'arrivée
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" })

    const curtain = document.getElementById("couture-curtain-transition")
    if (!curtain) {
      setIsCurtainComplete(true)
      return
    }

    try {
      window.sessionStorage.removeItem("couture-veil-handoff")
    } catch {
      // Ignorer
    }

    const centerStage = curtain.querySelector(".veil-center-stage")
    const atelierFrame = curtain.querySelector(".veil-atelier-frame")

    if (hasVeilHandoff) {
      const tl = gsap.timeline({
        onComplete: () => {
          curtain.classList.remove("is-initially-visible")
          gsap.set(curtain, { pointerEvents: "none", opacity: 0 })
          setIsCurtainComplete(true)
          requestAnimationFrame(() => {
            ScrollTrigger.refresh()
          })
        },
      })

      if (centerStage) {
        tl.to(
          centerStage,
          {
            y: -26,
            opacity: 0,
            duration: 0.42,
            ease: "power2.in",
          },
          0.08
        )
      }

      if (atelierFrame) {
        tl.to(
          atelierFrame,
          {
            opacity: 0,
            scale: 1.03,
            duration: 0.42,
            ease: "power2.in",
          },
          0.08
        )
      }

      tl.fromTo(
        curtain,
        {
          opacity: 1,
          clipPath: "inset(0% 0% 0% 0%)",
        },
        {
          clipPath: "inset(0% 0% 100% 0%)",
          duration: 0.78,
          ease: "power4.inOut",
        },
        0.22
      )
    } else {
      setIsCurtainComplete(true)
    }
  }, [hasVeilHandoff])

  // Persistance du thème
  useEffect(() => {
    try {
      window.localStorage.setItem("atelier-theme", theme)
    } catch {
      // Ignorer
    }
  }, [theme])

  // Persistance des réservations
  useEffect(() => {
    try {
      window.localStorage.setItem(
        "atelier-booked-fittings",
        JSON.stringify(bookedFittingIds)
      )
    } catch {
      // Ignorer
    }
  }, [bookedFittingIds])

  // Calibration GSAP ScrollTrigger déclenchée uniquement lorsque le rideau a fini son chargement/ouverture
  useEffect(() => {
    const ctx = gsap.context(() => {
      const heroEl = heroRef.current
      const heroItems = heroEl?.querySelectorAll(
        ".catalog-hero-pretitle, .catalog-hero-title, .catalog-hero-subtitle, .catalog-stats-row"
      )
      const filterEl = filterSecRef.current
      const toolbarEl = toolbarRef.current
      const bespokeEl = bespokeRef.current
      const bespokeCard = bespokeEl?.querySelector(".catalog-bespoke-card")
      const footerEl = footerRef.current

      // Tant que le rideau n'est pas terminé, garder les éléments prêts en position initiale haute
      if (!isCurtainComplete) {
        if (heroItems && heroItems.length > 0) {
          gsap.set(heroItems, { opacity: 0, y: -28, force3D: true })
        }
        if (filterEl) {
          gsap.set(filterEl, { opacity: 0, y: -20, force3D: true })
        }
        if (toolbarEl) {
          gsap.set(toolbarEl, { opacity: 0, y: -18, force3D: true })
        }
        if (bespokeCard) {
          gsap.set(bespokeCard, { opacity: 0, y: -32, force3D: true })
        }
        if (footerEl) {
          gsap.set(footerEl, { opacity: 0, y: -18, force3D: true })
        }
        return
      }

      if (heroEl && heroItems && heroItems.length > 0) {
        gsap.fromTo(
          heroItems,
          { opacity: 0, y: -28 },
          {
            opacity: 1,
            y: 0,
            duration: 0.65,
            stagger: 0.08,
            ease: "power3.out",
            force3D: true,
            scrollTrigger: {
              trigger: heroEl,
              start: "top 95%",
              toggleActions: "play none none none",
              once: true,
            },
          }
        )
      }

      if (filterEl) {
        gsap.fromTo(
          filterEl,
          { opacity: 0, y: -20 },
          {
            opacity: 1,
            y: 0,
            duration: 0.58,
            delay: 0.12,
            ease: "power3.out",
            force3D: true,
            scrollTrigger: {
              trigger: filterEl,
              start: "top 92%",
              toggleActions: "play none none none",
              once: true,
            },
          }
        )
      }

      if (toolbarEl) {
        gsap.fromTo(
          toolbarEl,
          { opacity: 0, y: -18 },
          {
            opacity: 1,
            y: 0,
            duration: 0.58,
            delay: 0.18,
            ease: "power3.out",
            force3D: true,
            scrollTrigger: {
              trigger: toolbarEl,
              start: "top 92%",
              toggleActions: "play none none none",
              once: true,
            },
          }
        )
      }

      if (bespokeEl && bespokeCard) {
        gsap.fromTo(
          bespokeCard,
          { opacity: 0, y: -32 },
          {
            opacity: 1,
            y: 0,
            duration: 0.68,
            ease: "power3.out",
            force3D: true,
            scrollTrigger: {
              trigger: bespokeEl,
              start: "top 92%",
              toggleActions: "play none none none",
              once: true,
            },
          }
        )
      }

      if (footerEl) {
        gsap.fromTo(
          footerEl,
          { opacity: 0, y: -18 },
          {
            opacity: 1,
            y: 0,
            duration: 0.58,
            ease: "power3.out",
            force3D: true,
            scrollTrigger: {
              trigger: footerEl,
              start: "top 96%",
              toggleActions: "play none none none",
              once: true,
            },
          }
        )
      }
    }, pageContainerRef)

    return () => {
      ctx.revert()
    }
  }, [isCurtainComplete])

  // Liste complète des onglets de catégorie (4 catégories par défaut + catégories ajoutées depuis le Dashboard)
  const getProductsForCategoryKey = useCallback(
    (catKey: string) => {
      // Retourne uniquement les pièces assignées précisément à cette clé de catégorie (vide par défaut pour une nouvelle catégorie)
      return catalogProducts.filter((p) => p.categoryKey === catKey)
    },
    [catalogProducts]
  )

  const categoryTabs = useMemo(() => {
    return [
      {
        key: "all",
        label: "Toutes les Pièces",
        subtitle:
          "L'ensemble des différentes tenues sur-mesure réalisées par notre atelier à Yaoundé",
        count: catalogProducts.length,
      },
      ...dynamicCategories.map((cat) => ({
        key: cat.key,
        label: cat.label,
        subtitle: cat.subtitle,
        count: getProductsForCategoryKey(cat.key).length,
      })),
    ]
  }, [dynamicCategories, catalogProducts, getProductsForCategoryKey])

  // Mise à jour de la position du glider d'onglets
  const updateGlider = useCallback(() => {
    const activeIdx = categoryTabs.findIndex((t) => t.key === activeCategory)
    const btn = tabRefs.current[activeIdx >= 0 ? activeIdx : 0]
    const nav = tabsNavRef.current
    if (btn && nav) {
      setGliderStyle({
        left: btn.offsetLeft,
        width: btn.offsetWidth,
      })
    }
  }, [activeCategory, categoryTabs])

  useEffect(() => {
    updateGlider()
    const timer = setTimeout(updateGlider, 60)
    window.addEventListener("resize", updateGlider)
    return () => {
      clearTimeout(timer)
      window.removeEventListener("resize", updateGlider)
    }
  }, [updateGlider])

  // Filtrage et Tri des Créations
  const filteredProducts = useMemo(() => {
    let list = [...catalogProducts]

    if (activeCategory !== "all") {
      list = [...getProductsForCategoryKey(activeCategory)]
    }

    const query = searchQuery.trim().toLowerCase()
    if (query) {
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(query) ||
          p.category.toLowerCase().includes(query) ||
          p.description.toLowerCase().includes(query) ||
          (p.badge && p.badge.toLowerCase().includes(query)) ||
          p.model.toLowerCase().includes(query)
      )
    }

    const parsePrice = (priceStr: string) => {
      const match = priceStr.match(/\d+[\s\d]*/)
      return match ? parseInt(match[0].replace(/\s/g, ""), 10) : 0
    }

    switch (sortBy) {
      case "price-desc":
        list.sort((a, b) => parsePrice(b.price) - parsePrice(a.price))
        break
      case "price-asc":
        list.sort((a, b) => parsePrice(a.price) - parsePrice(b.price))
        break
      case "rating":
        list.sort((a, b) => b.rating - a.rating)
        break
      case "featured":
      default:
        break
    }

    return list
  }, [activeCategory, searchQuery, sortBy, dynamicCategories, getProductsForCategoryKey])

  // Recalibrage automatique de ScrollTrigger à chaque changement de filtre / catégorie
  useEffect(() => {
    const timer = setTimeout(() => {
      ScrollTrigger.refresh()
    }, 80)
    return () => clearTimeout(timer)
  }, [filteredProducts])

  // Ouverture fluide de la Modal Produit
  const openProductModal = (product: Product, e?: React.MouseEvent<HTMLElement>) => {
    let rect = {
      left: window.innerWidth / 2 - 210,
      top: window.innerHeight / 2 - 290,
      width: 420,
      height: 580,
    }
    let cardEl: HTMLElement | null = null

    if (e && e.currentTarget) {
      cardEl = (e.currentTarget as HTMLElement).closest(".product-card") as HTMLElement | null
      const imgContainerEl =
        (cardEl?.querySelector(".product-image-container") as HTMLElement | null) ||
        cardEl ||
        (e.currentTarget as HTMLElement)
      if (imgContainerEl) {
        const domRect = imgContainerEl.getBoundingClientRect()
        rect = {
          left: domRect.left,
          top: domRect.top,
          width: domRect.width,
          height: domRect.height,
        }
      }
    }

    setModalOrigin({
      left: rect.left,
      top: rect.top,
      width: rect.width,
      height: rect.height,
      sourceEl: cardEl,
    })
    setSelectedProduct(product)
  }

  const closeProductModal = () => {
    setSelectedProduct(null)
    setModalOrigin(null)
  }

  // Ajout d'un modèle spécifique au panier du header (accueil chaleureux pour visiteur, verrouillé pour Admin/Couturière)
  const handleAddToCart = (product: Product, colorName: string, size: string) => {
    const currentAuth = getAuthUser()
    if (!currentAuth) {
      openVisitorWelcomeModal({ reason: "order", next: "/catalog", itemName: product.name })
      return
    }
    if (isStaffUser(currentAuth)) {
      setToastMessage(
        `Mode Visite (${currentAuth ? roleLabelFr(currentAuth.role) : "Atelier"}) — Les commandes sur la vitrine sont réservées aux clientes.`
      )
      return
    }
    const next = addToSharedCart(product, colorName, size)
    setCartItems(next)
    // N'afficher l'alerte flottante de page que si la modale n'est PAS ouverte
    // (Dans la modale, seule l'alerte sous les boutons doit s'afficher pour garantir qu'il n'y ait qu'UNE SEULE alerte !)
    if (!selectedProduct) {
      setToastMessage(
        `« ${product.name} » (${colorName}, ${size}) ajoutée au panier. Cliquez sur le panier en haut pour commander.`
      )
    }
  }

  const handleUpdateCartQty = (itemId: string, delta: number) => {
    const next = cartItems
      .map((item) =>
        item.id === itemId ? { ...item, qty: item.qty + delta } : item
      )
      .filter((item) => item.qty > 0)
    setCartItems(next)
    saveSharedCart(next)
  }

  const handleRemoveCartItem = (itemId: string) => {
    const next = cartItems.filter((item) => item.id !== itemId)
    setCartItems(next)
    saveSharedCart(next)
  }

  const handleClearCart = () => {
    setCartItems([])
    saveSharedCart([])
  }

  // Réservation d'essayage privé
  const handleToggleFitting = (productId: number) => {
    setBookedFittingIds((prev) => {
      const exists = prev.includes(productId)
      return exists ? prev.filter((id) => id !== productId) : [...prev, productId]
    })
  }

  // Retour fluide vers la page d'accueil avec le Voile Haute Couture
  const handleBackToHome = () => {
    const curtain = document.getElementById("couture-curtain-transition")
    if (curtain) {
      const centerStage = curtain.querySelector(".veil-center-stage")
      const atelierFrame = curtain.querySelector(".veil-atelier-frame")
      gsap.set([centerStage, atelierFrame].filter(Boolean), {
        opacity: 1,
        y: 0,
        scale: 1,
      })
      gsap.fromTo(
        curtain,
        {
          opacity: 1,
          pointerEvents: "all",
          clipPath: "inset(0% 0% 100% 0%)",
        },
        {
          opacity: 1,
          clipPath: "inset(0% 0% 0% 0%)",
          duration: 0.55,
          ease: "power3.inOut",
          onComplete: () => {
            navigate("/home")
          },
        }
      )
    } else {
      navigate("/home")
    }
  }

  return (
    <div
      ref={pageContainerRef}
      className="catalog-page home-page"
      data-theme={theme}
    >
      {/* Voile Haute Couture personnalisé en continuité avec la page d'accueil */}
      <CoutureTransitionVeil
        id="couture-curtain-transition"
        initiallyVisible={hasVeilHandoff}
        statusText="Ouverture de l'Essayage..."
        counterValue={32}
        totalCount={32}
      />

      {/* Navbar supérieure du Catalogue (90% width comme sur la page d'accueil) */}
      <nav className="catalog-navbar" aria-label="Navigation Catalogue">
        <div className="catalog-nav-inner">
          <div className="catalog-nav-left">
            <button
              type="button"
              className="catalog-back-btn"
              onClick={handleBackToHome}
              aria-label="Retourner à la page d'accueil"
            >
              <ArrowLeft size={16} />
              <span>Retour à la Maison</span>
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
              onClick={() => setTheme((prev) => (prev === "dark" ? "light" : "dark"))}
              aria-label={theme === "dark" ? "Passer au thème clair" : "Passer au thème sombre"}
              title={theme === "dark" ? "Passer au thème clair" : "Passer au thème sombre"}
            >
              {theme === "dark" ? <Sun size={19} /> : <Moon size={19} />}
            </button>

            <button
              type="button"
              className="catalog-nav-btn"
              onClick={() => navigate("/panier")}
              aria-label="Accéder à la page Panier & Dossier de Commande"
              title="Panier & Dossier de Commande"
            >
              <ShoppingBag size={19} />
              {cartCount > 0 && <span className="catalog-nav-badge">{cartCount}</span>}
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

      {/* Conteneur principal aligné à 90% de largeur comme la page d'accueil (.home-main) */}
      <div className="catalog-main-container">
        {/* Hero Header Immersif Dédié au Catalogue */}
        <header ref={heroRef} className="catalog-hero-section">
          <div className="catalog-hero-pretitle">
            <Sparkles size={14} />
            <span>Collection Officielle · Atelier de Yaoundé</span>
          </div>

          <h1 className="catalog-hero-title">
            Le Grand Catalogue <span className="calligraphy-title-accent">Haute Couture</span>
          </h1>

          <p className="catalog-hero-subtitle">
            Découvrez l'intégralité de nos 32 créations d'exception. De la soie sauvage de Côme
            à la dentelle fine rebrodée main, chaque pièce est façonnée selon
            les règles les plus strictes du sur-mesure et du savoir-faire camerounais.
          </p>

          <div className="catalog-stats-row">
            <div className="catalog-stat-item">
              <span className="catalog-stat-number">32</span>
              <span className="catalog-stat-label">Créations Exclusives</span>
            </div>
            <div className="catalog-stat-item">
              <span className="catalog-stat-number">{dynamicCategories.length}</span>
              <span className="catalog-stat-label">Catégories de Réalisations</span>
            </div>
            <div className="catalog-stat-item">
              <span className="catalog-stat-number">100%</span>
              <span className="catalog-stat-label">Cousu Main en Atelier</span>
            </div>
            <div className="catalog-stat-item">
              <span className="catalog-stat-number">Privé</span>
              <span className="catalog-stat-label">Essayages sur Mesure</span>
            </div>
          </div>
        </header>

        {/* Navigation par Catégories avec Glider Animé */}
        <section ref={filterSecRef} className="catalog-filter-section" aria-label="Catégories du catalogue">
          <div
            ref={tabsNavRef}
            className="catalog-categories-container"
            onWheel={(e) => {
              if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
                e.currentTarget.scrollLeft += e.deltaY
              }
            }}
          >
            <div className="catalog-categories-track" role="tablist">
              <span
                className="catalog-category-glider"
                style={{
                  transform: `translate3d(${gliderStyle.left}px, 0, 0)`,
                  width: `${gliderStyle.width}px`,
                }}
                aria-hidden="true"
              />
              {categoryTabs.map((tab, idx) => {
                const isActive = tab.key === activeCategory
                return (
                  <button
                    key={tab.key}
                    ref={(el) => {
                      tabRefs.current[idx] = el
                    }}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    className={`catalog-category-tab ${isActive ? "active" : ""}`}
                    onClick={(e) => {
                      setActiveCategory(tab.key)
                      setSearchParams(tab.key === "all" ? {} : { category: tab.key })
                      e.currentTarget.scrollIntoView({
                        behavior: "smooth",
                        block: "nearest",
                        inline: "center",
                      })
                    }}
                  >
                    <span>{tab.label}</span>
                    <span className="catalog-tab-badge">{tab.count}</span>
                  </button>
                )
              })}
            </div>
          </div>
        </section>

        {/* Barre d'Outils : Recherche temps réel & Tri */}
        <section ref={toolbarRef} className="catalog-toolbar" aria-label="Filtres et recherche">
          <div className="catalog-search-wrap">
            <Input
              label=""
              icon={Search}
              placeholder="Rechercher une silhouette, une étoffe, une référence..."
              value={searchQuery}
              onChange={setSearchQuery}
              containerClassName="catalog-search-effect21"
              aria-label="Rechercher dans le catalogue"
              rightElement={
                searchQuery ? (
                  <button
                    type="button"
                    className="catalog-search-clear"
                    onClick={() => setSearchQuery("")}
                    aria-label="Effacer la recherche"
                  >
                    <X size={16} />
                  </button>
                ) : null
              }
            />
          </div>

          <div className="catalog-toolbar-right">
            <span className="catalog-count-pill">
              <strong>{filteredProducts.length}</strong>{" "}
              {filteredProducts.length > 1 ? "créations" : "création"} sur{" "}
              {catalogProducts.length}
            </span>

            <select
              className="catalog-sort-select"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              aria-label="Trier les créations"
            >
              <option value="featured">Sélection de l'Atelier</option>
              <option value="price-desc">Prix : Ordre Décroissant</option>
              <option value="price-asc">Prix : Ordre Croissant</option>
              <option value="rating">Mieux Notées</option>
            </select>
          </div>
        </section>

        {/* Grille Pleine Largeur du Catalogue avec Apparition GSAP de Haut en Bas */}
        <main className="catalog-grid-section">
          {filteredProducts.length === 0 ? (
            <div className="catalog-empty-state">
              <div className="catalog-empty-icon">
                <Scissors size={28} />
              </div>
              <h2 className="catalog-empty-title">
                {searchQuery
                  ? "Aucune création ne correspond à votre recherche"
                  : `Aucune création dans « ${categoryTabs.find((t) => t.key === activeCategory)?.label || "cette catégorie"} »`}
              </h2>
              <p className="catalog-empty-text">
                {searchQuery
                  ? "Essayez de modifier votre mot-clé ou de réinitialiser vos filtres de catégorie pour découvrir l'ensemble de nos collections."
                  : "Cette catégorie a été créée dans l'atelier mais ne contient pas encore de pièces associées. Vous pouvez lui assigner des tenues lors du remplissage des créations dans le Dashboard."}
              </p>
              <div style={{ display: "flex", gap: "10px", justifyContent: "center", flexWrap: "wrap", marginTop: "1rem" }}>
                <button
                  type="button"
                  className="catalog-empty-reset-btn"
                  onClick={() => {
                    setActiveCategory("all")
                    setSearchQuery("")
                    setSortBy("featured")
                  }}
                >
                  Voir toutes les pièces ({catalogProducts.length})
                </button>
                <Link
                  to="/dashboard/creations"
                  className="catalog-empty-reset-btn"
                  style={{
                    backgroundColor: "#1f1d1a",
                    color: "#ffffff",
                    textDecoration: "none",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "6px",
                  }}
                >
                  <Plus size={15} /> Assigner des créations dans le Dashboard
                </Link>
              </div>
            </div>
          ) : (
            <div className="catalog-product-grid product-grid">
              {filteredProducts.map((product, idx) => (
                <GsapCoutureCard
                  key={product.id}
                  product={product}
                  index={idx}
                  ready={isCurtainComplete}
                  onOpenModal={openProductModal}
                  onAddToCart={(prod) => {
                    const defaultColor = prod.colors[0]?.name || "Sur-Mesure"
                    const defaultSize = prod.sizes[0] || "Sur-Mesure"
                    handleAddToCart(prod, defaultColor, defaultSize)
                  }}
                />
              ))}
            </div>
          )}
        </main>

        {/* Bannière "Atelier Sur-Mesure" de fin de catalogue */}
        <section ref={bespokeRef} className="catalog-bespoke-banner">
          <div className="catalog-bespoke-card">
            <div className="catalog-bespoke-badge">
              <Sparkles size={14} />
              <span>Service d'Orfèvrerie Textile</span>
            </div>
            <h2 className="catalog-bespoke-title">
              Vous rêvez d'une création{" "}
              <span className="calligraphy-title-accent">Totalement Unique</span> ?
            </h2>
            <p className="catalog-bespoke-desc">
              Nos maîtres modélistes et couturiers vous accueillent pour vos séances
              d&apos;essayage afin de concevoir votre silhouette rêvée, de la première esquisse sur
              papier jusqu&apos;au dernier point de broderie fait main.
            </p>
            <FittingMorphButton buttonLabel="Prendre Rendez-vous d'Essayage" />
          </div>
        </section>
      </div>

      {/* Footer Haute Couture */}
      <footer ref={footerRef} className="catalog-footer">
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
              Atelier de Couture à Yaoundé, Cameroun. Les principes de la haute couture au service de toutes les familles.
            </p>
          </div>
          <div className="catalog-footer-links">
            <button type="button" onClick={handleBackToHome}>
              Retour à l'accueil
            </button>
            <button
              type="button"
              onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
            >
              Haut de page
            </button>
            <button type="button" onClick={() => navigate("/dashboard")}>
              Tableau de Bord Atelier
            </button>
          </div>
        </div>
      </footer>

      {/* Popup Produit Haute Couture Identique (Animation GSAP Image Extension) */}
      <CoutureProductModal
        product={selectedProduct}
        origin={modalOrigin}
        onClose={closeProductModal}
        onAddToCart={handleAddToCart}
        onOrderModel={(prod, chosenColor, chosenSize) => {
          const next = addToSharedCart(prod, chosenColor, chosenSize)
          setCartItems(next)
          closeProductModal()
          window.setTimeout(() => {
            setIsCartModalOpen(true)
          }, 320)
        }}
        onToggleFitting={handleToggleFitting}
        isFittingBooked={
          selectedProduct ? bookedFittingIds.includes(selectedProduct.id) : false
        }
      />

      {/* Toast Notification avec animation GSAP */}
      <CoutureToast
        variant="floating"
        message={toastMessage}
        onClose={() => setToastMessage(null)}
      />
    </div>
  )
}
