/* MH4U Database 2.0 — MH4U save file codec and parser (ES5, Android 5+).
   Pipeline and offsets from the community research: svanheulen's mhff wiki
   (field offsets), mh4edit (cipher pipeline: word-swap -> Blowfish ECB ->
   word-swap -> XOR16 stream), and khorne-hub/4u-native (folder layout).
   We only ever READ saves — the encryptor exists so the codec can be
   round-trip tested. */
'use strict';

var MH4U = (function () {

  /* ---------------------------------------------------------- Blowfish */

  /* pi digits from bf_tables.js (P[0..17] + S1..S4, verified against the
     constants published in the Blowfish spec) */
  var words = [];
  for (var wi = 0; wi < BF_PI_HEX.length / 8; wi++) {
    words.push(parseInt(BF_PI_HEX.substr(wi * 8, 8), 16) >>> 0);
  }
  var PI_P = words.slice(0, 18);
  var PI_S = [words.slice(18, 274), words.slice(274, 530), words.slice(530, 786), words.slice(786, 1042)];

  var KEY_STR = 'blowfish key iorajegqmrna4itjeangmb agmwgtobjteowhv9mope';

  function BF(keyBytes) {
    this.P = PI_P.slice(0);
    this.S = [PI_S[0].slice(0), PI_S[1].slice(0), PI_S[2].slice(0), PI_S[3].slice(0)];
    var i, j = 0, d;
    for (i = 0; i < 18; i++) {
      d = 0;
      for (var k = 0; k < 4; k++) {
        d = ((d << 8) | keyBytes[j]) >>> 0;
        j = (j + 1) % keyBytes.length;
      }
      this.P[i] = (this.P[i] ^ d) >>> 0;
    }
    var l = 0, r = 0, out;
    for (i = 0; i < 18; i += 2) {
      out = this.enc(l, r); l = out[0]; r = out[1];
      this.P[i] = l; this.P[i + 1] = r;
    }
    for (var s = 0; s < 4; s++) {
      for (i = 0; i < 256; i += 2) {
        out = this.enc(l, r); l = out[0]; r = out[1];
        this.S[s][i] = l; this.S[s][i + 1] = r;
      }
    }
  }
  BF.prototype.f = function (x) {
    var S = this.S;
    return ((((S[0][(x >>> 24) & 255] + S[1][(x >>> 16) & 255]) >>> 0) ^ S[2][(x >>> 8) & 255]) + S[3][x & 255]) >>> 0;
  };
  BF.prototype.enc = function (l, r) {
    var P = this.P;
    l = (l ^ P[0]) >>> 0;
    for (var i = 1; i <= 16; i += 2) {
      r = (r ^ this.f(l) ^ P[i]) >>> 0;
      l = (l ^ this.f(r) ^ P[i + 1]) >>> 0;
    }
    r = (r ^ P[17]) >>> 0;
    /* halves return swapped — the reference convention (MH4U-TOOLBOX) */
    return [r, l];
  };
  BF.prototype.dec = function (l, r) {
    var P = this.P;
    l = (l ^ P[17]) >>> 0;
    for (var i = 16; i >= 2; i -= 2) {
      r = (r ^ this.f(l) ^ P[i]) >>> 0;
      l = (l ^ this.f(r) ^ P[i - 1]) >>> 0;
    }
    r = (r ^ P[0]) >>> 0;
    return [r, l];
  };

  var _bf = null;
  function bf() {
    if (!_bf) {
      var kb = [];
      for (var i = 0; i < KEY_STR.length; i++) kb.push(KEY_STR.charCodeAt(i) & 255);
      _bf = new BF(kb);
    }
    return _bf;
  }

  /* ---------------------------------------------------------- helpers */

  function u16(d, o) { return d[o] | (d[o + 1] << 8); }
  function u32(d, o) { return ((d[o] | (d[o + 1] << 8) | (d[o + 2] << 16) | (d[o + 3] << 24)) >>> 0); }
  function put16(d, o, v) { d[o] = v & 255; d[o + 1] = (v >> 8) & 255; }
  function put32(d, o, v) { d[o] = v & 255; d[o + 1] = (v >> 8) & 255; d[o + 2] = (v >> 16) & 255; d[o + 3] = (v >> 24) & 255; }

  function utf16(d, o, max) {
    var out = '';
    for (var i = 0; i < max; i += 2) {
      var c = d[o + i] | (d[o + i + 1] << 8);
      if (!c) break;
      out += String.fromCharCode(c);
    }
    return out;
  }

  /* byte-swap each 4-byte word (the reference pipeline does this around
     the cipher because Capcom's Blowfish expects big-endian words) */
  function sw32(d) {
    var t;
    for (var i = 0; i + 4 <= d.length; i += 4) {
      t = d[i]; d[i] = d[i + 3]; d[i + 3] = t;
      t = d[i + 1]; d[i + 1] = d[i + 2]; d[i + 2] = t;
    }
  }

  /* Blowfish ECB over the whole buffer; mode bit0 = words little-endian,
     bit1 = swap L/R halves of each block (real saves pick one of the 4) */
  function bfRun(d, mode, decrypt) {
    var le = (mode & 1) !== 0, sw = (mode & 2) !== 0;
    var a, b, x, y, t;
    for (var i = 0; i + 8 <= d.length; i += 8) {
      if (le) { a = u32(d, i); b = u32(d, i + 4); } else { a = u32b(d, i); b = u32b(d, i + 4); }
      if (sw) { t = a; a = b; b = t; }
      var pair = decrypt ? bf().dec(a, b) : bf().enc(a, b);
      x = pair[0]; y = pair[1];
      if (sw) { t = x; x = y; y = t; }
      if (le) { put32(d, i, x); put32(d, i + 4, y); } else { put32b(d, i, x); put32b(d, i + 4, y); }
    }
  }
  function u32b(d, o) { return ((d[o + 3] | (d[o + 2] << 8) | (d[o + 1] << 16) | (d[o] << 24)) >>> 0); }
  function put32b(d, o, v) { d[o] = (v >>> 24) & 255; d[o + 1] = (v >> 16) & 255; d[o + 2] = (v >> 8) & 255; d[o + 3] = v & 255; }

  /* 16-bit XOR stream from offset 4, seeded by the u16 at offset 2 */
  function xor16(d, key) {
    for (var i = 4; i + 2 <= d.length; i += 2) {
      if (key === 0) key = 1;
      key = (key * 0xB0) % 0xFF53;
      put16(d, i, u16(d, i) ^ key);
    }
  }

  /* additive checksum of everything past the header */
  function csum(d) {
    var s = 0;
    for (var i = 8; i < d.length; i++) s = (s + d[i]) >>> 0;
    return s;
  }

  var SZ = 0x13E00;  /* 81408 */

  /* ---------------------------------------------------------- decrypt */

  function decryptUser(raw) {
    if (!raw || raw.length < 512) return null;
    for (var mode = 0; mode < 4; mode++) {
      var d = raw.slice(0, Math.min(raw.length, SZ));
      sw32(d);
      bfRun(d, mode, true);
      sw32(d);
      xor16(d, u16(d, 2));
      if (u16(d, 0) === 16 && u32(d, 4) === csum(d)) {
        return { data: d.slice(8, 8 + 81400), mode: mode, key: u16(d, 2) };
      }
    }
    return null;
  }

  /* only used by the codec round-trip test */
  function encryptUser(data, mode, key) {
    var d = new Uint8Array(SZ);
    d.set(data, 8);
    put16(d, 0, 16);
    put16(d, 2, key);
    put32(d, 4, csum(d));
    xor16(d, key);
    sw32(d);
    bfRun(d, mode, false);
    sw32(d);
    return d;
  }

  /* ---------------------------------------------------------- parse */

  /* field offsets are relative to the 81400-byte block AFTER the 8-byte
     header (mhff wiki + mh4edit convention) */
  var O = {
    name: 0x00, hr: 0x2C, hrp: 0x30, funds: 0x34, playG: 0x38, play4: 0x3C,
    equip: 0x40, itemBox: 0x15E, equipBox: 0x173E,
    palicoMain: 0xC4B0, guildQuests: 0xDCA8, caravanPts: 0xE8A0,
    card: {
      hr: 0x12606, name: 0x12608,
      caravanLow: 0x12620, guildLow: 0x12622, guildHigh: 0x12624,
      guildQuests: 0x12626, arena: 0x12628, caravanHigh: 0x1262A, gRank: 0x1262C,
      unity: 0x126F4, streetpass: 0x126F8, greeting: 0x126FC,
      weaponUse: 0x12796, playtime: 0x127F8,
      awards: 0x12E3C, monsterLog: 0x12E5C, arenaLog: 0x131A4
    }
  };

  var FORTE_NAMES = ['Leadership', 'Fighting', 'Protection', 'Support', 'Healing', 'Bombing', 'Stealing', 'Treasure', 'Launching', 'Stamina'];

  function parseUser(d) {
    var c = O.card;
    var h = {
      name: utf16(d, O.name, 24),
      hr: u32(d, O.hr),
      hrp: u32(d, O.hrp),
      funds: u32(d, O.funds),
      playMinutes: u32(d, O.playG) + u32(d, O.play4),
      caravanPts: u32(d, O.caravanPts),
      cardName: utf16(d, c.name, 24),
      cardHr: u16(d, c.hr),
      unity: u32(d, c.unity),
      streetpass: u32(d, c.streetpass),
      greeting: utf16(d, c.greeting, 126),
      cardPlay: u32(d, c.playtime),
      quests: {
        caravanLow: u16(d, c.caravanLow), caravanHigh: u16(d, c.caravanHigh),
        guildLow: u16(d, c.guildLow), guildHigh: u16(d, c.guildHigh),
        gRank: u16(d, c.gRank), guildQuests: u16(d, c.guildQuests),
        arena: u16(d, c.arena)
      },
      itemBox: [],
      weaponUse: [],
      monsterLog: [],
      awards: 0,
      palico: null,
      guildQuestLevels: [],
      equipWeapon: null
    };

    /* item box: 1400 slots of (u16 id, u16 count) */
    for (var i = 0; i < 1400; i++) {
      var off = O.itemBox + i * 4;
      var id = u16(d, off), n = u16(d, off + 2);
      if (id > 0 && n > 0) h.itemBox.push({ id: id, n: n });
    }

    /* weapon use counts: caravan / guild / arena, first 14 = the classes */
    for (var w = 0; w < 14; w++) {
      var uv = u16(d, c.weaponUse + w * 2) + u16(d, c.weaponUse + 32 * 2 + w * 2) + u16(d, c.weaponUse + 64 * 2 + w * 2);
      if (uv > 0) h.weaponUse.push({ i: w, n: uv });
    }
    h.weaponUse.sort(function (a, b) { return b.n - a.n; });

    /* monster log: 82 entries of 10 bytes (kills, captures, largest, smallest, crowns) */
    for (var m = 0; m < 82; m++) {
      var mo = c.monsterLog + m * 10;
      var k = u16(d, mo), cap = u16(d, mo + 2), lg = u16(d, mo + 4), sm = u16(d, mo + 6), cr = u16(d, mo + 8);
      if (k > 60000 || cap > 60000 || cr > 100) continue;  /* sanity: unmapped garbage */
      if (k === 0 && cap === 0) continue;
      h.monsterLog.push({ i: m, k: k, c: cap, lg: lg, sm: sm, cr: cr });
    }

    /* awards bitfield (32 bytes) */
    var aw = 0;
    for (var a = 0; a < 32; a++) {
      var byte = d[c.awards + a];
      for (var b = 0; b < 8; b++) if (byte & (1 << b)) aw++;
    }
    h.awards = aw;

    /* main palico: name, forte, enthusiasm, experience */
    var p = O.palicoMain;
    var pname = utf16(d, p, 24);
    if (pname) {
      h.palico = {
        name: pname,
        forte: FORTE_NAMES[d[p + 0x2E]] || '—',
        enthusiasm: d[p + 0x48],
        exp: u32(d, p + 0x70)
      };
    }

    /* registered guild quests: 10 × 304 bytes, current level at +0x129 */
    for (var g = 0; g < 10; g++) {
      var lv = d[O.guildQuests + g * 304 + 0x129];
      if (lv > 0) h.guildQuestLevels.push(lv);
    }

    /* equipped weapon (first equip struct): type byte 7..20 = weapon classes */
    var et = d[O.equip];
    var eid = u16(d, O.equip + 2);
    if (et >= 7 && et <= 20 && eid > 0 && eid < 65535) h.equipWeapon = { t: et, id: eid };

    return h;
  }

  return {
    SZ: SZ,
    decryptUser: decryptUser,
    encryptUser: encryptUser,
    parseUser: parseUser,
    utf16: utf16
  };
})();
