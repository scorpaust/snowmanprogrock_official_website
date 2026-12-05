import { lazy, Suspense, useState, useEffect, type ReactElement } from "react";
import { Switch, Route, useLocation } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { setAnalyticsConsent } from "../lib/analytics";
import { ConsentBanner } from "./components/ConsentBanner";
import { ChunkErrorBoundary } from "./components/ChunkErrorBoundary";
import { useConsent } from "./lib/consent";
const Legal = lazy(() => import("./pages/Legal"));
import { useAnalytics } from "../hooks/use-analytics";
import Navigation from "./components/Navigation";
import Footer from "./components/Footer";
import Home from "./pages/Home";
const Band = lazy(() => import("./pages/Band"));
const News = lazy(() => import("./pages/News"));
const NewsDetail = lazy(() => import("./pages/NewsDetail"));
const Events = lazy(() => import("./pages/Events"));
const Gallery = lazy(() => import("./pages/Gallery"));
const Contact = lazy(() => import("./pages/Contact"));
const Login = lazy(() => import("./pages/admin/Login"));
const Dashboard = lazy(() => import("./pages/admin/Dashboard"));
const SpotifySettings = lazy(() => import("./pages/admin/SpotifySettings"));
const NewsManagement = lazy(() => import("./pages/admin/NewsManagement"));
const EventsManagement = lazy(() => import("./pages/admin/EventsManagement"));
const GalleryManagement = lazy(() => import("./pages/admin/GalleryManagement"));
const BiographyEditor = lazy(() => import("./pages/admin/BiographyEditor"));
const UsersManagement = lazy(() => import("./pages/admin/UsersManagement"));
const ProductsManagement = lazy(() => import("./pages/admin/ProductsManagement"));
const CommentsModeration = lazy(() => import("./pages/admin/CommentsModeration"));
const ContactsManagement = lazy(() => import("./pages/admin/ContactsManagement"));
const BandMembersManagement = lazy(() => import("./pages/admin/BandMembersManagement"));
const OrdersManagement = lazy(() => import("./pages/admin/OrdersManagement"));
const Checkout = lazy(() => import("./pages/Checkout"));
const OrderConfirmation = lazy(() => import("./pages/OrderConfirmation"));
const Store = lazy(() => import("./pages/Store"));
const ProductDetail = lazy(() => import("./pages/ProductDetail"));
const CustomerAuth = lazy(() => import("./pages/CustomerAuth"));
const CustomerArea = lazy(() => import("./pages/CustomerArea"));
import NotFound from "@/pages/not-found";
import {
  getRoutePatterns,
  inferLanguageFromPath,
  isLanguage,
  type Language,
  type PublicRouteKey,
} from "@/lib/routes";

// Enquanto o código da página chega.
function PageLoading() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center" role="status" aria-live="polite">
      <span className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      <span className="sr-only">A carregar</span>
    </div>
  );
}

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
      <main id="conteudo" tabIndex={-1} className="min-h-[100svh] flex-1 outline-none">
      <ChunkErrorBoundary key={location} language={language}>
      <Suspense fallback={<PageLoading />}>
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
          ["privacy", () => <Legal language={language} page="privacy" />],
          ["terms", () => <Legal language={language} page="terms" />],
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
        <Route>{() => <NotFound language={language} />}</Route>
      </Switch>
      </Suspense>
      </ChunkErrorBoundary>
      </main>
      {!isAdminRoute && <Footer language={language} />}
      {!isAdminRoute && <ConsentBanner language={language} />}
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

  const consent = useConsent();
  useEffect(() => {
    setAnalyticsConsent(!!consent?.analytics);
  }, [consent?.analytics]);

  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <div className="min-h-screen flex flex-col">
          <div className="flex flex-1 flex-col">
            <Router language={language} setLanguage={handleLanguageChange} />
          </div>
        </div>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
