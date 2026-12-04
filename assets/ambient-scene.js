/* Shared decorative Three.js trajectories. Local assets; no data or network requests. */
(function () {
  "use strict";
  var THREE = window.THREE;
  if (!THREE) return;
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  var fine = window.matchMedia("(pointer: fine)");
  var instances = [];

  document.querySelectorAll("canvas[data-ambient-scene]").forEach(function (canvas) {
    var surface = canvas.parentElement;
    var isHero = canvas.dataset.ambientScene === "hero";
    var context;
    try {
      context = canvas.getContext("webgl2", { alpha: true, antialias: true, powerPreference: "low-power" });
    } catch (_) {}
    if (!context) { canvas.dataset.sceneState = "unavailable"; return; }

    var renderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas: canvas, context: context, alpha: true, antialias: true });
    } catch (_) { canvas.dataset.sceneState = "unavailable"; return; }
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    var scene = new THREE.Scene();
    var camera = new THREE.PerspectiveCamera(34, 1, 0.1, 40);
    camera.position.z = 8.4;
    var trajectories = new THREE.Group();
    scene.add(trajectories);
    var geometries = [];
    var materials = [];
    var tracks = [];
    var width = 1, height = 1, dpr = 1;
    var raf = 0, lastFrame = 0, time = 0;
    var intersecting = true, lost = false, disposed = false;
    var px = 0, py = 0, aimX = 0, aimY = 0;
    var muted, accent;
    var dark = false;
    var heroSpecs = [
      { rx: 2.65, ry: 1.46, rz: 0.24, rot: [0.40, -0.22, -0.20], beads: 2, size: 14.0, speed: 0.052, seed: 0.14 },
      { rx: 2.40, ry: 1.38, rz: 0.22, rot: [-0.36, 0.26, 0.24], beads: 2, size: 11.0, speed: -0.041, seed: 0.62 },
      { rx: 2.86, ry: 1.14, rz: 0.16, rot: [0.16, 0.12, -0.06], beads: 1, size: 10.5, speed: 0.032, seed: 0.86 }
    ];
    var pointVertex = "uniform float uSize; void main(){gl_PointSize=uSize;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}";
    var pointFragment = "uniform vec3 uColor;uniform float uOpacity;void main(){float a=1.0-smoothstep(0.27,0.5,length(gl_PointCoord-vec2(0.5)));gl_FragColor=vec4(uColor,a*uOpacity);\n#include <colorspace_fragment>\n}";

    var heroLineVertex = "attribute float aProgress;uniform float uCamZ;varying float vProgress;varying float vDepth;void main(){vProgress=aProgress;vec4 mvPosition=modelViewMatrix*vec4(position,1.0);vDepth=clamp((mvPosition.z+uCamZ+1.8)/3.6,0.0,1.0);gl_Position=projectionMatrix*mvPosition;}";
    var heroLineFragment = "uniform vec3 uBaseColor;uniform vec3 uPulseColor;uniform float uBaseOpacity;uniform float uPulseOpacity;uniform float uPhase;uniform float uPulses;uniform float uDir;varying float vProgress;varying float vDepth;void main(){float depthFade=mix(0.28,1.0,vDepth);float pulse=0.0;float d1=fract((uPhase-vProgress)*uDir);pulse=max(pulse,exp(-d1*8.5)*smoothstep(0.42,0.0,d1));if(uPulses>1.5){float d2=fract((uPhase+0.5-vProgress)*uDir);pulse=max(pulse,exp(-d2*8.5)*smoothstep(0.42,0.0,d2)*0.72);}vec3 col=mix(uBaseColor,uPulseColor,pulse*0.85);float alpha=(uBaseOpacity*depthFade)+(pulse*uPulseOpacity*mix(0.55,1.0,vDepth));gl_FragColor=vec4(col,clamp(alpha,0.0,0.96));\n#include <colorspace_fragment>\n}";

    var heroBeadVertex = "uniform float uSize;uniform float uCamZ;varying float vDepth;void main(){vec4 mvPosition=modelViewMatrix*vec4(position,1.0);vDepth=clamp((mvPosition.z+uCamZ+1.8)/3.6,0.0,1.0);gl_PointSize=uSize*mix(0.75,1.2,vDepth);gl_Position=projectionMatrix*mvPosition;}";
    var heroBeadFragment = "uniform vec3 uColor;uniform float uOpacity;varying float vDepth;void main(){float d=length(gl_PointCoord-vec2(0.5));if(d>0.5)discard;float r=d*2.0;float glow=exp(-r*r*9.0)*0.55+exp(-r*r*38.0)*0.85;gl_FragColor=vec4(uColor,clamp(glow*uOpacity*mix(0.55,1.0,vDepth),0.0,1.0));\n#include <colorspace_fragment>\n}";

    function geometry(points) {
      var result = new THREE.BufferGeometry();
      result.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
      geometries.push(result);
      return result;
    }
    function pointMaterial(size, opacity) {
      var material = new THREE.ShaderMaterial({
        uniforms: { uSize: { value: size }, uColor: { value: new THREE.Color() }, uOpacity: { value: opacity } },
        vertexShader: pointVertex, fragmentShader: pointFragment,
        transparent: true, depthWrite: false, depthTest: false
      });
      material.userData.pointSize = size;
      materials.push(material);
      return material;
    }
    function heroBeadMaterial(size, opacity) {
      var material = new THREE.ShaderMaterial({
        uniforms: { uSize: { value: size }, uCamZ: { value: 6.2 }, uColor: { value: new THREE.Color() }, uOpacity: { value: opacity } },
        vertexShader: heroBeadVertex, fragmentShader: heroBeadFragment,
        transparent: true, depthWrite: false, depthTest: false
      });
      material.userData.pointSize = size;
      materials.push(material);
      return material;
    }
    function heroLineMaterial(pulses, dir) {
      var material = new THREE.ShaderMaterial({
        uniforms: {
          uCamZ: { value: 6.2 },
          uBaseColor: { value: new THREE.Color() },
          uPulseColor: { value: new THREE.Color() },
          uBaseOpacity: { value: 0.2 },
          uPulseOpacity: { value: 0.5 },
          uPhase: { value: 0.0 },
          uPulses: { value: pulses },
          uDir: { value: dir }
        },
        vertexShader: heroLineVertex, fragmentShader: heroLineFragment,
        transparent: true, depthWrite: false
      });
      materials.push(material);
      return material;
    }
    function pointOnTrack(angle, index, out, offset) {
      if (isHero) {
        var s = heroSpecs[index];
        out[offset] = Math.cos(angle) * s.rx;
        out[offset + 1] = Math.sin(angle) * s.ry;
        out[offset + 2] = Math.sin(angle * 2 + index) * s.rz;
      } else {
        var scale = 1 - index * 0.16;
        out[offset] = Math.cos(angle) * 2.35 * scale;
        out[offset + 1] = Math.sin(angle) * 1.52 * scale;
        out[offset + 2] = Math.sin(angle * 2 + index) * 0.22;
      }
    }
    for (var i = 0; i < 3; i++) {
      var segs = isHero ? 256 : 192;
      var points = new Float32Array((segs + 1) * 3);
      var progressAttr = isHero ? new Float32Array(segs + 1) : null;
      for (var j = 0; j <= segs; j++) {
        var frac = j / segs;
        pointOnTrack(frac * Math.PI * 2, i, points, j * 3);
        if (progressAttr) progressAttr[j] = frac;
      }
      var lineGeo = geometry(points);
      if (progressAttr) lineGeo.setAttribute("aProgress", new THREE.Float32BufferAttribute(progressAttr, 1));
      var spec = isHero ? heroSpecs[i] : null;
      var lineMaterial = isHero
        ? heroLineMaterial(spec.beads, spec.speed < 0 ? -1.0 : 1.0)
        : new THREE.LineBasicMaterial({ transparent: true, depthWrite: false, opacity: 0.2 });
      if (!isHero) materials.push(lineMaterial);
      var group = new THREE.Group();
      if (isHero) group.rotation.set(spec.rot[0], spec.rot[1], spec.rot[2]);
      else group.rotation.set(0.18 + i * 0.38, -0.14 + i * 0.23, -0.26 + i * 0.55);
      group.add(new THREE.Line(lineGeo, lineMaterial));
      var beadsCount = isHero ? spec.beads : 3;
      var beads = geometry(new Float32Array(beadsCount * 3));
      var beadMaterial = isHero
        ? heroBeadMaterial(spec.size, i === 0 ? 0.94 : 0.78)
        : pointMaterial(i === 0 ? 4.6 : 3.4, 0.72);
      group.add(new THREE.Points(beads, beadMaterial));
      trajectories.add(group);
      tracks.push({
        group: group, line: lineMaterial, dots: beads, material: beadMaterial, index: i,
        beadsCount: beadsCount, speed: isHero ? spec.speed : (0.055 + i * 0.009) / (Math.PI * 2),
        seed: isHero ? spec.seed : i / (Math.PI * 2)
      });
    }
    var compassRing = null;
    if (isHero) {
      var compassPts = [];
      for (var c = 0; c < 72; c++) {
        var ca = (c / 72) * Math.PI * 2;
        compassPts.push(Math.cos(ca) * 2.15, Math.sin(ca) * 1.24, Math.sin(ca * 2) * 0.08);
      }
      var compassGroup = new THREE.Group();
      compassGroup.rotation.set(0.08, -0.08, 0.03);
      var compassMat = pointMaterial(2.2, 0.24);
      compassGroup.add(new THREE.Points(geometry(compassPts), compassMat));
      trajectories.add(compassGroup);
      compassRing = { group: compassGroup, material: compassMat };
    }
    // Perimeter stardust / fixed constellation gives subtle spatial depth.
    var constellation = [];
    var constellationCount = isHero ? 26 : 18;
    for (var k = 0; k < constellationCount; k++) {
      var a = k * 2.39996323;
      var radius = (isHero ? 2.05 : 1.7) + (k % 5) * (isHero ? 0.22 : 0.19);
      constellation.push(Math.cos(a) * radius * (isHero ? 1.05 : 1), Math.sin(a) * radius * (isHero ? 0.62 : 0.73), (k % 3 - 1) * (isHero ? 0.32 : 0.3));
    }
    var dustMaterial = pointMaterial(isHero ? 2.6 : 1.8, isHero ? 0.34 : 0.25);
    trajectories.add(new THREE.Points(geometry(constellation), dustMaterial));

    function setTheme() {
      dark = document.documentElement.dataset.theme === "dark";
      muted = dark ? 0x9fa3ae : 0x666b77;
      accent = dark ? 0xff6b6b : 0xc83b3b;
      if (isHero) {
        var heroLight = [
          { base: 0xc83b3b, pulse: 0xe51717, baseOp: 0.22, pulseOp: 0.62, bead: 0xe51717 },
          { base: 0x5c6473, pulse: 0x3b4352, baseOp: 0.16, pulseOp: 0.42, bead: 0x454e5f },
          { base: 0x6e7685, pulse: 0xc83b3b, baseOp: 0.13, pulseOp: 0.36, bead: 0xc83b3b }
        ];
        var heroDark = [
          { base: 0xff5e5e, pulse: 0xff7b7b, baseOp: 0.26, pulseOp: 0.78, bead: 0xff6b6b },
          { base: 0x98a2b3, pulse: 0xd8dee9, baseOp: 0.18, pulseOp: 0.50, bead: 0xcfd6e3 },
          { base: 0x8b95a7, pulse: 0xff6b6b, baseOp: 0.14, pulseOp: 0.42, bead: 0xff6b6b }
        ];
        var pal = dark ? heroDark : heroLight;
        tracks.forEach(function (track, index) {
          var p = pal[index];
          track.line.uniforms.uBaseColor.value.set(p.base);
          track.line.uniforms.uPulseColor.value.set(p.pulse);
          track.line.uniforms.uBaseOpacity.value = p.baseOp;
          track.line.uniforms.uPulseOpacity.value = p.pulseOp;
          track.material.uniforms.uColor.value.set(p.bead);
        });
        if (compassRing) {
          compassRing.material.uniforms.uColor.value.set(muted);
          compassRing.material.uniforms.uOpacity.value = dark ? 0.30 : 0.24;
        }
        dustMaterial.uniforms.uOpacity.value = dark ? 0.42 : 0.34;
      } else {
        tracks.forEach(function (track, index) {
          track.line.color.set(index === 0 ? accent : muted);
          track.line.opacity = dark ? (index === 0 ? 0.30 : 0.19) : (index === 0 ? 0.23 : 0.17);
          track.material.uniforms.uColor.value.set(index === 0 ? accent : muted);
        });
      }
      dustMaterial.uniforms.uColor.value.set(muted);
      render();
    }
    function updateGeometry() {
      var motion = reduce.matches ? 0 : time;
      tracks.forEach(function (track) {
        var array = track.dots.attributes.position.array;
        if (isHero) {
          var phase = (track.seed + motion * track.speed) % 1;
          if (phase < 0) phase += 1;
          track.line.uniforms.uPhase.value = phase;
          for (var dot = 0; dot < track.beadsCount; dot++) {
            var frac = (phase + dot * (1 / track.beadsCount)) % 1;
            pointOnTrack(frac * Math.PI * 2, track.index, array, dot * 3);
          }
        } else {
          for (var d = 0; d < track.beadsCount; d++) {
            pointOnTrack(motion * (0.055 + track.index * 0.009) + d * Math.PI * 2 / track.beadsCount + track.index, track.index, array, d * 3);
          }
        }
        track.dots.attributes.position.needsUpdate = true;
      });
      if (compassRing) compassRing.group.rotation.z = 0.03 + motion * 0.015;
      if (isHero) {
        trajectories.rotation.set(
          0.10 + Math.sin(motion * 0.04) * 0.04 + py * 0.05,
          -0.06 + Math.sin(motion * 0.03) * 0.04 + px * 0.06,
          Math.sin(motion * 0.025) * 0.025
        );
      } else {
        trajectories.rotation.set(0.28 + Math.sin(motion * 0.045) * 0.055 + py * 0.055,
          -0.15 + Math.sin(motion * 0.035) * 0.045 + px * 0.07, -0.12 + Math.sin(motion * 0.028) * 0.035);
      }
    }
    function render() {
      if (disposed || lost || !width || !height || document.hidden) return;
      updateGeometry();
      renderer.render(scene, camera);
      canvas.classList.add("is-ready");
    }
    function animate(now) {
      raf = 0;
      if (!canAnimate()) { sync(); return; }
      if (!lastFrame) lastFrame = now;
      var elapsed = now - lastFrame;
      if (elapsed >= 1000 / 30) {
        time += Math.min(elapsed / 1000, 0.1);
        lastFrame = now;
        px += (aimX - px) * 0.07;
        py += (aimY - py) * 0.07;
        render();
      }
      raf = requestAnimationFrame(animate);
    }
    function canAnimate() {
      return !disposed && !lost && !reduce.matches && !document.hidden && intersecting && width > 0 && height > 0;
    }
    function sync() {
      cancelAnimationFrame(raf); raf = 0; lastFrame = 0;
      canvas.dataset.sceneState = lost ? "unavailable" : reduce.matches ? "static" : canAnimate() ? "running" : "paused";
      if (canAnimate()) raf = requestAnimationFrame(animate);
      else if (reduce.matches && intersecting) render();
    }
    function resize() {
      var rect = canvas.getBoundingClientRect();
      width = Math.round(rect.width); height = Math.round(rect.height);
      if (!width || !height) { sync(); return; }
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      renderer.setPixelRatio(dpr);
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      if (isHero) {
        var anchor = surface.querySelector(".hero-visual");
        var anchorCx = anchor ? (anchor.offsetLeft + anchor.offsetWidth / 2) : width * 0.75;
        var anchorCy = anchor ? (anchor.offsetTop + anchor.offsetHeight / 2) : height * 0.5;
        var availHalfW = Math.max(80, Math.min(anchorCx, width - anchorCx) - 10);
        var availHalfH = Math.max(70, Math.min(anchorCy, height - anchorCy) - 10);
        var tanHalfFov = Math.tan((camera.fov * Math.PI) / 360);
        var zForH = (1.68 * (height / 2)) / (availHalfH * tanHalfFov);
        var zForW = (2.98 * (height / 2)) / (availHalfW * tanHalfFov);
        camera.position.z = Math.max(6.0, zForH, zForW);
        var visibleHalfH = camera.position.z * tanHalfFov;
        var unitsPerPx = visibleHalfH / (height / 2);
        trajectories.scale.set(1, 1, 1);
        trajectories.position.set(
          (anchorCx - width / 2) * unitsPerPx,
          -(anchorCy - height / 2) * unitsPerPx,
          0
        );
      } else {
        camera.position.z = camera.aspect < 1 ? 8.4 / camera.aspect : 8.4;
      }
      camera.updateProjectionMatrix();
      materials.forEach(function (material) {
        if (!material.uniforms) return;
        if (material.uniforms.uSize) material.uniforms.uSize.value = material.userData.pointSize * dpr;
        if (material.uniforms.uCamZ) material.uniforms.uCamZ.value = camera.position.z;
      });
      render(); sync();
    }
    function pointer(event) {
      if (!fine.matches || reduce.matches) return;
      var rect = surface.getBoundingClientRect();
      aimX = (event.clientX - rect.left) / rect.width - 0.5;
      aimY = (event.clientY - rect.top) / rect.height - 0.5;
    }
    function leave() { aimX = 0; aimY = 0; }
    function contextLost(event) {
      event.preventDefault(); lost = true;
      canvas.classList.remove("is-ready"); sync();
    }
    function contextRestored() { lost = false; resize(); setTheme(); }
    function preferenceChanged() { aimX = 0; aimY = 0; px = 0; py = 0; sync(); }
    var resizeObserver = "ResizeObserver" in window ? new ResizeObserver(resize) : null;
    var themeObserver = new MutationObserver(setTheme);
    var intersectionObserver = "IntersectionObserver" in window ? new IntersectionObserver(function (entries) {
      intersecting = entries[0].isIntersecting; sync();
    }, { rootMargin: "40px" }) : null;
    if (resizeObserver) resizeObserver.observe(canvas);
    else window.addEventListener("resize", resize);
    if (intersectionObserver) intersectionObserver.observe(canvas);
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    document.addEventListener("visibilitychange", sync);
    surface.addEventListener("pointermove", pointer, { passive: true });
    surface.addEventListener("pointerleave", leave);
    canvas.addEventListener("webglcontextlost", contextLost);
    canvas.addEventListener("webglcontextrestored", contextRestored);
    reduce.addEventListener("change", preferenceChanged);
    fine.addEventListener("change", preferenceChanged);
    function dispose() {
      if (disposed) return;
      disposed = true; cancelAnimationFrame(raf);
      if (resizeObserver) resizeObserver.disconnect();
      if (intersectionObserver) intersectionObserver.disconnect();
      themeObserver.disconnect();
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", sync);
      surface.removeEventListener("pointermove", pointer);
      surface.removeEventListener("pointerleave", leave);
      canvas.removeEventListener("webglcontextlost", contextLost);
      canvas.removeEventListener("webglcontextrestored", contextRestored);
      reduce.removeEventListener("change", preferenceChanged);
      fine.removeEventListener("change", preferenceChanged);
      geometries.forEach(function (item) { item.dispose(); });
      materials.forEach(function (item) { item.dispose(); });
      renderer.dispose();
    }
    instances.push({ dispose: dispose, resume: function () { resize(); sync(); } });
    setTheme(); resize();
  });
  // Persisted back/forward navigation retains the scene; real exits release GPU resources.
  window.addEventListener("pagehide", function (event) {
    if (!event.persisted) instances.forEach(function (instance) { instance.dispose(); });
  });
  window.addEventListener("pageshow", function (event) {
    if (event.persisted) instances.forEach(function (instance) { instance.resume(); });
  });
})();
