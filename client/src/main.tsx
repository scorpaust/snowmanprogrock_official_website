import { createRoot } from "react-dom/client";
import App from "./App";
// Letras servidas pelo próprio site: sem pedidos ao Google.
import "@fontsource/montserrat/400.css";
import "@fontsource/montserrat/500.css";
import "@fontsource/montserrat/600.css";
import "@fontsource/poppins/500.css";
import "@fontsource/poppins/600.css";
import "@fontsource/poppins/700.css";
import "@fontsource/poppins/800.css";
import "./index.css";

// Sem recarregar a página quando há versão nova: a próxima página aberta já vem atualizada.
if ("serviceWorker" in navigator && import.meta.env.PROD) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {
      // Sem service worker o site funciona na mesma.
    });
  });
}

createRoot(document.getElementById("root")!).render(<App />);
