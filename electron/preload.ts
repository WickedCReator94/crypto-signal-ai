import { contextBridge, ipcRenderer } from "electron";

contextBridge.exposeInMainWorld("cryptoApp", {
  getData: () => ipcRenderer.invoke("app:get-data"),
  getInfo: () => ipcRenderer.invoke("app:get-info"),
  notify: (title: string, body: string) => ipcRenderer.send("app:notify", { title, body })
});
