const { contextBridge, ipcRenderer } = require("electron")

contextBridge.exposeInMainWorld("clatterDesktop", {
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
