"use strict";
const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("popupApi", {
  onItem: (cb) => ipcRenderer.on("card", (_e, item) => cb(item)),
  resize: (h) => ipcRenderer.send("popup:resize", h),
  open: (id) => ipcRenderer.send("popup:open", id),
  close: (id) => ipcRenderer.send("popup:close", id),
});
