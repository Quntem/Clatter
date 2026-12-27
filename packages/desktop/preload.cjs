const { contextBridge, ipcRenderer } = require("electron")

contextBridge.exposeInMainWorld("clatterDesktop", {
  quit() {
    ipcRenderer.send("clatter:quit")
  },
  setTitleBarTheme(colors) {
    if (
      typeof colors?.color !== "string" ||
      typeof colors?.symbolColor !== "string"
    ) {
      return
    }

    ipcRenderer.send("clatter:set-titlebar-theme", {
      color: colors.color,
      symbolColor: colors.symbolColor,
    })
  },
})
