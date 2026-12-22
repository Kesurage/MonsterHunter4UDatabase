#!/usr/bin/env python3
"""Update 7 part 3: the forge tree keeps its state.
Fold state persists per class (MH.state.treeFolds), and returning to a tree
from a weapon page scrolls back to the weapon you came from, so the row you
next tap is the one you meant — the 'next path went back / chose a different
path' report was this: every re-render reset the folds, rows shifted under
your finger, and fast taps landed on the wrong branch."""
import io, sys

p = '/home/z/my-project/MonsterHunter4UDatabase/app/src/main/assets/www/js/views_gear.js'
s = io.open(p, encoding='utf-8').read()
fail = []

# 1. node(): fold state from the persistent store; record visit target
old = """    function node(w) {
      var children = kids[w.id] || [];
      var leaf = children.length === 0;
      var el = document.createElement('div');
      var sub = [];
      if (w.el) sub.push(w.el + ' ' + (w.elatk || ''));
      if (w.aff) sub.push((w.aff > 0 ? '+' : '') + w.aff + '%');
      /* starts open: the whole tree is expanded by default */
      el.className = 'tree-node' + (leaf ? ' tree-leaf' : ' open');"""
new = """    /* fold state persists per class, and the tree remembers which weapon
       you last visited so coming back can scroll to it */
    var folds = MH.state.treeFolds = MH.state.treeFolds || {};
    var fk = 'tree:' + cls;
    if (!folds[fk]) folds[fk] = {};
    var lastVisited = MH.state.treeVisit && MH.state.treeVisit.cls === cls ? MH.state.treeVisit.id : null;

    function node(w) {
      var children = kids[w.id] || [];
      var leaf = children.length === 0;
      var el = document.createElement('div');
      var sub = [];
      if (w.el) sub.push(w.el + ' ' + (w.elatk || ''));
      if (w.aff) sub.push((w.aff > 0 ? '+' : '') + w.aff + '%');
      /* starts open: the whole tree is expanded by default, except the
         branches the hunter folded themselves (kept across re-renders) */
      var open = leaf ? false : !folds[fk][w.id];
      el.className = 'tree-node' + (leaf ? ' tree-leaf' : (open ? ' open' : ''));"""
if old in s: s = s.replace(old, new)
else: fail.append('node fn')

# 2. caret click: persist the fold
old = """        /* the caret folds its branch instantly (CSS handles show/hide);
           tapping the row itself navigates via its data-go */
        el.firstChild.firstChild.onclick = function (e) {
          e.stopPropagation();
          el.classList.toggle('open');
        };"""
new = """        /* the caret folds its branch instantly (CSS handles show/hide);
           tapping the row itself navigates via its data-go. The fold is
           remembered per class so re-renders never reset the tree. */
        var caret = el.querySelector('.tree-caret');
        caret.onclick = function (e) {
          e.stopPropagation();
          el.classList.toggle('open');
          folds[fk][w.id] = el.classList.contains('open') ? 0 : 1;
        };"""
if old in s: s = s.replace(old, new)
else: fail.append('caret onclick')

# 3. record the visit when a row in the tree navigates to a weapon + scroll restore
old = """    var tree = document.getElementById('w-tree');
    for (var r = 0; r < roots.length; r++) tree.appendChild(node(roots[r]));"""
new = """    var tree = document.getElementById('w-tree');
    for (var r = 0; r < roots.length; r++) tree.appendChild(node(roots[r]));

    /* remember which row leaves the tree, and on the next visit scroll the
       tree back to it (and flash it) so the walk down the forge continues
       exactly where it left off */
    tree.addEventListener('click', function (e) {
      var t = e.target;
      while (t && t !== tree && !(t.getAttribute && t.getAttribute('data-go'))) t = t.parentNode;
      var go = t && t.getAttribute && t.getAttribute('data-go');
      if (go && go.indexOf('#/weapon/') === 0) {
        MH.state.treeVisit = { cls: cls, id: parseInt(go.split('/')[2], 10) };
      }
    });
    if (lastVisited) {
      var rows = tree.querySelectorAll('.tree-row');
      for (var rv = 0; rv < rows.length; rv++) {
        if (parseInt(rows[rv].getAttribute('data-go').split('/')[2], 10) === lastVisited) {
          rows[rv].scrollIntoView({ block: 'center' });
          rows[rv].style.background = 'rgba(176,58,44,.25)';
          setTimeout(function () { rows[rv].style.background = ''; }, 1200);
          break;
        }
      }
    }"""
if old in s: s = s.replace(old, new)
else: fail.append('visit + scroll')

if fail:
    print('FAILED to locate:', fail); sys.exit(1)
io.open(p, 'w', encoding='utf-8').write(s)
print('forge tree: folds persist, visits restore')
