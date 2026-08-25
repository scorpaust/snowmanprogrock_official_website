import { useState, useEffect, type ReactElement } from "react";
import { Switch, Route, useLocation } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { initGA } from "../lib/analytics";
import { useAnalytics } from "../hooks/use-analytics";
import Navigation from "./components/Navigation";
import Footer from "./components/Footer";
import Home from "./pages/Home";
import Band from "./pages/Band";
import News from "./pages/News";
import NewsDetail from "./pages/NewsDetail";
import Events from "./pages/Events";
import Gallery from "./pages/Gallery";
import Contact from "./pages/Contact";
import Login from "./pages/admin/Login";
import Dashboard from "./pages/admin/Dashboard";
import SpotifySettings from "./pages/admin/SpotifySettings";
import NewsManagement from "./pages/admin/NewsManagement";
import EventsManagement from "./pages/admin/EventsManagement";
import GalleryManagement from "./pages/admin/GalleryManagement";
import BiographyEditor from "./pages/admin/BiographyEditor";
import UsersManagement from "./pages/admin/UsersManagement";
import ProductsManagement from "./pages/admin/ProductsManagement";
import CommentsModeration from "./pages/admin/CommentsModeration";
import ContactsManagement from "./pages/admin/ContactsManagement";
import BandMembersManagement from "./pages/admin/BandMembersManagement";
import OrdersManagement from "./pages/admin/OrdersManagement";
import Checkout from "./pages/Checkout";
import OrderConfirmation from "./pages/OrderConfirmation";
import Store from "./pages/Store";
import ProductDetail from "./pages/ProductDetail";
import CustomerAuth from "./pages/CustomerAuth";
import CustomerArea from "./pages/CustomerArea";
import NotFound from "@/pages/not-found";
import {
  getRoutePatterns,
  inferLanguageFromPath,
  isLanguage,
  type Language,
  type PublicRouteKey,
} from "@/lib/routes";

function Router({ language, setLanguage }: { language: Language; setLanguage: (lang: Language) => void }) {
  useAnalytics();
  const [location] = useLocation();
  const isAdminRoute = location.startsWith('/admin');

  useEffect(() => {
    const pathLanguage = inferLanguageFromPath(location);
    if (pathLanguage && pathLanguage !== language) {
      setLanguage(pathLanguage);
    }
  }, [language, location, setLanguage]);
  
  return (
    <>
      {!isAdminRoute && <Navigation language={language} setLanguage={setLanguage} />}
      <Switch>
        {([
          ["home", () => <Home language={language} />],
          ["band", () => <Band language={language} />],
          ["newsDetail", () => <NewsDetail language={language} />],
          ["news", () => <News language={language} />],
          ["events", () => <Events language={language} />],
          ["gallery", () => <Gallery language={language} />],
          ["contact", () => <Contact language={language} />],
          ["product", () => <ProductDetail language={language} />],
          ["checkout", () => <Checkout language={language} />],
          ["order", () => <OrderConfirmation language={language} />],
          ["store", () => <Store language={language} />],
          ["auth", () => <CustomerAuth language={language} />],
          ["account", () => <CustomerArea language={language} />],
        ] as Array<[PublicRouteKey, () => ReactElement]>).flatMap(([key, component]) =>
          getRoutePatterns(key).map(path => <Route key={`${key}:${path}`} path={path} component={component} />)
        )}
        <Route path="/admin/login" component={Login} />
        <Route path="/admin" component={Dashboard} />
        <Route path="/admin/spotify" component={SpotifySettings} />
        <Route path="/admin/noticias" component={NewsManagement} />
        <Route path="/admin/eventos" component={EventsManagement} />
        <Route path="/admin/galeria" component={GalleryManagement} />
        <Route path="/admin/biografia" component={BiographyEditor} />
        <Route path="/admin/produtos" component={ProductsManagement} />
        <Route path="/admin/encomendas" component={OrdersManagement} />
        <Route path="/admin/comentarios" component={CommentsModeration} />
        <Route path="/admin/contactos" component={ContactsManagement} />
        <Route path="/admin/membros" component={BandMembersManagement} />
        <Route path="/admin/utilizadores" component={UsersManagement} />
        <Route component={NotFound} />
      </Switch>
      {!isAdminRoute && <Footer language={language} />}
    </>
  );
}

function App() {
  const [language, setLanguage] = useState<Language>(() => {
    const pathLanguage = inferLanguageFromPath(window.location.pathname);
    if (pathLanguage) return pathLanguage;
    const savedLanguage = localStorage.getItem("language");
    if (isLanguage(savedLanguage)) return savedLanguage;
    const browserLang = navigator.language.toLowerCase();
    const browserLanguage = browserLang.split("-")[0];
    return isLanguage(browserLanguage) ? browserLanguage : "pt";
  });

  const handleLanguageChange = (nextLanguage: Language) => {
    localStorage.setItem("language", nextLanguage);
    setLanguage(nextLanguage);
  };

  useEffect(() => {
    initGA();
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <div className="min-h-screen flex flex-col">
          <main className="flex-1">
            <Router language={language} setLanguage={handleLanguageChange} />
          </main>
        </div>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
