/* The one filter system every list section shares.
 *
 *   Filters.bar(cfg)    -> the HTML (chip groups + sort + the summary line)
 *   Filters.bind(view, cfg, apply)  -> wires it; calls apply(state) on every
 *                                      change (state = { groups, sort })
 *
 * A group is { key, label, options: [{v, label, n}], multi } — chips toggle
 * on tap in any group, an ALL chip clears the group, and several chips can
 * be on at once (OR within a group, AND across groups). cfg.sort is an
 * optional [{v, label}] list rendered as a select. cfg.id must be unique.
 */
var Filters = (function () {
  function esc(x) { return String(x == null ? '' : x).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  function bar(cfg) {
    var h = '<div class="fbar" id="' + cfg.id + '-fbar">';
    for (var g = 0; g < cfg.groups.length; g++) {
      var grp = cfg.groups[g];
      h += '<div class="fgrp"><div class="flabel">' + esc(grp.label) + '</div><div class="chip-row" data-fgrp="' + esc(grp.key) + '">';
      h += '<span class="chip small active" data-fx="*">ALL</span>';
      for (var o = 0; o < grp.options.length; o++) {
        var opt = grp.options[o];
        h += '<span class="chip small" data-fx="' + esc(opt.v) + '">' + esc(opt.label) +
          (opt.n != null ? ' <b>' + opt.n + '</b>' : '') + '</span>';
      }
      h += '</div></div>';
    }
    if (cfg.sort && cfg.sort.length) {
      h += '<div class="fgrp"><div class="flabel">SORT</div><select class="fsort" id="' + cfg.id + '-sort">';
      for (var s = 0; s < cfg.sort.length; s++) {
        h += '<option value="' + esc(cfg.sort[s].v) + '"' + (s === 0 ? ' selected' : '') + '>' + esc(cfg.sort[s].label) + '</option>';
      }
      h += '</select></div>';
    }
    h += '<div class="fsum"><span class="fcount" id="' + cfg.id + '-count"></span>' +
      '<span class="fclear hidden" id="' + cfg.id + '-clear">' + 'CLEAR ALL FILTERS</span></div></div>';
    return h;
  }

  function bind(view, cfg, apply) {
    var state = { groups: {}, sort: cfg.sort && cfg.sort.length ? cfg.sort[0].v : null };
    for (var g = 0; g < cfg.groups.length; g++) state.groups[cfg.groups[g].key] = {};

    function chipEls() { return view.querySelectorAll('[data-fx]'); }
    function setChip(el, on) {
      el.classList.toggle('active', on);
      el.classList.toggle('on', on);
    }
    function syncChips() {
      var els = chipEls();
      for (var i = 0; i < els.length; i++) {
        var grp = els[i].parentNode.getAttribute('data-fgrp');
        var v = els[i].getAttribute('data-fx');
        setChip(els[i], v === '*' ? !anyIn(grp) : !!state.groups[grp][v]);
      }
      var clear = view.querySelector('#' + cfg.id + '-clear');
      if (clear) {
        var active = 0;
        for (var k in state.groups) active += Object.keys(state.groups[k]).length;
        clear.classList.toggle('hidden', active === 0);
      }
    }
    function anyIn(grp) {
      for (var v in state.groups[grp]) return true;
      return false;
    }

    var root = view.querySelector('#' + cfg.id + '-fbar') || document.getElementById(cfg.id + '-fbar');
    if (root) {
      root.onclick = function (e) {
        var t = e.target;
        while (t && t !== root && !t.getAttribute) t = t.parentNode;
        if (!t || !t.getAttribute || !t.getAttribute('data-fx')) return;
        var grp = t.parentNode.getAttribute('data-fgrp');
        var v = t.getAttribute('data-fx');
        if (v === '*') {
          state.groups[grp] = {};
        } else if (state.groups[grp][v]) {
          delete state.groups[grp][v];
        } else {
          state.groups[grp][v] = 1;
        }
        syncChips();
        apply(state);
      };
      var sel = root.querySelector('.fsort');
      if (sel) {
        sel.onchange = function () {
          state.sort = this.value;
          apply(state);
        };
      }
      var clr = root.querySelector('#' + cfg.id + '-clear');
      if (clr) {
        clr.onclick = function () {
          for (var k in state.groups) state.groups[k] = {};
          syncChips();
          apply(state);
        };
      }
    }
    syncChips();
    return {
      state: state,
      /* re-run the chip highlighting after state was changed from outside */
      resync: syncChips,
      /* is any value chosen in this group? (empty group = no restriction) */
      has: function (grp) { return anyIn(grp); },
      /* does value v match the group's selection? (chosen, or group empty) */
      match: function (grp, v) { return !anyIn(grp) || !!state.groups[grp][v]; },
      /* update the "Showing X of Y — n filters" line */
      count: function (shown, total) {
        var el = view.querySelector('#' + cfg.id + '-count') || document.getElementById(cfg.id + '-count');
        if (!el) return;
        var active = 0;
        for (var k in state.groups) active += Object.keys(state.groups[k]).length;
        el.innerHTML = 'Showing <b>' + shown + '</b> of ' + total + (active ? ' — ' + active + ' filter' + (active > 1 ? 's' : '') : '');
      }
    };
  }

  return { bar: bar, bind: bind };
})();
