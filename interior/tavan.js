/* Таванско осветление: превключваеми варианти за всяка стая (бутони „Таван 0–N“).
   Стаята вика window.Tavan({...}) след като е построила сцената; 0 = досегашното осветление. */
(function () {
  window.Tavan = function (o) {
    var THREE = o.THREE || window.THREE, scene = o.scene, H = o.H;
    var WARM = '#ffd9ad', NEUTRAL = '#ffe6c8';
    var cur = 0, built = {}, oldParents = [], hidden = [], curG = 'Таван', forcedG = null, off = {};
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
    function emi(color, base) { var m = std({ color: '#fff6e8', emissive: color || WARM, emissiveIntensity: 0, roughness: 0.4 }); emissives.push([m, base || 2, curG]); return m; }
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
        var l = new THREE.PointLight(color || WARM, 0, dist || 3, 2); l.position.set(x, y, z); l.userData.I = I; l.userData.g = curG; lit.add(l); return l;
      }
      function spotL(x, y, z, tx, ty, tz, I, angle, dist, color) {
        var l = new THREE.SpotLight(color || NEUTRAL, 0, dist || 6, angle || 0.62, 0.85, 2);
        l.position.set(x, y, z); l.target.position.set(tx, ty, tz); if (o.shadows) { l.castShadow = true; l.shadow.mapSize.set(o.shadows, o.shadows); l.shadow.bias = -0.0004; l.shadow.normalBias = 0.015; l.shadow.camera.near = 0.05; } l.userData.I = I; l.userData.g = curG; lit.add(l); lit.add(l.target); return l;
      }
      // glowing plane (fake light wash), horizontal (ceiling) or vertical (wall)
      function glowPlane(w, h, tex, pos, rotX, rotY, base) {
        var m = new THREE.MeshBasicMaterial({ map: tex, color: '#ffcf96', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
        glows.push([m, base || 0.8, curG]);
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
      L.spotL = function (x, y, z, tx, ty, tz, I, a, d, c) { spotL(x, y, z, tx, ty, tz, I, a, d, c); return L; };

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
      // ---------- v3 (по снимките): стенни лампи, огледала с подсветка, LED по стени, стъклени висящи лампи ----------
      L.emi = emi; L.glow = glowPlane; L.edgeTex = edgeTex; L.radTex = radTex; L.spotL = spotL;
      // a box centred at (cx,cy,cz) on a wall with normal (nx,nz): a = size along the wall, h = height, d = depth out of the wall
      function wbox(cx, cy, cz, a, h, d, nx, nz, mat) {
        var sx = Math.abs(nx) > 0.5 ? d : a, sz = Math.abs(nx) > 0.5 ? a : d;
        return box(cx - sx / 2, cx + sx / 2, cy - h / 2, cy + h / 2, cz - sz / 2, cz + sz / 2, mat);
      }
      L.wbox = wbox;
      // LED hidden in a slot in the ceiling next to a wall; the light washes DOWN the wall (seg = [x1,z1,x2,z2,nx,nz])
      L.wash = function (segs, I, reach) {
        reach = reach || 1.3; var tW = edgeTex(1);
        segs.forEach(function (s) {
          var x1 = s[0], z1 = s[1], x2 = s[2], z2 = s[3], nx = s[4], nz = s[5], len = Math.hypot(x2 - x1, z2 - z1), ang = Math.atan2(nx, nz);
          var mx = (x1 + x2) / 2, mz = (z1 + z2) / 2, ax = Math.abs(x2 - x1) > Math.abs(z2 - z1);
          // dark slot 6 cm wide in the ceiling with the LED strip at its wall side
          var g = 0.06;
          if (ax) { box(Math.min(x1, x2), Math.max(x1, x2), H - 0.004, H - 0.001, Math.min(z1, z1 + nz * g), Math.max(z1, z1 + nz * g), Mx.black); box(Math.min(x1, x2), Math.max(x1, x2), H - 0.006, H - 0.004, Math.min(z1 + nz * 0.004, z1 + nz * 0.022), Math.max(z1 + nz * 0.004, z1 + nz * 0.022), emi(WARM, 2.6)); }
          else { box(Math.min(x1, x1 + nx * g), Math.max(x1, x1 + nx * g), H - 0.004, H - 0.001, Math.min(z1, z2), Math.max(z1, z2), Mx.black); box(Math.min(x1 + nx * 0.004, x1 + nx * 0.022), Math.max(x1 + nx * 0.004, x1 + nx * 0.022), H - 0.006, H - 0.004, Math.min(z1, z2), Math.max(z1, z2), emi(WARM, 2.6)); }
          glowPlane(len, reach, tW, [mx + nx * 0.006, H - reach / 2, mz + nz * 0.006], 0, ang, 0.75);
          var c = Math.max(2, Math.round(len / 0.6));
          for (var i = 0; i < c; i++) { var t = (i + 0.5) / c; point(x1 + (x2 - x1) * t + nx * 0.12, H - 0.25, z1 + (z2 - z1) * t + nz * 0.12, I || 0.35, 1.8); }
        });
        return L;
      };
      // Black surface-mounted cylinder spot
      L.surf = function (x, z, I, opt) {
        opt = opt || {}; var y = opt.y || L.y, hh = opt.h || 0.13, r = opt.r || 0.04;
        cyl(x, z, r, y - hh, y - 0.001, Mx.black, 28);
        cyl(x, z, r * 0.7, y - hh - 0.003, y - hh, emi(NEUTRAL, 2.8), 24);
        var t = opt.aim || [x, 0, z];
        spotL(x, y - hh - 0.01, z, t[0], t[1], t[2], I || 1.4, opt.angle || 0.55, opt.dist || 6);
        return L;
      };
      // Wall sconce: 'bar' = slim black bar lighting up and down, 'tube' = tall frosted cylinder with brass ends
      L.sconce = function (x, y, z, nx, nz, type, I) {
        var d = type === 'tube' ? 0.09 : 0.035, cx = x + nx * d, cz = z + nz * d, ang = Math.atan2(nx, nz);
        if (type === 'tube') {
          wbox(x + nx * 0.03, y, z + nz * 0.03, 0.03, 0.05, 0.06, nx, nz, Mx.gold);
          cyl(cx, cz, 0.045, y - 0.17, y + 0.17, emi('#ffd9ad', 1.5), 32);
          cyl(cx, cz, 0.048, y + 0.17, y + 0.2, Mx.gold, 32); cyl(cx, cz, 0.048, y - 0.2, y - 0.17, Mx.gold, 32);
          glowPlane(0.6, 1.1, radTex(), [x + nx * 0.004, y, z + nz * 0.004], 0, ang, 0.6);
          point(cx + nx * 0.06, y, cz + nz * 0.06, I || 0.5, 2.2);
        } else {
          wbox(cx, y, cz, 0.032, 0.42, 0.04, nx, nz, Mx.black);
          wbox(cx, y + 0.212, cz, 0.024, 0.004, 0.03, nx, nz, emi(WARM, 2.6)); wbox(cx, y - 0.212, cz, 0.024, 0.004, 0.03, nx, nz, emi(WARM, 2.6));
          glowPlane(0.32, 0.6, radTex(), [x + nx * 0.004, y + 0.42, z + nz * 0.004], 0, ang, 0.7);
          glowPlane(0.32, 0.6, radTex(), [x + nx * 0.004, y - 0.42, z + nz * 0.004], 0, ang, 0.7);
          point(cx + nx * 0.05, y + 0.3, cz + nz * 0.05, (I || 0.4), 1.3); point(cx + nx * 0.05, y - 0.3, cz + nz * 0.05, (I || 0.4), 1.3);
        }
        return L;
      };
      // Soft halo on the wall behind a mirror (backlit mirror); w,h = mirror size
      L.halo = function (cx, cy, cz, nx, nz, w, h, I, round) {
        var ang = Math.atan2(nx, nz);
        var tex = gradTex(256, 256, function (g, W2, H2) { g.shadowColor = 'rgba(255,255,255,1)'; g.shadowBlur = 40; g.fillStyle = 'rgba(255,255,255,1)'; for (var i = 0; i < 3; i++) { g.beginPath(); if (round) g.ellipse(W2 / 2, H2 / 2, W2 * 0.3, H2 * 0.3, 0, 0, 6.2832); else g.rect(W2 * 0.2, H2 * 0.2, W2 * 0.6, H2 * 0.6); g.fill(); } });
        glowPlane(w / 0.6, h / 0.6, tex, [cx + nx * 0.003, cy, cz + nz * 0.003], 0, ang, 0.95);
        point(cx + nx * 0.25, cy, cz + nz * 0.25, I || 0.35, 1.6);
        return L;
      };
      // Vertical LED strip (in a slat panel or at a niche edge) with a narrow glow
      L.vstrip = function (x, z, y1, y2, nx, nz, I) {
        var ang = Math.atan2(nx, nz);
        wbox(x + nx * 0.004, (y1 + y2) / 2, z + nz * 0.004, 0.012, y2 - y1, 0.008, nx, nz, emi(WARM, 2.8));
        var tex = gradTex(64, 8, function (g, w, h) { var gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
        glowPlane(0.34, y2 - y1, tex, [x + nx * 0.009, (y1 + y2) / 2, z + nz * 0.009], 0, ang, 0.55);
        for (var y = y1 + 0.35; y < y2; y += 0.7) point(x + nx * 0.1, y, z + nz * 0.1, I || 0.18, 1.0);
        return L;
      };
      // Large square flush ceiling lamp with a black rounded rim and a halo on the ceiling around it
      L.square = function (x, z, s, I) {
        var y = L.y, r = 0.06, sh = new THREE.Shape(), a = s / 2;
        sh.moveTo(-a + r, -a); sh.lineTo(a - r, -a); sh.quadraticCurveTo(a, -a, a, -a + r); sh.lineTo(a, a - r); sh.quadraticCurveTo(a, a, a - r, a); sh.lineTo(-a + r, a); sh.quadraticCurveTo(-a, a, -a, a - r); sh.lineTo(-a, -a + r); sh.quadraticCurveTo(-a, -a, -a + r, -a);
        var rim = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.06, bevelEnabled: false, curveSegments: 6 }), Mx.black);
        rim.rotation.x = Math.PI / 2; rim.position.set(x, y - 0.001, z); add(rim);
        var inner = new THREE.Mesh(new THREE.ShapeGeometry(sh, 6), emi('#fff3e0', 1.5)); inner.scale.set((s - 0.035) / s, (s - 0.035) / s, 1);
        inner.rotation.x = Math.PI / 2; inner.position.set(x, y - 0.0625, z); add(inner);
        glowPlane(s * 2.3, s * 2.3, radTex(), [x, y - 0.0015, z], Math.PI / 2, 0, 0.85);
        point(x, y - 0.35, z, I || 1.4, 5.5, NEUTRAL);
        return L;
      };
      // Clear glass bell pendant with a brass cap and a warm filament bulb
      L.glassPendant = function (x, z, bottom, I, sc) {
        sc = sc || 1; var y = L.y, prof = [[0.004, 0], [0.06, 0.004], [0.1, 0.03], [0.118, 0.08], [0.112, 0.15], [0.085, 0.21], [0.05, 0.25], [0.03, 0.27]];
        var pts = prof.map(function (p) { return new THREE.Vector2(p[0] * sc, p[1] * sc); });
        var gm = std({ color: '#f6efe2', roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.3, emissive: '#ffcf96', emissiveIntensity: 0, side: THREE.DoubleSide, depthWrite: false });
        emissives.push([gm, 0.22, curG]);
        var bell = new THREE.Mesh(new THREE.LatheGeometry(pts, 40), gm); bell.position.set(x, bottom, z); bell.renderOrder = 3; add(bell);
        var top = bottom + 0.27 * sc;
        cyl(x, z, 0.035 * sc, top - 0.01, top + 0.06, Mx.gold, 24); cyl(x, z, 0.002, top + 0.06, y, Mx.cord, 6);
        cyl(x, z, 0.05, y - 0.02, y - 0.001, Mx.gold, 24);
        var bulb = new THREE.Mesh(new THREE.SphereGeometry(0.02 * sc, 16, 12), emi('#ffb060', 2.4)); bulb.scale.set(1, 1.5, 1); bulb.position.set(x, bottom + 0.13 * sc, z); add(bulb);
        point(x, bottom + 0.05, z, I || 0.9, 3.5, WARM);
        return L;
      };
      // Decorative semi-flush ceiling lamp: brass canopy and ring, opal glass dome, soft halo on the ceiling
      L.deco = function (x, z, r, I) {
        r = r || 0.2; var y = L.y, yb = y - 0.08;
        cyl(x, z, r * 0.42, y - 0.018, y - 0.001, Mx.gold, 40); cyl(x, z, 0.012, yb, y - 0.018, Mx.gold, 12);
        var dm = new THREE.Mesh(new THREE.SphereGeometry(r, 48, 16, 0, Math.PI * 2, 0, Math.PI / 2), emi('#ffe4c2', 1.25));
        dm.material.side = THREE.DoubleSide; dm.rotation.x = Math.PI; dm.scale.set(1, 0.5, 1); dm.position.set(x, yb, z); add(dm);
        var rg = new THREE.Mesh(new THREE.TorusGeometry(r, 0.009, 10, 64), Mx.gold); rg.rotation.x = Math.PI / 2; rg.position.set(x, yb, z); add(rg);
        cyl(x, z, r * 0.98, yb - 0.004, yb, Mx.gold, 48);
        glowPlane(r * 6, r * 6, radTex(), [x, y - 0.0015, z], Math.PI / 2, 0, 0.7);
        point(x, yb - r * 0.6, z, I || 1.1, 5.5, WARM);
        return L;
      };
      // Hidden curtain cornice (gypsum pelmet) along a wall at z = zw (room on the -z side): LED on top lights the ceiling, LED inside washes the curtains
      L.pelmet = function (x1, x2, pz, zw, I) {
        var pw = x2 - x1, pm = (x1 + x2) / 2; I = I || 0.35;
        box(x1, x2, H - 0.15, H - 0.045, pz - 0.02, pz, Mx.white); box(x1, x2, H - 0.15, H - 0.13, pz, pz + 0.05, Mx.white);
        box(x1 + 0.02, x2 - 0.02, H - 0.052, H - 0.044, pz + 0.005, pz + 0.02, emi('#ffd9ad', 2.6));
        glowPlane(pw, 0.9, edgeTex(0.9), [pm, H - 0.003, pz - 0.45], Math.PI / 2, 0, 0.6);
        box(x1 + 0.02, x2 - 0.02, H - 0.012, H - 0.004, pz + 0.08, pz + 0.095, emi('#ffd9ad', 2.4));
        glowPlane(pw, 1.5, edgeTex(1), [pm, H - 0.88, zw - 0.11], 0, Math.PI, 0.55);
        var n = Math.max(2, Math.round(pw / 1.1));
        for (var i = 0; i < n; i++) { var x = x1 + (i + 0.5) * pw / n; point(x, H - 0.12, pz - 0.2, I, 2.2); point(x, H - 0.35, zw - 0.16, I * 0.85, 1.6); }
        return L;
      };
      // every helper puts its lights into a named group, so the „Ключове“ panel can switch them separately
      var GN = { spot: 'Спотове', spots: 'Спотове', cove: 'Скрита LED по тавана', cornice: 'LED корниз', line: 'LED профили', track: 'Релси със спотове', plafond: 'Плафон', pendant: 'Висящи лампи', panel: 'Светещ таван', stars: 'Звездно небе', wash: 'LED по стената', surf: 'Спотове', sconce: 'Аплици', halo: 'Ореол на огледалото', vstrip: 'Вертикални LED ленти', square: 'Квадратна лампа', glassPendant: 'Висящи лампи', deco: 'Лампи на тавана', pelmet: 'LED в корниза за пердетата' };
      Object.keys(GN).forEach(function (k) { var f = L[k]; L[k] = function () { var prev = curG; curG = forcedG || GN[k]; try { return f.apply(null, arguments); } finally { curG = prev; } }; });
      L.grp = function (n) { forcedG = n || null; curG = n || 'Таван'; return L; };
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
      curG = 'Таван'; forcedG = null; o.variants[i - 1].build(Builder(fix, lit)); curG = 'Таван'; forcedG = null;
      built[i] = { fix: fix, lit: lit, em: emissives.slice(e0), gl: glows.slice(g0) };
      return built[i];
    }
    function apply() {
      var lv = o.level ? o.level() : 1;
      Object.keys(built).forEach(function (k) {
        var b = built[k], on = +k === cur;
        b.lit.children.forEach(function (l) { if (l.isLight) l.intensity = on && !off[l.userData.g] ? l.userData.I * lv * (o.gain || 1) : 0; });
        b.em.forEach(function (e) { e[0].emissiveIntensity = on && !off[e[2]] ? e[1] * Math.min(1, lv * 1.2) : 0; });
        b.gl.forEach(function (g) { g[0].opacity = on && !off[g[2]] ? g[1] * lv : 0; });
        if (TEMPS && on) {
          var c = TEMPS.filter(function (t) { return t[0] === kel; })[0][2];
          b.lit.children.forEach(function (l) { if (l.isLight) l.color.set(c); });
          b.em.forEach(function (e) { e[0].emissive.set(c); });
          b.gl.forEach(function (g) { g[0].color.set(c); });
        }
      });
      if (tgrp) tgrp.style.display = cur ? '' : 'none';
      (o.old.lights || []).forEach(function (l) { if (l) l.visible = !off[OLDG]; });
      extras.forEach(function (x) { x.objs.forEach(function (ob) { ob.visible = !off[x.n]; }); });
    }
    function set(i, fromUser) {
      i = Math.max(0, Math.min(o.variants.length, i | 0)); if (o.no0 && i === 0) i = defI || 1;
      Object.keys(built).forEach(function (k) { if (+k !== i) { scene.remove(built[k].lit); if (built[k].fix.parent) built[k].fix.parent.remove(built[k].fix); } });
      cur = i;
      if (i > 0) {
        var b = build(i); scene.add(b.lit); scene.add(b.fix); if (o.addCeil && !b.reg) { o.addCeil(b.fix); b.reg = 1; } else if (o.reAdd) o.reAdd(b.fix);
        detachOld(true);
      } else detachOld(false);
      // objects of the room that this variant replaces (e.g. other pendants): taken out while it is on
      hidden.forEach(function (p) { p[1].add(p[0]); }); hidden = [];
      if (i > 0) { var hd = o.variants[i - 1].hide; if (typeof hd === 'function') hd = hd(); (hd || []).forEach(function (x) { if (x && x.parent) { hidden.push([x, x.parent]); x.parent.remove(x); } }); }
      if (fromUser && o.toEvening) o.toEvening();
      apply();
      btns.forEach(function (bt) { var on = +bt.getAttribute('data-ti') === i; bt.setAttribute('aria-pressed', on ? 'true' : 'false'); bt.classList.toggle('on', on); });
      cap.textContent = 'Таван ' + lab(i) + (o.fav != null && String(lab(i)) === String(o.fav) ? ' ★ любим' : '') + ' · ' + (i ? o.variants[i - 1].name : (o.currentName || 'досегашното осветление')) + (TEMPS && i ? ' · ' + kel + ' K' : '');
      placeCap();
      try { var q = new URLSearchParams(location.search); if (i === defI) q.delete('tavan'); else q.set('tavan', lab(i)); var s = q.toString(); history.replaceState(null, '', (s ? '?' + s : location.pathname) + location.hash); } catch (e) { }
      if (o.onChange) o.onChange(i);
      if (swPanel && !swPanel.hidden) fillSw();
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
    for (var i = o.no0 ? 1 : 0; i <= o.variants.length; i++) {
      var b = document.createElement('button'); b.type = 'button'; b.setAttribute('data-tavan', lab(i)); b.setAttribute('data-ti', i); b.textContent = lab(i) + (o.fav != null && String(lab(i)) === String(o.fav) ? ' ★' : '');
      b.title = (i ? o.variants[i - 1].name : (o.currentName || 'Досегашното осветление')) + (o.fav != null && String(lab(i)) === String(o.fav) ? ' (любим)' : '');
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
    // ---------- „Ключове“: which lights are on (groups of the chosen variant + the room's own LED) ----------
    var OLDG = 'Досегашното на тавана';
    var ledMats = o.ledMats || [];
    function litOf(list) {
      var r = [];
      (list || []).forEach(function (x) { if (x && x.traverse) x.traverse(function (c) { if (c.isLight || (c.material && (c.material.blending === THREE.AdditiveBlending || ledMats.indexOf(c.material) >= 0))) r.push(c); }); });
      return r;
    }
    var extras = (o.extra || []).map(function (x) { return { n: x.n, objs: litOf(x.objs) }; }).filter(function (x) { return x.objs.length; });
    var swPanel = null, swBtn = document.createElement('button'); swBtn.type = 'button'; swBtn.textContent = 'Ключове'; swBtn.title = 'Избери кои светлини светят'; swBtn.setAttribute('aria-pressed', 'false'); swBtn.setAttribute('data-switches', '');
    function groupsNow() {
      var g = [];
      function addG(n) { if (n && g.indexOf(n) < 0) g.push(n); }
      if (cur > 0 && built[cur]) { built[cur].lit.children.forEach(function (l) { if (l.isLight) addG(l.userData.g); }); built[cur].em.forEach(function (e) { addG(e[2]); }); built[cur].gl.forEach(function (e) { addG(e[2]); }); }
      else if ((o.old.lights || []).length) addG(OLDG);
      return g.concat(extras.map(function (x) { return x.n; }));
    }
    function fillSw() {
      var gs = groupsNow();
      swPanel.innerHTML = '<div style="font-weight:600;margin-bottom:6px">Кои светлини светят</div>';
      gs.forEach(function (n) {
        var row = document.createElement('label'); row.style.cssText = 'display:flex;gap:8px;align-items:center;padding:4px 0;cursor:pointer';
        var cb = document.createElement('input'); cb.type = 'checkbox'; cb.checked = !off[n]; cb.style.cssText = 'width:18px;height:18px;accent-color:#8e6b3a';
        cb.addEventListener('change', function () { off[n] = !cb.checked; if (o.toEvening) o.toEvening(); apply(); });
        row.appendChild(cb); row.appendChild(document.createTextNode(n)); swPanel.appendChild(row);
      });
      var bb = document.createElement('div'); bb.style.cssText = 'display:flex;gap:6px;margin-top:8px';
      [['Всички', false], ['Изгаси всички', true]].forEach(function (a) { var b = document.createElement('button'); b.type = 'button'; b.textContent = a[0]; b.style.cssText = 'flex:1;min-height:32px;border-radius:8px;border:1px solid ' + (flat ? '#d8d5cd' : 'var(--line)') + ';background:transparent;font:inherit;cursor:pointer;color:inherit'; b.addEventListener('click', function () { gs.forEach(function (n) { off[n] = a[1]; }); if (o.toEvening) o.toEvening(); apply(); fillSw(); }); bb.appendChild(b); });
      swPanel.appendChild(bb);
    }
    swPanel = document.createElement('div'); swPanel.hidden = true; swPanel.id = 'tavanSwitches';
    swPanel.style.cssText = 'position:fixed;right:20px;bottom:calc(90px + env(safe-area-inset-bottom,0px));z-index:8;font:14px/1.4 inherit;font-family:inherit;color:' + (flat ? '#22211e' : 'var(--ink)') + ';background:' + (flat ? 'rgba(243,242,238,.96)' : 'var(--panel)') + ';border:1px solid ' + (flat ? '#d8d5cd' : 'var(--line)') + ';border-radius:12px;padding:12px 14px;min-width:230px;max-width:calc(100% - 40px);max-height:60vh;overflow:auto;backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);box-shadow:0 8px 30px rgba(0,0,0,.18)';
    document.body.appendChild(swPanel);
    swBtn.addEventListener('click', function () { swPanel.hidden = !swPanel.hidden; swBtn.setAttribute('aria-pressed', swPanel.hidden ? 'false' : 'true'); swBtn.classList.toggle('on', !swPanel.hidden); if (!swPanel.hidden) fillSw(); });
    if (bar) { if (flat) bar.appendChild(swBtn); else { var sg = document.createElement('div'); sg.className = 'group'; sg.appendChild(swBtn); (tgrp || grp).parentNode === bar ? bar.insertBefore(sg, (tgrp || grp).nextSibling) : bar.appendChild(sg); } }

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

    var defI = o.def != null ? Math.max(0, idxOf(o.def)) : (o.no0 ? 1 : 0);
    var qs = new URLSearchParams(location.search), q0 = qs.get('tavan'), qk = parseInt(qs.get('k'), 10);
    if (TEMPS && TEMPS.some(function (t) { return t[0] === qk; })) kel = qk;
    if (TEMPS) setK(kel, false);
    set(q0 == null ? defI : (q0 === '0' ? 0 : (idxOf(q0) > 0 ? idxOf(q0) : defI)), false);
    var api = { set: function (n, u) { set(n === 0 ? 0 : idxOf(n), u); }, setIdx: set, kelvin: function (k) { setK(k, false); }, mood: apply, get: function () { return lab(cur); }, count: o.variants.length };
    window.__tavan = api;
    return api;
  };
})();
