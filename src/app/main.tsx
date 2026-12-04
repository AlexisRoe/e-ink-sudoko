import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "@/app/app.component";
import { closeStaleDailies, createAppServices, loadAppServices } from "@/app/app-services";
import { registerServiceWorker } from "@/app/sw-registration";
import { installTrustedTypesPolicy } from "@/app/trusted-types";

// Must exist before the first script URL (service worker, generator worker) reaches the DOM.
installTrustedTypesPolicy();

const root = document.getElementById("root");
if (root) {
  const services = createAppServices();
  await loadAppServices(services);
  closeStaleDailies(services, Date.now());

  createRoot(root).render(
    <StrictMode>
      <App services={services} />
    </StrictMode>,
  );

  void registerServiceWorker();
}
