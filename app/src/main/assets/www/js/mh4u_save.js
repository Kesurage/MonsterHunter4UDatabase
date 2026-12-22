/* MH4U Database 3.0 — MH4U save file codec and parser (ES5, Android 5+).
   Pipeline and offsets from the community research: svanheulen's mhff wiki
   (MH4U user1 Format, Apr 2017 revision), mh4edit (cipher pipeline and the
   game's equipment/skill enums), khorne-hub/4u-native (folder layout).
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

  function u16(d, o) { return o + 1 < d.length ? d[o] | (d[o + 1] << 8) : 0; }
  function u32(d, o) { return o + 3 < d.length ? ((d[o] | (d[o + 1] << 8) | (d[o + 2] << 16) | (d[o + 3] << 24)) >>> 0) : 0; }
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

  /* only used by the codec round-trip test; sized by the payload so the
     Japanese MH4G block (81328 bytes) encrypts to its own 81336-byte file */
  function encryptUser(data, mode, key) {
    var d = new Uint8Array(8 + data.length);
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

  /* ---------------------------------------------------------- enums */

  /* equipment type byte -> weapon class (mh4edit: types 7-20) */
  var WEAPON_TYPE = {
    7: 'Great Sword', 8: 'Sword and Shield', 9: 'Hammer', 10: 'Lance',
    11: 'Light Bowgun', 12: 'Heavy Bowgun', 13: 'Long Sword', 14: 'Switch Axe',
    15: 'Gunlance', 16: 'Bow', 17: 'Dual Blades', 18: 'Hunting Horn',
    19: 'Insect Glaive', 20: 'Charge Blade'
  };
  /* the weapon-class order of the guild card's usage arrays: the CLASSIC
     INTERNAL order, not the equipment-type enum — Heavy Bowgun is stored
     BEFORE Light Bowgun. The verified MHGU editor documents exactly this
     storage order ("the classic internal one", 4U's 14 + Gen's Prowler),
     and the guild card then DRAWS them in its own order: GS, LS, SnS, DS,
     Hammer, HH, Lance, GL, SA, CB, IG, LBG, HBG, Bow */
  var WEAPON_ENUM_ORDER = ['Great Sword', 'Sword and Shield', 'Hammer', 'Lance',
    'Heavy Bowgun', 'Light Bowgun', 'Long Sword', 'Switch Axe', 'Gunlance',
    'Bow', 'Dual Blades', 'Hunting Horn', 'Insect Glaive', 'Charge Blade'];
  /* the order the guild card itself draws the usage bars in */
  var WEAPON_CARD_ORDER = [0, 6, 1, 10, 2, 11, 3, 8, 7, 13, 12, 5, 4, 9];

  /* armor type byte -> armor slot */
  var ARMOR_TYPE = { 1: 'Body', 2: 'Arms', 3: 'Waist', 4: 'Legs', 5: 'Head' };

  var FORTE_NAMES = ['Leadership', 'Fighting', 'Protection', 'Support', 'Healing', 'Bombing', 'Stealing', 'Treasure', 'Launching', 'Stamina'];

  /* ---------------------------------------------------------- parse */

  /* field offsets are relative to the 81400-byte block AFTER the 8-byte
     header (svanheulen's MH4U user1 Format, Apr 2017) */
  /* the character section: identical in every game version */
  var O_BASE = {
    name: 0x00, hr: 0x2C, hrp: 0x30, funds: 0x34, playG: 0x38, play4: 0x3C,
    /* equipped gear: seven 28-byte structures (weapon first, head sixth,
       talisman last — the game's own order) */
    eq: { weapon: 0x40, chest: 0x5C, arms: 0x78, waist: 0x94, legs: 0xB0, head: 0xCC, talisman: 0xE8 },
    eqIndex: 0x104,          /* 7 x u16 worn-gear indexes into the equipment box, 0xFFFF = nothing */
    gunnerPouch: 0xCAF4,      /* 8 slots  (id u16 + count u16) */
    itemPouch: 0xCB14,        /* 24 slots (id u16 + count u16) */
    itemBox: 0x15E,           /* 1400 slots */
    equipBox: 0x173E,         /* 1400 x 28-byte records */
    palicoMain: 0xC4B0,
    palicoStringers: 0xF338,  /* 5 x 232 */
    palicoReserves: 0xF7C0,  /* 50 x 232 */
    guildQuests: 0xDCA8,      /* 10 x 304, current level at +0x129 */
    caravanPts: 0xE8A0
  };

  /* the guild card section, as the international MH4U lays it out. The card
     fields up to the greeting (rank, name, quest counters, unity, StreetPass
     tags) sit at these offsets in every version. */
  var O_CARD = {
    hr: 0x12606, name: 0x12608,
    midTitle: 0x12601, firstTitle: 0x12602, lastTitle: 0x12604,
    caravanLow: 0x12620, guildLow: 0x12622, guildHigh: 0x12624,
    guildQuests: 0x12626, arena: 0x12628, caravanHigh: 0x1262A, gRank: 0x1262C,
    unity: 0x126F4, streetpass: 0x126F8, greeting: 0x126FC,
    weaponUse: 0x12796,     /* three 32-byte arrays: caravan, guild, arena */
    playtime: 0x127F8,
    awards: 0x12E3C,         /* 32-byte bitfield */
    monsterLog: 0x12E5C,    /* 82 x 10 (kills, captures, largest, smallest, crowns) */
    arenaLog: 0x131A4      /* 16 x 20, one per arena challenge */
  };

  /* The card's layout depends on the game version. Japanese MH4U IS MH4G,
     and its card drops 0x48 bytes from the middle: the greeting block is
     0x36 bytes where the international MH4U's is 0x7E, so every card field
     from the greeting's end on sits 0x48 lower, and user1 itself is 81336
     bytes instead of 81408 (Heavenfall's save_base documents exactly this:
     the hunter id at card +0x144 where international saves have +0x18C).
     The layout is told apart by the block's own length. */
  var CARD_GREETING_END = 0x126FC + 0x36;   /* where MH4G's greeting ends */

  function cardShift(len) {
    return len <= 81400 - 0x48 ? -0x48 : 0;
  }

  /* a card offset corrected for the block's own layout */
  function cardAt(len, off) {
    return off >= CARD_GREETING_END ? off + cardShift(len) : off;
  }

  /* the full offset map for a block of this length */
  function offsetsFor(len) {
    var c = O_CARD;
    return {
      name: O_BASE.name, hr: O_BASE.hr, hrp: O_BASE.hrp, funds: O_BASE.funds,
      playG: O_BASE.playG, play4: O_BASE.play4,
      eq: O_BASE.eq, eqIndex: O_BASE.eqIndex,
      gunnerPouch: O_BASE.gunnerPouch, itemPouch: O_BASE.itemPouch,
      itemBox: O_BASE.itemBox, equipBox: O_BASE.equipBox,
      palicoMain: O_BASE.palicoMain, palicoStringers: O_BASE.palicoStringers,
      palicoReserves: O_BASE.palicoReserves, guildQuests: O_BASE.guildQuests,
      caravanPts: O_BASE.caravanPts,
      card: {
        hr: c.hr, name: c.name, midTitle: c.midTitle, firstTitle: c.firstTitle,
        lastTitle: c.lastTitle, caravanLow: c.caravanLow, guildLow: c.guildLow,
        guildHigh: c.guildHigh, guildQuests: c.guildQuests, arena: c.arena,
        caravanHigh: c.caravanHigh, gRank: c.gRank, unity: c.unity,
        streetpass: c.streetpass, greeting: c.greeting,
        greetingLen: cardShift(len) ? 0x36 : 0x7E,
        weaponUse: cardAt(len, c.weaponUse), playtime: cardAt(len, c.playtime),
        awards: cardAt(len, c.awards), monsterLog: cardAt(len, c.monsterLog),
        arenaLog: cardAt(len, c.arenaLog)
      }
    };
  }

  /* the international MH4U layout, until a block of another length says otherwise */
  var OFFSETS_MH4U = offsetsFor(81400);
  var O = OFFSETS_MH4U;

  /* one 28-byte equipment record (weapon / armor / talisman) */
  function equipStruct(d, o) {
    if (o + 28 > d.length) return null;
    var t = d[o];
    if (t === 0) return null;
    var e = { t: t, id: u16(d, o + 2) };
    /* the three jewel slots (+6/+8/+10): bit 0x8000 marks a fixed jewel */
    e.jewels = [];
    for (var jw = 0; jw < 3; jw++) {
      var jid = u16(d, o + 6 + jw * 2);
      if (jid) e.jewels.push({ id: jid & 0x7FFF, fixed: !!(jid & 0x8000) });
    }
    if (t === 6) {
      /* talisman: slots at +1, two skill id/amount pairs at +0xC */
      e.slots = d[o + 1] & 3;
      e.skill1 = u16(d, o + 0xC);
      e.amt1 = u16(d, o + 0xE);
      e.skill2 = u16(d, o + 0x10);
      e.amt2 = u16(d, o + 0x12);
    } else {
      e.slots = (d[o + 0x10] >> 2) & 3;   /* bitfield bits 2-3 */
    }
    if (t >= 7 && t <= 20) {
      /* weapon extras (mh4edit / jvrs-0 layout) */
      e.honing = d[o + 19];              /* 0 / 64 attack / 128 defense / 192 life */
      e.kinsect = d[o + 15];             /* insect glaive: kinsect species */
      e.elVal = d[o + 4];                /* relic element value */
      e.elType = d[o + 5];               /* element id 0-9 */
    }
    return e;
  }

  function itemSlots(d, o, n) {
    var out = [];
    for (var i = 0; i < n; i++) {
      var id = u16(d, o + i * 4);           /* the game's item enum, read raw */
      var cnt = u16(d, o + i * 4 + 2);
      if (cnt > 99) cnt = 99;
      if (id > 0 && cnt > 0) out.push({ id: id, n: cnt });
    }
    return out;
  }

  function palicoStruct(d, o) {
    var name = utf16(d, o, 24);
    if (!name) return null;
    /* activity state at +0x32: high nibble 4 = resting, 5 = training,
       0xC = away on a Meownster Hunter trip, low nibble 2 = 1st stringer */
    var act = u16(d, o + 0x32);
    var a;
    if ((act >> 12) === 4) a = 'Resting';
    else if ((act >> 12) === 5) a = 'Training';
    else if ((act >> 12) === 12) a = 'On expedition';
    else if ((act & 15) === 2) a = '1st Stringer';
    else a = 'Ranch';
    return {
      name: name,
      forte: FORTE_NAMES[d[o + 0x2E]] || '\u2014',
      enthusiasm: d[o + 0x48],
      exp: u32(d, o + 0x70),
      act: a
    };
  }

  function parseUser(d) {
    var O = d.length === 81400 ? OFFSETS_MH4U : offsetsFor(d.length);
    var c = O.card;
    var h = {
      name: utf16(d, O.name, 24),
      hr: u32(d, O.hr),
      hrp: u32(d, O.hrp),
      funds: u32(d, O.funds),
      /* play time, in SECONDS (same convention across the 3DS Monster Hunters).
         The guild card's own counter is what the game shows on the card;
         the character section keeps one counter per game version (MH4G and
         MH4) and is the fallback */
      playSeconds: u32(d, c.playtime) || (u32(d, O.playG) + u32(d, O.play4)),
      caravanPts: u32(d, O.caravanPts),
      cardName: utf16(d, c.name, 24),
      cardMidTitle: d[c.midTitle],
      cardFirstTitle: u16(d, c.firstTitle),
      cardLastTitle: u16(d, c.lastTitle),
      cardHr: u16(d, c.hr),
      unity: u32(d, c.unity),
      streetpass: u32(d, c.streetpass),
      greeting: utf16(d, c.greeting, c.greetingLen),
      cardPlay: u32(d, c.playtime),
      quests: {
        caravanLow: u16(d, c.caravanLow), caravanHigh: u16(d, c.caravanHigh),
        guildLow: u16(d, c.guildLow), guildHigh: u16(d, c.guildHigh),
        gRank: u16(d, c.gRank), guildQuests: u16(d, c.guildQuests),
        arena: u16(d, c.arena)
      },
      itemBox: itemSlots(d, O.itemBox, 1400),
      pouch: itemSlots(d, O.itemPouch, 24),
      gunnerPouch: itemSlots(d, O.gunnerPouch, 8),
      weaponUse: [],         /* [{i, cls, n}] in the game's weapon enum order */
      monsterLog: [],        /* 83 entries, in the game's monster book order */
      awards: 0,              /* filled below from the 32-byte bitfield */
      awardBits: [],
      arenaTried: [],         /* arena challenges with a record, 0..15 */
      palico: null,
      stringers: [],
      reserves: [],
      guildQuestLevels: [],
      guildQuests: [],         /* [{level, bias, monA, monB}] */
      equipped: null
    };

    /* weapon use: caravan + guild + arena arrays, 14 classes each, in the
       internal weapon enum order */
    for (var w = 0; w < 14; w++) {
      var uv = u16(d, c.weaponUse + w * 2) +
        u16(d, c.weaponUse + 32 + w * 2) +
        u16(d, c.weaponUse + 64 + w * 2);
      if (uv > 0) h.weaponUse.push({ i: w, cls: WEAPON_ENUM_ORDER[w], n: uv });
    }
    h.weaponUse.sort(function (a, b) { return b.n - a.n; });

    /* monster log: 84 slots of 10 bytes — the arena block starts exactly
       840 bytes on (0x12E5C + 84*10 = 0x131A4, anchored again by the
       arena end 0x132E4 the wiki lists), and the game has 83 large species
       incl. the Apex variants, so the table holds all of them in the game's
       own order plus one spare. Entry: kills u16, captures u16, largest
       u16, smallest u16, big-crown u8 (1 silver, 2 gold), small-crown u8
       (1 mini). The app maps entry m onto its monster ids in views_saves. */
    for (var m = 0; m < 84; m++) {
      var mo = c.monsterLog + m * 10;
      var k = u16(d, mo), cap = u16(d, mo + 2);
      if (k > 60000 || cap > 60000) continue;  /* sanity: unmapped garbage */
      if (k === 0 && cap === 0) continue;
      h.monsterLog.push({
        i: m, k: k, c: cap,
        lg: u16(d, mo + 4), sm: u16(d, mo + 6),
        bc: d[mo + 8], sc: d[mo + 9]
      });
    }

    /* awards bitfield (32 bytes): bit n set = award n earned */
    var aw = 0, awardBits = [];
    for (var a = 0; a < 32; a++) {
      var byte = d[c.awards + a];
      for (var b = 0; b < 8; b++) if (byte & (1 << b)) { aw++; awardBits.push(a * 8 + b); }
    }
    h.awards = aw;
    h.awardBits = awardBits;

    /* palicoes: main + the five first stringers + every ranch reserve */
    h.palico = palicoStruct(d, O.palicoMain);
    for (var s = 0; s < 5; s++) {
      var pc = palicoStruct(d, O.palicoStringers + s * 232);
      if (pc) h.stringers.push(pc);
    }
    for (var r = 0; r < 50; r++) {
      var rv = palicoStruct(d, O.palicoReserves + r * 232);
      if (rv) h.reserves.push(rv);
    }

    /* arena log: 16 challenges x 20 bytes; a nonzero record means the
       challenge was attempted (the game keeps the clear time in it) */
    for (var ar = 0; ar < 16; ar++) {
      var ao = c.arenaLog + ar * 20, any = false;
      for (var ab = 0; ab < 20; ab++) if (d[ao + ab]) { any = true; break; }
      if (any) h.arenaTried.push(ar);
    }

    /* registered guild quests: 10 x 304 bytes. Level at +0x129, weapon
       bias at +0x25, the two monsters at +0x28 and +0x50 (jvrs-0 layout). */
    for (var g = 0; g < 10; g++) {
      var qo = O.guildQuests + g * 304;
      var lv = d[qo + 0x129];
      if (lv > 0) h.guildQuests.push({
        level: lv,
        bias: d[qo + 0x25],
        monA: d[qo + 0x28],
        monB: d[qo + 0x50]
      });
    }
    h.guildQuestLevels = h.guildQuests.map(function (q2) { return q2.level; });

    /* equipped gear: the game stores an index table at +0x104 pointing
       into the equipment box (0xFFFF = nothing worn); both reference
       editors read it that way. The inline copies at +0x40 are kept by
       the game but only trusted if the index itself is out of range. */
    var EQ_ORDER = ['weapon', 'body', 'arms', 'waist', 'legs', 'head', 'talisman'];
    var EQ_INLINE = [O.eq.weapon, O.eq.chest, O.eq.arms, O.eq.waist, O.eq.legs, O.eq.head, O.eq.talisman];
    h.equipped = {};
    for (var ei = 0; ei < 7; ei++) {
      var idx = u16(d, O.eqIndex + ei * 2);
      var rec = null;
      if (idx === 0xFFFF) rec = null;   /* the game says nothing is worn here */
      else if (idx < 1400) rec = equipStruct(d, O.equipBox + idx * 28);
      else rec = equipStruct(d, EQ_INLINE[ei]);   /* out-of-range index: trust the copy */
      h.equipped[EQ_ORDER[ei]] = rec;
    }

    return h;
  }

  return {
    SZ: SZ,
    decryptUser: decryptUser,
    encryptUser: encryptUser,
    parseUser: parseUser,
    utf16: utf16,
    WEAPON_TYPE: WEAPON_TYPE,
    ARMOR_TYPE: ARMOR_TYPE,
    WEAPON_ENUM_ORDER: WEAPON_ENUM_ORDER
  };
})();
