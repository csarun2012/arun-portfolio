const desktopPoints = 48000;
const idleFrameInterval = 1000 / 30;
const scrollResponse = 24;
// Every time coefficient in the shader is a multiple of 0.01, so this wraps seamlessly.
const phasePeriod = 200 * Math.PI;

// The two surface coordinates stay with each grain through both shapes.
// Work in CSS pixels so the shell keeps its proportions on tall mobile heroes.
const vertexSource = `
  attribute vec3 aSample;
  uniform vec2 uSize;
  uniform float uSeam;
  uniform vec4 uOrb; // Center, radius and perspective, in the canvas's CSS pixel space.
  uniform vec4 uControls;
  uniform vec4 uBand;
  uniform vec4 uMetrics[4];
  uniform float uFootprint;
  uniform float uProgress;
  uniform float uTime;
  uniform float uPixelRatio;
  uniform vec4 uHeadline;
  uniform vec4 uLead;
  uniform vec3 uPointer; // Canvas pixel position and eased interaction strength.
  uniform vec2 uRotation;
  varying float vOpacity;
  varying float vLight;

  float distanceFromText(vec2 position, vec4 bounds) {
    vec2 outside = max(bounds.xy - position, position - bounds.zw);
    return length(max(outside, 0.0)) + min(max(outside.x, outside.y), 0.0);
  }

  void main() {
    const float tau = 6.2831853;
    float u = aSample.x;
    float v = aSample.y;
    float grain = aSample.z;
    float t = uTime;
    float gather = smoothstep(0.12, 0.56, uProgress);
    // Release grains in small groups. Each follows the same route on reverse scroll.
    float releaseStart = 0.58 + 0.16 * grain;
    float dispersion = smoothstep(releaseStart, releaseStart + 0.22, uProgress);

    vec2 position = vec2(0.0);
    float illumination = 0.0;
    float breath = 0.012 * sin(t * 0.31) + 0.006 * sin(t * 0.47 + 0.8);
    float radius = uOrb.z * (1.0 + breath);

    // Evaluate only the shapes visible at this stage of the transition.
    if (gather < 1.0) {
      float sweep = 6.75 * u + 2.3 * v + 0.18 * sin(t * 0.6);
      float pleat = 7.8 * v - 4.8 * u + 0.36 * sin(5.0 * u + t * 0.48);
      float ripple = 11.0 * v + 7.0 * u + t * 0.4 + 0.35 * sin(u * tau + t * 0.19);
      float height = 0.54 + 0.255 * cos(sweep) + 0.72 * (v - 0.5)
        + 0.155 * sin(pleat) + 0.043 * sin(ripple);
      float width = -0.14 + 1.28 * u + 0.060 * sin(5.4 * v + 3.1 * u + t * 0.24);
      position = vec2(width * uSize.x, height * uSeam);
      float slope = 0.72 - 0.5865 * sin(sweep) + 1.209 * cos(pleat) + 0.473 * cos(ripple);
      illumination = 0.24 + 0.87 / (1.0 + 2.7 * abs(slope));
      position.y += (grain - 0.5) * (2.5 + 2.0 * sin(u * tau + t * 0.31));
    }

    if (gather > 0.0 && dispersion < 1.0) {
      float sinLat = 2.0 * v - 1.0;
      float cosLat = sqrt(max(0.0, 1.0 - sinLat * sinLat));
      float lat = asin(sinLat);
      float lon = tau * u + 0.88 * sinLat * cosLat;
      float bend = 2.6 * lat + 0.25 * t;
      float ridgePhase = 3.0 * lon + 2.4 * lat + 1.55 * sin(bend);
      float lobePhase = 5.0 * lat - 2.0 * lon + 0.32 * sin(t * 0.45);
      float ridge = sin(ridgePhase);
      float skin = 1.0 + 0.075 * ridge + 0.04 * cos(lobePhase) + 0.012 * (grain - 0.5);
      float yaw = lon + 0.48 + 0.88 * gather + t * 0.09 + 0.08 * sin(t * 0.6);
      float sinYaw = sin(yaw);
      float cosYaw = cos(yaw);
      vec3 radial = vec3(cosLat * cosYaw, sinLat, cosLat * sinYaw);
      vec3 east = vec3(-sinYaw, 0.0, cosYaw);
      vec3 north = vec3(-sinLat * cosYaw, cosLat, -sinLat * sinYaw);
      float dy = 0.075 * cos(ridgePhase) * (2.4 + 4.03 * cos(bend)) - 0.20 * sin(lobePhase);
      float dx = (0.225 * cos(ridgePhase) + 0.08 * sin(lobePhase)) / max(0.18, cosLat);
      vec3 normal = normalize(radial - (east * dx + north * dy) / skin);
      vec3 shell = skin * radial;
      mat2 tilt = mat2(0.94, 0.342, -0.342, 0.94);
      normal.yz = tilt * normal.yz;
      shell.yz = tilt * shell.yz;
      float roll = -0.245 + 0.032 * sin(t * 0.19) + 0.015 * sin(t * 0.37);
      mat2 rollRotation = mat2(cos(roll), sin(roll), -sin(roll), cos(roll));
      shell.xy = rollRotation * shell.xy;
      normal.xy = rollRotation * normal.xy;
      // Rotate in 3D before projection, including the surface normal for coherent light.
      float yawCos = cos(uRotation.x);
      float yawSin = sin(uRotation.x);
      float pitchCos = cos(uRotation.y);
      float pitchSin = sin(uRotation.y);
      mat2 yawRotation = mat2(yawCos, yawSin, -yawSin, yawCos);
      mat2 pitchRotation = mat2(pitchCos, pitchSin, -pitchSin, pitchCos);
      shell.xz = yawRotation * shell.xz;
      shell.yz = pitchRotation * shell.yz;
      normal.xz = yawRotation * normal.xz;
      normal.yz = pitchRotation * normal.yz;
      vec2 globe = uOrb.xy + shell.xy * radius / (1.0 - shell.z * uOrb.w);
      position = mix(position, globe, gather);
      position.y -= sin(gather * 3.14159) * radius * (0.35 + 0.45 * cos(tau * u));
      float rim = 1.0 - smoothstep(0.025, 0.49, abs(normal.z));
      float shellLight = (0.14 + 0.70 * rim + 0.30 * smoothstep(0.56, 1.0, ridge))
        * mix(0.44, 1.0, smoothstep(-0.65, 0.30, shell.z));
      illumination = mix(illumination, shellLight, gather);

    }

    if (dispersion > 0.0) {
      // Descend first, then fan out sideways inside the strip. Each grain keeps
      // its destination on reverse scroll and drifts there while the band is visible.
      float across = fract(u + v * 0.37);
      float layer = fract(v + grain * 0.23);
      float current = sin(tau * (across + 0.42 * layer) + t * 0.19);
      vec2 destination = uBand.xy + uBand.zw * vec2(
        0.02 + 0.96 * across, 0.14 + 0.72 * layer + 0.06 * current);
      destination.x += 4.0 * sin(tau * layer + t * 0.31);
      float remaining = 1.0 - dispersion;
      position = mix(position, destination,
        vec2(dispersion * dispersion, 1.0 - remaining * remaining));
      position.x += remaining * dispersion * radius * 0.55 * sin(tau * v);
      illumination = mix(illumination, 0.30 + 0.12 * current, dispersion);
    }

    // A compact falloff gently parts nearby grains and relaxes as the pointer leaves.
    vec2 away = position - uPointer.xy;
    float distanceToPointer = length(away);
    float reach = mix(128.0, min(95.0, radius * 0.85), gather);
    float influence = 1.0 - smoothstep(0.0, reach, distanceToPointer);
    position += away / sqrt(dot(away, away) + 100.0) * influence * influence
      * uPointer.z * mix(14.0, 5.0, gather) * (1.0 - dispersion);

    // Feather the light behind the actual copy bounds, including on mobile.
    float copyDistance = min(distanceFromText(position, uHeadline), distanceFromText(position, uLead));
    float readability = mix(0.23, 1.0, smoothstep(-3.0, 54.0, copyDistance));
    vec2 fromControls = max(uControls.xy - position, position - uControls.zw);
    float clearance = smoothstep(3.0, 25.0, max(fromControls.x, fromControls.y));
    float metricClearance = 1.0;
    for (int index = 0; index < 4; index++) {
      vec4 metric = uMetrics[index];
      vec2 outsideMetric = max(metric.xy - position, position - metric.zw);
      metricClearance *= mix(0.12, 1.0, smoothstep(-4.0, 16.0, max(outsideMetric.x, outsideMetric.y)));
    }
    vLight = clamp(illumination + grain * 0.13, 0.0, 1.0);
    vOpacity = (0.14 + illumination * 0.56) * (0.6 + grain * 0.66)
      * readability * mix(1.48, 1.0, gather) * mix(0.08, 1.0, clearance)
      * mix(1.0, 0.60 * metricClearance, dispersion);

    // Slim, slightly larger near-side grains give the folds depth without bloom.
    gl_PointSize = uPixelRatio * mix(1.08, 2.55, grain * grain)
      * (0.90 + vLight * 0.38) * mix(uFootprint, 1.0, gather);
    gl_Position = vec4(2.0 * position.x / uSize.x - 1.0,
      1.0 - 2.0 * position.y / uSize.y, 0.0, 1.0);
  }
`;

const fragmentSource = `
  precision mediump float;
  varying float vOpacity;
  varying float vLight;

  void main() {
    vec2 p = gl_PointCoord * 2.0 - 1.0;
    float coverage = 1.0 - smoothstep(0.04, 1.0, dot(p, p));
    vec3 color = mix(vec3(0.105, 0.35, 0.65), vec3(0.45, 0.75, 1.0), vLight);
    gl_FragColor = vec4(color, vOpacity * coverage);
  }
`;

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

function compileShader(gl, type, source) {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader;
  gl.deleteShader(shader);
  return null;
}

function createRenderer(gl) {
  const vertex = compileShader(gl, gl.VERTEX_SHADER, vertexSource);
  const fragment = compileShader(gl, gl.FRAGMENT_SHADER, fragmentSource);
  const program = vertex && fragment ? gl.createProgram() : null;
  if (program) {
    gl.attachShader(program, vertex);
    gl.attachShader(program, fragment);
    gl.linkProgram(program);
  }
  if (vertex) gl.deleteShader(vertex);
  if (fragment) gl.deleteShader(fragment);
  if (!program) return null;
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }

  const buffer = gl.createBuffer();
  if (!buffer) {
    gl.deleteProgram(program);
    return null;
  }
  // Each prefix is spread across the entire shape, so mobile can draw fewer points.
  let seed = 10329;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const samples = new Float32Array(desktopPoints * 3);
  for (let i = 0; i < samples.length; i++) samples[i] = random();

  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, samples, gl.STATIC_DRAW);
  const sample = gl.getAttribLocation(program, 'aSample');
  gl.enableVertexAttribArray(sample);
  gl.vertexAttribPointer(sample, 3, gl.FLOAT, false, 0, 0);
  gl.enable(gl.BLEND);
  gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.clearColor(0, 0, 0, 0);

  const location = name => gl.getUniformLocation(program, name);
  const size = location('uSize');
  const seam = location('uSeam');
  const progress = location('uProgress');
  const time = location('uTime');
  const ratio = location('uPixelRatio');
  const orb = location('uOrb');
  const controls = location('uControls');
  const band = location('uBand');
  const metrics = location('uMetrics[0]');
  const footprint = location('uFootprint');
  const headline = location('uHeadline');
  const lead = location('uLead');
  const pointer = location('uPointer');
  const rotation = location('uRotation');
  let lastLayout;

  function paint(layout, scrollProgress, phase, density, cursor, tilt) {
    if (layout !== lastLayout) {
      gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
      gl.uniform2f(size, layout.width, layout.height);
      gl.uniform1f(seam, layout.seam);
      gl.uniform1f(ratio, layout.pixelRatio);
      gl.uniform4fv(orb, layout.orb);
      gl.uniform4fv(controls, layout.controls);
      gl.uniform4fv(band, layout.band);
      gl.uniform4fv(metrics, layout.metrics);
      gl.uniform1f(footprint, layout.footprint);
      gl.uniform4fv(headline, layout.headline);
      gl.uniform4fv(lead, layout.lead);
      lastLayout = layout;
    }
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform1f(progress, scrollProgress);
    gl.uniform1f(time, phase);
    gl.uniform3f(pointer, cursor.x, cursor.y, cursor.strength);
    gl.uniform2f(rotation, tilt.x, tilt.y);
    gl.drawArrays(gl.POINTS, 0, Math.round(layout.count * density));
  }
  return { paint, dispose() { gl.deleteBuffer(buffer); gl.deleteProgram(program); } };
}

export function initHeroParticles(canvas, scene, staticHero) {
  const hero = scene.querySelector('.hero');
  const copy = hero.querySelector('.hero-copy');
  const titleLines = [...copy.querySelectorAll('.hero-line')];
  const lead = copy.querySelector('.hero-lead');
  const toggle = hero.querySelector('.hero-motion-toggle');
  const toggleIcon = toggle.querySelector('i');
  const toggleLabel = toggle.querySelector('span');
  const portrait = hero.querySelector('.hero-visual');
  const actions = hero.querySelector('.hero-actions');
  const protectedControls = [...hero.querySelectorAll('.hero-credentials a, .hero-actions > *')];
  const header = document.querySelector('.site-header');
  const workHeading = document.querySelector('.selected-work-heading');
  const band = scene.querySelector('.impact-strip');
  const metrics = [...band.querySelectorAll('article')];
  const events = new AbortController();
  const { signal } = events;
  const gl = canvas.getContext('webgl', {
    alpha: true, antialias: false, depth: false, stencil: false,
    powerPreference: 'low-power',
  });
  if (!gl) return;
  let draw = createRenderer(gl);
  if (!draw) return;

  const compactLayout = window.matchMedia('(max-width: 900px)');
  let layout;
  let visible = false;
  let frame = 0;
  let dirty = true;
  let previousFrameTime = null;
  let lastPaintTime = -Infinity;
  let ambientPhase = 0;
  let paused = false;
  let displayed = null;
  let filteredProgress = null;
  let viewportHeight = window.innerHeight;
  let density = 1;
  let densityGoal = 1;
  let slowSeconds = 0;
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
  const cursor = { x: 0, y: 0, strength: 0 };
  const tilt = { x: 0, y: 0 };
  let pointerX = 0;
  let pointerY = 0;
  let pointerInside = false;
  let pointerStrength = 1;

  function requestRender() {
    if (paused && !dirty) return;
    if (frame || !draw || !layout || !visible || document.hidden || staticHero.matches) return;
    frame = requestAnimationFrame(render);
  }

  function render(now) {
    frame = 0;
    if (!visible || !layout || !draw || document.hidden || staticHero.matches) return;
    const scroll = window.scrollY;
    const scrollProgress = scroll <= layout.peak
      ? 0.56 * clamp((scroll - layout.start) / (layout.peak - layout.start), 0, 1)
      : 0.56 + 0.44 * clamp((scroll - layout.peak) / (layout.end - layout.peak), 0, 1);
    const target = paused && displayed !== null ? displayed : scrollProgress;
    const elapsed = previousFrameTime === null ? 1 / 60 : Math.min((now - previousFrameTime) / 1000, 0.10);
    previousFrameTime = now;
    const pointerEnabled = finePointer.matches && pointerInside && !paused;
    const localX = pointerX - layout.left;
    const localY = pointerY + scroll - layout.top;
    const strengthGoal = pointerEnabled ? pointerStrength : 0;
    const rotationX = pointerEnabled ? clamp((localX / layout.width - 0.5) * 0.22, -0.11, 0.11) : 0;
    const rotationY = pointerEnabled ? clamp((localY / layout.seam - 0.5) * 0.16, -0.08, 0.08) : 0;
    const pointerMoving = !paused && (Math.abs(cursor.strength - strengthGoal) > 0.001 ||
      Math.abs(tilt.x - rotationX) > 0.0001 || Math.abs(tilt.y - rotationY) > 0.0001 ||
      (pointerEnabled && (Math.abs(cursor.x - localX) > 0.1 || Math.abs(cursor.y - localY) > 0.1)));
    if (!paused) {
      if (pointerEnabled) {
        const follow = 1 - Math.exp(-elapsed * 14);
        cursor.x += (localX - cursor.x) * follow;
        cursor.y += (localY - cursor.y) * follow;
      }
      const response = 1 - Math.exp(-elapsed * (pointerEnabled ? 10 : 5));
      cursor.strength += (strengthGoal - cursor.strength) * response;
      const rotationEase = 1 - Math.exp(-elapsed * 5);
      tilt.x += (rotationX - tilt.x) * rotationEase;
      tilt.y += (rotationY - tilt.y) * rotationEase;
    }
    const moving = displayed !== target || filteredProgress !== target;
    if (displayed === null) {
      displayed = filteredProgress = target;
    } else if (moving) {
      // Two stages of damping keep velocity continuous when a wheel tick changes the target.
      const step = scrollResponse * elapsed;
      const retention = Math.exp(-step);
      const firstError = filteredProgress - target;
      displayed = target + (displayed - target + firstError * step) * retention;
      filteredProgress = target + firstError * retention;
      if (Math.abs(displayed - target) < 0.0008 && Math.abs(filteredProgress - target) < 0.0008) {
        displayed = filteredProgress = target;
      }
    }
    const drifting = !paused;
    // Require sustained pressure before trimming points. Fade density changes in gradually.
    slowSeconds = clamp(slowSeconds + (elapsed > 0.026 ? elapsed : -elapsed * 2), 0, 1);
    if (slowSeconds >= 0.8) {
      densityGoal = Math.max(0.50, densityGoal * 0.84);
      slowSeconds = 0;
    }
    density += (densityGoal - density) * (1 - Math.exp(-elapsed * 1.8));
    if (drifting) ambientPhase = (ambientPhase + elapsed * 0.72) % phasePeriod;
    // Scroll tracks the display refresh rate. Only ambient motion is capped at 30 fps.
    if (dirty || moving || pointerMoving || (drifting && now - lastPaintTime >= idleFrameInterval - 1)) {
      draw.paint(layout, displayed, ambientPhase, density, cursor, tilt);
      lastPaintTime = now;
    }
    if (dirty) {
      scene.classList.add('has-particles');
      toggle.hidden = false;
      dirty = false;
    }
    if (drifting || pointerMoving || displayed !== target || filteredProgress !== target) requestRender();
    else previousFrameTime = null;
  }

  function measure() {
    const box = scene.getBoundingClientRect();
    if (!box.width || !box.height) return;
    const compact = compactLayout.matches;
    if (layout && layout.width === box.width && layout.height === box.height &&
        layout.deviceRatio === window.devicePixelRatio && compact && viewportHeight !== window.innerHeight &&
        layout.seam === hero.offsetHeight) return;
    if (!compact || box.width !== layout?.width) viewportHeight = window.innerHeight;
    const seam = hero.offsetHeight;
    const start = Math.max(0, window.scrollY + box.top - 72);
    // Read the ink area on layout changes. Block boxes include the empty space
    // to the right of the headline, especially on wide desktops.
    const range = document.createRange();
    function textBounds(elements) {
      const boxes = elements.map(element => {
        range.selectNodeContents(element);
        return range.getBoundingClientRect();
      });
      return [Math.min(...boxes.map(r => r.left)) - box.left, Math.min(...boxes.map(r => r.top)) - box.top,
        Math.max(...boxes.map(r => r.right)) - box.left, Math.max(...boxes.map(r => r.bottom)) - box.top];
    }
    const photo = portrait.getBoundingClientRect();
    const rects = protectedControls.map(element => element.getBoundingClientRect());
    const controls = [Math.min(...rects.map(r => r.left)) - box.left, Math.min(...rects.map(r => r.top)) - box.top,
      Math.max(...rects.map(r => r.right)) - box.left, Math.max(...rects.map(r => r.bottom)) - box.top];
    const photoLeft = photo.left - box.left;
    const footerSpace = seam - (photo.bottom - box.top);
    const sideSpace = box.width - (photo.right - box.left);
    const useSide = compact && sideSpace > footerSpace && sideSpace > 160;
    const clearSpan = compact ? (useSide ? sideSpace : footerSpace) : photoLeft - controls[2];
    const radius = Math.max(12, Math.min(clearSpan * 0.415, seam * 0.205, viewportHeight * 0.22, 190));
    const centerX = compact ? (useSide ? box.width - sideSpace / 2 : box.width * 0.70) : (photoLeft + controls[2]) / 2;
    const centerY = compact && !useSide ? seam - footerSpace / 2 : seam - radius * 1.23 - 12;
    // Form the sphere while it still clears the sticky header.
    const sceneTop = window.scrollY + box.top;
    const lastClear = sceneTop + centerY - radius * 1.18 - (header?.offsetHeight || 72) - 6;
    const peak = start + clamp(centerY - viewportHeight * 0.39, seam * 0.30,
      Math.max(1, lastClear - start - Math.min(140, seam * 0.18)));
    const workTop = window.scrollY + workHeading.getBoundingClientRect().top;
    // Keep the dispersion visible as the stats pass through the viewport.
    const end = Math.max(peak + 180, workTop - viewportHeight * 0.24);
    const bandBounds = band.getBoundingClientRect();
    // Cap the total framebuffer area as well as DPR, particularly on tall phones.
    const pixelRatio = Math.min(devicePixelRatio || 1, compact ? 1.35 : 1.5,
      Math.sqrt(1700000 / (box.width * box.height)));
    layout = {
      seam, start, peak, end, pixelRatio, width: box.width, height: box.height,
      left: box.left, top: window.scrollY + box.top,
      deviceRatio: window.devicePixelRatio,
      count: clamp(Math.round(8000 + Math.sqrt(box.width * seam) * (compact ? 18 : 28)), 14000, desktopPoints),
      orb: [centerX, centerY, radius, clamp(radius / viewportHeight, 0.07, 0.17)],
      controls, footprint: clamp(Math.sqrt(box.width * seam / 760000), 1.13, 1.60),
      band: [0, bandBounds.top - box.top, box.width, bandBounds.height],
      metrics: metrics.flatMap(metric => {
        const number = metric.querySelector('strong').getBoundingClientRect();
        const label = metric.querySelector('p').getBoundingClientRect();
        return [Math.min(number.left, label.left) - box.left, Math.min(number.top, label.top) - box.top,
          Math.max(number.right, label.right) - box.left, Math.max(number.bottom, label.bottom) - box.top];
      }),
      headline: textBounds(titleLines), lead: textBounds([lead]),
    };
    const width = Math.round(box.width * pixelRatio);
    const height = Math.round(box.height * pixelRatio);
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    dirty = true;
    requestRender();
  }

  function resume() {
    previousFrameTime = null;
    if (!paused) displayed = filteredProgress = null;
    dirty = true;
    requestRender();
  }
  function resetPointer() {
    pointerInside = false;
    requestRender();
  }
  scene.addEventListener('pointermove', event => {
    if (!layout || !finePointer.matches || event.pointerType !== 'mouse' || paused) return;
    pointerX = event.clientX;
    pointerY = event.clientY;
    pointerStrength = event.target.closest('a, button') ? 0.35 : 1;
    if (!pointerInside && cursor.strength < 0.01) {
      cursor.x = pointerX - layout.left;
      cursor.y = pointerY + window.scrollY - layout.top;
    }
    pointerInside = true;
    requestRender();
  }, { passive: true, signal });
  scene.addEventListener('pointerleave', resetPointer, { signal });
  scene.addEventListener('pointercancel', resetPointer, { signal });
  window.addEventListener('blur', resetPointer, { signal });
  finePointer.addEventListener('change', resetPointer, { signal });
  toggle.addEventListener('click', () => {
    paused = !paused;
    toggleIcon.classList.toggle('ph-pause', !paused);
    toggleIcon.classList.toggle('ph-play', paused);
    toggleLabel.textContent = paused ? 'Resume motion' : 'Pause motion';
    filteredProgress = displayed;
    if (!paused) {
      previousFrameTime = null;
      requestRender();
    }
  }, { signal });
  const visibility = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (!visible) resetPointer();
    resume();
  });
  const size = new ResizeObserver(measure);
  for (const element of [scene, hero, copy, lead, ...titleLines, portrait, actions, band, ...metrics, ...protectedControls]) size.observe(element);
  visibility.observe(scene);
  window.addEventListener('resize', measure, { signal });
  window.addEventListener('scroll', requestRender, { passive: true, signal });
  window.addEventListener('pageshow', resume, { signal });
  document.addEventListener('visibilitychange', resume, { signal });
  staticHero.addEventListener('change', resume, { signal });
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    draw = null;
    scene.classList.remove('has-particles');
    toggle.hidden = true;
  }, { signal });
  canvas.addEventListener('webglcontextrestored', () => {
    draw = createRenderer(gl);
    measure();
    resume();
  }, { signal });
  window.addEventListener('pagehide', event => {
    if (event.persisted) return;
    cancelAnimationFrame(frame);
    visibility.disconnect();
    size.disconnect();
    events.abort();
    draw?.dispose();
  }, { signal });
  measure();
}
