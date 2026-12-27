import { app, BrowserWindow, ipcMain, Tray } from 'electron'
import { fileURLToPath } from 'node:url'
import "dotenv/config"
import path from 'node:path'
import { Menu } from 'electron'

app.commandLine.appendSwitch('ignore-certificate-errors')

const preloadPath = fileURLToPath(new URL("./preload.cjs", import.meta.url))

let isQuitting = false;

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

    win.on('close', (event) => {
        if (!isQuitting) {
            event.preventDefault();
            win.hide();
        }
    })

    const iconPath = "./trayicon.png"

    const tray = new Tray(iconPath)

    tray.setTitle("Clatter Desktop")

    const contextMenu = Menu.buildFromTemplate([
        {
            label: "Open Clatter",
            click: () => {
                win.show()
            }
        },
        { type: 'separator' },
        {
            label: "Quit Clatter",
            click: () => {
                isQuitting = true
                app.quit()
            }
        }
    ])

    tray.setToolTip("Clatter Desktop")
    tray.setContextMenu(contextMenu)
    tray.addListener("click", () => {
        win.show()
    })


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

  ipcMain.on("clatter:quit", () => {
    isQuitting = true
    app.quit()
  })

  win.loadURL(process.env.APP_URL)
}

app.on('window-all-closed', (e) => {
  e.preventDefault();
});

app.on('before-quit', () => {
  isQuitting = true;
});

app.whenReady().then(() => {
  createWindow()
})
