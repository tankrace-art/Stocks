/* 부산 3D 탐험 — 브이월드 3D 지도(WebGL 3.0, 내부 엔진 CesiumJS) 위에서 1인칭으로 걷기 */
(function () {
  'use strict';

  // ───────────── 장소 ─────────────
  // heading: 처음 바라보는 방향 (0=북, 90=동)
  var PLACES = [
    { name: '해운대 해수욕장', desc: '부산 대표 바닷가', lon: 129.1587, lat: 35.1595, heading: 160 },
    { name: '광안리 해수욕장', desc: '광안대교가 보이는 해변', lon: 129.1185, lat: 35.1545, heading: 150 },
    { name: '마린시티', desc: '바닷가 초고층 빌딩숲', lon: 129.1440, lat: 35.1570, heading: 200 },
    { name: '동백섬·누리마루', desc: '해운대 옆 산책로', lon: 129.1525, lat: 35.1538, heading: 220 },
    { name: '서면', desc: '부산의 번화가', lon: 129.0592, lat: 35.1578, heading: 0 },
    { name: '부산역', desc: 'KTX 기차역 광장', lon: 129.0397, lat: 35.1148, heading: 270 },
    { name: '남포동 BIFF광장', desc: '영화의 거리', lon: 129.0284, lat: 35.0988, heading: 90 },
    { name: '자갈치시장', desc: '바다 냄새 가득한 시장', lon: 129.0306, lat: 35.0968, heading: 180 },
    { name: '용두산공원·부산타워', desc: '부산 시내 전망', lon: 129.0326, lat: 35.1006, heading: 160 },
    { name: '감천문화마을', desc: '알록달록 언덕 마을', lon: 129.0105, lat: 35.0975, heading: 180 },
    { name: '송도해수욕장', desc: '케이블카와 구름다리', lon: 129.0175, lat: 35.0760, heading: 170 },
    { name: '태종대', desc: '바다 절벽과 등대', lon: 129.0840, lat: 35.0540, heading: 180 },
    { name: '사직야구장', desc: '롯데 자이언츠 홈구장', lon: 129.0615, lat: 35.1935, heading: 90 },
    { name: '광안대교 하늘 위', desc: '비행 모드로 시작', lon: 129.1290, lat: 35.1470, heading: 60, fly: 120 }
  ];

  // ───────────── 설정값 ─────────────
  var EYE = 1.6;          // 눈 높이 (m)
  var WALK = 6;           // 걷기 속도 (m/s)
  var RUN = 16;           // 달리기 속도 (m/s)
  var FLY = 45;           // 비행 속도 (m/s)
  var FLY_FAST = 160;     // 비행 + 달리기
  var GRAVITY = 22;       // 중력 (게임 느낌으로 조금 강하게)
  var JUMP_V = 7.5;       // 점프 속도
  var STEP = 1.1;         // 이만큼 이하 높이차는 계단처럼 올라감, 이상이면 벽
  var QUALITY = {
    low:  { res: 0.7, tileSSE: 32, globeSSE: 4 },
    mid:  { res: 1.0, tileSSE: 16, globeSSE: 2 },
    high: { res: 1.0, tileSSE: 8,  globeSSE: 1.5, native: true }
  };
  var PREF_KEY = 'busan3d.prefs';

  var prefs = { quality: 'mid', sens: 1.0, fov: 65 };
  try { Object.assign(prefs, JSON.parse(localStorage.getItem(PREF_KEY) || '{}')); } catch (e) {}
  function savePrefs() { try { localStorage.setItem(PREF_KEY, JSON.stringify(prefs)); } catch (e) {} }

  var $ = function (id) { return document.getElementById(id); };
  var D2R = Math.PI / 180, R2D = 180 / Math.PI, M_PER_DEG = 111320;

  // ───────────── 상태 ─────────────
  var S = {
    lon: PLACES[0].lon, lat: PLACES[0].lat, feet: 0,
    heading: PLACES[0].heading * D2R, pitch: 0, vz: 0,
    fly: false, run: false, onGround: false,
    ready: false, waitSince: 0, place: PLACES[0].name, lastSurf: undefined
  };
  var input = { keys: {}, joyX: 0, joyY: 0, joyRun: false, lookX: 0, lookY: 0, up: false, down: false, jump: false };
  var viewer, scene, camera, Cesium;
  var started = false;

  // ───────────── 시작: 키 확인 ─────────────
  $('origin-text').textContent = location.origin;

  if (!window.BUSAN_HAS_KEY) {
    showKeyScreen();
    return;
  }
  if (typeof window.vw === 'undefined') {
    showError('브이월드 스크립트를 불러오지 못했어요.<br>인증키가 맞는지, 그리고 키를 신청할 때 등록한 서비스URL이 ' +
      '<code>' + location.origin + '</code> 와 같은지 확인해 주세요.');
    return;
  }
  startMap();

  function showKeyScreen() {
    $('key-screen').classList.remove('hidden');
    var inp = $('key-input');
    try { inp.value = localStorage.getItem(window.BUSAN_KEY_STORE) || ''; } catch (e) {}
    $('key-save').onclick = function () {
      var v = inp.value.trim();
      if (!v) { inp.focus(); return; }
      try { localStorage.setItem(window.BUSAN_KEY_STORE, v); } catch (e) {}
      location.reload();
    };
    inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') $('key-save').click(); });
  }
  function resetKey() {
    try { localStorage.removeItem(window.BUSAN_KEY_STORE); } catch (e) {}
    location.reload();
  }
  function showError(html) {
    $('error-text').innerHTML = html;
    $('error-screen').classList.remove('hidden');
    $('btn-error-key').onclick = resetKey;
    $('btn-error-retry').onclick = function () { location.reload(); };
  }

  // ───────────── 지도 시작 ─────────────
  function startMap() {
    var p = PLACES[0];
    var options = {
      mapId: 'vmap',
      initPosition: new vw.CameraPosition(new vw.CoordZ(p.lon, p.lat, 600), new vw.Direction(p.heading, -30, 0)),
      logo: true,
      navigation: false
    };
    vw.ws3dInitCallBack = onMapReady;
    try {
      var map = new vw.Map();
      map.setOption(options);
      map.start();
    } catch (e) {
      showError('지도를 시작하는 중 오류가 났어요: ' + (e && e.message));
      return;
    }
    showLoading('지도를 불러오는 중…');
    // 콜백이 안 오는 경우 대비
    var tries = 0;
    var poll = setInterval(function () {
      tries++;
      if (started) { clearInterval(poll); return; }
      if (window.ws3d && ws3d.viewer && ws3d.viewer.scene && tries > 12) { clearInterval(poll); onMapReady(); }
      if (tries > 60) {
        clearInterval(poll);
        if (!started) showError('지도가 응답하지 않아요. 인증키와 서비스URL(<code>' + location.origin + '</code>)을 확인해 주세요.');
      }
    }, 500);
  }

  function onMapReady() {
    if (started) return;
    if (!(window.ws3d && ws3d.viewer)) return;
    started = true;
    Cesium = window.Cesium;
    viewer = ws3d.viewer;
    scene = viewer.scene;
    camera = viewer.camera;

    // 기본 지도 조작 끄기 (우리 입력 레이어가 대신 처리)
    try { scene.screenSpaceCameraController.enableInputs = false; } catch (e) {}
    try { scene.globe.depthTestAgainstTerrain = true; } catch (e) {}

    applyQuality();
    applyFov();
    buildPlaceList();
    bindUI();
    bindInput();
    buildCompass();

    var first = true;
    try { first = !localStorage.getItem('busan3d.seenHelp'); } catch (e) {}
    teleport(PLACES[0]);
    if (first) { openPanel('panel-help'); try { localStorage.setItem('busan3d.seenHelp', '1'); } catch (e) {} }

    requestAnimationFrame(loop);
  }

  // ───────────── 화질 ─────────────
  function eachTileset(fn) {
    var prims = scene.primitives;
    for (var i = 0; i < prims.length; i++) {
      var p = prims.get(i);
      if (p && Cesium.Cesium3DTileset && p instanceof Cesium.Cesium3DTileset) fn(p);
      else if (p && p._primitives) { // PrimitiveCollection 안쪽까지
        for (var j = 0; j < p.length; j++) { var q = p.get(j); if (q instanceof Cesium.Cesium3DTileset) fn(q); }
      }
    }
  }
  function applyQuality() {
    var q = QUALITY[prefs.quality] || QUALITY.mid;
    try {
      if ('useBrowserRecommendedResolution' in viewer) viewer.useBrowserRecommendedResolution = !q.native;
      viewer.resolutionScale = q.res;
      scene.globe.maximumScreenSpaceError = q.globeSSE;
      eachTileset(function (t) { t.maximumScreenSpaceError = q.tileSSE; });
      scene.fog.enabled = true;
    } catch (e) {}
  }
  function applyFov() {
    try { camera.frustum.fov = prefs.fov * D2R; } catch (e) {}
  }

  // ───────────── 높이 계산 ─────────────
  // 건물 지붕/다리 상판까지 포함한 '발 디딜 수 있는 가장 높은 면'
  function surfaceAt(lon, lat) {
    var c = Cesium.Cartographic.fromDegrees(lon, lat);
    var best;
    if (scene.sampleHeightSupported) {
      try { var h = scene.sampleHeight(c); if (h !== undefined && isFinite(h)) best = h; } catch (e) {}
    }
    try {
      var t = scene.globe.getHeight(c);
      if (t !== undefined && isFinite(t)) best = best === undefined ? t : Math.max(best, t);
    } catch (e) {}
    return best;
  }

  // ───────────── 순간이동 ─────────────
  function teleport(p) {
    S.lon = p.lon; S.lat = p.lat; S.heading = (p.heading || 0) * D2R; S.pitch = p.fly ? -15 * D2R : 0;
    S.vz = 0; S.place = p.name; S.lastSurf = undefined;
    setFly(!!p.fly);
    if (p.fly) {
      S.feet = p.fly; S.ready = true;
      hideLoading();
    } else {
      S.ready = false; S.waitSince = performance.now();
      S.feet = 250; // 지면이 로딩될 때까지 위에서 내려다봄
      showLoading(p.name + ' 불러오는 중…');
    }
    toast('📍 ' + p.name);
  }

  // ───────────── 메인 루프 ─────────────
  var lastT = performance.now(), sampleTimer = 0, statsTimer = 0;
  function loop(t) {
    var dt = Math.min(0.1, (t - lastT) / 1000);
    lastT = t;
    try { update(dt); } catch (e) { console.error(e); }
    try { scene.requestRender(); } catch (e) {}
    requestAnimationFrame(loop);
  }

  function update(dt) {
    // 시점 회전
    var sens = 0.0032 * prefs.sens;
    S.heading += input.lookX * sens;
    S.pitch -= input.lookY * sens;
    input.lookX = input.lookY = 0;
    var keyTurn = (input.keys.KeyE ? 1 : 0) - (input.keys.KeyQ ? 1 : 0);
    if (!S.fly) S.heading += keyTurn * 1.8 * dt;
    S.heading = (S.heading % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI);
    S.pitch = Math.max(-85 * D2R, Math.min(85 * D2R, S.pitch));

    // 지면 로딩 대기
    if (!S.ready) {
      setCamera(S.feet + EYE, S.heading, -35 * D2R);
      var s0 = surfaceAt(S.lon, S.lat);
      var waited = performance.now() - S.waitSince;
      if ((s0 !== undefined && waited > 1200) || waited > 9000) {
        S.feet = (s0 !== undefined ? s0 : 5) + 0.05;
        S.lastSurf = s0;
        S.ready = true; S.vz = 0;
        hideLoading();
      }
      return;
    }

    // 이동 입력 합치기
    var k = input.keys;
    var fwd = ((k.KeyW || k.ArrowUp) ? 1 : 0) - ((k.KeyS || k.ArrowDown) ? 1 : 0) + input.joyY;
    var str = ((k.KeyD || k.ArrowRight) ? 1 : 0) - ((k.KeyA || k.ArrowLeft) ? 1 : 0) + input.joyX;
    var mag = Math.hypot(fwd, str);
    if (mag > 1) { fwd /= mag; str /= mag; mag = 1; }
    var running = S.run || input.joyRun || k.ShiftLeft || k.ShiftRight;

    var sinH = Math.sin(S.heading), cosH = Math.cos(S.heading);

    if (S.fly) {
      var sp = running ? FLY_FAST : FLY;
      var cp = Math.cos(S.pitch), spch = Math.sin(S.pitch);
      var e = (sinH * fwd * cp + cosH * str) * sp * dt;
      var n = (cosH * fwd * cp - sinH * str) * sp * dt;
      var up = ((input.up || k.Space) ? 1 : 0) - ((input.down || k.KeyC) ? 1 : 0);
      moveBy(e, n);
      S.feet += (fwd * spch + up) * sp * dt;
      // 땅 아래로는 못 내려가게
      sampleTimer -= dt;
      if (sampleTimer <= 0) { sampleTimer = 0.15; S.lastSurf = surfaceAt(S.lon, S.lat); }
      if (S.lastSurf !== undefined && S.feet < S.lastSurf + 0.3) S.feet = S.lastSurf + 0.3;
      S.feet = Math.min(S.feet, 3000);
    } else {
      var speed = running ? RUN : WALK;
      var de = (sinH * fwd + cosH * str) * speed * dt;
      var dn = (cosH * fwd - sinH * str) * speed * dt;
      var surf;

      if (mag > 0.01) {
        var res = tryMove(de, dn);
        if (!res.ok) res = tryMove(de, 0);          // 벽을 따라 미끄러지기
        if (!res.ok) res = tryMove(0, dn);
        surf = res.surf;
        sampleTimer = 0.2;
      } else {
        sampleTimer -= dt;
        if (sampleTimer <= 0) { sampleTimer = 0.2; S.lastSurf = surfaceAt(S.lon, S.lat); }
        surf = S.lastSurf;
      }
      if (surf !== undefined) S.lastSurf = surf;
      surf = S.lastSurf;

      // 점프
      if ((input.jump || k.Space) && S.onGround) { S.vz = JUMP_V; S.onGround = false; }
      input.jump = false;

      // 중력
      if (surf === undefined) {
        S.vz = 0; S.onGround = true;               // 바닥 정보가 없으면 그 높이 유지
      } else {
        S.vz -= GRAVITY * dt;
        S.feet += S.vz * dt;
        if (S.feet <= surf) {
          // 계단처럼 부드럽게 올라가기
          var diff = surf - S.feet;
          S.feet = diff > 0.05 && diff < STEP ? S.feet + Math.max(diff * Math.min(1, dt * 18), 0.02) : surf;
          if (S.feet > surf) S.feet = surf;
          S.vz = 0; S.onGround = true;
        } else if (S.feet - surf > 0.3) {
          S.onGround = false;
        }
      }
    }

    setCamera(S.feet + EYE, S.heading, S.pitch);

    statsTimer -= dt;
    if (statsTimer <= 0) { statsTimer = 0.25; updateHud(mag, running); }
    updateCompass();
  }

  function moveBy(e, n) {
    S.lat += n / M_PER_DEG;
    S.lon += e / (M_PER_DEG * Math.cos(S.lat * D2R));
  }

  function tryMove(e, n) {
    if (Math.abs(e) + Math.abs(n) < 1e-6) return { ok: false };
    var lat2 = S.lat + n / M_PER_DEG;
    var lon2 = S.lon + e / (M_PER_DEG * Math.cos(S.lat * D2R));
    // 몸 앞쪽 0.5m 지점을 확인해서 벽에 너무 붙지 않게
    var len = Math.hypot(e, n);
    var probeLat = lat2 + (n / len) * 0.5 / M_PER_DEG;
    var probeLon = lon2 + (e / len) * 0.5 / (M_PER_DEG * Math.cos(S.lat * D2R));
    var s = surfaceAt(probeLon, probeLat);
    if (s !== undefined && s > S.feet + STEP) return { ok: false };
    S.lat = lat2; S.lon = lon2;
    return { ok: true, surf: s };
  }

  var tmpPos;
  function setCamera(h, heading, pitch) {
    tmpPos = Cesium.Cartesian3.fromDegrees(S.lon, S.lat, h, undefined, tmpPos);
    camera.setView({ destination: tmpPos, orientation: { heading: heading, pitch: pitch, roll: 0 } });
  }

  // ───────────── HUD ─────────────
  function nearestPlace() {
    var best = null, bd = Infinity;
    for (var i = 0; i < PLACES.length; i++) {
      var p = PLACES[i];
      var dx = (p.lon - S.lon) * Math.cos(S.lat * D2R), dy = p.lat - S.lat;
      var d = Math.hypot(dx, dy) * M_PER_DEG;
      if (d < bd) { bd = d; best = p; }
    }
    return { p: best, d: bd };
  }
  function updateHud(mag, running) {
    var np = nearestPlace();
    $('place-name').textContent = np.d < 700 ? np.p.name : (np.p.name + ' 근처');
    var spd = S.fly ? (running ? FLY_FAST : FLY) : (running ? RUN : WALK);
    var kmh = Math.round(mag * spd * 3.6);
    var mode = S.fly ? '🕊️ 비행' : (S.onGround ? (mag > 0.01 ? (running ? '🏃 달리는 중' : '🚶 걷는 중') : '🧍 서 있음') : '🪂 공중');
    $('stats').textContent = mode + '  ·  ' + kmh + ' km/h  ·  높이 ' + Math.round(S.feet) + 'm';
  }

  var COMPASS_PX_PER_DEG = 4;
  function buildCompass() {
    var strip = $('compass-strip');
    var labels = { 0: '북', 45: '북동', 90: '동', 135: '남동', 180: '남', 225: '남서', 270: '서', 315: '북서' };
    var html = '';
    for (var d = -360; d <= 720; d += 15) {
      var n = ((d % 360) + 360) % 360;
      var txt = labels[n] || '·';
      var cls = labels[n] ? (n % 90 === 0 ? 'major' : '') : '';
      if (n === 0) cls += ' north';
      html += '<span class="' + cls + '" style="left:' + (d + 360) * COMPASS_PX_PER_DEG + 'px">' + txt + '</span>';
    }
    strip.innerHTML = html;
  }
  function updateCompass() {
    var w = $('compass').clientWidth;
    var deg = S.heading * R2D;
    $('compass-strip').style.transform = 'translateX(' + (w / 2 - (deg + 360) * COMPASS_PX_PER_DEG) + 'px)';
  }

  var toastTimer;
  function toast(msg) {
    var el = $('toast'); el.textContent = msg; el.classList.remove('hidden');
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { el.classList.add('hidden'); }, 1800);
  }
  function showLoading(t) { $('loading-text').textContent = t; $('loading').classList.remove('hidden'); }
  function hideLoading() { $('loading').classList.add('hidden'); }

  // ───────────── 패널 / 버튼 ─────────────
  function openPanel(id) {
    ['panel-places', 'panel-help', 'panel-settings'].forEach(function (p) { $(p).classList.toggle('hidden', p !== id); });
    if (document.pointerLockElement) document.exitPointerLock();
  }
  function closePanels() { ['panel-places', 'panel-help', 'panel-settings'].forEach(function (p) { $(p).classList.add('hidden'); }); }
  function anyPanelOpen() {
    return !$('panel-places').classList.contains('hidden') || !$('panel-help').classList.contains('hidden') ||
      !$('panel-settings').classList.contains('hidden');
  }

  function buildPlaceList() {
    var list = $('place-list');
    PLACES.forEach(function (p) {
      var b = document.createElement('button');
      b.className = 'place';
      b.innerHTML = '<b>' + p.name + '</b><small>' + p.desc + '</small>';
      b.onclick = function () { closePanels(); teleport(p); };
      list.appendChild(b);
    });
  }

  function setFly(on) {
    S.fly = on; S.vz = 0;
    $('btn-fly').classList.toggle('on', on);
    $('fly-ud').classList.toggle('hidden', !on);
    $('btn-jump').classList.toggle('hidden', on);
  }

  function bindUI() {
    $('btn-places').onclick = function () { openPanel('panel-places'); };
    $('btn-help').onclick = function () { openPanel('panel-help'); };
    $('btn-settings').onclick = function () { openPanel('panel-settings'); };
    Array.prototype.forEach.call(document.querySelectorAll('.panel .close'), function (b) { b.onclick = closePanels; });

    var sq = $('sel-quality'); sq.value = prefs.quality;
    sq.onchange = function () { prefs.quality = sq.value; savePrefs(); applyQuality(); };
    var rs = $('rng-sens'); rs.value = prefs.sens;
    rs.oninput = function () { prefs.sens = parseFloat(rs.value); savePrefs(); };
    var rf = $('rng-fov'); rf.value = prefs.fov;
    rf.oninput = function () { prefs.fov = parseFloat(rf.value); savePrefs(); applyFov(); };
    $('btn-reset-key').onclick = resetKey;

    // 누르고 있는 동안 동작하는 버튼
    holdButton($('btn-up'), function (v) { input.up = v; });
    holdButton($('btn-down'), function (v) { input.down = v; });
    holdButton($('btn-jump'), function (v) { if (v) input.jump = true; });
    tapButton($('btn-run'), function () { S.run = !S.run; $('btn-run').classList.toggle('on', S.run); });
    tapButton($('btn-fly'), function () {
      setFly(!S.fly);
      if (S.fly) { S.feet += 3; toast('🕊️ 비행 모드'); } else toast('🚶 걷기 모드');
    });

    document.addEventListener('gesturestart', function (e) { e.preventDefault(); });
  }
  function holdButton(el, fn) {
    el.addEventListener('pointerdown', function (e) { e.preventDefault(); e.stopPropagation(); el.classList.add('pressed'); fn(true); try { el.setPointerCapture(e.pointerId); } catch (x) {} });
    var up = function (e) { el.classList.remove('pressed'); fn(false); };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('lostpointercapture', up);
  }
  function tapButton(el, fn) {
    el.addEventListener('pointerdown', function (e) { e.preventDefault(); e.stopPropagation(); fn(); });
  }

  // ───────────── 입력: 터치 / 마우스 / 키보드 ─────────────
  function bindInput() {
    var layer = $('input-layer');
    var joyBase = $('joy-base'), joyKnob = $('joy-knob');
    var JOY_R = 60;
    var joyId = null, joyOX = 0, joyOY = 0;
    var looks = {}; // pointerId -> {x,y}

    layer.addEventListener('pointerdown', function (e) {
      e.preventDefault();
      try { layer.setPointerCapture(e.pointerId); } catch (x) {}
      var isTouch = e.pointerType === 'touch' || e.pointerType === 'pen';
      if (isTouch && joyId === null && e.clientX < window.innerWidth * 0.45) {
        joyId = e.pointerId; joyOX = e.clientX; joyOY = e.clientY;
        joyBase.style.left = joyOX + 'px'; joyBase.style.top = joyOY + 'px';
        joyKnob.style.transform = '';
        joyBase.classList.remove('hidden');
        return;
      }
      if (!isTouch && layer.requestPointerLock && !document.pointerLockElement) {
        try { var r = layer.requestPointerLock(); if (r && r.catch) r.catch(function () {}); } catch (x) {}
      }
      looks[e.pointerId] = { x: e.clientX, y: e.clientY };
    });

    layer.addEventListener('pointermove', function (e) {
      if (e.pointerId === joyId) {
        var dx = e.clientX - joyOX, dy = e.clientY - joyOY;
        var d = Math.hypot(dx, dy);
        if (d > JOY_R) { dx *= JOY_R / d; dy *= JOY_R / d; }
        joyKnob.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
        input.joyX = dx / JOY_R; input.joyY = -dy / JOY_R;
        input.joyRun = d > JOY_R * 1.35;
        joyBase.classList.toggle('running', input.joyRun);
        return;
      }
      if (document.pointerLockElement === layer) {
        input.lookX += e.movementX; input.lookY += e.movementY;
        return;
      }
      var l = looks[e.pointerId];
      if (l) {
        var mult = e.pointerType === 'touch' ? 1.3 : 1;
        input.lookX += (e.clientX - l.x) * mult; input.lookY += (e.clientY - l.y) * mult;
        l.x = e.clientX; l.y = e.clientY;
      }
    });

    function end(e) {
      if (e.pointerId === joyId) {
        joyId = null; input.joyX = input.joyY = 0; input.joyRun = false;
        joyBase.classList.add('hidden'); joyBase.classList.remove('running');
      }
      delete looks[e.pointerId];
    }
    layer.addEventListener('pointerup', end);
    layer.addEventListener('pointercancel', end);

    document.addEventListener('pointerlockchange', function () {
      layer.classList.toggle('locked', document.pointerLockElement === layer);
    });

    window.addEventListener('keydown', function (e) {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT')) return;
      if (e.code === 'Escape') { closePanels(); return; }
      if (e.code === 'KeyM') { anyPanelOpen() ? closePanels() : openPanel('panel-places'); return; }
      if (e.code === 'KeyF' && !e.repeat) { $('btn-fly').dispatchEvent(new PointerEvent('pointerdown')); return; }
      if (e.code === 'KeyR' && !e.repeat) { $('btn-run').dispatchEvent(new PointerEvent('pointerdown')); return; }
      input.keys[e.code] = true;
      if (e.code === 'Space' || e.code.indexOf('Arrow') === 0) e.preventDefault();
    });
    window.addEventListener('keyup', function (e) { input.keys[e.code] = false; });
    window.addEventListener('blur', function () { input.keys = {}; });
  }

  // 테스트용으로 상태 노출
  window.__busan = { S: S, input: input, teleport: teleport, PLACES: PLACES };
})();
