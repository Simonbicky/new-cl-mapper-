import { createRoot } from "react-dom/client";
import { App } from "./App";
import { OutputApp } from "./live/OutputApp";
import { RemoteApp } from "./live/RemoteApp";
import { OneTab } from "./store/OneTab";
import { startOffline } from "./offline/offline";
import "./modes/fx/fonts.css";
import "./shell/tokens.css";

// #output = projector window on the same device; #remote=CODE = remote control phone
const h = location.hash;
const remote = h.match(/^#remote=([A-Za-z0-9]+)/);
createRoot(document.getElementById("root")!).render(h === "#output" ? <OutputApp /> : remote ? <RemoteApp code={remote[1].toUpperCase()} /> : <OneTab><App /></OneTab>);
if (import.meta.env.PROD) startOffline();
window.addEventListener("hashchange", () => location.reload());
