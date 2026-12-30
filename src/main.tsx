import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";

// Static hosts that cannot send COOP/COEP: sw.js adds them; reload once when it takes control (if isolation still
// fails, the engine runs single-threaded).
if (!self.crossOriginIsolated && window.isSecureContext && "serviceWorker" in navigator && import.meta.env.PROD) {
  navigator.serviceWorker.register("/sw.js").then(() => navigator.serviceWorker.ready).then(() => {
    let tried = false;
    try { tried = sessionStorage.getItem("tinyasr.coi") === "1"; sessionStorage.setItem("tinyasr.coi", "1"); } catch { /* private mode */ }
    if (!tried) location.reload();
  }).catch(err => console.warn("sw.js:", err));
}

createRoot(document.getElementById("root")!).render(<StrictMode><App /></StrictMode>);
