/* 부산 몬스터 탐험 — 브이월드 3D 지도(WebGL 3.0, 내부 엔진 CesiumJS) 위에서 3인칭으로 걷기 */
(function () {
  'use strict';

  // ───────────── 장소 ─────────────
  // heading: 처음 바라보는 방향 (0=북, 90=동), tags: 사는 몬스터 종류
  var PLACES = [
    { name: '해운대 해수욕장', desc: '부산 대표 바닷가', lon: 129.1587, lat: 35.1595, heading: 160, tags: ['sea'] },
    { name: '광안리 해수욕장', desc: '광안대교가 보이는 해변', lon: 129.1185, lat: 35.1545, heading: 150, tags: ['sea'] },
    { name: '마린시티', desc: '바닷가 초고층 빌딩숲', lon: 129.1440, lat: 35.1570, heading: 200, tags: ['city', 'sea'] },
    { name: '동백섬·누리마루', desc: '해운대 옆 산책로', lon: 129.1525, lat: 35.1538, heading: 220, tags: ['park', 'sea'] },
    { name: '서면', desc: '부산의 번화가', lon: 129.0592, lat: 35.1578, heading: 0, tags: ['city'] },
    { name: '부산역', desc: 'KTX 기차역 광장', lon: 129.0397, lat: 35.1148, heading: 270, tags: ['city'] },
    { name: '남포동 BIFF광장', desc: '영화의 거리', lon: 129.0284, lat: 35.0988, heading: 90, tags: ['city', 'market'] },
    { name: '자갈치시장', desc: '바다 냄새 가득한 시장', lon: 129.0306, lat: 35.0968, heading: 180, tags: ['market', 'sea'] },
    { name: '용두산공원·부산타워', desc: '부산 시내 전망', lon: 129.0326, lat: 35.1006, heading: 160, tags: ['park', 'city'] },
    { name: '감천문화마을', desc: '알록달록 언덕 마을', lon: 129.0105, lat: 35.0975, heading: 180, tags: ['hill'] },
    { name: '송도해수욕장', desc: '케이블카와 구름다리', lon: 129.0175, lat: 35.0760, heading: 170, tags: ['sea'] },
    { name: '태종대', desc: '바다 절벽과 등대', lon: 129.0840, lat: 35.0540, heading: 180, tags: ['cliff', 'sea'] },
    { name: '사직야구장', desc: '야구장 앞 광장', lon: 129.0615, lat: 35.1935, heading: 90, tags: ['sports', 'city'] },
    { name: '광안대교 하늘 위', desc: '비행 모드로 시작', lon: 129.1290, lat: 35.1470, heading: 60, fly: 120, tags: ['sea'] }
  ];

  // ───────────── 설정값 ─────────────
  var WALK = 5.5, RUN = 13, FLY = 45, FLY_FAST = 160;
  var GRAVITY = 22, JUMP_V = 7.5, STEP = 1.1;
  var MODEL_HEADING_OFFSET = -Math.PI / 2;   // 모델 앞쪽(+X)을 진행 방향에 맞춤
  var MODEL_SCALE = 1.25;
  var QUALITY = {
    // 화질이 낮을수록 먼 건물을 덜 불러오고, 안개로 멀리 있는 것을 잘라냄
    low:  { res: 0.65, tileSSE: 40, globeSSE: 4,   fog: 0.0016, fogSSE: 6, fps: 30, mem: 256 },
    mid:  { res: 0.85, tileSSE: 24, globeSSE: 2.5, fog: 0.0009, fogSSE: 4, fps: 45, mem: 384 },
    high: { res: 1.0,  tileSSE: 12, globeSSE: 1.5, fog: 0.0004, fogSSE: 2, fps: 60, mem: 768, native: true }
  };
  var PREF_KEY = 'busan3d.prefs';
  var isTouch = ('ontouchstart' in window) || navigator.maxTouchPoints > 0;

  var prefs = { quality: isTouch ? 'low' : 'mid', sens: 1.0, dist: 11 };
  try { Object.assign(prefs, JSON.parse(localStorage.getItem(PREF_KEY) || '{}')); } catch (e) {}
  function savePrefs() { try { localStorage.setItem(PREF_KEY, JSON.stringify(prefs)); } catch (e) {} }

  var $ = function (id) { return document.getElementById(id); };
  var D2R = Math.PI / 180, R2D = 180 / Math.PI, M_PER_DEG = 111320;
  var M = window.BusanMonsters;
  var PANELS = ['panel-places', 'panel-help', 'panel-settings', 'panel-dex', 'panel-menu'];

  // ───────────── 상태 ─────────────
  var S = {
    lon: PLACES[0].lon, lat: PLACES[0].lat, feet: 0, vz: 0,
    face: PLACES[0].heading * D2R,          // 캐릭터가 보는 방향
    camHeading: PLACES[0].heading * D2R,    // 카메라 방향
    camPitch: -20 * D2R,
    fly: false, run: false, onGround: false, moving: false,
    ready: false, waitSince: 0, place: PLACES[0].name, lastSurf: undefined,
    mode: 'title'                           // title | play
  };
  var input = { keys: {}, joyX: 0, joyY: 0, joyRun: false, lookX: 0, lookY: 0, up: false, down: false, jump: false };
  var viewer, scene, camera, Cesium, hero;
  var started = false, paused = false;

  // ───────────── 시작: 키 확인 ─────────────
  $('origin-text').textContent = location.origin;

  if (!window.BUSAN_HAS_KEY) { showKeyScreen(); return; }
  if (typeof window.vw === 'undefined') {
    showError('브이월드 스크립트를 불러오지 못했어요.<br>인증키가 맞는지, 그리고 키를 신청할 때 등록한 서비스URL이 ' +
      '<code>' + location.origin + '</code> 와 같은지 확인해 주세요.');
    return;
  }
  showTitle();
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
    $('title-screen').classList.add('hidden');
    $('error-text').innerHTML = html;
    $('error-screen').classList.remove('hidden');
    $('btn-error-key').onclick = resetKey;
    $('btn-error-retry').onclick = function () { location.reload(); };
  }

  // ───────────── 타이틀 ─────────────
  function showTitle() {
    S.mode = 'title';
    document.body.classList.add('on-title');
    $('title-screen').classList.remove('hidden');
    closePanels();
    var box = $('title-mascots');
    if (!box.childNodes.length && M) {
      ['wave', 'gull', 'crab', 'camellia'].forEach(function (id) {
        var sp = M.SPECIES.filter(function (s) { return s.id === id; })[0];
        var cv = document.createElement('canvas'); cv.width = cv.height = 184;
        M.renderToCanvas(cv, sp, { t: 0 }); box.appendChild(cv);
      });
    }
    updateTitleStats();
    if (hero) hero.show = false;
    if (M && M.clearAll && started) M.clearAll();
    hideLoading();
    $('btn-start').disabled = !started;
    $('title-loading').classList.toggle('hidden', started);
  }
  function updateTitleStats() {
    if (!M) return;
    var st = M.stats();
    $('title-stats').textContent = st.caught > 0
      ? '📖 잡은 몬스터 ' + st.caught + ' / ' + st.total + '종 · 🔵 볼 ' + st.balls + '개 · 🚶 ' + (st.dist / 1000).toFixed(1) + 'km 걸음'
      : '🔵 볼 ' + st.balls + '개를 가지고 출발해요!';
  }
  function bindTitle() {
    $('btn-start').onclick = function () {
      $('places-title').textContent = '어디서 시작할까요?';
      openPanel('panel-places');
    };
    $('btn-title-dex').onclick = function () { M.renderDex(); openPanel('panel-dex'); };
    $('btn-title-settings').onclick = function () { openPanel('panel-settings'); };
    $('btn-title-help').onclick = function () { openPanel('panel-help'); };
  }
  function enterPlay(place) {
    S.mode = 'play';
    $('title-screen').classList.add('hidden');
    document.body.classList.remove('on-title');
    if (hero) hero.show = true;
    teleport(place);
    var first = true;
    try { first = !localStorage.getItem('busan3d.seenHelp2'); } catch (e) {}
    if (first) { openPanel('panel-help'); try { localStorage.setItem('busan3d.seenHelp2', '1'); } catch (e) {} }
  }

  // ───────────── 지도 시작 ─────────────
  function startMap() {
    var p = PLACES[0];
    var options = {
      mapId: 'vmap',
      initPosition: new vw.CameraPosition(new vw.CoordZ(p.lon, p.lat - 0.004, 500), new vw.Direction(0, -30, 0)),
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

    try { scene.screenSpaceCameraController.enableInputs = false; } catch (e) {}
    try { scene.globe.depthTestAgainstTerrain = true; } catch (e) {}
    try { viewer.clock.shouldAnimate = true; } catch (e) {}
    try { scene.shadowMap && (scene.shadowMap.enabled = false); viewer.shadows = false; } catch (e) {}

    applyQuality();
    setInterval(applyQualityToNewTilesets, 3000); // 브이월드가 나중에 추가하는 건물 타일에도 적용
    try { camera.frustum.fov = 62 * D2R; } catch (e) {}
    try { $('engine-info').textContent = 'Cesium ' + (Cesium.VERSION || '?') + ' · ' + (scene.sampleHeightSupported ? '충돌 O' : '충돌 X'); } catch (e) {}

    createHero();
    buildPlaceList();
    bindUI();
    bindTitle();
    bindInput();
    buildCompass();
    if (M) M.init(game);

    $('btn-start').disabled = false;
    $('title-loading').classList.add('hidden');
    requestAnimationFrame(loop);
  }

  // ───────────── 캐릭터 ─────────────
  function createHero() {
    try {
      hero = viewer.entities.add({
        position: new Cesium.ConstantPositionProperty(Cesium.Cartesian3.fromDegrees(S.lon, S.lat, 0)),
        orientation: new Cesium.ConstantProperty(Cesium.Quaternion.IDENTITY),
        model: { uri: 'assets/hero.glb', scale: MODEL_SCALE, minimumPixelSize: 0, runAnimations: true }
      });
      hero.show = false;
    } catch (e) { console.error('hero', e); }
  }
  var heroPos, heroHpr, heroQuat;
  function updateHero() {
    if (!hero) return;
    heroPos = Cesium.Cartesian3.fromDegrees(S.lon, S.lat, S.feet + 0.03, undefined, heroPos);
    heroHpr = heroHpr || new Cesium.HeadingPitchRoll();
    heroHpr.heading = S.face + MODEL_HEADING_OFFSET; heroHpr.pitch = 0; heroHpr.roll = 0;
    heroQuat = Cesium.Transforms.headingPitchRollQuaternion(heroPos, heroHpr, undefined, undefined, heroQuat);
    hero.position.setValue(heroPos);
    hero.orientation.setValue(heroQuat);
    var animate = S.moving || !S.onGround || S.fly;
    try { if (hero.model.runAnimations !== undefined) hero.model.runAnimations = animate; } catch (e) {}
    try { viewer.clock.multiplier = (S.run || input.joyRun || input.keys.ShiftLeft) ? 1.9 : 1.1; } catch (e) {}
  }

  // ───────────── 화질 ─────────────
  function eachTileset(fn) {
    var visit = function (coll) {
      for (var i = 0; i < coll.length; i++) {
        var p = coll.get(i);
        if (!p) continue;
        if (Cesium.Cesium3DTileset && p instanceof Cesium.Cesium3DTileset) fn(p);
        else if (typeof p.get === 'function' && typeof p.length === 'number') visit(p);
      }
    };
    try { visit(scene.primitives); } catch (e) {}
  }
  function tuneTileset(t, q) {
    try {
      t.maximumScreenSpaceError = q.tileSSE;
      t.dynamicScreenSpaceError = true;
      t.dynamicScreenSpaceErrorDensity = 0.004;
      t.dynamicScreenSpaceErrorFactor = 6;
      t.foveatedScreenSpaceError = true;
      t.skipLevelOfDetail = true;
      if ('cacheBytes' in t) t.cacheBytes = q.mem * 1024 * 1024;
      else if ('maximumMemoryUsage' in t) t.maximumMemoryUsage = q.mem;
      t.__busanQ = q;
    } catch (e) {}
  }
  function applyQualityToNewTilesets() {
    var q = QUALITY[prefs.quality] || QUALITY.low;
    eachTileset(function (t) { if (t.__busanQ !== q) tuneTileset(t, q); });
  }
  function applyQuality() {
    var q = QUALITY[prefs.quality] || QUALITY.low;
    try {
      if ('useBrowserRecommendedResolution' in viewer) viewer.useBrowserRecommendedResolution = !q.native;
      viewer.resolutionScale = q.res;
      viewer.targetFrameRate = q.fps;
      scene.globe.maximumScreenSpaceError = q.globeSSE;
      scene.fog.enabled = true;
      scene.fog.density = q.fog;
      scene.fog.screenSpaceErrorFactor = q.fogSSE;
      scene.globe.preloadSiblings = false;
      scene.globe.preloadAncestors = prefs.quality !== 'low';
    } catch (e) {}
    eachTileset(function (t) { tuneTileset(t, q); });
  }

  // ───────────── 높이 계산 ─────────────
  function terrainAt(lon, lat) {
    try {
      var t = scene.globe.getHeight(Cesium.Cartographic.fromDegrees(lon, lat));
      return (t !== undefined && isFinite(t)) ? t : undefined;
    } catch (e) { return undefined; }
  }
  // 건물 지붕/다리까지 포함한 '발 디딜 수 있는 가장 높은 면' (비용이 커서 자주 부르지 않음)
  function surfaceAt(lon, lat) {
    var best;
    if (scene.sampleHeightSupported) {
      try { var h = scene.sampleHeight(Cesium.Cartographic.fromDegrees(lon, lat), hero ? [hero] : undefined); if (h !== undefined && isFinite(h)) best = h; } catch (e) {}
    }
    var t = terrainAt(lon, lat);
    if (t !== undefined) best = best === undefined ? t : Math.max(best, t);
    return best;
  }
  function offset(lon, lat, east, north) {
    return [lon + east / (M_PER_DEG * Math.cos(lat * D2R)), lat + north / M_PER_DEG];
  }

  // ───────────── 순간이동 ─────────────
  function teleport(p) {
    S.lon = p.lon; S.lat = p.lat;
    S.face = S.camHeading = (p.heading || 0) * D2R;
    S.camPitch = -20 * D2R;
    S.vz = 0; S.place = p.name; S.lastSurf = undefined; S.habitat = p.tags || [];
    if (M && M.clearAll) M.clearAll();
    setFly(!!p.fly);
    if (p.fly) {
      S.feet = p.fly; S.ready = true; hideLoading();
    } else {
      S.ready = false; S.waitSince = performance.now();
      S.feet = 200;
      showLoading(p.name + ' 불러오는 중…');
    }
    toast('📍 ' + p.name);
  }

  // ───────────── 메인 루프 ─────────────
  var lastT = performance.now(), probeTimer = 0, statsTimer = 0, camGroundTimer = 0, camGround;
  var probe = { allowE: true, allowN: true, here: undefined };
  var titleAngle = 0;

  function loop(t) {
    var dt = Math.min(0.1, (t - lastT) / 1000);
    lastT = t;
    if (!paused) {
      try {
        if (S.mode === 'title') updateTitle(dt);
        else { update(dt); if (M) M.update(dt); }
      } catch (e) { console.error(e); }
    }
    requestAnimationFrame(loop);
  }

  // 타이틀 배경: 해운대 위를 천천히 도는 카메라
  function updateTitle(dt) {
    titleAngle += dt * 4 * D2R;
    var c = PLACES[0], r = 700, h = 380;
    var pos = offset(c.lon, c.lat, -Math.sin(titleAngle) * r, -Math.cos(titleAngle) * r);
    camera.setView({ destination: Cesium.Cartesian3.fromDegrees(pos[0], pos[1], h),
      orientation: { heading: titleAngle, pitch: -Math.atan2(h, r), roll: 0 } });
  }

  function update(dt) {
    // 카메라 회전 (오른쪽 드래그)
    var sens = 0.0032 * prefs.sens;
    S.camHeading += input.lookX * sens;
    S.camPitch -= input.lookY * sens;
    input.lookX = input.lookY = 0;
    var keyTurn = (input.keys.KeyE ? 1 : 0) - (input.keys.KeyQ ? 1 : 0);
    S.camHeading += keyTurn * 1.8 * dt;
    S.camHeading = (S.camHeading % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI);
    S.camPitch = Math.max(-70 * D2R, Math.min(10 * D2R, S.camPitch));

    // 지면 로딩 대기
    if (!S.ready) {
      setChaseCamera(S.lon, S.lat, S.feet, -40 * D2R, 60);
      var s0 = surfaceAt(S.lon, S.lat);
      var waited = performance.now() - S.waitSince;
      if ((s0 !== undefined && waited > 1200) || waited > 9000) {
        S.feet = (s0 !== undefined ? s0 : 5) + 0.05;
        S.lastSurf = s0; S.ready = true; S.vz = 0;
        hideLoading();
      }
      if (hero) hero.show = false;
      return;
    }
    if (hero && !hero.show) hero.show = true;

    // 이동 입력 (카메라 기준)
    var k = input.keys;
    var fwd = ((k.KeyW || k.ArrowUp) ? 1 : 0) - ((k.KeyS || k.ArrowDown) ? 1 : 0) + input.joyY;
    var str = ((k.KeyD || k.ArrowRight) ? 1 : 0) - ((k.KeyA || k.ArrowLeft) ? 1 : 0) + input.joyX;
    var mag = Math.hypot(fwd, str);
    if (mag > 1) { fwd /= mag; str /= mag; mag = 1; }
    var running = S.run || input.joyRun || k.ShiftLeft || k.ShiftRight;
    S.moving = mag > 0.05;
    var moveH = S.camHeading + Math.atan2(str, fwd);

    if (S.moving) {
      // 캐릭터가 진행 방향으로 부드럽게 돌기
      var diff = ((moveH - S.face + Math.PI * 3) % (2 * Math.PI)) - Math.PI;
      S.face += diff * Math.min(1, dt * 12);
    }

    if (S.fly) {
      var sp = running ? FLY_FAST : FLY;
      var mv = offset(S.lon, S.lat, Math.sin(moveH) * sp * dt * mag, Math.cos(moveH) * sp * dt * mag);
      S.lon = mv[0]; S.lat = mv[1];
      var up = ((input.up || k.Space) ? 1 : 0) - ((input.down || k.KeyC) ? 1 : 0);
      S.feet += up * sp * 0.6 * dt;
      probeTimer -= dt;
      if (probeTimer <= 0) { probeTimer = 0.25; S.lastSurf = terrainAt(S.lon, S.lat); }
      if (S.lastSurf !== undefined && S.feet < S.lastSurf + 0.3) S.feet = S.lastSurf + 0.3;
      S.feet = Math.min(S.feet, 2500);
      S.onGround = false;
    } else {
      var speed = running ? RUN : WALK;
      var de = Math.sin(moveH) * speed * dt * mag, dn = Math.cos(moveH) * speed * dt * mag;

      // 충돌 검사는 초당 10번만 (무거운 작업이라)
      probeTimer -= dt;
      if (probeTimer <= 0) {
        probeTimer = 0.1;
        probe.here = surfaceAt(S.lon, S.lat);
        if (S.moving) {
          var a = 1.3; // 몸 앞쪽 1.3m 확인
          var ue = Math.sin(moveH), un = Math.cos(moveH);
          var pf = offset(S.lon, S.lat, ue * a, un * a);
          var sf = surfaceAt(pf[0], pf[1]);
          if (sf === undefined || sf <= S.feet + STEP) { probe.allowE = probe.allowN = true; }
          else {
            var pe = offset(S.lon, S.lat, ue * a, 0), pn = offset(S.lon, S.lat, 0, un * a);
            var se = Math.abs(ue) > 0.2 ? surfaceAt(pe[0], pe[1]) : undefined;
            var sn = Math.abs(un) > 0.2 ? surfaceAt(pn[0], pn[1]) : undefined;
            probe.allowE = Math.abs(ue) > 0.2 && (se === undefined || se <= S.feet + STEP);
            probe.allowN = Math.abs(un) > 0.2 && (sn === undefined || sn <= S.feet + STEP);
          }
        }
      }
      if (S.moving) {
        var mm = offset(S.lon, S.lat, probe.allowE ? de : 0, probe.allowN ? dn : 0);
        S.lon = mm[0]; S.lat = mm[1];
      }
      if (probe.here !== undefined) S.lastSurf = probe.here;
      var surf = S.lastSurf;

      if ((input.jump || k.Space) && S.onGround) { S.vz = JUMP_V; S.onGround = false; }
      input.jump = false;

      if (surf === undefined) { S.vz = 0; S.onGround = true; }
      else {
        S.vz -= GRAVITY * dt;
        S.feet += S.vz * dt;
        if (S.feet <= surf) {
          var gap = surf - S.feet;
          S.feet = gap > 0.05 && gap < STEP ? Math.min(surf, S.feet + Math.max(gap * Math.min(1, dt * 18), 0.02)) : surf;
          S.vz = 0; S.onGround = true;
        } else if (S.feet - surf > 0.3) S.onGround = false;
      }
    }

    updateHero();
    setChaseCamera(S.lon, S.lat, S.feet, S.camPitch, prefs.dist, dt);

    statsTimer -= dt;
    if (statsTimer <= 0) { statsTimer = 0.25; updateHud(mag, running); }
    updateCompass();
  }

  // 캐릭터 뒤에서 따라가는 카메라
  var camPos;
  function setChaseCamera(lon, lat, feet, pitch, dist, dt) {
    var head = feet + 1.6;
    var horiz = dist * Math.cos(pitch), vert = -dist * Math.sin(pitch);
    var p = offset(lon, lat, -Math.sin(S.camHeading) * horiz, -Math.cos(S.camHeading) * horiz);
    var h = head + vert;
    // 카메라가 땅 속으로 들어가지 않게
    camGroundTimer -= (dt || 0.1);
    if (camGroundTimer <= 0) { camGroundTimer = 0.2; camGround = terrainAt(p[0], p[1]); }
    if (camGround !== undefined && h < camGround + 1.2) h = camGround + 1.2;
    var realPitch = -Math.atan2(h - head, horiz);
    camPos = Cesium.Cartesian3.fromDegrees(p[0], p[1], h, undefined, camPos);
    camera.setView({ destination: camPos, orientation: { heading: S.camHeading, pitch: realPitch, roll: 0 } });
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
  function habitatTags() {
    var np = nearestPlace();
    return np.d < 1500 ? np.p.tags : ['city'];
  }
  function updateHud(mag, running) {
    var np = nearestPlace();
    $('place-name').textContent = np.d < 700 ? np.p.name : (np.p.name + ' 근처');
    var spd = S.fly ? (running ? FLY_FAST : FLY) : (running ? RUN : WALK);
    var kmh = Math.round(mag * spd * 3.6);
    var mode = S.fly ? '🕊️ 비행' : (S.onGround ? (mag > 0.05 ? (running ? '🏃 달리는 중' : '🚶 걷는 중') : '🧍 서 있음') : '🪂 공중');
    $('stats').textContent = mode + ' · ' + kmh + ' km/h';
  }

  var COMPASS_PX_PER_DEG = 4;
  function buildCompass() {
    var labels = { 0: '북', 45: '북동', 90: '동', 135: '남동', 180: '남', 225: '남서', 270: '서', 315: '북서' };
    var html = '';
    for (var d = -360; d <= 720; d += 15) {
      var n = ((d % 360) + 360) % 360;
      var cls = labels[n] ? (n % 90 === 0 ? 'major' : '') : '';
      if (n === 0) cls += ' north';
      html += '<span class="' + cls + '" style="left:' + (d + 360) * COMPASS_PX_PER_DEG + 'px">' + (labels[n] || '·') + '</span>';
    }
    $('compass-strip').innerHTML = html;
  }
  function updateCompass() {
    var w = $('compass').clientWidth;
    $('compass-strip').style.transform = 'translateX(' + (w / 2 - (S.camHeading * R2D + 360) * COMPASS_PX_PER_DEG) + 'px)';
  }

  var toastTimer;
  function toast(msg) {
    var el = $('toast'); el.textContent = msg; el.classList.remove('hidden');
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { el.classList.add('hidden'); }, 2000);
  }
  function showLoading(t) { $('loading-text').textContent = t; $('loading').classList.remove('hidden'); }
  function hideLoading() { $('loading').classList.add('hidden'); }

  // ───────────── 패널 / 버튼 ─────────────
  function openPanel(id) {
    PANELS.forEach(function (p) { $(p).classList.toggle('hidden', p !== id); });
    if (document.pointerLockElement) document.exitPointerLock();
  }
  function closePanels() { PANELS.forEach(function (p) { $(p).classList.add('hidden'); }); }
  function anyPanelOpen() { return PANELS.some(function (p) { return !$(p).classList.contains('hidden'); }); }

  function buildPlaceList() {
    var list = $('place-list');
    PLACES.forEach(function (p) {
      var b = document.createElement('button');
      b.className = 'place';
      b.innerHTML = '<b>' + p.name + '</b><small>' + p.desc + '</small>';
      b.onclick = function () { closePanels(); if (S.mode === 'title') enterPlay(p); else teleport(p); };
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
    $('btn-places').onclick = function () { $('places-title').textContent = '어디로 갈까요?'; openPanel('panel-places'); };
    $('btn-dex').onclick = function () { M.renderDex(); openPanel('panel-dex'); };
    $('btn-menu').onclick = function () { openPanel('panel-menu'); };
    $('btn-menu-help').onclick = function () { openPanel('panel-help'); };
    $('btn-menu-settings').onclick = function () { openPanel('panel-settings'); };
    $('btn-menu-title').onclick = function () { showTitle(); };
    Array.prototype.forEach.call(document.querySelectorAll('.panel .close'), function (b) { b.onclick = closePanels; });

    var sq = $('sel-quality'); sq.value = prefs.quality;
    sq.onchange = function () { prefs.quality = sq.value; savePrefs(); applyQuality(); toast('화질: ' + sq.options[sq.selectedIndex].text); };
    var rs = $('rng-sens'); rs.value = prefs.sens;
    rs.oninput = function () { prefs.sens = parseFloat(rs.value); savePrefs(); };
    var rd = $('rng-dist'); rd.value = prefs.dist;
    rd.oninput = function () { prefs.dist = parseFloat(rd.value); savePrefs(); };
    $('btn-reset-key').onclick = resetKey;

    holdButton($('btn-up'), function (v) { input.up = v; });
    holdButton($('btn-down'), function (v) { input.down = v; });
    holdButton($('btn-jump'), function (v) { if (v) input.jump = true; });
    tapButton($('btn-run'), function () { S.run = !S.run; $('btn-run').classList.toggle('on', S.run); });
    tapButton($('btn-fly'), function () {
      setFly(!S.fly);
      if (S.fly) { S.feet += 3; toast('🕊️ 비행 모드 — 몬스터는 걸을 때만 나타나요'); } else toast('🚶 걷기 모드');
    });

    document.addEventListener('gesturestart', function (e) { e.preventDefault(); });
  }
  function holdButton(el, fn) {
    el.addEventListener('pointerdown', function (e) { e.preventDefault(); e.stopPropagation(); el.classList.add('pressed'); fn(true); try { el.setPointerCapture(e.pointerId); } catch (x) {} });
    var up = function () { el.classList.remove('pressed'); fn(false); };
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
    var looks = {}; // pointerId -> {x,y,sx,sy,t}

    layer.addEventListener('pointerdown', function (e) {
      e.preventDefault();
      try { layer.setPointerCapture(e.pointerId); } catch (x) {}
      var touch = e.pointerType === 'touch' || e.pointerType === 'pen';
      if (touch && joyId === null && e.clientX < window.innerWidth * 0.45) {
        joyId = e.pointerId; joyOX = e.clientX; joyOY = e.clientY;
        joyBase.style.left = joyOX + 'px'; joyBase.style.top = joyOY + 'px';
        joyKnob.style.transform = '';
        joyBase.classList.remove('hidden');
        return;
      }
      looks[e.pointerId] = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now() };
    });

    layer.addEventListener('pointermove', function (e) {
      if (e.pointerId === joyId) {
        var dx = e.clientX - joyOX, dy = e.clientY - joyOY;
        var d = Math.hypot(dx, dy);
        var cdx = dx, cdy = dy;
        if (d > JOY_R) { cdx *= JOY_R / d; cdy *= JOY_R / d; }
        joyKnob.style.transform = 'translate(' + cdx + 'px,' + cdy + 'px)';
        input.joyX = cdx / JOY_R; input.joyY = -cdy / JOY_R;
        input.joyRun = d > JOY_R * 1.35;
        joyBase.classList.toggle('running', input.joyRun);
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
      var l = looks[e.pointerId];
      if (l && e.type === 'pointerup') {
        // 짧게 톡 → 몬스터 터치 확인
        var moved = Math.hypot(e.clientX - l.sx, e.clientY - l.sy);
        if (moved < 10 && performance.now() - l.t < 350 && M) M.onTap(e.clientX, e.clientY);
      }
      delete looks[e.pointerId];
    }
    layer.addEventListener('pointerup', end);
    layer.addEventListener('pointercancel', end);

    window.addEventListener('keydown', function (e) {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT')) return;
      if (S.mode !== 'play' || (M && M.isEncounter())) return;
      if (e.code === 'Escape') { closePanels(); return; }
      if (e.code === 'KeyM') { anyPanelOpen() ? closePanels() : $('btn-places').onclick(); return; }
      if (e.code === 'KeyB') { anyPanelOpen() ? closePanels() : $('btn-dex').onclick(); return; }
      if (e.code === 'Enter') { M && M.catchNearest(); return; }
      if (e.code === 'KeyF' && !e.repeat) { $('btn-fly').dispatchEvent(new PointerEvent('pointerdown')); return; }
      if (e.code === 'KeyR' && !e.repeat) { $('btn-run').dispatchEvent(new PointerEvent('pointerdown')); return; }
      input.keys[e.code] = true;
      if (e.code === 'Space' || e.code.indexOf('Arrow') === 0) e.preventDefault();
    });
    window.addEventListener('keyup', function (e) { input.keys[e.code] = false; });
    window.addEventListener('blur', function () { input.keys = {}; });
  }

  // 잡기 화면 동안 지도 그리기를 멈춰서 배터리/발열을 줄임
  function setPaused(on) {
    paused = on;
    input.keys = {}; input.joyX = input.joyY = 0; input.joyRun = false;
    try { viewer.useDefaultRenderLoop = !on; } catch (e) {}
    $('joy-base').classList.add('hidden');
  }

  var game = {
    S: S, PLACES: PLACES, toast: toast, terrainAt: terrainAt, surfaceAt: surfaceAt, habitatTags: habitatTags,
    setPaused: setPaused,
    get viewer() { return viewer; }, get Cesium() { return Cesium; }, get paused() { return paused; }
  };
  // 테스트용으로 상태 노출
  window.__busan = { S: S, input: input, teleport: teleport, PLACES: PLACES, game: game, enterPlay: enterPlay };
})();
