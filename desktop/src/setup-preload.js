"use strict";
const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("setupApi", {
  get: () => ipcRenderer.invoke("setup:get"),
  set: (patch) => ipcRenderer.invoke("setup:set", patch),
  test: () => ipcRenderer.send("setup:test"),
  done: () => ipcRenderer.send("setup:done"),
});
