import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { ErrorBoundary } from "./components/ErrorBoundary";
import "./styles.css";
import "./improvements.css";
import { initializeLocale } from "./lib/locale-client";
import { initializePair } from "./lib/language-client";
await initializeLocale().catch(() => {});
await initializePair().catch(() => {});
ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </React.StrictMode>,
);
