const { app, BrowserWindow, shell } = require("electron");
const path = require("path");

let mainWindow;

function createMainWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1000,
    minHeight: 650,
    backgroundColor: "#f5f5f5",
    title: "SHREE JALARAM MARBLE Accounting",
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  mainWindow.webContents.on("did-fail-load", (event, code, description, url) => {
    console.log("LOAD ERROR:", code, description, url);
  });

  mainWindow.webContents.on("console-message", (event, level, message) => {
    console.log("APP ERROR:", message);
  });

  mainWindow.webContents.on("did-finish-load", () => {
    console.log("APP LOADED");
  });

  if (app.isPackaged) {
    mainWindow.loadFile(path.join(__dirname, "dist", "index.html"));
  } else {
    mainWindow.loadURL("http://localhost:5173");
  }

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (
      url.startsWith("https://wa.me/") ||
      url.startsWith("https://web.whatsapp.com/") ||
      url.startsWith("https://api.whatsapp.com/")
    ) {
      openWhatsApp(url);
      return { action: "deny" };
    }

    shell.openExternal(url);
    return { action: "deny" };
  });
}

function openWhatsApp(url = "https://web.whatsapp.com/") {
  const waWindow = new BrowserWindow({
    width: 1100,
    height: 820,
    title: "WhatsApp - SHREE JALARAM MARBLE",
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      partition: "persist:whatsapp"
    }
  });

  waWindow.loadURL(url);
}

app.whenReady().then(() => {
  createMainWindow();
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});