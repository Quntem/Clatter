import { app, BrowserWindow, ipcMain, Tray } from 'electron'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import { Menu } from 'electron'
import dotenv from 'dotenv'

app.setName('Clatter')

const desktopDirectory = path.dirname(fileURLToPath(import.meta.url))
const preloadPath = path.join(desktopDirectory, 'preload.cjs')
dotenv.config({ path: path.join(desktopDirectory, '.env') })

const readUserConfig = () => {
  try {
    const configPath = path.join(app.getPath('userData'), 'config.json')
    const config = JSON.parse(readFileSync(configPath, 'utf8'))
    return config && typeof config === 'object' && !Array.isArray(config) ? config : {}
  } catch (error) {
    if (error.code !== 'ENOENT') {
      console.error('Could not read the desktop config.json:', error)
    }
    return {}
  }
}

const userConfig = readUserConfig()
const ignoreCertificateErrors = process.env.IGNORE_CERT_ERRORS === 'true' ||
  (process.env.IGNORE_CERT_ERRORS !== 'false' && userConfig.ignoreCertificateErrors === true)
if (ignoreCertificateErrors) app.commandLine.appendSwitch('ignore-certificate-errors')

const resolveAppUrl = () => {
  if (process.env.APP_URL?.trim()) return process.env.APP_URL.trim()

  if (app.isPackaged) {
    try {
      const buildConfigPath = path.join(process.resourcesPath, 'desktop-build-config.json')
      const buildConfig = JSON.parse(readFileSync(buildConfigPath, 'utf8'))
      if (typeof buildConfig.appUrl === 'string' && buildConfig.appUrl.trim()) {
        return buildConfig.appUrl.trim()
      }
    } catch (error) {
      if (error.code !== 'ENOENT') {
        console.error('Could not read the build-time desktop config:', error)
      }
    }
  }

  if (typeof userConfig.appUrl === 'string' && userConfig.appUrl.trim()) {
    return userConfig.appUrl.trim()
  }

  return 'https://clatter.work/client'
}

let isQuitting = false;

const createWindow = () => {
  const appUrl = resolveAppUrl()
  const iconPath = app.isPackaged
    ? path.join(process.resourcesPath, 'trayicon.png')
    : path.join(desktopDirectory, 'trayicon.png')

  const win = new BrowserWindow({
    width: 1400,
    height: 900,
    icon: iconPath,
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

  win.loadURL(appUrl).catch((error) => {
    console.error(`Failed to load Clatter at ${appUrl}:`, error)
    const safeUrl = appUrl.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
    win.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(`<!doctype html>
      <html><head><meta charset="utf-8"><title>Clatter unavailable</title>
      <style>body{margin:0;background:#111;color:#eee;font:16px system-ui;display:grid;place-items:center;min-height:100vh}.card{max-width:36rem;padding:2rem}h1{font-size:1.4rem}code{overflow-wrap:anywhere;color:#bbb}button{margin-top:1rem;padding:.6rem 1rem;cursor:pointer}</style></head>
      <body><main class="card"><h1>Clatter couldn’t be reached</h1><p>Check your internet connection and try again.</p><p>Address: <code>${safeUrl}</code></p><button onclick="location.href=${JSON.stringify(appUrl)}">Retry</button></main></body></html>`)}`)
  })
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
