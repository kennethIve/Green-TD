import React from "react";
import ReactDOM from "react-dom/client";
import { App } from "./App";
import { TowerShowcase } from "./render/TowerShowcase";
import "./styles/war3.css";

const isShowcase = new URLSearchParams(window.location.search).has("showcase");

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    {isShowcase ? <TowerShowcase /> : <App />}
  </React.StrictMode>
);
