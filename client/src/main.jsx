import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import { BuilderProvider } from "./store/builderStore.js";
import "./styles.css";

createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <BuilderProvider>
      <App />
    </BuilderProvider>
  </React.StrictMode>,
);
