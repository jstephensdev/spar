import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router";
import { registerSW } from "virtual:pwa-register";
import { App } from "./app/App";
import { createPwa } from "./app/pwa";
import "./index.css";

const root = document.getElementById("root");
if (!root) throw new Error("Missing #root element");

// Saves Spar for use offline. Does nothing on the dev server.
const pwa = createPwa(registerSW, window);

createRoot(root).render(
  <StrictMode>
    <BrowserRouter>
      <App pwa={pwa} />
    </BrowserRouter>
  </StrictMode>,
);
