/* Save Monitor bridge for PC: same interface the Android app exposes as
   MHNative (list / read / stat a chosen save folder), implemented with
   Node fs so the same views_saves.js works on both platforms. */
const { contextBridge, ipcRenderer } = require('electron');
const fs = require('fs');
const path = require('path');

let root = null;
ipcRenderer.on('save-folder', (e, folder) => { root = folder; });

function walk(dir, rel, out, depth) {
  if (depth > 10 || out.length > 4000) return;
  let entries = [];
  try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch (err) { return; }
  for (const ent of entries) {
    if (out.length > 4000) return;
    const childRel = rel ? rel + '/' + ent.name : ent.name;
    try {
      const st = fs.statSync(path.join(dir, ent.name));
      out.push({ p: childRel, s: st.size, m: Math.floor(st.mtimeMs / 1000) });
      if (ent.isDirectory()) walk(path.join(dir, ent.name), childRel, out, depth + 1);
    } catch (err) { /* unreadable entry: skip */ }
  }
}

contextBridge.exposeInMainWorld('mh4uPC', {
  pickFolder: () => ipcRenderer.invoke('pick-folder').then(f => { root = f; return f; }),
  listFilesSync: () => { if (!root) return '[]'; const out = []; walk(root, '', out, 0); return JSON.stringify(out); },
  readFileBase64Sync: (p) => {
    if (!root) return '';
    try { return fs.readFileSync(path.join(root, p)).toString('base64'); } catch (err) { return ''; }
  },
  statFilesSync: (json) => {
    if (!root) return '[]';
    const out = [];
    try {
      for (const p of JSON.parse(json)) {
        try {
          const st = fs.statSync(path.join(root, p));
          out.push({ p, s: st.size, m: Math.floor(st.mtimeMs / 1000) });
        } catch (err) { out.push({ p, s: 0, m: 0 }); }
      }
    } catch (err) { return '[]'; }
    return JSON.stringify(out);
  }
});
