/* MH4U Database 2.0 — Save Monitor: point the app at your real save folder
   (the 4u-native port's folder, a Checkpoint/JKSM dump, or a Citra/Azahar
   user folder) and it decrypts user1..3 and tracks hunter, quest progress,
   the item box and hunting records live. READ-ONLY: the app never writes. */
'use strict';

var MHSave = {
  folder: null,      /* { label, describe } */
  files: null,      /* [{p,s,m}] relative paths under the folder */
  timer: null,
  dataDirs: null    /* [{ dir, region, slots: {user1:{p,s,m}, ...} }] */
};

MHSave._onPick = function (ok) { MHSave._pending && MHSave._pending(ok); };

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

MHSave.list = function () {
  var raw = (MHSave.native() === 'android') ? MHNative.listFiles() : mh4uPC.listFilesSync();
  try { return JSON.parse(raw); } catch (e) { return []; }
};

MHSave.read = function (p) {
  var raw = (MHSave.native() === 'android') ? MHNative.readFileBase64(p) : mh4uPC.readFileBase64Sync(p);
  return raw ? MHSave._b64(raw) : null;
};

MHSave.stat = function (paths) {
  var raw = (MHSave.native() === 'android') ? MHNative.statFiles(JSON.stringify(paths)) : mh4uPC.statFilesSync(JSON.stringify(paths));
  try { return JSON.parse(raw); } catch (e) { return []; }
};

MHSave._b64 = function (s) {
  var bin = atob(s), u8 = new Uint8Array(bin.length);
  for (var i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
  return u8;
};

/* find save data directories in a listed folder: the 4u-native / Citra /
   Checkpoint layout sdmc/Nintendo 3DS/<id0>/<id1>/title/00040000/<game>/data/
   00000001/ (system + user1..3), or the same files picked directly */
MHSave.detect = function (files) {
  var byName = {};
  for (var i = 0; i < files.length; i++) byName[files[i].p] = files[i];
  var dirs = {};
  var re = /(^|\/)(?:sdmc\/)?(?:Nintendo 3DS\/[^/]+\/[^/]+\/)?title\/00040000\/(00126300|00126100|0011d700)\/data\/00000001\/(user[123]|system)$/;
  var direct = /(^|\/)user[123]$/;
  for (var p in byName) {
    var m = p.match(re), d, game = null;
    if (m) { d = p.slice(0, p.length - m[3].length - 1); game = m[2]; }
    else if (direct.test(p) && byName[p.replace(/user[123]$/, 'system')]) { d = p.slice(0, p.length - 6); }
    else continue;
    if (!dirs[d]) dirs[d] = { dir: d, game: game, slots: {} };
    if (!game) dirs[d].game = null;
    var nm = p.slice(d.length + 1);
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

/* game is running right now? (the 4u-native port marks its save folder) */
MHSave.inUse = function () {
  if (!MHSave.files) return false;
  var now = Date.now() / 1000;
  for (var i = 0; i < MHSave.files.length; i++) {
    var p = MHSave.files[i].p;
    if (p === '.mh4u-in-use' || p === 'mh4u-in-use.txt' || /(^|\/)(\.mh4u-in-use|mh4u-in-use\.txt)$/.test(p)) {
      return true;
    }
  }
  return false;
};

/* ---------------------------------------------------------- the section */

Views.saves = function (view) {
  var plat = MHSave.native();
  var st = MH.state.savesSel || (MH.state.savesSel = { dir: null, slot: 1 });
  if (!plat) {
    view.innerHTML = '<div class="card"><div class="card-title">' + icon('book') + 'Save Monitor</div>' +
      '<div class="hint">The Save Monitor needs the Android app or the PC build — it reads your real save folder.</div></div>';
    return;
  }
  view.innerHTML = loading();
  MHSave.refresh(function () {
    if (!MHSave.dataDirs.length) {
      view.innerHTML = '<div class="card"><div class="card-title">' + icon('book') + 'Save Monitor</div>' +
        '<div class="hint" style="margin-bottom:8px">No MH4U save data found in this folder yet.</div>' +
        '<div class="kv"><div class="k">Expected</div><div class="v">A folder containing <span class="gold">sdmc/Nintendo 3DS/…/title/00040000/00126300/data/00000001/</span> — the 4u-native port\u2019s save folder, a Checkpoint/JKSM dump or a Citra/Azahar user folder.</div></div>' +
        '<button class="btn gold" id="sv-pick" style="margin-top:10px">' + icon('search') + ' CHOOSE ANOTHER FOLDER</button></div>';
      MHSave._bindPick(view);
      return;
    }
    render();
  });

  function fmtTime(min) {
    if (!min) return '\u2014';
    var h = Math.floor(min / 60), m = min % 60;
    return h + 'h ' + m + 'm';
  }

  function parseSlot(dir, n) {
    var f = dir.slots['user' + n];
    if (!f || f.s < 512) return null;
    var raw = MHSave.read(f.p);
    if (!raw) return null;
    return MH4U.decryptUser(raw);
  }

  function render() {
    var dirs = MHSave.dataDirs;
    if (st.dir === null || !dirs[st.dir]) st.dir = 0;
    var dir = dirs[st.dir];
    var h = '';

    /* folder + live status */
    h += '<div class="card"><div class="card-title">' + icon('book') + 'Save Monitor</div>' +
      '<div class="kv"><div class="k">Folder</div><div class="v small" style="word-break:break-all">' + esc(dir.dir || '(root)') + '</div></div>' +
      '<div class="kv"><div class="k">Region</div><div class="v">' + (dir.game === '00126100' ? 'Europe' : dir.game === '00126300' ? 'USA' : 'Auto') + '</div></div>' +
      (MHSave.inUse()
        ? '<div class="kv"><div class="k">Status</div><div class="v gold">The 4u-native port has the game open — updates flow in live every 5s.</div></div>'
        : '<div class="kv"><div class="k">Status</div><div class="v">Watching the folder — saves update here within 5 seconds.</div></div>') +
      '<div style="display:-webkit-flex;display:flex;gap:8px;margin-top:10px">' +
      '<button class="btn" id="sv-pick" style="-webkit-flex:1;flex:1">' + icon('search') + ' CHANGE FOLDER</button>' +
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
    if (!dec) {
      h += '<div class="card"><div class="hint">Hunter slot ' + st.slot + ' is empty or unreadable — it may be an unused save slot, or not a decrypted MH4U save (raw .sav cartridge dumps are encrypted with console keys and cannot be read).</div></div>';
    } else {
      var hu = MH4U.parseUser(dec.data);
      var items = DB._vals.items;
      var quests = DB._vals.quests;
      var arena = DB._vals.arena || [];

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
        '<div class="slot-ic lg">' + icon('claw') + '</div>' +
        '<div class="r-main"><div class="r-name" style="font-size:16px">' + esc(hu.name || 'Hunter') + '</div>' +
        '<div class="r-sub">HR ' + hu.hr + (hu.cardHr && hu.cardHr !== hu.hr ? ' \u00B7 card ' + hu.cardHr : '') + '</div></div></div>' +
        '<div class="statline" style="margin-top:10px">' +
        '<div class="stat"><div class="s-v">' + fmtTime(hu.playMinutes) + '</div><div class="s-l">Play Time</div></div>' +
        '<div class="stat"><div class="s-v">' + hu.funds.toLocaleString() + 'z</div><div class="s-l">Zenny</div></div>' +
        '<div class="stat"><div class="s-v">' + hu.caravanPts.toLocaleString() + '</div><div class="s-l">Caravan Pts</div></div>' +
        '<div class="stat"><div class="s-v">' + hu.hrp.toLocaleString() + '</div><div class="s-l">HR Points</div></div></div>' +
        (hu.unity ? '<div class="kv" style="margin-top:8px"><div class="k">Unity</div><div class="v">Lv ' + hu.unity + ' \u00B7 ' + hu.streetpass + ' StreetPass tags</div></div>' : '') +
        (hu.greeting ? '<div class="kv"><div class="k">Greeting</div><div class="v">\u201C' + esc(hu.greeting) + '\u201D</div></div>' : '') +
        (hu.palico ? '<div class="kv"><div class="k">Main Palico</div><div class="v">' + esc(hu.palico.name) + ' \u00B7 ' + esc(hu.palico.forte) + ' \u00B7 enthusiasm ' + hu.palico.enthusiasm + '</div></div>' : '') +
        '</div>';

      /* quest progress */
      var totalDone = hu.quests.caravanLow + hu.quests.caravanHigh + hu.quests.guildLow + hu.quests.guildHigh + hu.quests.gRank;
      h += '<div class="card"><div class="card-title">' + icon('scroll') + 'Quest Progress</div>' +
        '<div class="statline" style="margin-bottom:10px">' +
        '<div class="stat"><div class="s-v">' + totalDone + '</div><div class="s-l">Quests Cleared</div></div>' +
        '<div class="stat"><div class="s-v">' + hu.awards + '</div><div class="s-l">Guild Card Awards</div></div>' +
        (hu.guildQuestLevels.length ? '<div class="stat"><div class="s-v">' + Math.max.apply(null, hu.guildQuestLevels) + '</div><div class="s-l">Top GQ Level</div></div>' : '') +
        '<div class="stat"><div class="s-v">' + hu.quests.arena + '/' + arena.length + '</div><div class="s-l">Arena</div></div></div>' +
        bar('Caravan (low)', hu.quests.caravanLow, totals.caravanLow) +
        bar('Caravan (high)', hu.quests.caravanHigh, totals.caravanHigh) +
        bar('Guild Hall (low)', hu.quests.guildLow, totals.guildLow) +
        bar('Guild Hall (high)', hu.quests.guildHigh, totals.guildHigh) +
        bar('G-Rank', hu.quests.gRank, totals.gRank) +
        '<div class="hint" style="margin-top:6px">Cleared counts come from the guild card. Key-quest availability follows these ranks — the save keeps no per-quest flags in a documented format.</div></div>';

      /* item box */
      var boxCount = hu.itemBox.length;
      h += '<div class="card"><div class="card-title">' + icon('bag') + 'Item Box (' + boxCount + ' kinds)</div>' +
        '<div class="searchbar">' + icon('search') + '<input id="sv-item-q" type="text" placeholder="Search your box\u2026"></div>' +
        '<ul class="row-list" id="sv-items"></ul></div>';

      /* hunting records */
      var bosses = (DB._vals.monsters || []).filter(function (m) { return m.cls === 'Boss'; });
      bosses.sort(function (a, b) { return a.id - b.id; });
      var recs = [];
      for (var rl = 0; rl < hu.monsterLog.length && rl < 82; rl++) {
        var entry = hu.monsterLog[rl];
        var mon = bosses[entry.i] || null;
        if (!mon) continue;
        recs.push({ m: mon, k: entry.k, c: entry.c, t: entry.k + entry.c });
      }
      recs.sort(function (a, b) { return b.t - a.t; });
      h += '<div class="card"><div class="card-title">' + icon('claw') + 'Hunting Records</div>';
      if (recs.length) {
        h += '<ul class="row-list">';
        for (var rr = 0; rr < recs.length && rr < 12; rr++) {
          var R = recs[rr];
          var img = monsterIcon(R.m);
          h += '<li class="row" data-go="#/monster/' + R.m.id + '">' + slotImg(img, '', 'claw') +
            '<div class="r-main"><div class="r-name">' + esc(R.m.name) + '</div>' +
            '<div class="r-sub">' + R.k + ' hunted \u00B7 ' + R.c + ' captured</div></div>' +
            '<div class="r-side">' + R.t + '<br><span class="muted small">hunts</span></div></li>';
        }
        h += '</ul>';
        if (recs.length > 12) h += '<div class="hint" style="margin-top:6px">Top 12 of ' + recs.length + ' species hunted \u00B7 ' + (82 - recs.length) + ' never hunted.</div>';
      } else {
        h += '<div class="hint">No hunting records yet — large monsters hunted or captured appear here.</div>';
      }
      h += '</div>';
    }

    h += '<div class="card"><div class="hint">The Save Monitor is read-only — it can never corrupt your save. Supported layouts: the <span class="gold">4u-native</span> port\u2019s save folder (default, khorne-ports, or any folder you chose in-game), Checkpoint/JKSM decrypted dumps, and Citra/Azahar user folders. Encrypted raw .sav dumps can\u2019t be read.</div></div>';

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
    var dirRow = view.querySelector('.chip-row');
    var dirChips = view.querySelectorAll('[data-dir]');
    for (var dc = 0; dc < dirChips.length; dc++) {
      (function (chip) {
        chip.onclick = function () {
          st.dir = parseInt(chip.getAttribute('data-dir'), 10);
          MH.save(); render();
        };
      })(dirChips[dc]);
    }
    var re = document.getElementById('sv-re');
    if (re) re.onclick = function () { MHSave.refresh(render); toast('Save re-read'); };

    /* item box search */
    var q = document.getElementById('sv-item-q');
    if (q && dec) {
      var listEl = document.getElementById('sv-items');
      var drawItems = function (term) {
        var out = '';
        var shown = 0;
        var sorted = hu.itemBox.slice(0).sort(function (a, b) { return b.n - a.n; });
        for (var i = 0; i < sorted.length && shown < 60; i++) {
          var it = DB.byId('items', sorted[i].id);
          if (!it) continue;
          if (term && it.name.toLowerCase().indexOf(term) === -1) continue;
          shown++;
          out += Views._itemRow(it).replace('<div class="r-side small">R' + it.rar + '</div>', '<div class="r-side">&times;' + sorted[i].n + '</div>');
        }
        listEl.innerHTML = out || '<div class="hint">Nothing in the box matches.</div>';
        MH.bindFavButtons(listEl);
      };
      q.oninput = debounce(function () { drawItems(this.value.trim().toLowerCase()); }, 110);
      drawItems('');
    }
  }
};

MHSave._bindPick = function (view) {
  var b = view.querySelector('#sv-pick') || document.getElementById('sv-pick');
  if (!b) return;
  b.onclick = function () {
    MHSave.pick(function (res) {
      if (res === 'ok' || res === 'cancel') {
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
