"use strict";
// Jembatan layar update (update-gate.html) → proses utama.
const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("gateApi", {
  ready: () => ipcRenderer.send("gate:ready"),
  install: () => ipcRenderer.send("update:install"),
  quit: () => ipcRenderer.send("gate:quit"),
  onState: (cb) => ipcRenderer.on("update:state", (_e, s) => cb(s)),
});
