/* Таванско осветление: превключваеми варианти за всяка стая (бутони „Таван 0–N“).
   Стаята вика window.Tavan({...}) след като е построила сцената; 0 = досегашното осветление. */
(function () {
  window.Tavan = function (o) {
    var THREE = o.THREE || window.THREE, scene = o.scene, H = o.H;
    var WARM = '#ffd9ad', NEUTRAL = '#ffe6c8';
    var cur = 0, built = {}, oldParents = [];
    function lab(i) { return i ? (o.variants[i - 1].n != null ? o.variants[i - 1].n : i) : 0; }
    function idxOf(n) { for (var i = 1; i <= o.variants.length; i++) if (String(lab(i)) === String(n)) return i; return -1; }
    var TEMPS = o.temps ? [[2700, 'Топла', '#ffaa5e'], [3000, 'Топло бяла', '#ffc489'], [3500, 'Естествено бяла', '#ffdfbd'], [4000, 'Неутрална', '#f3f2ff']] : null;
    var kel = 3000;

    // ---------- materials ----------
    function std(p) { return new THREE.MeshStandardMaterial(p); }
    var Mx = {
      white: std({ color: '#f1ede6', roughness: 0.9 }),
      trim: std({ color: '#f4f2ee', roughness: 0.5 }),
      black: std({ color: '#1d1b19', roughness: 0.45, metalness: 0.3 }),
      gold: std({ color: '#b89565', roughness: 0.35, metalness: 0.6 }),
      cord: std({ color: '#222', roughness: 0.8 })
    };
    var emissives = []; // [material, base]
    function emi(color, base) { var m = std({ color: '#fff6e8', emissive: color || WARM, emissiveIntensity: 0, roughness: 0.4 }); emissives.push([m, base || 2]); return m; }
    var glows = []; // [material, base opacity]
    function gradTex(w, h, fn) {
      var c = document.createElement('canvas'); c.width = w; c.height = h; var g = c.getContext('2d'); fn(g, w, h);
      var t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; return t;
    }

    // ---------- builder handed to each variant ----------
    function Builder(fix, lit) {
      var L = { y: H };
      function add(m, parent) { (parent || fix).add(m); return m; }
      function box(x1, x2, y1, y2, z1, z2, mat) {
        var m = new THREE.Mesh(new THREE.BoxGeometry(Math.max(x2 - x1, 0.001), Math.max(y2 - y1, 0.001), Math.max(z2 - z1, 0.001)), mat);
        m.position.set((x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2); m.receiveShadow = true; return add(m);
      }
      function cyl(x, z, r, y1, y2, mat, seg) {
        var m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, y2 - y1, seg || 24), mat); m.position.set(x, (y1 + y2) / 2, z); return add(m);
      }
      function point(x, y, z, I, dist, color) {
        var l = new THREE.PointLight(color || WARM, 0, dist || 3, 2); l.position.set(x, y, z); l.userData.I = I; lit.add(l); return l;
      }
      function spotL(x, y, z, tx, ty, tz, I, angle, dist, color) {
        var l = new THREE.SpotLight(color || NEUTRAL, 0, dist || 6, angle || 0.62, 0.85, 2);
        l.position.set(x, y, z); l.target.position.set(tx, ty, tz); l.userData.I = I; lit.add(l); lit.add(l.target); return l;
      }
      // glowing plane (fake light wash), horizontal (ceiling) or vertical (wall)
      function glowPlane(w, h, tex, pos, rotX, rotY, base) {
        var m = new THREE.MeshBasicMaterial({ map: tex, color: '#ffcf96', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
        glows.push([m, base || 0.8]);
        var p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); p.position.set(pos[0], pos[1], pos[2]); p.rotation.order = 'YXZ'; p.rotation.y = rotY || 0; p.rotation.x = rotX || 0; p.renderOrder = 2; return add(p);
      }
      // gradient along v: bright at v=0 (edge) fading over k of the height
      function edgeTex(k) {
        return gradTex(8, 128, function (g, w, h) { var gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(Math.min(k, 1) * 0.35, 'rgba(255,255,255,.45)'); gr.addColorStop(Math.min(k, 1), 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
      }
      function radTex() {
        return gradTex(128, 128, function (g, w, h) { var gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.4, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
      }
      L.box = box; L.cyl = cyl; L.point = point; L.mat = Mx;

      // Suspended ceiling (gypsum board) d metres below the slab over the given rectangles
      L.drop = function (rects, d) {
        d = d || 0.1; L.y = H - d;
        rects.forEach(function (r) {
          box(r[0] + 0.012, r[1] - 0.012, H - d, H - 0.001, r[2] + 0.012, r[3] - 0.012, Mx.white);
          // shadow gap at the walls
          var g = 0.012; [[r[0], r[0] + g, r[2], r[3]], [r[1] - g, r[1], r[2], r[3]], [r[0], r[1], r[2], r[2] + g], [r[0], r[1], r[3] - g, r[3]]].forEach(function (q) { box(q[0], q[1], H - 0.03, H - 0.001, q[2], q[3], Mx.black); });
        });
        return L;
      };
      // Recessed downlight
      L.spot = function (x, z, I, opt) {
        opt = opt || {}; var y = opt.y || L.y;
        cyl(x, z, opt.r || 0.045, y - 0.006, y - 0.001, opt.black ? Mx.black : Mx.trim, 28);
        cyl(x, z, (opt.r || 0.045) * 0.62, y - 0.008, y - 0.006, emi(NEUTRAL, 2.5), 24);
        var t = opt.aim || [x, 0, z];
        spotL(x, y - 0.03, z, t[0], t[1], t[2], I || 1.25, opt.angle || 0.7, opt.dist || 6);
        return L;
      };
      L.spots = function (pts, I, opt) { pts.forEach(function (p) { L.spot(p[0], p[1], I, opt); }); return L; };
      // Floating ceiling: perimeter band dropped by d, LED hidden on its inner edge lights the recess
      L.cove = function (r, band, d, I) {
        band = band || 0.35; d = d || 0.12; L.y = H - d;
        var x1 = r[0], x2 = r[1], z1 = r[2], z2 = r[3], ix1 = x1 + band, ix2 = x2 - band, iz1 = z1 + band, iz2 = z2 - band;
        box(x1, x2, H - d, H - 0.001, z1, iz1, Mx.white); box(x1, x2, H - d, H - 0.001, iz2, z2, Mx.white);
        box(x1, ix1, H - d, H - 0.001, iz1, iz2, Mx.white); box(ix2, x2, H - d, H - 0.001, iz1, iz2, Mx.white);
        // the lit lip (LED strip seen from below at an angle)
        var led = emi(WARM, 2.2), t = 0.012;
        box(ix1, ix2, H - d + 0.002, H - d + 0.014, iz1 - 0.001, iz1 + t, led); box(ix1, ix2, H - d + 0.002, H - d + 0.014, iz2 - t, iz2 + 0.001, led);
        box(ix1 - 0.001, ix1 + t, H - d + 0.002, H - d + 0.014, iz1, iz2, led); box(ix2 - t, ix2 + 0.001, H - d + 0.002, H - d + 0.014, iz1, iz2, led);
        // wash on the recessed ceiling and on its side walls
        var w = ix2 - ix1, h = iz2 - iz1, k = Math.min(0.55, 0.9 / Math.min(w, h));
        var tx = edgeTex(k * 2), ty = H - 0.003;
        glowPlane(w, h / 2, tx, [(ix1 + ix2) / 2, ty, iz1 + h / 4], Math.PI / 2, Math.PI, 0.55);
        glowPlane(w, h / 2, tx, [(ix1 + ix2) / 2, ty, iz2 - h / 4], Math.PI / 2, 0, 0.55);
        glowPlane(h, w / 2, tx, [ix1 + w / 4, ty, (iz1 + iz2) / 2], Math.PI / 2, -Math.PI / 2, 0.55);
        glowPlane(h, w / 2, tx, [ix2 - w / 4, ty, (iz1 + iz2) / 2], Math.PI / 2, Math.PI / 2, 0.55);
        var n = function (len) { return Math.max(1, Math.round(len / 1.1)); };
        var Ii = I || 0.55, yy = H - 0.06;
        [[iz1 + 0.1, 1], [iz2 - 0.1, 1]].forEach(function (zz) { var c = n(w); for (var i = 0; i < c; i++) point(ix1 + (i + 0.5) * w / c, yy, zz[0], Ii, 2.6); });
        [ix1 + 0.1, ix2 - 0.1].forEach(function (xx) { var c = n(h) - 1; for (var i = 0; i < c; i++) point(xx, yy, iz1 + (i + 1) * h / (c + 1), Ii, 2.6); });
        return L;
      };
      // LED in a cornice on the wall, light goes up to the ceiling; seg = [x1,z1,x2,z2,nx,nz] (n points into the room)
      L.cornice = function (segs, I, drop) {
        var cy = H - (drop || 0.26), dep = 0.09, led = emi(WARM, 2.2), tW = edgeTex(1), tC = edgeTex(0.9);
        segs.forEach(function (s) {
          var x1 = s[0], z1 = s[1], x2 = s[2], z2 = s[3], nx = s[4], nz = s[5], len = Math.hypot(x2 - x1, z2 - z1);
          var ux = (x2 - x1) / len, uz = (z2 - z1) / len, ang = Math.atan2(nx, nz); // plane rotation facing the room
          var bx1 = Math.min(x1, x2 + nx * dep, x1 + nx * dep, x2), bx2 = Math.max(x1, x2 + nx * dep, x1 + nx * dep, x2);
          var bz1 = Math.min(z1, z2 + nz * dep, z1 + nz * dep, z2), bz2 = Math.max(z1, z2 + nz * dep, z1 + nz * dep, z2);
          box(bx1, bx2, cy - 0.11, cy, bz1, bz2, Mx.trim);
          var lx1 = Math.min(x1 + nx * 0.03, x2 + nx * 0.03), lx2 = Math.max(x1 + nx * 0.05, x2 + nx * 0.05);
          var lz1 = Math.min(z1 + nz * 0.03, z2 + nz * 0.03), lz2 = Math.max(z1 + nz * 0.05, z2 + nz * 0.05);
          box(lx1, lx2, cy, cy + 0.01, lz1, lz2, led);
          // wall wash (above the cornice) and ceiling wash (along the wall)
          var wh = H - cy, mx = (x1 + x2) / 2, mz = (z1 + z2) / 2;
          glowPlane(len, wh, tW, [mx + nx * 0.004, cy + wh / 2, mz + nz * 0.004], 0, ang, 0.5).rotation.z = Math.PI;
          var cw = 0.9; glowPlane(len, cw, tC, [mx + nx * cw / 2, H - 0.003, mz + nz * cw / 2], Math.PI / 2, ang + Math.PI, 0.5);
          var c = Math.max(1, Math.round(len / 1.0));
          for (var i = 0; i < c; i++) { var t = (i + 0.5) / c; point(x1 + (x2 - x1) * t + nx * 0.2, H - 0.08, z1 + (z2 - z1) * t + nz * 0.2, I || 0.5, 2.4); }
        });
        return L;
      };
      // Recessed linear LED profile flush in the ceiling
      L.line = function (x1, z1, x2, z2, I, w) {
        w = w || 0.035; var y = L.y, len = Math.hypot(x2 - x1, z2 - z1);
        var ax = Math.abs(x2 - x1) > Math.abs(z2 - z1);
        if (ax) { box(Math.min(x1, x2), Math.max(x1, x2), y - 0.004, y - 0.001, z1 - w / 2 - 0.006, z1 + w / 2 + 0.006, Mx.black); box(Math.min(x1, x2) + 0.006, Math.max(x1, x2) - 0.006, y - 0.006, y - 0.003, z1 - w / 2, z1 + w / 2, emi(NEUTRAL, 2.6)); }
        else { box(x1 - w / 2 - 0.006, x1 + w / 2 + 0.006, y - 0.004, y - 0.001, Math.min(z1, z2), Math.max(z1, z2), Mx.black); box(x1 - w / 2, x1 + w / 2, y - 0.006, y - 0.003, Math.min(z1, z2) + 0.006, Math.max(z1, z2) - 0.006, emi(NEUTRAL, 2.6)); }
        var tex = radTex(), g = glowPlane(ax ? len + 0.5 : 0.5, ax ? 0.5 : len + 0.5, tex, [(x1 + x2) / 2, y - 0.0005, (z1 + z2) / 2], Math.PI / 2, 0, 0.35);
        var c = Math.max(1, Math.round(len / 0.9));
        for (var i = 0; i < c; i++) { var t = (i + 0.5) / c; point(x1 + (x2 - x1) * t, y - 0.12, z1 + (z2 - z1) * t, I || 0.7, 4.2, NEUTRAL); }
        return L;
      };
      // Black (magnetic) track with spot heads aimed at points and optional linear modules
      L.track = function (x1, z1, x2, z2, heads, mods, I) {
        var y = L.y, ax = Math.abs(x2 - x1) > Math.abs(z2 - z1), w = 0.032;
        if (ax) box(Math.min(x1, x2), Math.max(x1, x2), y - 0.045, y - 0.001, z1 - w / 2, z1 + w / 2, Mx.black);
        else box(x1 - w / 2, x1 + w / 2, y - 0.045, y - 0.001, Math.min(z1, z2), Math.max(z1, z2), Mx.black);
        (heads || []).forEach(function (h) {
          var hx = x1 + (x2 - x1) * h[0], hz = z1 + (z2 - z1) * h[0], aim = h[1] || [hx, 0, hz];
          var p = new THREE.Vector3(hx, y - 0.11, hz), d = new THREE.Vector3(aim[0], aim[1], aim[2]).sub(p).normalize();
          var body = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.13, 20), Mx.black);
          body.position.copy(p); body.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().negate()); add(body);
          var lens = new THREE.Mesh(new THREE.CircleGeometry(0.022, 20), emi(NEUTRAL, 2.5));
          lens.position.copy(p).addScaledVector(d, 0.066); lens.lookAt(p.clone().addScaledVector(d, 1)); add(lens);
          cyl(hx, hz, 0.006, y - 0.06, y - 0.045, Mx.black, 8);
          var s = p.clone().addScaledVector(d, 0.07); spotL(s.x, s.y, s.z, aim[0], aim[1], aim[2], I || 1.5, 0.42, 6.5);
        });
        (mods || []).forEach(function (m) {
          var a = m[0], b = m[1], X1 = x1 + (x2 - x1) * a, X2 = x1 + (x2 - x1) * b, Z1 = z1 + (z2 - z1) * a, Z2 = z1 + (z2 - z1) * b;
          if (ax) { box(Math.min(X1, X2), Math.max(X1, X2), y - 0.07, y - 0.045, z1 - 0.014, z1 + 0.014, Mx.black); box(Math.min(X1, X2) + 0.01, Math.max(X1, X2) - 0.01, y - 0.073, y - 0.069, z1 - 0.01, z1 + 0.01, emi(NEUTRAL, 2.6)); }
          else { box(x1 - 0.014, x1 + 0.014, y - 0.07, y - 0.045, Math.min(Z1, Z2), Math.max(Z1, Z2), Mx.black); box(x1 - 0.01, x1 + 0.01, y - 0.073, y - 0.069, Math.min(Z1, Z2) + 0.01, Math.max(Z1, Z2) - 0.01, emi(NEUTRAL, 2.6)); }
          var len = Math.hypot(X2 - X1, Z2 - Z1), c = Math.max(1, Math.round(len / 0.6));
          for (var i = 0; i < c; i++) { var t = (i + 0.5) / c; point(X1 + (X2 - X1) * t, y - 0.2, Z1 + (Z2 - Z1) * t, 0.6, 3.6, NEUTRAL); }
        });
        return L;
      };
      // Flat round LED ceiling light (plafond)
      L.plafond = function (x, z, r, I) {
        var y = L.y; cyl(x, z, r, y - 0.05, y - 0.001, Mx.trim, 48); cyl(x, z, r * 0.94, y - 0.053, y - 0.05, emi(NEUTRAL, 1.6), 48);
        point(x, y - 0.25, z, I || 1.4, 6.5, NEUTRAL);
        return L;
      };
      // Pendant on a cord: shape 'dome' | 'globe' | 'linear'
      L.pendant = function (x, z, bottom, shape, I, len) {
        var y = L.y; cyl(x, z, 0.035, y - 0.012, y - 0.001, Mx.black, 16);
        if (shape === 'linear') {
          len = len || 1.2; [x - len / 2 + 0.1, x + len / 2 - 0.1].forEach(function (cx) { cyl(cx, z, 0.002, bottom + 0.04, y, Mx.cord, 6); });
          box(x - len / 2, x + len / 2, bottom, bottom + 0.04, z - 0.025, z + 0.025, Mx.black);
          box(x - len / 2 + 0.01, x + len / 2 - 0.01, bottom - 0.003, bottom, z - 0.018, z + 0.018, emi(NEUTRAL, 2.4));
          [-len / 3, 0, len / 3].forEach(function (dx) { point(x + dx, bottom - 0.12, z, (I || 1.1) / 2, 3.2, NEUTRAL); });
          return L;
        }
        cyl(x, z, 0.003, bottom + 0.2, y, Mx.cord, 6);
        if (shape === 'globe') {
          var gm = new THREE.Mesh(new THREE.SphereGeometry(0.15, 32, 20), emi('#ffd7a6', 1.4)); gm.position.set(x, bottom + 0.15, z); add(gm);
        } else {
          var dm = new THREE.Mesh(new THREE.SphereGeometry(0.2, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2), Mx.black); dm.material.side = THREE.DoubleSide; dm.position.set(x, bottom + 0.02, z); dm.scale.set(1, 0.7, 1); add(dm);
          cyl(x, z, 0.17, bottom + 0.018, bottom + 0.022, emi('#ffd7a6', 1.6), 32);
        }
        point(x, bottom - 0.05, z, I || 1.0, 3.5, WARM);
        return L;
      };
      // Backlit stretch-ceiling panel (light box) flush with the ceiling, thin dark frame
      L.panel = function (r, I, step) {
        var y = L.y, f = 0.02;
        box(r[0], r[1], y - 0.012, y - 0.001, r[2], r[3], Mx.black);
        box(r[0] + f, r[1] - f, y - 0.014, y - 0.012, r[2] + f, r[3] - f, emi(NEUTRAL, 1.25));
        step = step || 1.0; var nx = Math.max(1, Math.round((r[1] - r[0]) / step)), nz = Math.max(1, Math.round((r[3] - r[2]) / step));
        for (var i = 0; i < nx; i++) for (var j = 0; j < nz; j++) point(r[0] + (i + 0.5) * (r[1] - r[0]) / nx, y - 0.3, r[2] + (j + 0.5) * (r[3] - r[2]) / nz, I || 0.5, 3.6, NEUTRAL);
        return L;
      };
      // Starry sky (fibre-optic points) inside a rectangle
      L.stars = function (r, n) {
        var m = emi('#fff1d8', 3), g = new THREE.SphereGeometry(0.006, 6, 4), y = H - 0.004, s = 7;
        for (var i = 0; i < n; i++) { s = (s * 9301 + 49297) % 233280; var a = s / 233280; s = (s * 9301 + 49297) % 233280; var b = s / 233280; var p = new THREE.Mesh(g, m); p.position.set(r[0] + a * (r[1] - r[0]), y, r[2] + b * (r[3] - r[2])); add(p); }
        return L;
      };
      return L;
    }

    // ---------- switching ----------
    function detachOld(on) {
      if (on) { // detach
        if (oldParents.length) return;
        (o.old.objs || []).concat(o.old.lights || []).forEach(function (x) { if (x && x.parent) { oldParents.push([x, x.parent]); x.parent.remove(x); if (x.target && x.target.parent) { oldParents.push([x.target, x.target.parent]); x.target.parent.remove(x.target); } } });
      } else { oldParents.forEach(function (p) { p[1].add(p[0]); }); oldParents = []; }
    }
    function build(i) {
      if (built[i]) return built[i];
      var fix = new THREE.Group(), lit = new THREE.Group();
      var e0 = emissives.length, g0 = glows.length;
      o.variants[i - 1].build(Builder(fix, lit));
      built[i] = { fix: fix, lit: lit, em: emissives.slice(e0), gl: glows.slice(g0) };
      return built[i];
    }
    function apply() {
      var lv = o.level ? o.level() : 1;
      Object.keys(built).forEach(function (k) {
        var b = built[k], on = +k === cur;
        b.lit.children.forEach(function (l) { if (l.isLight) l.intensity = on ? l.userData.I * lv * (o.gain || 1) : 0; });
        b.em.forEach(function (e) { e[0].emissiveIntensity = on ? e[1] * Math.min(1, lv * 1.2) : 0; });
        b.gl.forEach(function (g) { g[0].opacity = on ? g[1] * lv : 0; });
        if (TEMPS && on) {
          var c = TEMPS.filter(function (t) { return t[0] === kel; })[0][2];
          b.lit.children.forEach(function (l) { if (l.isLight) l.color.set(c); });
          b.em.forEach(function (e) { e[0].emissive.set(c); });
          b.gl.forEach(function (g) { g[0].color.set(c); });
        }
      });
      if (tgrp) tgrp.style.display = cur ? '' : 'none';
    }
    function set(i, fromUser) {
      i = Math.max(0, Math.min(o.variants.length, i | 0));
      Object.keys(built).forEach(function (k) { if (+k !== i) { scene.remove(built[k].lit); if (built[k].fix.parent) built[k].fix.parent.remove(built[k].fix); } });
      cur = i;
      if (i > 0) {
        var b = build(i); scene.add(b.lit); scene.add(b.fix); if (o.addCeil && !b.reg) { o.addCeil(b.fix); b.reg = 1; } else if (o.reAdd) o.reAdd(b.fix);
        detachOld(true);
      } else detachOld(false);
      if (fromUser && o.toEvening) o.toEvening();
      apply();
      btns.forEach(function (bt) { var on = +bt.getAttribute('data-ti') === i; bt.setAttribute('aria-pressed', on ? 'true' : 'false'); bt.classList.toggle('on', on); });
      cap.textContent = 'Таван ' + lab(i) + ' · ' + (i ? o.variants[i - 1].name : (o.currentName || 'досегашното осветление')) + (TEMPS && i ? ' · ' + kel + ' K' : '');
      placeCap();
      try { var q = new URLSearchParams(location.search); if (i === defI) q.delete('tavan'); else q.set('tavan', lab(i)); var s = q.toString(); history.replaceState(null, '', (s ? '?' + s : location.pathname) + location.hash); } catch (e) { }
      if (o.onChange) o.onChange(i);
    }

    // ---------- UI ----------
    var bar = document.querySelector('.bar') || document.getElementById('bar'), btns = [];
    var moodBtn = document.querySelector('[data-mood],[data-mode]');
    var flat = bar && bar.id === 'bar';
    var grp;
    if (flat) {
      grp = document.createDocumentFragment();
      var sp = document.createElement('span'); sp.className = 'sep'; grp.appendChild(sp);
      var lb = document.createElement('span'); lb.textContent = 'Таван'; lb.style.cssText = 'align-self:center;font-size:13px;color:#5d5a54;padding:0 2px 0 4px'; grp.appendChild(lb);
    } else {
      grp = document.createElement('div'); grp.className = 'group vgrp'; grp.setAttribute('role', 'group'); grp.setAttribute('aria-label', 'Таванско осветление');
      grp.innerHTML = '<span class="glab"><span class="lg">Таван</span><span class="sh">Таван</span></span>';
      if (!document.querySelector('style[data-tavan]')) { var st = document.createElement('style'); st.setAttribute('data-tavan', ''); st.textContent = '.vgrp{align-items:center}.glab{font-size:13px;color:var(--muted);padding:0 4px 0 8px}.vgrp button{min-width:40px;padding:0 10px}.glab .sh{display:none}@media (max-width:700px){.vgrp button{min-width:32px;padding:0 6px}}'; document.head.appendChild(st); }
    }
    for (var i = 0; i <= o.variants.length; i++) {
      var b = document.createElement('button'); b.type = 'button'; b.setAttribute('data-tavan', lab(i)); b.setAttribute('data-ti', i); b.textContent = lab(i);
      b.title = i ? o.variants[i - 1].name : (o.currentName || 'Досегашното осветление');
      b.addEventListener('click', (function (k) { return function () { set(k, true); }; })(i));
      btns.push(b); grp.appendChild(b);
    }
    if (bar) {
      if (flat) bar.appendChild(grp);
      else { var mg = moodBtn && moodBtn.closest('.group'); if (mg && mg.parentNode === bar) bar.insertBefore(grp, mg); else bar.appendChild(grp); }
    }
    var tgrp = null;
    if (TEMPS && bar && !flat) {
      tgrp = document.createElement('div'); tgrp.className = 'group vgrp'; tgrp.setAttribute('role', 'group'); tgrp.setAttribute('aria-label', 'Топлина на светлината');
      tgrp.innerHTML = '<span class="glab"><span class="lg">Светлина</span><span class="sh">K</span></span>';
      var tb = [];
      TEMPS.forEach(function (t) {
        var b = document.createElement('button'); b.type = 'button'; b.setAttribute('data-kelvin', t[0]); b.textContent = t[0] + 'K'; b.title = t[1] + ' светлина, ' + t[0] + ' K';
        b.addEventListener('click', function () { setK(t[0], true); }); tb.push(b); tgrp.appendChild(b);
      });
      grp.parentNode === bar ? bar.insertBefore(tgrp, grp.nextSibling) : bar.appendChild(tgrp);
    }
    function setK(k, user) {
      kel = k; if (tgrp) tgrp.querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', +b.getAttribute('data-kelvin') === k ? 'true' : 'false'); });
      if (user && o.toEvening) o.toEvening();
      apply(); if (cur) cap.textContent = cap.textContent.replace(/ · \d+ K$/, '') + ' · ' + k + ' K';
      try { var q = new URLSearchParams(location.search); if (k === 3000) q.delete('k'); else q.set('k', k); var s = q.toString(); history.replaceState(null, '', (s ? '?' + s : location.pathname) + location.hash); } catch (e) { }
    }
    var cap = document.createElement('div'); cap.id = 'tavanName';
    cap.style.cssText = 'position:fixed;right:20px;z-index:5;font:500 13px/1.4 inherit;font-family:inherit;color:' + (flat ? '#22211e' : 'var(--ink)') + ';background:' + (flat ? 'rgba(243,242,238,.92)' : 'var(--panel)') + ';border:1px solid ' + (flat ? '#d8d5cd' : 'var(--line)') + ';border-radius:10px;padding:8px 12px;max-width:min(360px,calc(100% - 40px));backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px)';
    document.body.appendChild(cap);
    function placeCap() {
      var top = 66, v = document.getElementById('vname'), h = document.getElementById('hint') || document.querySelector('.hint');
      if (v && v.textContent && getComputedStyle(v).display !== 'none') top = v.getBoundingClientRect().bottom + 8;
      else if (h && getComputedStyle(h).display !== 'none') top = h.getBoundingClientRect().bottom + 8;
      cap.style.top = Math.max(top, 20) + 'px';
      cap.style.display = innerWidth < 700 ? 'none' : '';
    }
    addEventListener('resize', placeCap); setTimeout(placeCap, 300);

    var defI = o.def != null ? Math.max(0, idxOf(o.def)) : 0;
    var qs = new URLSearchParams(location.search), q0 = qs.get('tavan'), qk = parseInt(qs.get('k'), 10);
    if (TEMPS && TEMPS.some(function (t) { return t[0] === qk; })) kel = qk;
    if (TEMPS) setK(kel, false);
    set(q0 == null ? defI : (q0 === '0' ? 0 : (idxOf(q0) > 0 ? idxOf(q0) : defI)), false);
    var api = { set: function (n, u) { set(n === 0 ? 0 : idxOf(n), u); }, setIdx: set, kelvin: function (k) { setK(k, false); }, mood: apply, get: function () { return lab(cur); }, count: o.variants.length };
    window.__tavan = api;
    return api;
  };
})();
