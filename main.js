const { app, BrowserWindow, Tray, Menu, ipcMain, nativeImage } = require('electron');
const { exec } = require('child_process');
const os = require('os'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const { createServer } = require('./server');
const { startRemote } = require('./remote');

const PORT = 4455;
const SITE_URL = 'https://vitorlope.github.io/Offdesktop30/';
let tray, countdownWin, pairWin, remote, timer = null, endsAt = 0;

if (!app.requestSingleInstanceLock()) app.quit();

function getPin() {
  const file = path.join(app.getPath('userData'), 'pin.txt');
  if (!fs.existsSync(file)) fs.writeFileSync(file, String(crypto.randomInt(100000, 1000000)));
  return fs.readFileSync(file, 'utf8').trim();
}
const codeFile = () => path.join(app.getPath('userData'), 'code.txt');
function getCode() {
  if (!fs.existsSync(codeFile())) {
    const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    fs.writeFileSync(codeFile(), Array.from({ length: 10 }, () => A[crypto.randomInt(A.length)]).join(''));
  }
  return fs.readFileSync(codeFile(), 'utf8').trim();
}
function lanUrls() {
  const all = Object.values(os.networkInterfaces()).flat()
    .filter((i) => (i.family === 'IPv4' || i.family === 4) && !i.internal).map((i) => i.address);
  const priv = all.filter((a) => /^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(a));
  return (priv.length ? priv : all).map((a) => `http://${a}:${PORT}`);
}
function powerOff() {
  const cmd = process.platform === 'win32' ? 'shutdown /s /t 0'
    : process.platform === 'darwin' ? `osascript -e 'tell app "System Events" to shut down'`
    : 'systemctl poweroff';
  exec(cmd);
}
function win(file, opts) {
  const w = new BrowserWindow({ backgroundColor: '#0B0B0B', autoHideMenuBar: true, resizable: false, useContentSize: true,
    icon: path.join(__dirname, 'assets', 'icon.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.js') }, ...opts });
  w.loadFile(path.join(__dirname, 'renderer', file));
  return w;
}
const controller = {
  status: () => ({ active: !!timer, secondsLeft: timer ? Math.max(0, Math.ceil((endsAt - Date.now()) / 1000)) : 0 }),
  start(seconds) {
    this.cancel();
    endsAt = Date.now() + seconds * 1000;
    if (!countdownWin || countdownWin.isDestroyed()) {
      countdownWin = win('countdown.html', { width: 360, height: 300, alwaysOnTop: true, minimizable: false, closable: false, title: 'OffDesktop' });
    }
    const tick = () => {
      const left = Math.max(0, Math.ceil((endsAt - Date.now()) / 1000));
      if (countdownWin && !countdownWin.isDestroyed()) countdownWin.webContents.send('tick', left);
      if (left <= 0) { clearInterval(timer); timer = null; powerOff(); }
    };
    timer = setInterval(tick, 500);
    countdownWin.webContents.once('did-finish-load', tick);
    if (!countdownWin.webContents.isLoading()) tick();
  },
  cancel() {
    if (timer) { clearInterval(timer); timer = null; }
    if (countdownWin && !countdownWin.isDestroyed()) { countdownWin.setClosable(true); countdownWin.close(); }
  },
};
function showPairing() {
  if (pairWin && !pairWin.isDestroyed()) return pairWin.focus();
  pairWin = win('pairing.html', { width: 460, height: 600, resizable: true, minWidth: 420, minHeight: 520, title: 'OffDesktop - Pareamento' });
}

app.on('window-all-closed', () => {});
app.whenReady().then(() => {
  app.setLoginItemSettings({ openAtLogin: true });
  ipcMain.on('cancel', () => controller.cancel());
  ipcMain.handle('info', () => ({ pin: getPin(), urls: lanUrls(), site: SITE_URL, code: getCode().slice(0, 5) + '-' + getCode().slice(5) }));

  createServer({ getPin, controller, publicDir: path.join(__dirname, 'public') })
    .listen(PORT, '0.0.0.0');
  remote = startRemote({ getCode, controller });

  tray = new Tray(nativeImage.createFromPath(path.join(__dirname, 'assets', 'icon.png')));
  tray.setToolTip('OffDesktop');
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'Mostrar código de pareamento', click: showPairing },
    { label: 'Cancelar desligamento', click: () => controller.cancel() },
    { label: 'Gerar novo código', click: () => {
      fs.unlinkSync(codeFile()); remote.restart();
      if (pairWin && !pairWin.isDestroyed()) pairWin.reload(); else showPairing();
    } },
    { type: 'separator' },
    { label: 'Sair', click: () => app.exit(0) },
  ]));
  showPairing();
});
