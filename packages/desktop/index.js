import { app, BrowserWindow, ipcMain } from 'electron'
import { fileURLToPath } from 'node:url'
import "dotenv/config"
import path from 'node:path'

app.commandLine.appendSwitch('ignore-certificate-errors')

const preloadPath = fileURLToPath(new URL("./preload.cjs", import.meta.url))

const createWindow = () => {
  const win = new BrowserWindow({
    width: 1400,
    height: 900,
    titleBarStyle: "hidden",
    titleBarOverlay: {
      height: 39,
    },
    webPreferences: {
      preload: preloadPath,
    },
  })

    win.webContents.setWindowOpenHandler(({ url }) => {
        return {
            action: 'allow',
            overrideBrowserWindowOptions: {
                titleBarStyle: "hidden",
                titleBarOverlay: {
                    height: 39,
                },
                webPreferences: {
                    preload: preloadPath,
                },
            }
        };
    });

    const iconPath = "./trayicon.png"


  ipcMain.on("clatter:set-titlebar-theme", (event, colors) => {
    const senderWindow = BrowserWindow.fromWebContents(event.sender)
    if (!senderWindow) return
    if (
      typeof colors?.color !== "string" ||
      typeof colors?.symbolColor !== "string"
    ) {
      return
    }

    senderWindow.setTitleBarOverlay({
      height: 39,
      color: colors.color,
      symbolColor: colors.symbolColor,
    })
  })

  win.loadURL(process.env.APP_URL)
}

app.whenReady().then(() => {
  createWindow()
})
