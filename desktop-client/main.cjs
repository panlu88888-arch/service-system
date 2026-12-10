const { app, BrowserWindow, Menu, session, shell } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const { SITE, classifyPopup, isAppUrl } = require('./navigation.cjs');

const smoke = process.argv.includes('--smoke-test') && process.env.SHIGAN_SMOKE_RESULT;
if (smoke) app.setPath('userData', path.join(path.dirname(smoke), 'smoke-profile'));
const webPreferences = { sandbox: true, contextIsolation: true, nodeIntegration: false, webviewTag: false, devTools: !app.isPackaged };
const icon = path.join(__dirname, 'app-icon.png');
let mainWindow;

app.setAppUserModelId('com.shigan.kefu');
app.on('web-contents-created', (_, contents) => {
  const blockExternalNavigation = (event, url) => {
    if (!isAppUrl(url)) event.preventDefault();
  };
  contents.on('will-navigate', blockExternalNavigation);
  contents.on('will-redirect', blockExternalNavigation);
  contents.on('will-attach-webview', event => event.preventDefault());
  contents.setWindowOpenHandler(({ url }) => {
    switch (classifyPopup(url)) {
      case 'in-app': return { action: 'allow', overrideBrowserWindowOptions: { autoHideMenuBar: true, icon, webPreferences } };
      case 'external': void shell.openExternal(url).catch(() => {}); break;
    }
    return { action: 'deny' };
  });
});

function loadProduction() {
  if (!mainWindow?.isDestroyed()) return mainWindow?.loadURL(`${SITE}/`).catch(() => {});
}

function start() {
  session.defaultSession.setPermissionCheckHandler(() => false);
  session.defaultSession.setPermissionRequestHandler((_contents, _permission, callback) => callback(false));
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { label: '页面', submenu: [
      { label: '返回', accelerator: 'Alt+Left', click: (_item, win) => {
        const history = win?.webContents?.navigationHistory;
        if (history?.canGoBack()) history.goBack();
      } },
      { label: '刷新当前页', accelerator: 'Ctrl+R', click: (_item, win) => {
        if (win === mainWindow && !isAppUrl(mainWindow.webContents.getURL())) void loadProduction();
        else win?.reload();
      } },
      { label: '返回客服工作台', click: () => { void loadProduction(); } },
    ] },
    { label: '编辑', submenu: [
      { role: 'undo', label: '撤销' }, { role: 'redo', label: '重做' }, { type: 'separator' },
      { role: 'cut', label: '剪切' }, { role: 'copy', label: '复制' }, { role: 'paste', label: '粘贴' },
      { role: 'selectAll', label: '全选' },
    ] },
  ]));
  mainWindow = new BrowserWindow({ title: '视感客服', icon, width: 1440, height: 900, minWidth: 720, minHeight: 560, backgroundColor: '#f3f4f6', show: !smoke, webPreferences });
  mainWindow.on('page-title-updated', event => event.preventDefault());
  mainWindow.webContents.on('did-fail-load', (_event, code, _description, _url, isMainFrame) => {
    if (isMainFrame && code !== -3 && !smoke) void mainWindow.loadFile(path.join(__dirname, 'offline.html')).catch(() => {});
  });
  if (smoke) {
    const writeResult = (result, code) => { fs.writeFileSync(smoke, JSON.stringify(result)); app.exit(code); };
    const timeout = setTimeout(() => writeResult({ success: false, reason: 'timeout' }, 1), 45000);
    mainWindow.webContents.on('did-finish-load', async () => {
      const url = mainWindow.webContents.getURL();
      if (!isAppUrl(url)) return;
      try {
        const form = await mainWindow.webContents.executeJavaScript(`new Promise(resolve => {
          const deadline = Date.now() + 15000;
          const timer = setInterval(() => {
            if (document.querySelector('input[type=password]') || Date.now() > deadline) {
              clearInterval(timer);
              resolve({ login: !!document.querySelector('input[type=password]'), nodeExposed: typeof require !== 'undefined' });
            }
          }, 150);
        })`);
        clearTimeout(timeout);
        const success = form.login && !form.nodeExposed;
        writeResult({ success, url, ...form }, success ? 0 : 1);
      } catch (error) { clearTimeout(timeout); writeResult({ success: false, reason: String(error) }, 1); }
    });
    void mainWindow.loadURL(`${SITE}/login`).catch(error => { clearTimeout(timeout); writeResult({ success: false, reason: String(error) }, 1); });
  } else {
    void loadProduction();
  }
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (mainWindow?.isMinimized()) mainWindow.restore(); mainWindow?.focus(); });
  app.whenReady().then(start);
  app.on('window-all-closed', () => app.quit());
}
