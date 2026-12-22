/* MH4U Database 3.0 — Save Status: point the app at your real save folder
   (the 4u-native port's folder, a Checkpoint/JKSM dump, or a Citra/Azahar
   user folder) and it decrypts user1..3 and tracks hunter, gear, quest
   progress, the item box, weapon usage and hunting records live.
   Field offsets follow svanheulen's MH4U user1 format; save ids are
   translated to database entries through the community item/equipment
   enums shipped as data files. READ-ONLY: the app never writes. */
'use strict';

var MHSave = {
  folder: null,      /* { label, describe } */
  files: null,      /* [{p,s,m}] relative paths under the folder */
  timer: null,
  dataDirs: null,    /* [{ dir, region, slots: {user1:{p,s,m}, ...} }] */
  maps: null        /* { items, equip, skills } from the enum data files */
};

MHSave._onPick = function (ok) { MHSave._pending && MHSave._pending(ok); };

/* called by the app shell whenever the activity resumes (the Android
   side pokes this after you come back from the All-files-access screen):
   if access was granted while away and we had no root yet, look again
   right away instead of waiting for a manual re-check */
MHSave._onResume = function () {
  if (MHSave.native() !== 'android') return;
  if (MHSave.mode.type !== 'none') return;
  var m = null;
  try { m = JSON.parse(MHNative.getSaveMode()); } catch (e) { return; }
  MHSave.mode.granted = !!m.granted;
  if (m && m.mode !== 'none') { MH.go('#/saves'); MH.route(false); return; }
  if (MHSave.mode.granted) {
    try { MHNative.rescanAsync(); } catch (e) {}
  }
};

MHSave.native = function () {
  if (window.MHNative && MHNative.listFiles) return 'android';
  if (window.mh4uPC && mh4uPC.listFiles) return 'pc';
  return null;
};

MHSave.pick = function (cb) {
  var plat = MHSave.native();
  if (plat === 'android') { MHSave._pending = cb; MHNative.pickFolder(); }
  else if (plat === 'pc') { mh4uPC.pickFolder().then(function (f) { cb(f ? 'ok' : 'cancel'); }); }
  else cb(null);
};

/* how the save folder is reached: 'direct' reads it with plain file
   access exactly as the 4u-native port does (its own permission and
   folder layout), 'saf' is the storage-picker fallback, 'none' = not set */
MHSave.mode = { type: 'none', root: null, granted: false };

MHSave.list = function () {
  var raw;
  if (MHSave.native() === 'android') {
    raw = (MHSave.mode.type === 'direct') ? MHNative.listFilesDirect(MHSave.mode.root) : MHNative.listFiles();
  } else { raw = mh4uPC.listFilesSync(); }
  try { return JSON.parse(raw); } catch (e) { return []; }
};

MHSave.read = function (p) {
  var raw;
  if (MHSave.native() === 'android') {
    raw = (MHSave.mode.type === 'direct') ? MHNative.readFileBase64Direct(MHSave.mode.root, p) : MHNative.readFileBase64(p);
  } else { raw = mh4uPC.readFileBase64Sync(p); }
  return raw ? MHSave._b64(raw) : null;
};

MHSave.stat = function (paths) {
  var raw;
  if (MHSave.native() === 'android') {
    raw = (MHSave.mode.type === 'direct') ? MHNative.statFilesDirect(MHSave.mode.root, JSON.stringify(paths)) : MHNative.statFiles(JSON.stringify(paths));
  } else { raw = mh4uPC.statFilesSync(JSON.stringify(paths)); }
  try { return JSON.parse(raw); } catch (e) { return []; }
};

/* decide how to reach the save: a direct root chosen before, the SAF
   folder picked before, or neither — then find one on our own the way
   the port's own settings do (khorne-ports, the port's folder, any
   export or dump on the storage) */
MHSave.init = function (cb) {
  if (MHSave.native() !== 'android') { MHSave.mode.type = 'saf'; MHSave.refresh(); cb && cb(); return; }
  var m = null;
  try { m = JSON.parse(MHNative.getSaveMode()); } catch (e) {}
  if (!m) { MHSave.mode.type = 'saf'; MHSave.refresh(); cb && cb(); return; }
  MHSave.mode.granted = !!m.granted;
  if (m.mode === 'direct' && m.root) {
    MHSave.mode.type = 'direct'; MHSave.mode.root = m.root;
    MHSave.refresh(); cb && cb(); return;
  }
  if (m.mode === 'saf') { MHSave.mode.type = 'saf'; MHSave.refresh(); cb && cb(); return; }
  /* nothing chosen yet: with access granted, the bridge looks for the save
     in the background (it never blocks on the bridge thread) and calls
     MHSave._onScan with what it found */
  MHSave.mode.type = 'none'; MHSave.mode.root = null;
  MHSave._afterScan = cb;
  if (MHSave.mode.granted) {
    try { MHNative.scanAsync(); return; } catch (e) {}
  }
  cb && cb();
};

/* the bridge's background scan came back (a JSON array of folder paths) */
MHSave._onScan = function (rootsJson) {
  var roots = [];
  try { roots = JSON.parse(rootsJson); } catch (e) {}
  if (roots.length) {
    var pick = roots[0];
    var ok = false;
    try { ok = MHNative.setDirectRoot(pick); } catch (e) {}
    if (ok) {
      MHSave.mode.type = 'direct'; MHSave.mode.root = pick;
      MHSave.refresh(function () { MH.go('#/saves'); MH.route(false); });
      return;
    }
  }
  var cb = MHSave._afterScan;
  MHSave._afterScan = null;
  cb && cb();
};

/* forget the choice and look for the save again from scratch — both the
   direct root AND a previously picked SAF folder, so a wrong pick can
   always be undone (the folder choice is never permanent) */
MHSave.rescan = function (cb) {
  if (MHSave.native() === 'android') {
    try { MHNative.clearDirectRoot(); } catch (e) {}
    try { MHNative.forgetFolder(); } catch (e) {}
  }
  MHSave.mode.type = 'none'; MHSave.mode.root = null;
  MHSave.files = null; MHSave.dataDirs = null;
  var m = null;
  try { m = JSON.parse(MHNative.getSaveMode()); } catch (e) {}
  MHSave.mode.granted = m ? !!m.granted : false;
  MHSave._afterScan = cb;
  if (MHSave.mode.granted) {
    try { MHNative.rescanAsync(); return; } catch (e) {}
  }
  cb && cb();
};

/* the CHANGE FOLDER button: same as rescan, phrased for the user */
MHSave.changeFolder = function (cb) { MHSave.rescan(cb); };

MHSave._b64 = function (s) {
  var bin = atob(s), u8 = new Uint8Array(bin.length);
  for (var i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
  return u8;
};

/* everything the Save Status panels read: the save enum maps plus the
   database blocks the section draws its rows from (quests, items,
   monsters, arena). Views elsewhere load these lazily — this section
   must not assume another section was opened first. */
MHSave.loadAll = function () {
  return MHSave.loadMaps().then(function () {
    return DB.ensure(['quests', 'items', 'monsters', 'arena']);
  });
};

/* the view never spins forever: any load or render failure shows a card */
function renderError(view, e) {
  view.innerHTML = '<div class="card"><div class="card-title">' + icon('book') + 'Save Status</div>' +
    '<div class="hint">Something went wrong while reading the save folder.</div>' +
    '<div class="hint" style="color:#c9a35b">' + esc(String(e && e.message ? e.message : e)) + '</div>' +
    '<button class="btn ghost" id="sv-retry" style="margin-top:10px">' + icon('up') + ' TRY AGAIN</button></div>';
  var b = view.querySelector('#sv-retry') || document.getElementById('sv-retry');
  if (b) b.onclick = function () { MH.go('#/saves'); MH.route(false); };
}

/* save enum -> database translation (community item / equipment tables) */
MHSave.loadMaps = function () {
  if (MHSave.maps) return Promise.resolve(MHSave.maps);
  return all([getJSON('data/save_item_map.json'), getJSON('data/save_equip_map.json'), getJSON('data/save_skill_map.json'),
    getJSON('data/save_jewel_map.json'), getJSON('data/save_gq_tables.json')])
    .then(function (rs) {
      MHSave.maps = { items: rs[0], equip: rs[1], skills: rs[2], jewels: rs[3], gq: rs[4] };
      return MHSave.maps;
    });
};

MHSave.itemName = function (id) {
  var e = MHSave.maps && MHSave.maps.items[id];
  if (!e) return null;
  return { name: e[0], dbId: e[1] || 0 };
};

/* equipment record -> { kind, cls/slot, name, dbId } or null */
MHSave.equipInfo = function (e) {
  if (!e || !MHSave.maps) return null;
  if (e.t >= 7 && e.t <= 20) {
    var list = MHSave.maps.equip[e.t];
    var entry = list && list[e.id] ? list[e.id] : null;
    return { kind: 'weapon', cls: MH4U.WEAPON_TYPE[e.t], name: entry ? entry[0] : 'Weapon #' + e.id, dbId: entry ? entry[1] || 0 : 0 };
  }
  if (e.t >= 1 && e.t <= 5) {
    var list2 = MHSave.maps.equip[e.t];
    var entry2 = list2 && list2[e.id] ? list2[e.id] : null;
    return { kind: 'armor', slot: MH4U.ARMOR_TYPE[e.t], name: entry2 ? entry2[0] : 'Armor #' + e.id, dbId: entry2 ? entry2[1] || 0 : 0 };
  }
  return null;
};

/* jewel enum id (mh4edit's list) -> decoration name + database id */
MHSave.jewelName = function (jid) {
  var j = MHSave.maps && MHSave.maps.jewels[jid];
  return j ? { name: j[0], dbId: j[1] || 0 } : null;
};

/* guild quest record -> label with its monsters and weapon bias */
MHSave.gqLabel = function (q) {
  if (!MHSave.maps || !MHSave.maps.gq || !q) return '';
  var gq = MHSave.maps.gq;
  var parts = [];
  var mA = gq.monsters[q.monA], mB = gq.monsters[q.monB];
  if (mA && mA !== 'None') parts.push(mB && mB !== 'None' ? mA + ' + ' + mB : mA);
  var bias = gq.weaponBias[q.bias];
  if (bias) parts.push(bias + ' bias');
  return parts.join(' \u00B7 ');
};

/* weapon honing byte -> its name */
MHSave.honingName = function (b) {
  var gq = MHSave.maps && MHSave.maps.gq;
  if (!gq) return null;
  for (var i = 0; i < gq.honing.length; i++) if (gq.honing[i][0] === b) return gq.honing[i][1];
  return null;
};

/* kinsect species byte -> its name (jvrs-0's kinsect table) */
MHSave.kinsectName = function (b) {
  var gq = MHSave.maps && MHSave.maps.gq;
  if (!gq || b === undefined || b === null) return null;
  var k = gq.kinsects[b];
  return k ? k.split(' \u00B7 ')[0] : null;
};

MHSave.skillName = function (id) {
  if (!MHSave.maps || !MHSave.maps.skills[id]) return null;
  var nm = MHSave.maps.skills[id];
  return nm === '<null>' ? null : nm;
};

/* find save data directories in a listed folder: the 4u-native / Citra /
   Checkpoint layout sdmc/Nintendo 3DS/<id0>/<id1>/title/00040000/<game>/data/
   00000001/ (system + user1..3), or the same files picked directly */
MHSave.detect = function (files) {
  var byName = {};
  for (var i = 0; i < files.length; i++) byName[files[i].p] = files[i];
  var dirs = {};
  var re = /(^|\/)(?:sdmc\/)?(?:Nintendo 3DS\/[^/]+\/[^/]+\/)?title\/00040000\/(00126300|00126100|0011d700)\/data\/00000001\/(user[123]|system)$/;
  var direct = /(^|\/)(user[123]|system)$/;
  for (var p in byName) {
    var m = p.match(re), d, game = null;
    if (m) { d = p.slice(0, p.length - m[3].length - 1); game = m[2]; }
    else if (direct.test(p) && (byName[p.replace(/user[123]$/, 'system')] || byName[p].s === 81408)) {
      /* bare files: the picked folder IS the save folder — no separator to strip */
      d = p.indexOf('/') === -1 ? '' : p.slice(0, p.lastIndexOf('/'));
    }
    else continue;
    if (!dirs[d]) dirs[d] = { dir: d, game: game, slots: {} };
    if (!game) dirs[d].game = null;
    var nm = d ? p.slice(d.length + 1) : p;
    dirs[d].slots[nm] = byName[p];
  }
  var out = [];
  for (var k in dirs) {
    if (dirs[k].slots.user1) out.push(dirs[k]);
  }
  return out;
};

MHSave.refresh = function (cb) {
  MHSave.files = MHSave.list();
  MHSave.dataDirs = MHSave.detect(MHSave.files);
  cb && cb();
};

/* live sync: poll the save files' mtimes while the section is open */
MHSave.watch = function (onChange) {
  MHSave.stop();
  MHSave.timer = setInterval(function () {
    var paths = [];
    for (var d = 0; d < (MHSave.dataDirs || []).length; d++) {
      var sl = MHSave.dataDirs[d].slots;
      for (var nm in sl) paths.push(sl[nm].p);
    }
    if (!paths.length) return;
    var st = MHSave.stat(paths), changed = false;
    for (var i = 0; i < st.length; i++) {
      for (var j = 0; j < MHSave.files.length; j++) {
        if (MHSave.files[j].p === st[i].p && MHSave.files[j].m !== st[i].m) {
          MHSave.files[j] = st[i]; changed = true;
        }
      }
    }
    if (changed) { MHSave.dataDirs = MHSave.detect(MHSave.files); onChange(); }
  }, 5000);
};
MHSave.stop = function () {
  if (MHSave.timer) { clearInterval(MHSave.timer); MHSave.timer = null; }
};

/* game is running right now? the port rewrites its in-use marker every
   few minutes while it has the save open and stamps closed= when it
   leaves, so a marker is only live while fresh and not closed */
MHSave.inUse = function () {
  if (!MHSave.files) return false;
  var best = 0, bestClosed = 0;
  for (var i = 0; i < MHSave.files.length; i++) {
    if (!/(^|\/)(\.mh4u-in-use|mh4u-in-use\.txt)$/.test(MHSave.files[i].p)) continue;
    var txt = MHSave._text(MHSave.files[i].p);
    var t = /time=(\d+)/.exec(txt), c = /closed=(\d+)/.exec(txt);
    var tv = t ? parseInt(t[1], 10) : 0;
    if (tv > best) { best = tv; bestClosed = c ? parseInt(c[1], 10) : 0; }
  }
  if (!best) return false;
  var now = Date.now() / 1000;
  return bestClosed < best && (now - best) < 15 * 60;
};

MHSave._text = function (p) {
  var b = MHSave.read(p);
  if (!b) return '';
  var out = '';
  for (var i = 0; i < b.length && i < 512; i++) out += String.fromCharCode(b[i]);
  return out;
};

/* ---------------------------------------------------------- the section */

Views.saves = function (view) {
  var plat = MHSave.native();
  var st = MH.state.savesSel || (MH.state.savesSel = { dir: null, slot: 1 });
  if (!plat) {
    view.innerHTML = '<div class="card"><div class="card-title">' + icon('book') + 'Save Status</div>' +
      '<div class="hint">The Save Status needs the Android app or the PC build — it reads your real save folder.</div></div>';
    return;
  }
  view.innerHTML = loading();
  MHSave.init(function () {
    if (MHSave.mode.type === 'none') {
      view.innerHTML = noRootCard();
      MHSave._bindNone(view);
      return;
    }
    MHSave.refresh(function () {
    if (!MHSave.dataDirs.length) {
      var seen = MHSave.files || [];
      var sample = seen.slice(0, 4).map(function (f) { return esc(f.p) + ' (' + (f.s ? Math.round(f.s / 1024) + ' KB' : 'empty') + ')'; }).join(' \u00B7 ');
      view.innerHTML = '<div class="card"><div class="card-title">' + icon('book') + 'Save Status</div>' +
        '<div class="hint" style="margin-bottom:8px">No MH4U save data found in this folder yet.</div>' +
        '<div class="kv"><div class="k">What it reads</div><div class="v">A folder holding <span class="gold">user1</span> (an 80 KB MH4U save) with its <span class="gold">system</span> file — that folder itself, or any folder above it (sdmc, the port\u2019s folder, a Checkpoint/JKSM dump, a Citra/Azahar user folder).</div></div>' +
        (seen.length ? '<div class="kv"><div class="k">This folder holds</div><div class="v small">' + seen.length + ' files \u2014 ' + sample + '</div></div>' : '') +
        '<div class="hint" style="margin-top:8px">Not sure? Point it at the folder that directly contains <span class="gold">user1</span>.</div>' +
        '<div style="display:-webkit-flex;display:flex;gap:8px;margin-top:10px">' +
        '<button class="btn gold" id="sv-change" style="-webkit-flex:1;flex:1">' + icon('search') + ' CHANGE FOLDER</button>' +
        '<button class="btn" id="sv-pick" style="-webkit-flex:1;flex:1">' + icon('up') + ' PICK A FOLDER</button></div></div>';
      MHSave._bindChange(view);
      MHSave._bindPick(view);
      return;
    }
    MHSave.loadAll().then(render).catch(function (e) { renderError(view, e); });
    });
  });

  function fmtTime(secs) {
    if (!secs) return '\u2014';
    var h = Math.floor(secs / 3600), m = Math.floor(secs / 60) % 60;
    return h + 'h ' + m + 'm';
  }

  function parseSlot(dir, n) {
    var f = dir.slots['user' + n];
    if (!f || f.s < 512) return null;
    var raw = MHSave.read(f.p);
    if (!raw) return null;
    return MH4U.decryptUser(raw);
  }

  /* the in-game monster book order — verified against community hunting-log
     parsers that matched kills and captures on real saves (PurpleShad0w's
     MH4U tooling). Log slots 0-67 are these species in this order; the
     remaining slots hold the rare variants (apex forms and event species). */
  /* The monster log's 83 slots are the game's large-monster table in its own
     order — the same order as this app's monster ids 24..106 (the original
     database was built from the game's data, small species 1-23 first, the
     83 large ones after them; 24-106 is exactly 83 species, matching the
     save's log one to one) */
  var LOG_INDEX = null;
  function logIndex() {
    if (LOG_INDEX) return LOG_INDEX;
    var large = (DB._vals.monsters || []).filter(function (m) { return m.id >= 24; });
    large.sort(function (a, b) { return a.id - b.id; });
    LOG_INDEX = large;
    return LOG_INDEX;
  }

  function hunterTier(hu) {
    if (hu.quests.gRank > 0) return { t: 'G', label: 'G-RANK HUNTER', cls: 'g' };
    if (hu.quests.guildHigh > 0) return { t: 'HR', label: 'HIGH RANK', cls: 'hr' };
    return { t: 'LR', label: 'LOW RANK', cls: 'lr' };
  }

  function render() {
    var dirs = MHSave.dataDirs;
    if (st.dir === null || !dirs[st.dir]) st.dir = 0;
    var dir = dirs[st.dir];
    var h = '';

    /* folder + live status: in direct mode the real absolute path */
    var isDirect = MHSave.mode.type === 'direct';
    h += '<div class="card"><div class="card-title">' + icon('book') + 'Save Status</div>' +
      '<div class="kv"><div class="k">Folder</div><div class="v small" style="word-break:break-all">' + (isDirect ? esc(MHSave.mode.root) : esc(dir.dir || '(root)')) + '</div></div>' +
      (isDirect ? '<div class="kv"><div class="k">Source</div><div class="v gold">Read directly, like the port itself — found and opened with no picking.</div></div>' : '') +
      '<div class="kv"><div class="k">Region</div><div class="v">' + (dir.game === '00126100' ? 'Europe' : dir.game === '00126300' ? 'USA' : 'Auto') + '</div></div>' +
      (MHSave.inUse()
        ? '<div class="kv"><div class="k">Status</div><div class="v gold">The 4u-native port has the game open right now — changes show up here live.</div></div>'
        : '<div class="kv"><div class="k">Status</div><div class="v">Watching the folder — saves update here within seconds.</div></div>') +
      '<div style="display:-webkit-flex;display:flex;gap:8px;margin-top:10px">' +
      '<button class="btn" id="sv-change" style="-webkit-flex:1;flex:1">' + icon('search') + ' CHANGE FOLDER</button>' +
      '<button class="btn ghost" id="sv-re" style="-webkit-flex:1;flex:1">' + icon('up') + ' RE-READ NOW</button></div></div>';

    /* slot tabs */
    if (dirs.length > 1) {
      h += '<div class="chip-row">';
      for (var d = 0; d < dirs.length; d++) {
        h += '<span class="chip small' + (d === st.dir ? ' active' : '') + '" data-dir="' + d + '">' + esc(dirs[d].dir.slice(-24) || 'root') + '</span>';
      }
      h += '</div>';
    }
    h += '<div class="chip-row" id="sv-slots">';
    for (var s = 1; s <= 3; s++) {
      h += '<span class="chip small' + (st.slot === s ? ' active' : '') + '" data-slot="' + s + '">HUNTER ' + s + '</span>';
    }
    h += '</div>';

    var dec = parseSlot(dir, st.slot);
    var boxHu = null;
    if (!dec) {
      var sf = dir.slots['user' + st.slot];
      h += '<div class="card"><div class="hint">Hunter slot ' + st.slot + ' is empty or unreadable.</div>' +
        (sf ? '<div class="kv" style="margin-top:8px"><div class="k">File</div><div class="v small">' + esc(sf.p) + ' \u2014 ' + sf.s.toLocaleString() + ' bytes</div></div>' : '') +
        '<div class="hint" style="margin-top:6px">An unused slot reads 0 bytes \u2014 that is fine. A raw cartridge .sav dump (encrypted with your console\u2019s unique keys) can never be read here; the 4u-native port\u2019s own save always opens. If this slot should have a hunter, tap <b>Change folder</b> above and point it straight at the folder containing user1.</div></div>';
    } else {
      var hu = MH4U.parseUser(dec.data);
      boxHu = hu;
      var quests = DB._vals.quests;
      var arena = DB._vals.arena || [];  /* arena.json: 16 fixed + challenge quests */
      var tier = hunterTier(hu);

      /* totals per category from the quest database */
      var totals = { caravanLow: 0, caravanHigh: 0, guildLow: 0, guildHigh: 0, gRank: 0 };
      for (var q = 0; q < quests.length; q++) {
        var qq = quests[q];
        if (qq.hub === 'Caravan') { if (qq.stars <= 5) totals.caravanLow++; else totals.caravanHigh++; }
        else if (qq.hub === 'Guild') { if (qq.stars <= 3) totals.guildLow++; else if (qq.stars <= 7) totals.guildHigh++; else totals.gRank++; }
      }
      function pct(n, t) { return t ? Math.round(n / t * 100) : 0; }
      function bar(label, n, t) {
        return '<div class="kv"><div class="k">' + label + '</div><div class="v" style="-webkit-flex:1;flex:1">' +
          MH.pbar(pct(n, t)) + '</div></div>';
      }

      /* hunter card */
      h += '<div class="card"><div class="row" style="border-bottom:1px solid var(--line)">' +
        slotImg('icons_monster/MH4U-Rathalos_Icon.png', 'lg', 'claw') +
        '<div class="r-main"><div class="r-name" style="font-size:16px">' + esc(hu.name || 'Hunter') + ' <span class="badge ' + tier.cls + '">' + tier.label + '</span></div>' +
        '<div class="r-sub">HR ' + hu.hr + (hu.cardHr && hu.cardHr !== hu.hr ? ' \u00B7 guild card ' + hu.cardHr : '') + '</div></div></div>' +
        '<div class="statline" style="margin-top:10px">' +
        '<div class="stat"><div class="s-v">' + fmtTime(hu.playSeconds || hu.cardPlay) + '</div><div class="s-l">Play Time</div></div>' +
        '<div class="stat"><div class="s-v">' + hu.funds.toLocaleString() + 'z</div><div class="s-l">Zenny</div></div>' +
        '<div class="stat"><div class="s-v">' + hu.caravanPts.toLocaleString() + '</div><div class="s-l">Caravan Pts</div></div>' +
        '<div class="stat"><div class="s-v">' + hu.hrp.toLocaleString() + '</div><div class="s-l">HR Points</div></div></div>' +
        (hu.unity ? '<div class="kv" style="margin-top:8px"><div class="k">Unity</div><div class="v">Lv ' + hu.unity + ' \u00B7 ' + hu.streetpass + ' StreetPass tags</div></div>' : '') +
        (hu.greeting ? '<div class="kv"><div class="k">Greeting</div><div class="v">\u201C' + esc(hu.greeting) + '\u201D</div></div>' : '') +
        '</div>';

      /* guild card — the card the game itself shows other hunters */
      h += '<div class="card" style="border:1px solid #3d3324;background:linear-gradient(160deg,#241d12,#1a150d)">' +
        '<div class="card-title">' + icon('scroll') + 'Guild Card</div>' +
        '<div class="row" style="border-bottom:1px solid var(--line)">' +
        slotImg('icons_monster/MH4U-Palico_Icon.png', 'lg', 'claw') +
        '<div class="r-main"><div class="r-name" style="font-size:15px;color:#f1dfb2">' + esc(hu.cardName || hu.name || 'Hunter') + '</div>' +
        '<div class="r-sub">HR ' + (hu.cardHr || hu.hr) + ' \u00B7 ' + tier.label + '</div></div>' +
        '<div class="r-side" style="text-align:right"><span class="gold" style="font-size:13px">' + fmtTime(hu.playSeconds) + '</span><br><span class="muted small">played</span></div></div>' +
        '<div class="statline" style="margin-top:10px">' +
        '<div class="stat"><div class="s-v">' + hu.quests.caravanLow + '</div><div class="s-l">Caravan LR</div></div>' +
        '<div class="stat"><div class="s-v">' + hu.quests.caravanHigh + '</div><div class="s-l">Caravan HR</div></div>' +
        '<div class="stat"><div class="s-v">' + hu.quests.guildLow + '</div><div class="s-l">Hall LR</div></div>' +
        '<div class="stat"><div class="s-v">' + hu.quests.guildHigh + '</div><div class="s-l">Hall HR</div></div>' +
        '<div class="stat"><div class="s-v">' + hu.quests.gRank + '</div><div class="s-l">G Rank</div></div></div>' +
        '<div class="statline" style="margin-top:6px">' +
        '<div class="stat"><div class="s-v">' + hu.awards + '</div><div class="s-l">Awards</div></div>' +
        '<div class="stat"><div class="s-v">' + hu.quests.arena + '</div><div class="s-l">Arena Cleared</div></div>' +
        '<div class="stat"><div class="s-v">' + hu.arenaTried.length + '/' + (arena.length || 16) + '</div><div class="s-l">Arena Records</div></div>' +
        '<div class="stat"><div class="s-v">' + hu.guildQuestLevels.length + '</div><div class="s-l">Guild Quests</div></div></div>' +
        ((hu.cardFirstTitle || hu.cardLastTitle || hu.cardMidTitle) ? '<div class="kv" style="margin-top:8px"><div class="k">Titles</div><div class="v">' + hu.cardFirstTitle + ' / ' + hu.cardMidTitle + ' / ' + hu.cardLastTitle + ' <span class="muted small">(message ids)</span></div></div>' : '') +
        '<div class="hint" style="margin-top:8px">Titles are stored as message ids in the save \u2014 the game looks their text up in its own message files, so they are shown here as numbers.</div></div>';

      /* arena records: which of the 16 challenges have a clear on file */
      if (hu.arenaTried.length && arena.length) {
        h += '<div class="card"><div class="card-title">' + icon('scroll') + 'Arena Records</div><ul class="row-list">';
        for (var at = 0; at < hu.arenaTried.length; at++) {
          var aq2 = arena[hu.arenaTried[at]];
          h += '<li class="row"><div class="r-ic">' + icon('scroll') + '</div>' +
            '<div class="r-main"><div class="r-name">' + esc(aq2 && aq2.name ? aq2.name : 'Challenge ' + (hu.arenaTried[at] + 1)) + '</div>' +
            '<div class="r-sub">' + esc(aq2 && aq2.goal ? aq2.goal : '') + (aq2 && aq2.ppl ? ' \u00B7 ' + aq2.ppl + 'P' : '') + '</div></div>' +
            '<span class="badge hr">RECORD</span></li>';
        }
        h += '</ul><div class="hint" style="margin-top:6px">Challenges with a clear time on record, in the arena\u2019s own order.</div></div>';
      }

      /* equipped gear — the seven 28-byte structures */
      var eq = hu.equipped;
      h += '<div class="card"><div class="card-title">' + icon('sword') + 'Equipped Gear</div><ul class="row-list">';
      var eqKinds = [['weapon', 'Weapon'], ['head', 'Head'], ['body', 'Body'], ['arms', 'Arms'], ['waist', 'Waist'], ['legs', 'Legs'], ['talisman', 'Talisman']];
      var eqShown = 0;
      for (var ek = 0; ek < eqKinds.length; ek++) {
        var key = eqKinds[ek][0], label = eqKinds[ek][1];
        var rec = eq[key];
        if (!rec) continue;
        if (rec.t === 6) {
          /* talisman: real skills from the skill enum */
          var s1 = MHSave.skillName(rec.skill1), s2 = MHSave.skillName(rec.skill2);
          var tl = [];
          if (s1) tl.push(s1 + ' ' + (rec.amt1 > 0 ? '+' : '') + rec.amt1);
          if (s2) tl.push(s2 + ' ' + (rec.amt2 > 0 ? '+' : '') + rec.amt2);
          h += '<li class="row"><div class="r-ic"><img loading="lazy" decoding="async" src="icons_items/Charm-Stone-Red.png"></div>' +
            '<div class="r-main"><div class="r-name">' + (tl.length ? tl.join(' \u00B7 ') : 'Talisman') + '</div>' +
            '<div class="r-sub">' + label + ' \u00B7 ' + slotsDots(rec.slots) + '</div></div></li>';
          eqShown++;
          continue;
        }
        var info = MHSave.equipInfo(rec);
        if (!info) continue;
        var go = info.dbId ? (info.kind === 'weapon' ? '#/weapon/' + info.dbId : '#/armor-piece/' + info.dbId) : null;
        var ic = info.kind === 'weapon'
          ? 'icons_weapons/icons_' + WEAPON_SLUG[info.cls] + '/' + WEAPON_SLUG[info.cls] + '1.png'
          : 'icons_armor/icons_' + info.slot.toLowerCase() + '/' + info.slot.toLowerCase() + '1.png';
        /* decorations from the record's three jewel slots */
        var decos = [];
        for (var dj = 0; rec.jewels && dj < rec.jewels.length; dj++) {
          var jn = MHSave.jewelName(rec.jewels[dj].id);
          if (jn) decos.push(jn.name + (rec.jewels[dj].fixed ? ' (fixed)' : ''));
        }
        /* weapon honing + insect glaive kinsect species */
        var extras = [];
        if (info.kind === 'weapon') {
          var hn = MHSave.honingName(rec.honing);
          if (hn && hn !== 'None') extras.push('Honed: ' + hn);
          if (info.cls === 'Insect Glaive') {
            var kn = MHSave.kinsectName(rec.kinsect);
            if (kn && kn.indexOf('none') === -1) extras.push('Kinsect: ' + kn);
          }
        }
        h += '<li class="row"' + (go ? ' data-go="' + go + '"' : '') + '><div class="r-ic"><img loading="lazy" decoding="async" src="' + ic + '"></div>' +
          '<div class="r-main"><div class="r-name">' + esc(info.name) + '</div>' +
          '<div class="r-sub">' + esc(info.kind === 'weapon' ? info.cls : label) + ' \u00B7 ' + slotsDots(rec.slots || 0) +
          (decos.length ? ' \u00B7 ' + esc(decos.join(', ')) : '') + '</div>' +
          (extras.length ? '<div class="r-sub gold">' + esc(extras.join(' \u00B7 ')) + '</div>' : '') + '</div>' +
          (go ? '<span class="r-arrow">\u25B6</span>' : '') + '</li>';
        eqShown++;
      }
      h += '</ul>' + (eqShown ? '' : '<div class="hint">No gear equipped on this hunter.</div>') + '</div>';

      /* quest progress */
      var totalDone = hu.quests.caravanLow + hu.quests.caravanHigh + hu.quests.guildLow + hu.quests.guildHigh + hu.quests.gRank;
      h += '<div class="card"><div class="card-title">' + icon('scroll') + 'Quest Progress</div>' +
        '<div class="statline" style="margin-bottom:10px">' +
        '<div class="stat"><div class="s-v">' + totalDone + '</div><div class="s-l">Quests Cleared</div></div>' +
        '<div class="stat"><div class="s-v">' + hu.awards + '</div><div class="s-l">Card Awards</div></div>' +
        (hu.guildQuestLevels.length ? '<div class="stat"><div class="s-v">' + Math.max.apply(null, hu.guildQuestLevels) + '</div><div class="s-l">Top GQ Lv</div></div>' : '') +
        '<div class="stat"><div class="s-v">' + hu.quests.arena + '</div><div class="s-l">Arena Cleared</div></div></div>' +
        bar('Caravan (low)', hu.quests.caravanLow, totals.caravanLow) +
        bar('Caravan (high)', hu.quests.caravanHigh, totals.caravanHigh) +
        bar('Guild Hall (low)', hu.quests.guildLow, totals.guildLow) +
        bar('Guild Hall (high)', hu.quests.guildHigh, totals.guildHigh) +
        bar('G-Rank', hu.quests.gRank, totals.gRank) +
        (hu.guildQuests.length ? '<div class="hint" style="margin-top:6px">Guild quests registered: ' + hu.guildQuests.length + ' \u2014 ' +
          hu.guildQuests.slice(0).sort(function (a, b) { return b.level - a.level; }).map(function (q3) {
            return 'Lv ' + q3.level + (MHSave.gqLabel(q3) ? ' (' + esc(MHSave.gqLabel(q3)) + ')' : '');
          }).join(' \u00B7 ') + '.</div>' : '') +
        '<div class="hint" style="margin-top:6px">Cleared counts come from the guild card counters in the save.</div></div>';

      /* weapon usage — drawn in the guild card's own order (the same order
         the game draws its usage chart in), counts across every venue */
      if (hu.weaponUse.length) {
        var byCls = {};
        for (var wu = 0; wu < hu.weaponUse.length; wu++) byCls[hu.weaponUse[wu].cls] = hu.weaponUse[wu].n;
        var cardOrder = ['Great Sword', 'Long Sword', 'Sword and Shield', 'Dual Blades', 'Hammer',
          'Hunting Horn', 'Lance', 'Gunlance', 'Switch Axe', 'Charge Blade', 'Insect Glaive',
          'Light Bowgun', 'Heavy Bowgun', 'Bow'];
        var rows = [];
        var maxUse = 0, totalUse = 0;
        for (var co = 0; co < cardOrder.length; co++) {
          var n = byCls[cardOrder[co]] || 0;
          totalUse += n;
          if (n > maxUse) maxUse = n;
          if (n) rows.push({ cls: cardOrder[co], n: n });
        }
        h += '<div class="card"><div class="card-title">' + icon('sword') + 'Weapon Usage</div>' +
          '<div class="statline" style="margin-bottom:8px"><div class="stat"><div class="s-v">' + totalUse + '</div><div class="s-l">Quests with a weapon</div></div>' +
          '<div class="stat"><div class="s-v">' + rows.length + '/14</div><div class="s-l">Classes Used</div></div></div><ul class="row-list">';
        for (var r2 = 0; r2 < rows.length; r2++) {
          var U = rows[r2];
          var slug = WEAPON_SLUG[U.cls];
          h += '<li class="row"><div class="r-ic"><img loading="lazy" decoding="async" src="icons_weapons/icons_' + slug + '/' + slug + '1.png"></div>' +
            '<div class="r-main"><div class="r-name">' + esc(U.cls) + '</div>' +
            '<div class="wk-bar"><div class="wk-fill" style="-webkit-transform:scaleX(' + (maxUse ? U.n / maxUse : 0) + ');transform:scaleX(' + (maxUse ? U.n / maxUse : 0) + ');background:var(--gold)"></div></div></div>' +
            '<div class="r-side">' + U.n + '<br><span class="muted small">quests</span></div></li>';
        }
        h += '</ul><div class="hint" style="margin-top:6px">Quests completed with each class across caravan, guild hall and arena, in the same order the guild card draws its own chart.</div></div>';
      }

      /* item box + pouch: the whole box, in the game's own slot order */
      var boxCount = hu.itemBox.length;
      var boxStacks = 0;
      for (var bs = 0; bs < hu.itemBox.length; bs++) boxStacks += hu.itemBox[bs].n;
      h += '<div class="card"><div class="card-title">' + icon('bag') + 'Item Box</div>' +
        '<div class="statline" style="margin-bottom:8px">' +
        '<div class="stat"><div class="s-v">' + boxCount + '</div><div class="s-l">Item Kinds</div></div>' +
        '<div class="stat"><div class="s-v">' + boxStacks.toLocaleString() + '</div><div class="s-l">Total Items</div></div>' +
        '<div class="stat"><div class="s-v">' + (1400 - boxCount) + '</div><div class="s-l">Free Slots</div></div></div>' +
        '<div class="searchbar">' + icon('search') + '<input id="sv-item-q" type="text" placeholder="Search your box\u2026"></div>' +
        '<ul class="row-list" id="sv-items"></ul></div>';

      if (hu.pouch.length || hu.gunnerPouch.length) {
        h += '<div class="card"><div class="card-title">' + icon('bag') + 'Item Pouch (carrying)</div><ul class="row-list">';
        for (var po = 0; po < hu.pouch.length; po++) {
          var pit = MHSave.itemName(hu.pouch[po].id);
          if (!pit) continue;
          var pdb = pit.dbId ? DB.byId('items', pit.dbId) : null;
          h += '<li class="row"' + (pdb ? ' data-go="#/item/' + pdb.id + '"' : '') + '>' +
            (pdb ? Views._itemRow(pdb).replace('<div class="r-side small">R' + pdb.rar + '</div>', '<div class="r-side">&times;' + hu.pouch[po].n + '</div>') :
              '<div class="r-ic"><img loading="lazy" decoding="async" src="icons_items/Jewel-Unknown.png"></div><div class="r-main"><div class="r-name">' + esc(pit.name) + '</div></div><div class="r-side">&times;' + hu.pouch[po].n + '</div>') + '</li>';
        }
        h += '</ul></div>';
      }

      if (hu.gunnerPouch.length) {
        h += '<div class="card"><div class="card-title">' + icon('bag') + 'Gunner Pouch (ammo &amp; coatings)</div><ul class="row-list">';
        for (var gp = 0; gp < hu.gunnerPouch.length; gp++) {
          var git = MHSave.itemName(hu.gunnerPouch[gp].id);
          if (!git) continue;
          var gdb = git.dbId ? DB.byId('items', git.dbId) : null;
          h += '<li class="row"' + (gdb ? ' data-go="#/item/' + gdb.id + '"' : '') + '>' +
            (gdb ? Views._itemRow(gdb).replace('<div class="r-side small">R' + gdb.rar + '</div>', '<div class="r-side">&times;' + hu.gunnerPouch[gp].n + '</div>') :
              '<div class="r-ic"><img loading="lazy" decoding="async" src="icons_items/Ammo-Orange.png"></div><div class="r-main"><div class="r-name">' + esc(git.name) + '</div></div><div class="r-side">&times;' + hu.gunnerPouch[gp].n + '</div>') + '</li>';
        }
        h += '</ul></div>';
      }

      /* hunting records: log slot i is the game's large-monster table entry i */
      var idx = logIndex();
      var recs = [], totK = 0, totC = 0;
      for (var rl = 0; rl < hu.monsterLog.length; rl++) {
        var entry = hu.monsterLog[rl];
        totK += entry.k; totC += entry.c;
        var crowns = [];
        if (entry.bc === 2) crowns.push('<span class="badge g">\u2605 GOLD</span>');
        else if (entry.bc === 1) crowns.push('<span class="badge hr">\u2605 SILVER</span>');
        if (entry.sc === 1) crowns.push('<span class="badge lr">\u2605 MINI</span>');
        if (idx[entry.i]) {
          recs.push({ m: idx[entry.i], k: entry.k, c: entry.c, lg: entry.lg, sm: entry.sm, cr: crowns, t: entry.k + entry.c });
        }
      }
      recs.sort(function (a, b) { return b.t - a.t; });
      h += '<div class="card"><div class="card-title">' + icon('claw') + 'Hunting Records</div>' +
        '<div class="statline" style="margin-bottom:10px">' +
        '<div class="stat"><div class="s-v">' + (totK + totC) + '</div><div class="s-l">Total Hunts</div></div>' +
        '<div class="stat"><div class="s-v">' + totK + '</div><div class="s-l">Kills</div></div>' +
        '<div class="stat"><div class="s-v">' + totC + '</div><div class="s-l">Captures</div></div>' +
        '<div class="stat"><div class="s-v">' + recs.length + '/' + idx.length + '</div><div class="s-l">Species Hunted</div></div></div>';
      if (recs.length) {
        var limit = st.showAll ? recs.length : 12;
        h += '<ul class="row-list">';
        for (var rr = 0; rr < recs.length && rr < limit; rr++) {
          var R = recs[rr];
          h += '<li class="row" data-go="#/monster/' + R.m.id + '">' + slotImg(monsterIcon(R.m), '', 'claw') +
            '<div class="r-main"><div class="r-name">' + esc(R.m.name) + ' ' + R.cr.join(' ') + '</div>' +
            '<div class="r-sub">' + R.k + ' hunted \u00B7 ' + R.c + ' captured' + (R.lg ? ' \u00B7 largest size ' + R.lg : '') + (R.sm ? ' \u00B7 smallest ' + R.sm : '') + '</div></div>' +
            '<div class="r-side">' + R.t + '<br><span class="muted small">hunts</span></div></li>';
        }
        h += '</ul>';
        h += '<div class="chip-row" style="margin-top:8px"><span class="chip small" id="sv-recall">' + (st.showAll ? 'SHOW TOP 12' : 'SHOW ALL ' + recs.length + ' SPECIES') + '</span></div>';
      } else {
        h += '<div class="hint">No hunting records yet — large monsters hunted or captured appear here.</div>';
      }
      h += '</div>';

      /* palico ranch: the whole roster — main, five 1st stringers and every
         reserve, filterable by forte, tap a palico for its stats */
      var cats = [];
      if (hu.palico) cats.push({ p: hu.palico, tag: 'Main Palico' });
      for (var sg = 0; sg < hu.stringers.length; sg++) cats.push({ p: hu.stringers[sg], tag: '1st Stringer' });
      for (var rv2 = 0; rv2 < hu.reserves.length; rv2++) cats.push({ p: hu.reserves[rv2], tag: 'Ranch' });
      if (cats.length) {
        var palFilter = st.palFilter || 'all';
        var fortes = {};
        for (var fc = 0; fc < cats.length; fc++) fortes[cats[fc].p.forte] = 1;
        var shown = cats.filter(function (c) { return palFilter === 'all' || c.p.forte === palFilter; });
        var forteDesc = function (f) {
          var F = (window.PALICO_FORTES || {})[f];
          return F ? F.desc : 'A ranch palico.';
        };
        h += '<div class="card"><div class="card-title">' + icon('claw') + 'Palico Ranch (' + cats.length + ' palicoes)</div>' +
          '<div class="statline" style="margin-bottom:10px">' +
          '<div class="stat"><div class="s-v">' + (hu.palico ? 1 : 0) + '</div><div class="s-l">Main</div></div>' +
          '<div class="stat"><div class="s-v">' + hu.stringers.length + '/5</div><div class="s-l">1st Stringers</div></div>' +
          '<div class="stat"><div class="s-v">' + hu.reserves.length + '</div><div class="s-l">Reserves</div></div>' +
          '<div class="stat"><div class="s-v">' + Object.keys(fortes).length + '</div><div class="s-l">Fortes</div></div></div>' +
          '<div class="chip-row" id="sv-pal-filter"><span class="chip small' + (palFilter === 'all' ? ' active' : '') + '" data-pf="all">ALL</span>';
        for (var fk in fortes) {
          h += '<span class="chip small' + (palFilter === fk ? ' active' : '') + '" data-pf="' + esc(fk) + '">' + esc(fk).toUpperCase() + '</span>';
        }
        h += '</div><ul class="row-list" id="sv-pal-list" style="margin-top:8px">';
        for (var ci = 0; ci < shown.length; ci++) {
          var P = shown[ci];
          var enth = '\u2605\u2605\u2605\u2605\u2605'.substr(0, P.p.enthusiasm || 0) + '\u2606\u2606\u2606\u2606\u2606'.substr(0, Math.max(0, 5 - (P.p.enthusiasm || 0)));
          h += '<li class="row pal-row" data-pi="' + ci + '" style="cursor:pointer">' +
            slotImg('icons_monster/MH4U-Felyne_Icon.png', '', 'claw') +
            '<div class="r-main"><div class="r-name">' + esc(P.p.name) + (P.tag === 'Main Palico' ? ' <span class="badge g">MAIN</span>' : '') + '</div>' +
            '<div class="r-sub">' + esc(P.tag) + ' \u00B7 ' + esc(P.p.forte) + ' forte \u00B7 <span class="gold">' + enth + '</span></div></div>' +
            '<div class="r-side">' + P.p.exp.toLocaleString() + '<br><span class="muted small">exp</span></div></li>' +
            '<li class="pal-detail" data-pd="' + ci + '" style="display:none;padding:4px 8px 12px;border-bottom:1px solid var(--line)">' +
            '<div class="r-sub" style="margin-bottom:2px"><span class="gold">' + esc(P.p.forte) + '</span> forte \u2014 ' + esc(forteDesc(P.p.forte)) + '</div>' +
            '<div class="r-sub">Enthusiasm ' + (P.p.enthusiasm || 0) + '/5 \u00B7 Experience ' + P.p.exp.toLocaleString() + ' \u00B7 Status: ' + esc(P.p.act) + '</div>' +
            '<div class="r-sub muted">Forte guide: <span class="inline-link" data-goto="#/palicoes">Palico Ranch guide</span></div></li>';
        }
        h += '</ul><div class="hint" style="margin-top:6px">Tap a palico to expand its stats. The full forte guide lives in the <span class="inline-link" data-goto="#/palicoes">Palicoes</span> section.</div></div>';
      }
    }

    h += '<div class="card"><div class="hint">The Save Status is read-only — it can never corrupt your save. Supported layouts: the <span class="gold">4u-native</span> port\u2019s save folder (default, khorne-ports, or any folder you chose in-game), Checkpoint/JKSM decrypted dumps, and Citra/Azahar user folders. Encrypted raw .sav dumps can\u2019t be read.</div></div>';

    view.innerHTML = h;
    MHSave._bindPick(view);
    MHSave.watch(function () { toast('Save updated'); render(); });
    var slotRow = document.getElementById('sv-slots');
    if (slotRow) slotRow.onclick = function (e) {
      var t = e.target;
      if (!t.getAttribute || !t.getAttribute('data-slot')) return;
      st.slot = parseInt(t.getAttribute('data-slot'), 10);
      MH.save(); render();
    };
    var dirChips = view.querySelectorAll('[data-dir]');
    for (var dc = 0; dc < dirChips.length; dc++) {
      (function (chip) {
        chip.onclick = function () {
          st.dir = parseInt(chip.getAttribute('data-dir'), 10);
          MH.save(); render();
        };
      })(dirChips[dc]);
    }
    var change = document.getElementById('sv-change');
    if (change) change.onclick = function () {
      view.innerHTML = loading();
      MHSave.changeFolder(function () {
        MH.go('#/saves'); MH.route(false);
      });
    };
    var re = document.getElementById('sv-re');
    if (re) re.onclick = function () { MHSave.refresh(render); toast('Save re-read'); };

    /* hunting records: show-all toggle */
    var recall = document.getElementById('sv-recall');
    if (recall) recall.onclick = function () {
      st.showAll = !st.showAll;
      MH.save(); render();
    };

    /* palicoes: forte filter + tap-to-expand stats */
    var palFilterRow = document.getElementById('sv-pal-filter');
    if (palFilterRow) palFilterRow.onclick = function (e) {
      var t = e.target;
      if (!t.getAttribute || !t.getAttribute('data-pf')) return;
      st.palFilter = t.getAttribute('data-pf');
      MH.save(); render();
    };
    var palList = document.getElementById('sv-pal-list');
    if (palList) palList.onclick = function (e) {
      var t = e.target;
      while (t && t !== palList && !(t.getAttribute && (t.getAttribute('data-pi') !== null && t.getAttribute('data-pi') !== '' && t.classList.contains('pal-row')))) t = t.parentNode;
      if (!t || !t.getAttribute || !t.classList.contains('pal-row')) return;
      var pi = t.getAttribute('data-pi');
      var det = palList.querySelector('[data-pd="' + pi + '"]');
      if (det) det.style.display = det.style.display === 'none' ? 'block' : 'none';
    };

    /* item box search: the box fills in capped pages — a full endgame
       box is 700+ rows and phones choke building all of them at once */
    var q = document.getElementById('sv-item-q');
    if (q && dec && boxHu) {
      var listEl = document.getElementById('sv-items');
      var BOX_CAP = 120;
      var boxAll = boxHu.itemBox;   /* the game's own slot order, already parsed */
      var drawItems = function (term, cap) {
        var out = '';
        var shown = 0;
        var matches = 0;
        for (var i = 0; i < boxAll.length; i++) {
          var e = MHSave.itemName(boxAll[i].id);
          if (!e) continue;
          if (term && e.name.toLowerCase().indexOf(term) === -1) continue;
          matches++;
          if (shown >= cap) continue;
          var it = e.dbId ? DB.byId('items', e.dbId) : null;
          if (it) {
            out += Views._itemRow(it).replace('<div class="r-side small">R' + it.rar + '</div>', '<div class="r-side">&times;' + boxAll[i].n + '</div>');
          } else {
            out += '<li class="row"><div class="r-ic"><img loading="lazy" decoding="async" src="icons_items/Jewel-Unknown.png"></div>' +
              '<div class="r-main"><div class="r-name">' + esc(e.name) + '</div></div><div class="r-side">&times;' + boxAll[i].n + '</div></li>';
          }
          shown++;
        }
        listEl.innerHTML = out || '<div class="hint">Nothing in the box matches.</div>';
        if (matches > cap) {
          var more = document.createElement('li');
          more.className = 'row';
          more.innerHTML = '<div class="r-main" style="width:100%;text-align:center"><span class="chip small" id="sv-box-more" style="cursor:pointer">SHOW ' +
            (cap >= 600 ? 'ALL ' + matches : (Math.min(matches, cap + 240) - cap) + ' MORE OF ' + matches) + '</span></div>';
          listEl.appendChild(more);
          var mb = listEl.querySelector('#sv-box-more');
          if (mb) mb.onclick = function () { drawItems(term, Math.min(cap + 240, matches)); };
        }
        MH.bindFavButtons(listEl);
      };
      q.oninput = debounce(function () { drawItems(this.value.trim().toLowerCase(), BOX_CAP); }, 110);
      drawItems('', BOX_CAP);
    }
  }
};

/* the card shown when no save folder is set yet: either the storage
   permission the 4u-native port itself uses is missing, or nothing was
   found on the storage */
function noRootCard() {
  var g = MHSave.mode.granted;
  var h = '<div class="card"><div class="card-title">' + icon('book') + 'Save Status</div>';
  if (!g) {
    h += '<div class="hint" style="margin-bottom:10px">Save Status reads your save folder the same way the <span class="gold">4u-native port</span> does — with direct access to the storage. Allow that once and it finds the save on its own: no folder picking, and it loads instantly.</div>' +
      '<button class="btn gold" id="sv-grant" style="margin-top:6px">' + icon('lock') + ' ALLOW ACCESS TO STORAGE</button>' +
      '<div class="hint" style="margin-top:10px">Come back after switching it on and tap <b>Re-check</b>.</div>';
  } else {
    h += '<div class="hint" style="margin-bottom:10px">No MH4U save was found on this device’s storage. Saves live in <span class="gold">khorne-ports/MH4U</span> (the port’s shared folder), in a folder you chose in the port, or in a Checkpoint/Citra dump. The port’s own private folder stays closed to other apps on Android 11+ — move the save to the shared khorne-ports folder or export it, then tap <b>Re-check</b>.</div>';
  }
  h += '<div style="display:-webkit-flex;display:flex;gap:8px;margin-top:10px">' +
    '<button class="btn ghost" id="sv-recheck" style="-webkit-flex:1;flex:1">' + icon('up') + ' RE-CHECK</button>' +
    '<button class="btn" id="sv-pick" style="-webkit-flex:1;flex:1">' + icon('search') + ' PICK A FOLDER</button></div>' +
    '<div class="hint" style="margin-top:8px">Picking manually works anywhere — SD-card dumps included — but reading that way is slower.</div></div>';
  return h;
}

MHSave._bindNone = function (view) {
  var grant = view.querySelector('#sv-grant') || document.getElementById('sv-grant');
  if (grant) grant.onclick = function () {
    try { MHNative.requestAllFiles(); } catch (e) { toast('Not available here'); }
  };
  var recheck = view.querySelector('#sv-recheck') || document.getElementById('sv-recheck');
  if (recheck) recheck.onclick = function () {
    view.innerHTML = loading();
    MHSave.rescan(function () { MH.go('#/saves'); MH.route(false); });
  };
  MHSave._bindPick(view);
};

/* the forget-and-look-again button on every failure card */
MHSave._bindChange = function (view) {
  var b = view.querySelector('#sv-change') || document.getElementById('sv-change');
  if (!b) return;
  b.onclick = function () {
    view.innerHTML = loading();
    MHSave.changeFolder(function () {
      MH.go('#/saves'); MH.route(false);
    });
  };
};

MHSave._bindPick = function (view) {
  var b = view.querySelector('#sv-pick') || document.getElementById('sv-pick');
  if (!b) return;
  b.onclick = function () {
    MHSave.pick(function (res) {
      if (res === 'ok' || res === 'cancel') {
        /* a folder picked by hand becomes the source: drop any direct root */
        if (res === 'ok') {
          try { MHNative.clearDirectRoot(); } catch (e) {}
          MHSave.mode.type = 'saf';
          MHSave.mode.root = null;
        }
        MHSave.refresh(function () {
          if (res === 'ok') toast('Save folder set');
          MH.go('#/saves'); MH.route(false);
        });
      } else {
        toast('Folder picker not available here');
      }
    });
  };
};
