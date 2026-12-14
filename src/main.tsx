import React from "react"
import ReactDOM from "react-dom/client"
import { BrowserRouter, Routes, Route } from "react-router-dom"
import Onboarding from "./pages/Onboarding.tsx"
import Home from "./pages/Home.tsx"
import Catalog from "./pages/Catalog.tsx"
import CartOrderPage from "./pages/CartOrderPage.tsx"
import Auth from "./pages/Auth.tsx"
import DashboardPage from "./pages/Dashboard/DashboardPage.tsx"
import VisitorWelcomeModal from "./components/VisitorWelcomeModal.tsx"
import { initUnifiedSmoothScroll } from "./lib/smoothScroll.ts"
import "./index.css"

if (typeof window !== "undefined") {
  const origFetch = window.fetch.bind(window)
  window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url
    if (url.startsWith("/api/site")) {
      const match = document.cookie.match(/(?:^|;\s*)maison_csrf=([^;]+)/)
      const csrf = match ? decodeURIComponent(match[1]) : ""
      const headers = new Headers(init?.headers || (input instanceof Request ? input.headers : undefined))
      if (csrf && !headers.has("X-CSRF-Token")) {
        headers.set("X-CSRF-Token", csrf)
      }
      return origFetch(input, {
        ...init,
        credentials: init?.credentials ?? "same-origin",
        headers,
      })
    }
    return origFetch(input, init)
  }
}

initUnifiedSmoothScroll()

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Onboarding />} />
        <Route path="/home" element={<Home />} />
        <Route path="/catalogue" element={<Catalog />} />
        <Route path="/catalog" element={<Catalog />} />
        <Route path="/panier" element={<CartOrderPage />} />
        <Route path="/cart" element={<CartOrderPage />} />
        <Route path="/auth" element={<Auth />} />
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/dashboard/*" element={<DashboardPage />} />
        <Route path="*" element={<div style={{color: 'red', fontSize: '24px', padding: '20px'}}>404 Not Found. Current path is: {window.location.pathname}</div>} />
      </Routes>
      <VisitorWelcomeModal />
    </BrowserRouter>
  </React.StrictMode>,
)
