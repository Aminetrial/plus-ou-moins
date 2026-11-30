'use strict';

// ---------- Réglages ----------
const SOLO_TIME = 60;     // secondes par produit en solo
const SOLO_ROUNDS = 5;    // produits par partie solo
const DUEL_TIME = 60;     // secondes par manche en duel
const DUEL_TARGET = 3;    // manches à gagner en duel

// ---------- Stockage ----------
const KEYS = { custom: 'pom_custom_v1', hidden: 'pom_hidden_v1', best: 'pom_best_v1' };
function load(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }

let custom = load(KEYS.custom, []);
let hidden = load(KEYS.hidden, []);
const products = () => STARTER_PRODUCTS.filter(p => !hidden.includes(p.id)).concat(custom);

// ---------- Utilitaires ----------
const app = document.getElementById('app');
let stopCurrent = null;
function screen(html) {
  if (stopCurrent) { stopCurrent(); stopCurrent = null; }
  app.innerHTML = html;
  window.scrollTo(0, 0);
}
const $ = (s, r = app) => r.querySelector(s);
const $$ = (s, r = app) => [...r.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = n => n.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR', minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 });
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
// Trouvé si on est à 1 % près (minimum 5 centimes)
const isFound = (g, p) => Math.abs(g - p) <= Math.max(0.05, p * 0.01) + 1e-9;
const visual = (p, cls = '') => p.img
  ? `<img class="pimg ${cls}" src="${p.img}" alt="">`
  : `<div class="pemoji ${cls}">${esc(p.emoji || '🎁')}</div>`;
function vibrate(x) { try { navigator.vibrate && navigator.vibrate(x); } catch (e) {} }
function pop(el) { el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); }
function overlay(parent, html) { const d = document.createElement('div'); d.className = 'overlay'; d.innerHTML = html; parent.appendChild(d); return d; }

function startTimer(seconds, onTick, onEnd) {
  const end = Date.now() + seconds * 1000;
  let done = false;
  onTick(seconds);
  const id = setInterval(() => {
    const left = Math.max(0, (end - Date.now()) / 1000);
    onTick(left);
    if (left <= 0 && !done) { done = true; clearInterval(id); onEnd(); }
  }, 100);
  return () => { done = true; clearInterval(id); };
}

// ---------- Pavé numérique ----------
function keypad(el, onSubmit) {
  let v = '';
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', ',', '0', '⌫'];
  el.innerHTML = `<div class="display"><span class="val"></span></div>
    <div class="keys">${keys.map(k => `<button class="key" data-k="${k}">${k}</button>`).join('')}</div>
    <button class="ok">Valider</button>`;
  const disp = $('.val', el);
  const render = () => { disp.textContent = v ? v + ' €' : '? €'; };
  $$('.key', el).forEach(b => b.addEventListener('click', () => {
    const k = b.dataset.k;
    if (k === '⌫') v = v.slice(0, -1);
    else if (k === ',') { if (!v.includes(',')) v = (v || '0') + ','; }
    else {
      if (v.includes(',') && v.split(',')[1].length >= 2) return;
      if (v.replace(',', '').length >= 7) return;
      v = v === '0' ? k : v + k;
    }
    render();
  }));
  $('.ok', el).addEventListener('click', () => {
    if (!v) return;
    const n = parseFloat(v.replace(',', '.'));
    if (isNaN(n)) return;
    v = ''; render();
    onSubmit(n);
  });
  render();
  return { disable(d) { $$('button', el).forEach(b => b.disabled = d); } };
}

// ---------- Menu ----------
function menu() {
  const n = products().length;
  const best = load(KEYS.best, 0);
  screen(`<main class="menu">
    <div class="logo"><span class="up">PLUS</span><span class="mid">ou</span><span class="down">MOINS</span></div>
    <p class="tag">Devine le prix du produit</p>
    <button class="btn big" id="solo">Solo · 1 minute</button>
    <button class="btn big alt" id="duel">Face à face · 2 joueurs</button>
    <button class="btn ghost" id="prods">Produits (${n})</button>
    ${best ? `<p class="best">Record solo : ${best} pts</p>` : ''}
    <p class="note">Prix indicatifs · trouvé à 1 % près</p>
  </main>`);
  $('#solo').onclick = () => need(soloGame);
  $('#duel').onclick = () => need(duelGame);
  $('#prods').onclick = () => productsScreen();
}
function need(fn) {
  if (!products().length) { productsScreen('Ajoute au moins un produit pour jouer.'); return; }
  fn();
}

// ---------- Solo ----------
function soloGame() {
  const list = shuffle(products()).slice(0, SOLO_ROUNDS);
  let i = 0, total = 0;
  const next = () => {
    if (i >= list.length) return soloEnd(total);
    soloRound(list[i], i, list.length, total, pts => { total += pts; i++; next(); });
  };
  next();
}

function soloRound(p, idx, count, total, done) {
  screen(`<main class="game solo">
    <header class="bar"><button class="back" id="quit">✕</button><span>Produit ${idx + 1}/${count}</span><span class="score">${total} pts</span></header>
    <div class="timerrow"><div class="timer"><div class="fill"></div></div><span class="secs"></span></div>
    <section class="product">${visual(p)}<h2>${esc(p.name)}</h2>${p.brand ? `<p class="brand">${esc(p.brand)}</p>` : ''}</section>
    <div class="feedback" id="fb">À toi de jouer</div>
    <div class="history" id="hist"></div>
    <div class="pad" id="pad"></div>
  </main>`);
  const fill = $('.fill'), secs = $('.secs'), fb = $('#fb'), hist = $('#hist');
  let tries = 0, left = SOLO_TIME, over = false;

  const pad = keypad($('#pad'), g => {
    if (over) return;
    tries++;
    if (isFound(g, p.price)) return finish(true);
    const up = g < p.price;
    fb.className = 'feedback ' + (up ? 'up' : 'down');
    fb.textContent = up ? "C'est plus ! ▲" : "C'est moins ! ▼";
    pop(fb);
    hist.insertAdjacentHTML('afterbegin', `<span class="chip ${up ? 'up' : 'down'}">${fmt(g)} ${up ? '▲' : '▼'}</span>`);
    vibrate(30);
  });

  const stop = startTimer(SOLO_TIME, l => {
    left = l;
    fill.style.width = (l / SOLO_TIME * 100) + '%';
    secs.textContent = Math.ceil(l) + ' s';
    fill.classList.toggle('hot', l < 10);
  }, () => finish(false));
  stopCurrent = stop;
  $('#quit').onclick = menu;

  function finish(found) {
    over = true; stop(); pad.disable(true);
    const pts = found ? 100 + Math.round(left) * 10 : 0;
    if (found) vibrate([60, 40, 60]);
    overlay($('main'), `<div class="result ${found ? 'win' : 'lose'}">
      <p class="rtitle">${found ? 'Trouvé !' : 'Temps écoulé'}</p>
      <p class="rprice">${fmt(p.price)}</p>
      <p class="rsub">${found ? `${tries} essai${tries > 1 ? 's' : ''} · +${pts} pts` : '0 pt'}</p>
      <button class="btn" id="nx">${idx + 1 < count ? 'Produit suivant' : 'Voir le score'}</button>
    </div>`);
    $('#nx').onclick = () => done(pts);
  }
}

function soloEnd(total) {
  const best = load(KEYS.best, 0);
  const rec = total > best;
  if (rec) save(KEYS.best, total);
  screen(`<main class="menu end">
    <p class="tag">Partie terminée</p>
    <div class="bigscore">${total}<small>pts</small></div>
    <p class="best">${rec && total > 0 ? 'Nouveau record ! 🏆' : `Record : ${Math.max(best, total)} pts`}</p>
    <button class="btn big" id="again">Rejouer</button>
    <button class="btn ghost" id="home">Menu</button>
  </main>`);
  $('#again').onclick = soloGame;
  $('#home').onclick = menu;
}

// ---------- Duel face à face ----------
function duelGame() {
  const players = [
    { name: 'Joueur 1', score: 0, cls: 'p1' },
    { name: 'Joueur 2', score: 0, cls: 'p2' },
  ];
  let deck = shuffle(products());
  const nextRound = () => {
    if (players.some(p => p.score >= DUEL_TARGET)) return duelEnd(players);
    if (!deck.length) deck = shuffle(products());
    duelRound(deck.pop(), players, nextRound);
  };
  nextRound();
}

function duelRound(p, players, done) {
  const half = (pl, i) => `<section class="half ${pl.cls} ${i === 1 ? 'flip' : ''}" data-i="${i}">
    <div class="hhead"><span>${pl.name}</span><span>${'●'.repeat(pl.score)}${'○'.repeat(DUEL_TARGET - pl.score)}</span></div>
    <div class="hprod">${visual(p, 'sm')}<div><h3>${esc(p.name)}</h3><div class="feedback sm">À toi !</div></div></div>
    <div class="pad compact"></div>
  </section>`;
  screen(`<main class="game duel">
    ${half(players[1], 1)}
    <div class="mid"><button class="back" id="quit">✕</button><div class="timer"><div class="fill"></div></div><span class="secs"></span></div>
    ${half(players[0], 0)}
  </main>`);

  const last = [null, null];
  let over = false;
  const halves = $$('.half');
  halves.forEach(h => {
    const i = +h.dataset.i, fb = $('.feedback', h);
    h._pad = keypad($('.pad', h), g => {
      if (over) return;
      last[i] = g;
      if (isFound(g, p.price)) return finish(i, 'found');
      const up = g < p.price;
      fb.className = 'feedback sm ' + (up ? 'up' : 'down');
      fb.textContent = (up ? 'Plus ▲ ' : 'Moins ▼ ') + fmt(g);
      pop(fb);
      vibrate(20);
    });
  });

  const fill = $('.mid .fill'), secs = $('.mid .secs');
  const stop = startTimer(DUEL_TIME, l => {
    fill.style.width = (l / DUEL_TIME * 100) + '%';
    secs.textContent = Math.ceil(l);
    fill.classList.toggle('hot', l < 10);
  }, () => {
    // Temps écoulé : le dernier essai le plus proche gagne la manche
    const d = last.map(g => g == null ? Infinity : Math.abs(g - p.price));
    const w = d[0] === d[1] ? -1 : (d[0] < d[1] ? 0 : 1);
    finish(w, 'time');
  });
  stopCurrent = stop;
  $('#quit').onclick = menu;

  function finish(w, how) {
    over = true; stop();
    halves.forEach(h => h._pad.disable(true));
    if (w >= 0) players[w].score++;
    vibrate([60, 40, 60]);
    halves.forEach(h => {
      const i = +h.dataset.i, me = w === i;
      const title = w < 0 ? 'Égalité' : (me ? 'Gagné !' : 'Perdu');
      const sub = w < 0 ? 'Personne ne marque'
        : how === 'found' ? (me ? 'Tu as trouvé le prix' : `${players[w].name} a trouvé`)
        : (me ? 'Tu étais le plus proche' : `${players[w].name} était plus proche`);
      overlay(h, `<div class="result ${w < 0 ? '' : me ? 'win' : 'lose'}">
        <p class="rtitle">${title}</p>
        <p class="rprice">${fmt(p.price)}</p>
        <p class="rsub">${sub} · ${players[0].score}–${players[1].score}</p>
        <button class="btn nx">Manche suivante</button>
      </div>`);
    });
    $$('.nx').forEach(b => b.onclick = done);
  }
}

function duelEnd(players) {
  const w = players[0].score > players[1].score ? 0 : 1;
  screen(`<main class="menu end">
    <p class="tag">Victoire de</p>
    <div class="bigscore ${players[w].cls}">${players[w].name}</div>
    <p class="best">${players[0].score} – ${players[1].score}</p>
    <button class="btn big" id="again">Revanche</button>
    <button class="btn ghost" id="home">Menu</button>
  </main>`);
  $('#again').onclick = duelGame;
  $('#home').onclick = menu;
}

// ---------- Gestion des produits ----------
function productsScreen(msg = '') {
  const list = products();
  screen(`<main class="page">
    <header class="bar"><button class="back" id="home">←</button><span>Produits</span><span class="count">${list.length}</span></header>
    ${msg ? `<p class="msg">${esc(msg)}</p>` : ''}
    <form class="add" id="add">
      <h3>Ajouter un produit</h3>
      <label class="photo"><input type="file" accept="image/*" id="file" hidden><span id="photoTxt">📷 Photo (optionnel)</span><img id="prev" hidden alt=""></label>
      <input id="name" placeholder="Nom du produit" maxlength="60" autocomplete="off">
      <div class="row">
        <input id="brand" placeholder="Marque" maxlength="30" autocomplete="off">
        <input id="price" placeholder="Prix €" inputmode="decimal" autocomplete="off">
        <input id="emoji" placeholder="🎁" maxlength="8" class="emo">
      </div>
      <button class="btn" type="submit">Ajouter</button>
      <p class="err" id="err"></p>
    </form>
    <ul class="plist">${list.map(p => `<li>${visual(p, 'th')}
      <div><b>${esc(p.name)}</b><small>${esc(p.brand || '')}</small></div>
      <span class="pp">${fmt(p.price)}</span>
      <button class="del" data-id="${p.id}" aria-label="Supprimer">✕</button></li>`).join('')}</ul>
    ${hidden.length ? `<button class="btn ghost" id="restore">Remettre la liste de départ (${hidden.length})</button>` : ''}
  </main>`);

  let img = null;
  $('#home').onclick = menu;
  $('#file').onchange = async e => {
    const f = e.target.files[0];
    if (!f) return;
    try {
      img = await compress(f);
      $('#prev').src = img; $('#prev').hidden = false; $('#photoTxt').hidden = true;
    } catch (err) { $('#err').textContent = "Impossible de lire cette image."; }
  };
  $('#add').onsubmit = e => {
    e.preventDefault();
    const name = $('#name').value.trim();
    const price = parseFloat($('#price').value.replace(',', '.').replace(/[^\d.]/g, ''));
    if (!name || !(price > 0)) { $('#err').textContent = 'Il faut un nom et un prix.'; return; }
    const item = { id: 'c' + Date.now(), name, brand: $('#brand').value.trim(), price: Math.round(price * 100) / 100, emoji: $('#emoji').value.trim() || '🎁', img };
    custom.push(item);
    if (!save(KEYS.custom, custom)) { custom.pop(); $('#err').textContent = 'Mémoire pleine : supprime des produits avec photo.'; return; }
    productsScreen(`« ${name} » ajouté.`);
  };
  $$('.del').forEach(b => b.onclick = () => {
    const id = b.dataset.id;
    if (id.startsWith('s')) { hidden.push(id); save(KEYS.hidden, hidden); }
    else { custom = custom.filter(c => c.id !== id); save(KEYS.custom, custom); }
    productsScreen();
  });
  const rs = $('#restore');
  if (rs) rs.onclick = () => { hidden = []; save(KEYS.hidden, hidden); productsScreen(); };
}

// Réduit la photo (max 480 px) pour tenir dans la mémoire du navigateur
function compress(file) {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file);
    const im = new Image();
    im.onload = () => {
      const s = Math.min(1, 480 / Math.max(im.width, im.height));
      const c = document.createElement('canvas');
      c.width = Math.round(im.width * s); c.height = Math.round(im.height * s);
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(im, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      res(c.toDataURL('image/jpeg', 0.75));
    };
    im.onerror = () => { URL.revokeObjectURL(url); rej(); };
    im.src = url;
  });
}

menu();
