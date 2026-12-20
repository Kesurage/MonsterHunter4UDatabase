/* MH4U Database 2.0 — experimental PC shell (Electron).
   Serves the same offline www bundle as the Android app and wires the
   hardware-back convention (Backspace / Alt+Left) to the web layer's
   MH.androidBack(), exiting when the stack is empty. */
const { app, BrowserWindow, dialog, ipcMain } = require('electron');
const path = require('path');

app.whenReady().then(() => {
  const win = new BrowserWindow({
    width: 460, height: 920, minWidth: 380, minHeight: 600,
    backgroundColor: '#14100d', autoHideMenuBar: true, show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true, nodeIntegration: false,
      webSecurity: false  /* the offline bundle XHRs its local data files */
    }
  });
  win.removeMenu();
  win.once('ready-to-show', () => win.show());
  win.loadFile(path.join(__dirname, 'www', 'index.html'));

  win.webContents.on('before-input-event', (e, input) => {
    const back = (input.type === 'keyDown') &&
      ((input.key === 'Backspace' && !input.control && !input.alt && !input.meta) ||
       (input.key === 'Left' && input.alt));
    if (back) {
      e.preventDefault();
      win.webContents.executeJavaScript('MH.androidBack()').then(r => {
        if (r === 'exit' || r === undefined) win.close();
      }).catch(() => {});
    }
  });
});
let saveRoot = null;
ipcMain.handle('pick-folder', async () => {
  const r = await dialog.showOpenDialog({ properties: ['openDirectory'] });
  if (!r.canceled && r.filePaths.length) { saveRoot = r.filePaths[0]; return saveRoot; }
  return null;
});
ipcMain.on('save-folder', (e, f) => { saveRoot = f; });

app.on('window-all-closed', () => app.quit());
