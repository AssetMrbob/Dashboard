"use strict";
// Jembatan bar tab (tabbar.html) → proses utama.
const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("tabs", {
  ready: () => ipcRenderer.send("tabs:ready"),
  activate: (id) => ipcRenderer.send("tabs:activate", id),
  close: (id) => ipcRenderer.send("tabs:close", id),
  create: () => ipcRenderer.send("tabs:new"),
  move: (id, to) => ipcRenderer.send("tabs:move", id, to),
  menu: (id) => ipcRenderer.send("tabs:menu", id),
  install: () => ipcRenderer.send("update:install"),
  onState: (cb) => ipcRenderer.on("tabs:state", (_e, s) => cb(s)),
  onUpdate: (cb) => ipcRenderer.on("update:state", (_e, s) => cb(s)),
});
