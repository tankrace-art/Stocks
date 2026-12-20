/* 부산 몬스터 — 오리지널 몬스터 그리기, 출현, 레이더, 잡기 화면, 도감 */
(function () {
  'use strict';

  // habitat: sea(바닷가) market(시장) city(번화가) park(공원) hill(언덕마을) cliff(절벽) sports(야구장) any
  var SPECIES = [
    { id: 'wave',   name: '파도롱',   rarity: 1, habitat: ['sea'], color: '#4fb3ff', w: 36, h: 30, extras: ['crest'], size: 2.6,
      desc: '파도가 부서질 때 태어난다는 물방울 몬스터. 기분이 좋으면 머리의 물결이 커진다.' },
    { id: 'gull',   name: '갈매냥',   rarity: 1, habitat: ['sea', 'any'], color: '#f5f7fa', belly: '#ffd9a0', w: 32, h: 30, ears: 'cat', extras: ['wings'], size: 2.4,
      desc: '바닷바람을 타고 나는 고양이. 새우깡 냄새를 맡으면 어디선가 나타난다.' },
    { id: 'crab',   name: '자갈게',   rarity: 1, habitat: ['market', 'sea'], color: '#ff7a45', w: 38, h: 26, extras: ['claws'], size: 2.4,
      desc: '자갈치 시장 바닥을 옆걸음으로 누비는 몬스터. 집게로 박수를 친다.' },
    { id: 'eomuk',  name: '어묵이',   rarity: 1, habitat: ['city', 'market'], color: '#e9c27a', w: 26, h: 40, extras: ['stick'], size: 2.6,
      desc: '따끈한 국물 냄새를 풍기는 꼬치 몬스터. 추운 날 더 자주 보인다.' },
    { id: 'hotteok',name: '씨앗호떡', rarity: 2, habitat: ['city', 'market'], color: '#b5651d', w: 40, h: 24, extras: ['seeds'], size: 2.4,
      desc: '속이 뜨거워서 함부로 안으면 안 된다. 씨앗을 톡톡 뿌리며 다닌다.' },
    { id: 'milmyeon', name: '밀면토', rarity: 2, habitat: ['city'], color: '#fff3d6', w: 30, h: 30, ears: 'noodle', extras: [], size: 2.6,
      desc: '귀가 시원한 면발로 된 토끼. 더운 여름에 기운이 넘친다.' },
    { id: 'camellia', name: '동백냥', rarity: 2, habitat: ['park', 'sea'], color: '#ff8fa3', w: 32, h: 30, ears: 'cat', extras: ['flower'], size: 2.4,
      desc: '동백섬에 사는 꽃고양이. 머리의 동백꽃은 겨울에 가장 붉다.' },
    { id: 'eel',    name: '꼼장이',   rarity: 2, habitat: ['market'], color: '#8b5cf6', w: 22, h: 40, extras: ['tail'], size: 2.6,
      desc: '미끌미끌해서 잡기 어려운 몬스터. 포장마차 불빛을 좋아한다.' },
    { id: 'gamcheon', name: '알록새', rarity: 2, habitat: ['hill'], color: '#7dd3fc', w: 30, h: 30, extras: ['patches', 'wings'], size: 2.4,
      desc: '언덕 마을의 알록달록한 지붕을 닮은 새. 계단 오르기를 좋아한다.' },
    { id: 'cheer',  name: '응원이',   rarity: 3, habitat: ['sports', 'city'], color: '#ffffff', w: 32, h: 32, extras: ['stitch'], size: 2.5,
      desc: '야구장 함성에서 태어난 공 몬스터. 신이 나면 데굴데굴 구른다.' },
    { id: 'lighthouse', name: '등대곰', rarity: 3, habitat: ['cliff', 'sea'], color: '#ffffff', w: 34, h: 34, ears: 'round', extras: ['stripes', 'lamp'], size: 3.0,
      desc: '바다 절벽에서 배들을 지켜 주는 곰. 밤이면 머리의 등이 반짝인다.' },
    { id: 'bridge', name: '광안빛',   rarity: 3, habitat: ['sea'], color: '#c4b5fd', w: 30, h: 30, extras: ['glow'], size: 2.6,
      desc: '다리 조명이 바다에 비칠 때 나타나는 빛의 정령. 색이 계속 바뀐다.' },
    { id: 'king',   name: '부기왕',   rarity: 4, habitat: ['any'], color: '#fcd34d', belly: '#fff7d6', w: 36, h: 34, ears: 'cat', extras: ['wings', 'crown'], size: 3.4,
      desc: '부산 하늘을 지키는 전설의 몬스터. 만난 사람은 거의 없다.' }
  ];
  var RARITY_W = [0, 60, 25, 7, 0.8];
  var RARITY_STARS = ['', '★', '★★', '★★★', '★★★★'];
  var CATCH_BASE = [0, 0.75, 0.55, 0.38, 0.18];
  var FLEE = [0, 0.04, 0.1, 0.18, 0.3];

  var SAVE_KEY = 'busan3d.save';
  var save = { dex: {}, seen: {}, balls: 20, dist: 0 };
  try { Object.assign(save, JSON.parse(localStorage.getItem(SAVE_KEY) || '{}')); } catch (e) {}
  function persist() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) {} }

  // ───────────── 몬스터 그리기 ─────────────
  function shade(hex, amt) {
    var n = parseInt(hex.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    r = Math.max(0, Math.min(255, r + amt)); g = Math.max(0, Math.min(255, g + amt)); b = Math.max(0, Math.min(255, b + amt));
    return 'rgb(' + r + ',' + g + ',' + b + ')';
  }
  function ell(ctx, x, y, rx, ry, rot) { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rot || 0, 0, Math.PI * 2); }

  // 100x100 좌표계, 중심(0,0). t: 애니메이션 시간
  function drawCreature(ctx, sp, size, opt) {
    opt = opt || {};
    var sil = !!opt.silhouette, t = opt.t || 0;
    var C = function (c) { return sil ? '#0f172a' : c; };
    ctx.save();
    ctx.scale(size / 100, size / 100);
    var w = sp.w, h = sp.h, by = 12;
    var ex = sp.extras || [];
    var has = function (k) { return ex.indexOf(k) >= 0; };
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';

    // 그림자
    if (!sil) { ctx.fillStyle = 'rgba(0,0,0,.18)'; ell(ctx, 0, by + h + 2, w * 0.85, 6); ctx.fill(); }

    // 뒤쪽 부품
    if (has('glow') && !sil) {
      var hue = (t * 60) % 360;
      var g = ctx.createRadialGradient(0, by, 5, 0, by, w + 22);
      g.addColorStop(0, 'hsla(' + hue + ',90%,75%,.9)'); g.addColorStop(1, 'hsla(' + ((hue + 120) % 360) + ',90%,70%,0)');
      ctx.fillStyle = g; ell(ctx, 0, by, w + 22, h + 22); ctx.fill();
    }
    if (has('wings')) {
      var flap = Math.sin(t * 8) * 0.25;
      ctx.fillStyle = C(sp.id === 'king' ? '#fff7d6' : '#ffffff'); ctx.strokeStyle = C('#94a3b8'); ctx.lineWidth = 2;
      [-1, 1].forEach(function (s) {
        ctx.save(); ctx.translate(s * (w - 4), by - 4); ctx.rotate(s * (0.5 + flap));
        ell(ctx, s * 14, 0, 18, 9); ctx.fill(); ctx.stroke(); ctx.restore();
      });
    }
    if (has('tail')) {
      ctx.strokeStyle = C(shade(sp.color, -20)); ctx.lineWidth = 12;
      ctx.beginPath(); ctx.moveTo(8, by + h - 6);
      ctx.quadraticCurveTo(w + 20, by + h + 4 + Math.sin(t * 5) * 6, w + 12, by + 4); ctx.stroke();
    }
    if (has('claws')) {
      ctx.fillStyle = C(shade(sp.color, -15)); ctx.strokeStyle = C(shade(sp.color, -60)); ctx.lineWidth = 2;
      [-1, 1].forEach(function (s) {
        var cx = s * (w + 10), cy = by - 6 + Math.sin(t * 6 + s) * 3;
        ell(ctx, cx, cy, 11, 10); ctx.fill(); ctx.stroke();
                ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + s * 12, cy - 6); ctx.lineTo(cx + s * 12, cy + 2); ctx.closePath();
        ctx.fillStyle = C('#ffe4d6'); ctx.fill();
        ctx.fillStyle = C(shade(sp.color, -15));
      });
    }
    if (has('stick')) {
      ctx.strokeStyle = C('#c8a06a'); ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(0, by - h - 16); ctx.lineTo(0, by + h + 8); ctx.stroke();
    }
    // 귀
    ctx.fillStyle = C(sp.color); ctx.strokeStyle = C(shade(sp.color, -50)); ctx.lineWidth = 2.5;
    if (sp.ears === 'cat') {
      [-1, 1].forEach(function (s) {
        ctx.beginPath(); ctx.moveTo(s * (w * 0.25), by - h * 0.75); ctx.lineTo(s * (w * 0.75), by - h - 14); ctx.lineTo(s * (w * 0.85), by - h * 0.35); ctx.closePath();
        ctx.fill(); ctx.stroke();
        if (!sil) { ctx.fillStyle = '#ffb4c0'; ctx.beginPath(); ctx.moveTo(s * (w * 0.4), by - h * 0.72); ctx.lineTo(s * (w * 0.7), by - h - 6); ctx.lineTo(s * (w * 0.75), by - h * 0.5); ctx.closePath(); ctx.fill(); ctx.fillStyle = C(sp.color); }
      });
    } else if (sp.ears === 'round') {
      [-1, 1].forEach(function (s) { ell(ctx, s * w * 0.62, by - h * 0.82, 10, 10); ctx.fill(); ctx.stroke(); });
    } else if (sp.ears === 'noodle') {
      ctx.strokeStyle = C('#f5d17a'); ctx.lineWidth = 4;
      [-1, 1].forEach(function (s) {
        for (var k = 0; k < 3; k++) {
          ctx.beginPath(); var x0 = s * (8 + k * 5);
          ctx.moveTo(x0, by - h * 0.8);
          for (var yy = 0; yy <= 34; yy += 4) ctx.lineTo(x0 + s * (yy * 0.35) + Math.sin(yy * 0.6 + t * 4 + k) * 3, by - h * 0.8 - yy);
          ctx.stroke();
        }
      });
    }

    // 몸통
    var bg;
    if (sil) bg = '#0f172a';
    else { bg = ctx.createRadialGradient(-w * 0.35, by - h * 0.45, 4, 0, by, Math.max(w, h) * 1.2); bg.addColorStop(0, shade(sp.color, 45)); bg.addColorStop(1, shade(sp.color, -25)); }
    ctx.fillStyle = bg; ctx.strokeStyle = C(shade(sp.color, -70)); ctx.lineWidth = 3;
    if (sp.id === 'eomuk') { roundRect(ctx, -w, by - h, w * 2, h * 2, 12); } else { ell(ctx, 0, by, w, h); }
    ctx.fill(); ctx.stroke();

    if (!sil) {
      // 배
      if (sp.belly) { ctx.fillStyle = sp.belly; ell(ctx, 0, by + h * 0.35, w * 0.6, h * 0.5); ctx.fill(); }
      if (has('stripes')) {
        ctx.save(); ell(ctx, 0, by, w, h); ctx.clip(); ctx.fillStyle = '#ef4444';
        ctx.fillRect(-w, by + h * 0.25, w * 2, 8); ctx.fillRect(-w, by + h * 0.62, w * 2, 8); ctx.restore();
      }
      if (has('patches')) {
        ctx.save(); ell(ctx, 0, by, w, h); ctx.clip();
        var cols = ['#f472b6', '#facc15', '#34d399', '#fb923c', '#a78bfa'];
        for (var i = 0; i < 6; i++) { ctx.fillStyle = cols[i % 5]; ctx.fillRect(-w + (i % 3) * w * 0.7, by + 2 + Math.floor(i / 3) * 13, w * 0.55, 10); }
        ctx.restore();
      }
      if (has('seeds')) {
        ctx.fillStyle = '#3f2a14';
        [[-18, 4], [-6, 0], [8, 3], [20, 6], [-12, 16], [2, 14], [15, 17]].forEach(function (p) { ell(ctx, p[0], by + p[1] - 8, 2.5, 1.6, 0.4); ctx.fill(); });
      }
      if (has('stitch')) {
        ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 2.5;
        [-1, 1].forEach(function (s) {
          var a0 = s > 0 ? Math.PI - 0.9 : -0.9;
          ctx.beginPath(); ctx.arc(s * (w + 14), by, w * 0.95, a0, a0 + 1.8); ctx.stroke();
        });
      }
      if (has('crest')) {
        ctx.fillStyle = '#e0f2fe'; ctx.strokeStyle = '#0284c7'; ctx.lineWidth = 2.5;
        var wob = Math.sin(t * 4) * 3;
        ctx.beginPath(); ctx.moveTo(-14, by - h + 4);
        ctx.quadraticCurveTo(-8, by - h - 22 - wob, 12, by - h - 16 - wob); ctx.quadraticCurveTo(2, by - h - 8, 8, by - h + 2); ctx.closePath();
        ctx.fill(); ctx.stroke();
      }
      if (has('flower')) {
        for (var p = 0; p < 5; p++) {
          var a = p / 5 * Math.PI * 2 + t * 0.5; ctx.fillStyle = '#dc2626';
          ell(ctx, 12 + Math.cos(a) * 7, by - h + 2 + Math.sin(a) * 7, 6, 6); ctx.fill();
        }
        ctx.fillStyle = '#fde047'; ell(ctx, 12, by - h + 2, 4, 4); ctx.fill();
      }
      if (has('lamp')) {
        ctx.fillStyle = '#334155'; ctx.fillRect(-6, by - h - 6, 12, 8);
        var la = 0.6 + 0.4 * Math.sin(t * 5);
        ctx.fillStyle = 'rgba(253,224,71,' + la + ')'; ell(ctx, 0, by - h - 11, 8, 7); ctx.fill();
      }
      if (has('crown')) {
        ctx.fillStyle = '#f59e0b'; ctx.strokeStyle = '#b45309'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(-14, by - h + 2); ctx.lineTo(-14, by - h - 12); ctx.lineTo(-7, by - h - 4); ctx.lineTo(0, by - h - 16);
        ctx.lineTo(7, by - h - 4); ctx.lineTo(14, by - h - 12); ctx.lineTo(14, by - h + 2); ctx.closePath(); ctx.fill(); ctx.stroke();
      }
      // 얼굴
      var blink = (Math.sin(t * 1.3) > 0.97) ? 0.15 : 1;
      var ey = by - h * 0.1;
      [-1, 1].forEach(function (s) {
        ctx.fillStyle = '#111827'; ell(ctx, s * w * 0.32, ey, 5, 6 * blink); ctx.fill();
        if (blink > 0.5) { ctx.fillStyle = '#fff'; ell(ctx, s * w * 0.32 - 1.5, ey - 2.5, 1.8, 1.8); ctx.fill(); }
        ctx.fillStyle = 'rgba(255,120,150,.45)'; ell(ctx, s * w * 0.55, ey + 9, 5, 3); ctx.fill();
      });
      ctx.strokeStyle = '#111827'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.arc(-3, ey + 8, 3, 0.2, Math.PI - 0.2); ctx.arc(3, ey + 8, 3, 0.2, Math.PI - 0.2); ctx.stroke();
    }
    ctx.restore();
  }
  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function renderToCanvas(cv, sp, opt) {
    var ctx = cv.getContext('2d'); ctx.clearRect(0, 0, cv.width, cv.height);
    ctx.save(); ctx.translate(cv.width / 2, cv.height * 0.45); drawCreature(ctx, sp, cv.width * 0.8, opt); ctx.restore();
  }
  var imgCache = {};
  function spriteFor(sp) {
    if (imgCache[sp.id]) return imgCache[sp.id];
    var cv = document.createElement('canvas'); cv.width = cv.height = 192;
    var ctx = cv.getContext('2d');
    ctx.translate(96, 92); drawCreature(ctx, sp, 150, { t: 0 });
    imgCache[sp.id] = cv;
    return cv;
  }

  // ───────────── 게임 연결 ─────────────
  var G = null;           // app.js가 넘겨주는 게임 객체
  var wild = [];          // { sp, ent, lon, lat, h, born }
  var spawnTimer = 0, lastLon = null, lastLat = null, nearTarget = null;

  function init(game) {
    G = game;
    updateBallHud();
    $('btn-catch').addEventListener('click', function () { if (nearTarget) startEncounter(nearTarget); });
    $('enc-run').addEventListener('click', function () { endEncounter('🏃 무사히 도망쳤다!'); });
    $('result-ok').addEventListener('click', function () { $('enc-result').classList.add('hidden'); endEncounter(); });
    $('btn-reset-save').addEventListener('click', function () {
      if (!confirm('도감 기록과 볼을 처음 상태로 되돌릴까요?')) return;
      save = { dex: {}, seen: {}, balls: 20, dist: 0 }; persist(); updateBallHud(); renderDex(); G.toast('기록을 지웠어요');
    });
    bindEncounterInput();
  }
  function $(id) { return document.getElementById(id); }
  // 받침에 따라 이/가 고르기
  function iga(word) {
    var c = word.charCodeAt(word.length - 1);
    return word + ((c >= 0xAC00 && c <= 0xD7A3 && (c - 0xAC00) % 28) ? '이' : '가');
  }

  function distM(lon1, lat1, lon2, lat2) {
    var dx = (lon2 - lon1) * Math.cos(lat1 * Math.PI / 180), dy = lat2 - lat1;
    return Math.hypot(dx, dy) * 111320;
  }

  function pickSpecies(tags) {
    var total = 0, ws = SPECIES.map(function (sp) {
      var match = sp.habitat.some(function (h) { return tags.indexOf(h) >= 0; });
      var w = RARITY_W[sp.rarity] * (match ? 3 : (sp.habitat.indexOf('any') >= 0 ? 1 : 0.15));
      total += w; return w;
    });
    var r = Math.random() * total;
    for (var i = 0; i < ws.length; i++) { r -= ws[i]; if (r <= 0) return SPECIES[i]; }
    return SPECIES[0];
  }

  function spawnOne() {
    var S = G.S, Cesium = G.Cesium;
    var ang = Math.random() * Math.PI * 2, d = 25 + Math.random() * 90;
    var lat = S.lat + Math.cos(ang) * d / 111320;
    var lon = S.lon + Math.sin(ang) * d / (111320 * Math.cos(S.lat * Math.PI / 180));
    var h = G.terrainAt(lon, lat);
    if (h === undefined) h = S.feet;
    var sp = pickSpecies(G.habitatTags());
    var mon = { sp: sp, lon: lon, lat: lat, h: h, born: performance.now(), phase: Math.random() * 10 };
    var size = sp.size;
    mon.ent = G.viewer.entities.add({
      position: Cesium.Cartesian3.fromDegrees(lon, lat, h),
      billboard: {
        image: spriteFor(sp),
        width: size, height: size, sizeInMeters: true,
        verticalOrigin: Cesium.VerticalOrigin.BOTTOM,
        scale: new Cesium.CallbackProperty(function () {
          return 1 + 0.06 * Math.sin(performance.now() / 260 + mon.phase);
        }, false),
        disableDepthTestDistance: 70
      }
    });
    mon.ent._busanMon = mon;
    wild.push(mon);
  }
  function removeMon(mon) {
    try { G.viewer.entities.remove(mon.ent); } catch (e) {}
    var i = wild.indexOf(mon); if (i >= 0) wild.splice(i, 1);
    if (nearTarget === mon) nearTarget = null;
  }
  function clearAll() { wild.slice().forEach(removeMon); }

  function update(dt) {
    if (!G || !G.S.ready || G.paused) return;
    var S = G.S;
    // 걸은 거리 → 볼 보급
    if (lastLon !== null && !S.fly) {
      var d = distM(lastLon, lastLat, S.lon, S.lat);
      if (d < 50) {
        save.dist += d;
        var before = Math.floor((save.dist - d) / 100), after = Math.floor(save.dist / 100);
        if (after > before) { save.balls = Math.min(60, save.balls + 2); updateBallHud(); G.toast('🔵 볼 2개를 주웠어요!'); persist(); }
      }
    }
    lastLon = S.lon; lastLat = S.lat;

    // 출현 관리
    spawnTimer -= dt;
    if (spawnTimer <= 0) {
      spawnTimer = 2.5;
      var now = performance.now();
      wild.slice().forEach(function (m) {
        var dd = distM(S.lon, S.lat, m.lon, m.lat);
        if (dd > 260 || now - m.born > 240000) removeMon(m);
      });
      if (!S.fly && wild.length < 7) spawnOne();
    }

    // 가까운 몬스터
    var best = null, bd = Infinity;
    wild.forEach(function (m) { var dd = distM(S.lon, S.lat, m.lon, m.lat); m.dist = dd; if (dd < bd) { bd = dd; best = m; } });
    var btn = $('btn-catch');
    if (best && bd < 14 && !S.fly) {
      if (nearTarget !== best) {
        nearTarget = best;
        $('catch-label').textContent = '야생의 ' + best.sp.name + '! 잡기';
        save.seen[best.sp.id] = 1; persist();
      }
      btn.classList.remove('hidden');
    } else {
      nearTarget = null; btn.classList.add('hidden');
    }
    drawRadar();
  }

  function drawRadar() {
    var cv = $('radar'); if (!cv) return;
    var ctx = cv.getContext('2d'), W = cv.width, R = W / 2 - 6, S = G.S;
    ctx.clearRect(0, 0, W, W);
    ctx.save(); ctx.translate(W / 2, W / 2);
    ctx.strokeStyle = 'rgba(255,255,255,.18)'; ctx.lineWidth = 2;
    [R, R * 0.66, R * 0.33].forEach(function (r) { ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke(); });
    // 레이더는 카메라가 보는 방향이 위쪽
    var hd = G.S.camHeading;
    var range = 130;
    wild.forEach(function (m) {
      var e = (m.lon - S.lon) * Math.cos(S.lat * Math.PI / 180) * 111320, n = (m.lat - S.lat) * 111320;
      var x = e * Math.cos(hd) - n * Math.sin(hd), y = -(e * Math.sin(hd) + n * Math.cos(hd));
      var d = Math.hypot(x, y); if (d > range) { x *= range / d; y *= range / d; }
      x *= R / range; y *= R / range;
      ctx.fillStyle = m.sp.rarity >= 3 ? '#fbbf24' : m.sp.color;
      ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(x, y, m.sp.rarity >= 3 ? 10 : 8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    });
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(0, -12); ctx.lineTo(8, 8); ctx.lineTo(0, 3); ctx.lineTo(-8, 8); ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  // 지도에서 몬스터를 톡 터치
  function onTap(x, y) {
    if (!G || !G.S.ready) return false;
    var picked;
    try { picked = G.viewer.scene.pick(new G.Cesium.Cartesian2(x, y)); } catch (e) { return false; }
    var ent = picked && picked.id;
    var mon = ent && ent._busanMon;
    if (!mon) return false;
    var d = distM(G.S.lon, G.S.lat, mon.lon, mon.lat);
    if (d > 40) { G.toast(mon.sp.name + '까지 ' + Math.round(d) + 'm — 더 가까이 가요!'); return true; }
    startEncounter(mon);
    return true;
  }
  function catchNearest() { if (nearTarget) startEncounter(nearTarget); }

  function updateBallHud() {
    var a = $('ball-num'), b = $('enc-ball-num');
    if (a) a.textContent = save.balls; if (b) b.textContent = save.balls;
  }

  // ───────────── 잡기 화면 ─────────────
  var E = null; // 현재 조우 상태
  function startEncounter(mon) {
    if (E) return;
    if (save.balls <= 0) { G.toast('🔵 볼이 없어요! 걸어 다니면 볼이 생겨요'); return; }
    save.seen[mon.sp.id] = 1; persist();
    G.setPaused(true);
    document.body.classList.add('in-encounter');
    $('encounter').classList.remove('hidden');
    $('enc-name').innerHTML = mon.sp.name + '<small>' + RARITY_STARS[mon.sp.rarity] + '</small>';
    updateBallHud();
    var cv = $('enc-canvas');
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = innerWidth * dpr; cv.height = innerHeight * dpr;
    E = {
      mon: mon, sp: mon.sp, cv: cv, ctx: cv.getContext('2d'), dpr: dpr,
      t: 0, last: performance.now(), state: 'aim', ring: 1, ball: null, drag: null,
      shake: 0, shakes: 0, msg: '', msgT: 0, sway: 0
    };
    showMsg('야생의 ' + iga(mon.sp.name) + ' 나타났다!');
    requestAnimationFrame(encLoop);
  }
  function endEncounter(msg) {
    if (!E) return;
    E = null;
    $('encounter').classList.add('hidden');
    document.body.classList.remove('in-encounter');
    G.setPaused(false);
    if (msg) G.toast(msg);
  }
  function showMsg(m) { if (!E) return; E.msg = m; E.msgT = 1.6; $('enc-msg').textContent = m; }

  function encGeom() {
    var W = E.cv.width, H = E.cv.height, d = E.dpr;
    var R = Math.min(W, H) * 0.16;
    var spd = [0, 0.6, 0.9, 1.3, 1.8][E.sp.rarity];
    var cx = W / 2 + Math.sin(E.t * spd) * W * 0.12 * (E.sp.rarity > 1 ? 1 : 0.4);
    var cy = H * 0.45 + Math.abs(Math.sin(E.t * 3)) * -R * 0.15;
    return { W: W, H: H, R: R, cx: cx, cy: cy, bx: W / 2, by: H - 120 * d, br: 34 * d };
  }

  function encLoop(now) {
    if (!E) return;
    var dt = Math.min(0.05, (now - E.last) / 1000); E.last = now; E.t += dt;
    var g = encGeom(), ctx = E.ctx;
    // 배경
    var habitat = E.sp.habitat[0];
    var top = { sea: '#38bdf8', market: '#fb923c', city: '#818cf8', park: '#f9a8d4', hill: '#86efac', cliff: '#60a5fa', sports: '#fca5a5', any: '#fde68a' }[habitat] || '#7dd3fc';
    var bg = ctx.createLinearGradient(0, 0, 0, g.H);
    bg.addColorStop(0, top); bg.addColorStop(0.55, '#e0f2fe'); bg.addColorStop(0.56, '#a7f3d0'); bg.addColorStop(1, '#4ade80');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, g.W, g.H);
    // 발판
    ctx.fillStyle = 'rgba(0,0,0,.12)'; ell(ctx, g.cx, g.cy + g.R * 1.05, g.R * 1.4, g.R * 0.32); ctx.fill();

    // 몬스터
    if (E.state !== 'shaking' && E.state !== 'caught') {
      ctx.save(); ctx.translate(g.cx, g.cy);
      var pop = E.state === 'pop' ? Math.min(1, E.popT * 3) : 1;
      ctx.scale(pop, pop);
      drawCreature(ctx, E.sp, g.R * 2.6, { t: E.t });
      ctx.restore();
      // 링
      if (E.state === 'aim' || E.state === 'flying') {
        E.ring -= dt * 0.7; if (E.ring < 0.25) E.ring = 1;
        var rr = g.R * 1.35 * E.ring;
        ctx.lineWidth = 5 * E.dpr;
        ctx.strokeStyle = E.ring < 0.45 ? '#22c55e' : (E.ring < 0.7 ? '#facc15' : '#f97316');
        ctx.beginPath(); ctx.arc(g.cx, g.cy + g.R * 0.15, rr, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.lineWidth = 2 * E.dpr;
        ctx.beginPath(); ctx.arc(g.cx, g.cy + g.R * 0.15, g.R * 1.35, 0, Math.PI * 2); ctx.stroke();
      }
    }
    if (E.state === 'pop') { E.popT += dt; if (E.popT > 0.5) E.state = 'aim'; }

    // 볼
    if (E.state === 'aim') {
      var bx = E.drag ? E.drag.x : g.bx, by = E.drag ? E.drag.y : g.by;
      drawBall(ctx, bx, by, g.br, 0);
      if (!E.drag && E.t < 4) {
        ctx.fillStyle = 'rgba(15,23,42,.7)'; ctx.font = (16 * E.dpr) + 'px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText('볼을 위로 휙 밀어서 던지세요', g.bx, g.by + g.br + 30 * E.dpr);
      }
    } else if (E.state === 'flying') {
      var b = E.ball; b.t += dt / b.dur;
      var k = Math.min(1, b.t);
      var x = b.x0 + (b.x1 - b.x0) * k, y = b.y0 + (b.y1 - b.y0) * k - Math.sin(k * Math.PI) * g.H * 0.18;
      drawBall(ctx, x, y, g.br * (1 - 0.45 * k), k * 14);
      if (k >= 1) resolveThrow(g, b);
    } else if (E.state === 'miss') {
      var m = E.ball; m.t += dt; m.vy += 2200 * E.dpr * dt; m.y += m.vy * dt; m.x += m.vx * dt;
      drawBall(ctx, m.x, m.y, g.br * 0.55, m.t * 20);
      if (m.y > g.H + 80 || m.t > 1.2) afterMiss();
    } else if (E.state === 'shaking' || E.state === 'caught') {
      E.shake += dt;
      var tilt = E.state === 'shaking' ? Math.sin(E.shake * 14) * 0.35 * Math.max(0, Math.sin(E.shake * Math.PI / 0.7)) : 0;
      drawBall(ctx, g.cx, g.cy + g.R * 0.6, g.br * 0.8, tilt * 3, tilt);
      if (E.state === 'shaking' && E.shake > 0.8) {
        E.shake = 0; E.shakes++;
        if (Math.random() > E.passPerShake) { breakOut(); }
        else if (E.shakes >= 3) caught(g);
      }
      if (E.state === 'caught') {
        for (var s = 0; s < 6; s++) {
          var a = s / 6 * Math.PI * 2 + E.shake * 2, rad = g.R * (0.6 + E.shake);
          ctx.fillStyle = '#fde047'; ctx.font = (26 * E.dpr) + 'px sans-serif'; ctx.textAlign = 'center';
          ctx.fillText('★', g.cx + Math.cos(a) * rad, g.cy + g.R * 0.6 + Math.sin(a) * rad);
        }
      }
    }

    if (E.msgT > 0) { E.msgT -= dt; if (E.msgT <= 0) $('enc-msg').textContent = ''; }
    requestAnimationFrame(encLoop);
  }

  function drawBall(ctx, x, y, r, spin, tilt) {
    ctx.save(); ctx.translate(x, y); ctx.rotate((tilt || 0) + spin * 0.1);
    // 부산볼: 위는 바다색, 아래는 모래색, 가운데 파도 띠
    ctx.beginPath(); ctx.arc(0, 0, r, Math.PI, 0); ctx.fillStyle = '#0ea5e9'; ctx.fill();
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI); ctx.fillStyle = '#fef3c7'; ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = r * 0.18; ctx.beginPath();
    for (var i = -r; i <= r; i += r / 6) { var yy = Math.sin(i / r * Math.PI * 2) * r * 0.08; i === -r ? ctx.moveTo(i, yy) : ctx.lineTo(i, yy); }
    ctx.stroke();
    ctx.lineWidth = r * 0.08; ctx.strokeStyle = '#0c4a6e'; ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.55)'; ell(ctx, -r * 0.35, -r * 0.45, r * 0.25, r * 0.14, -0.5); ctx.fill();
    ctx.restore();
  }

  function bindEncounterInput() {
    var cv = $('enc-canvas');
    var hist = [];
    cv.addEventListener('pointerdown', function (e) {
      if (!E || E.state !== 'aim') return;
      var g = encGeom(), d = E.dpr, x = e.clientX * d, y = e.clientY * d;
      if (Math.hypot(x - g.bx, y - g.by) > g.br * 3 && y < g.H * 0.7) return;
      e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch (x2) {}
      E.drag = { x: x, y: y }; hist = [{ x: x, y: y, t: performance.now() }];
    });
    cv.addEventListener('pointermove', function (e) {
      if (!E || !E.drag) return;
      var d = E.dpr; E.drag.x = e.clientX * d; E.drag.y = e.clientY * d;
      hist.push({ x: E.drag.x, y: E.drag.y, t: performance.now() }); if (hist.length > 8) hist.shift();
    });
    var up = function (e) {
      if (!E || !E.drag) return;
      var g = encGeom();
      var a = hist[0], b = hist[hist.length - 1], dt = Math.max(16, b.t - a.t) / 1000;
      var vx = (b.x - a.x) / dt, vy = (b.y - a.y) / dt;
      var start = { x: E.drag.x, y: E.drag.y };
      E.drag = null;
      if (vy > -500 * E.dpr || b.y > a.y - 30 * E.dpr) return; // 위로 충분히 안 밀었음
      if (save.balls <= 0) { showMsg('볼이 없어요!'); return; }
      save.balls--; persist(); updateBallHud();
      var power = Math.min(1.6, -vy / (1800 * E.dpr));
      var x1 = start.x + vx * 0.33, y1 = start.y - (start.y - g.cy) * (power / 0.85);
      E.ball = { x0: start.x, y0: start.y, x1: x1, y1: y1, t: 0, dur: 0.55, ring: E.ring };
      E.state = 'flying';
    };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  }

  function resolveThrow(g, b) {
    var dx = Math.abs(b.x1 - g.cx), dy = b.y1 - g.cy;
    var hit = dx < g.R * 1.15 && dy < g.R * 1.0 && dy > -g.R * 1.9;
    if (!hit) {
      E.state = 'miss'; E.ball = { x: b.x1, y: b.y1, vx: (b.x1 - b.x0) * 0.8, vy: -200 * E.dpr, t: 0 };
      showMsg(dy >= g.R ? '조금 짧았어요!' : '빗나갔다!');
      return;
    }
    var bonus = 1, label = '';
    if (b.ring < 0.45) { bonus = 1.8; label = '최고야! '; } else if (b.ring < 0.7) { bonus = 1.35; label = '좋아! '; }
    if (dx < g.R * 0.35) bonus *= 1.1;
    var p = Math.min(0.97, CATCH_BASE[E.sp.rarity] * bonus);
    E.passPerShake = Math.pow(p, 1 / 3);
    E.state = 'shaking'; E.shake = 0; E.shakes = 0;
    showMsg(label + '맞았다!');
  }
  function afterMiss() {
    if (!E) return;
    if (save.balls <= 0) { endEncounter('🔵 볼이 떨어졌어요. 걸어서 모아 오세요!'); return; }
    E.state = 'aim'; E.ring = 1;
  }
  function breakOut() {
    if (Math.random() < FLEE[E.sp.rarity] * 1.5) {
      var name = E.sp.name, mon = E.mon;
      removeMon(mon);
      showMsg(iga(name) + ' 도망갔다…');
      E.state = 'fled';
      setTimeout(function () { endEncounter(); }, 1300);
      return;
    }
    E.state = 'pop'; E.popT = 0; E.ring = 1;
    showMsg(['앗, 나와 버렸다!', '아까워!', '조금만 더!'][Math.floor(Math.random() * 3)]);
    if (save.balls <= 0) setTimeout(function () { endEncounter('🔵 볼이 떨어졌어요. 걸어서 모아 오세요!'); }, 1200);
  }
  function caught(g) {
    E.state = 'caught'; E.shake = 0;
    var sp = E.sp, first = !save.dex[sp.id];
    save.dex[sp.id] = (save.dex[sp.id] || 0) + 1;
    save.balls = Math.min(60, save.balls + (first ? 3 : 1));
    persist(); updateBallHud();
    removeMon(E.mon);
    showMsg('잡았다!');
    setTimeout(function () {
      if (!E) return;
      renderToCanvas($('result-canvas'), sp, { t: 0 });
      $('result-title').textContent = (first ? '🎉 새로운 몬스터! ' : '') + sp.name + ' ' + RARITY_STARS[sp.rarity];
      $('result-desc').textContent = sp.desc + (first ? ' (보너스 볼 +3)' : ' (볼 +1)');
      $('enc-result').classList.remove('hidden');
    }, 1100);
  }

  // ───────────── 도감 ─────────────
  function renderDex() {
    var list = $('dex-list'); if (!list) return;
    list.innerHTML = '';
    var n = 0;
    SPECIES.forEach(function (sp) {
      var got = save.dex[sp.id] || 0, seen = save.seen[sp.id];
      if (got) n++;
      var card = document.createElement('div');
      card.className = 'dex-card' + (got ? '' : ' unknown');
      var cv = document.createElement('canvas'); cv.width = cv.height = 192;
      renderToCanvas(cv, sp, { silhouette: !got });
      card.appendChild(cv);
      var info = document.createElement('div');
      info.innerHTML = '<b>' + (got ? sp.name : (seen ? sp.name : '???')) + '</b>' +
        '<div class="stars">' + RARITY_STARS[sp.rarity] + '</div>' +
        '<small>' + (got ? ('잡은 수 ' + got) : (seen ? '본 적 있음' : '아직 못 만남')) + '</small>';
      card.appendChild(info);
      list.appendChild(card);
    });
    $('dex-count').textContent = n + ' / ' + SPECIES.length;
  }

  function stats() {
    var n = Object.keys(save.dex).filter(function (k) { return save.dex[k] > 0; }).length;
    return { caught: n, total: SPECIES.length, balls: save.balls, dist: save.dist };
  }

  window.BusanMonsters = {
    SPECIES: SPECIES, init: init, update: update, onTap: onTap, catchNearest: catchNearest,
    renderDex: renderDex, renderToCanvas: renderToCanvas, clearAll: clearAll, stats: stats,
    isEncounter: function () { return !!E; }, _wild: wild, _save: function () { return save; }
  };
})();
