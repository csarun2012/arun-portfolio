const desktopPoints = 48000;
const mobilePoints = 16500;
const idleFrameInterval = 1000 / 30;
const scrollResponse = 24;
// Every time coefficient in the shader is a multiple of 0.01, so this wraps seamlessly.
const phasePeriod = 200 * Math.PI;

// The two surface coordinates stay with each grain through all three shapes.
// Work in CSS pixels so the shell keeps its proportions on tall mobile heroes.
const vertexSource = `
  attribute vec3 aSample;
  uniform vec2 uSize;
  uniform float uSeam;
  uniform float uCompact;
  uniform float uProgress;
  uniform float uTime;
  uniform float uPixelRatio;
  uniform vec4 uCopy;
  uniform vec4 uCells[4];
  varying float vOpacity;
  varying float vLight;

  void main() {
    const float tau = 6.2831853;
    float u = aSample.x;
    float v = aSample.y;
    float grain = aSample.z;
    float t = uTime;
    float gather = smoothstep(0.025, 0.56, uProgress);
    float release = smoothstep(0.61, 0.95, uProgress);
    float fade = 1.0 - smoothstep(0.90, 1.0, uProgress);

    vec2 position = vec2(0.0);
    float illumination = 0.0;
    float radius = min(uSize.x * mix(0.28, 0.39, uCompact), uSeam * 0.265);

    // Evaluate only the shapes visible at this stage of the transition.
    if (gather < 1.0) {
      float sweep = 6.75 * u + 2.3 * v + 0.18 * sin(t * 0.6);
      float pleat = 7.8 * v - 4.8 * u + 0.36 * sin(5.0 * u + t * 0.48);
      float ripple = 11.0 * v + 7.0 * u + t * 0.4;
      float height = 0.54 + 0.255 * cos(sweep) + 0.72 * (v - 0.5)
        + 0.155 * sin(pleat) + 0.043 * sin(ripple);
      float width = -0.14 + 1.28 * u + 0.060 * sin(5.4 * v + 3.1 * u + t * 0.24);
      position = vec2(width * uSize.x, height * uSeam);
      float slope = 0.72 - 0.5865 * sin(sweep) + 1.209 * cos(pleat) + 0.473 * cos(ripple);
      illumination = 0.17 + 0.82 / (1.0 + 4.0 * abs(slope));
    }

    if (gather > 0.0) {
      float sinLat = 2.0 * v - 1.0;
      float cosLat = sqrt(max(0.0, 1.0 - sinLat * sinLat));
      float lat = asin(sinLat);
      float lon = tau * u + 0.88 * sinLat * cosLat;
      float bend = 2.6 * lat + 0.25 * t;
      float ridgePhase = 3.0 * lon + 2.4 * lat + 1.55 * sin(bend);
      float lobePhase = 5.0 * lat - 2.0 * lon + 0.32 * sin(t * 0.45);
      float ridge = sin(ridgePhase);
      float skin = 1.0 + 0.15 * ridge + 0.08 * cos(lobePhase) + 0.018 * (grain - 0.5);
      float yaw = lon + 0.48 + 1.08 * gather + 0.27 * release + 0.12 * sin(t * 0.6);
      float sinYaw = sin(yaw);
      float cosYaw = cos(yaw);
      vec3 radial = vec3(cosLat * cosYaw, sinLat, cosLat * sinYaw);
      vec3 east = vec3(-sinYaw, 0.0, cosYaw);
      vec3 north = vec3(-sinLat * cosYaw, cosLat, -sinLat * sinYaw);
      float dy = 0.15 * cos(ridgePhase) * (2.4 + 4.03 * cos(bend)) - 0.40 * sin(lobePhase);
      float dx = (0.45 * cos(ridgePhase) + 0.16 * sin(lobePhase)) / max(0.18, cosLat);
      vec3 normal = normalize(radial - (east * dx + north * dy) / skin);
      vec3 shell = skin * radial;
      mat2 tilt = mat2(0.94, 0.342, -0.342, 0.94);
      normal.yz = tilt * normal.yz;
      shell.yz = tilt * shell.yz;
      shell.xy = mat2(0.97, -0.243, 0.243, 0.97) * shell.xy;
      vec2 center = vec2(uSize.x * mix(0.555, 0.49, uCompact),
        uSeam * mix(0.88, 0.975, uCompact) + uProgress * 0.09 * radius);
      vec2 globe = center + shell.xy * radius / (1.0 - shell.z * 0.14);
      position = mix(position, globe, gather);
      position.y -= sin(gather * 3.14159) * radius * (0.35 + 0.45 * cos(tau * u));
      float rim = 1.0 - smoothstep(0.025, 0.49, abs(normal.z));
      float shellLight = (0.14 + 0.70 * rim + 0.30 * smoothstep(0.56, 1.0, ridge))
        * mix(0.44, 1.0, smoothstep(-0.65, 0.30, shell.z));
      illumination = mix(illumination, shellLight, gather);

      // Each quadrant unfurls across one measured metric cell.
      if (release > 0.0) {
        float quarter = min(floor(u * 4.0), 3.0);
        vec4 cell = uCells[0];
        if (quarter == 1.0) cell = uCells[1];
        if (quarter == 2.0) cell = uCells[2];
        if (quarter == 3.0) cell = uCells[3];
        float lane = fract(u * 4.0);
        vec2 current = cell.xy + cell.zw * vec2(lane,
          0.16 + 0.105 * sin(tau * lane + 3.0 * v) + 0.16 * (v - 0.5));
        position = mix(position, current, release);
        position.y -= sin(release * 3.14159) * radius * 0.28 * sin(lon + lat);
      }
    }

    // Feather the light behind the actual copy bounds, including on mobile.
    vec2 outside = max(uCopy.xy - position, position - uCopy.zw);
    float readability = mix(0.34, 1.0, smoothstep(-12.0, 78.0, max(outside.x, outside.y)));
    vLight = clamp(illumination + grain * 0.13, 0.0, 1.0);
    vOpacity = (0.14 + illumination * 0.56) * (0.6 + grain * 0.66)
      * readability * fade * mix(1.0, 0.66, release)
      * (1.0 - smoothstep(uSize.y - 32.0, uSize.y, position.y));
    // Slim, slightly larger near-side grains give the folds depth without bloom.
    gl_PointSize = uPixelRatio * mix(1.08, 2.55, grain * grain)
      * (0.90 + vLight * 0.38);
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
  const compact = location('uCompact');
  const copy = location('uCopy');
  const cells = location('uCells[0]');
  let lastLayout;

  return (layout, scrollProgress, phase) => {
    if (layout !== lastLayout) {
      gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
      gl.uniform2f(size, layout.width, layout.height);
      gl.uniform1f(seam, layout.seam);
      gl.uniform1f(ratio, layout.pixelRatio);
      gl.uniform1f(compact, layout.compact ? 1 : 0);
      gl.uniform4fv(copy, layout.copy);
      gl.uniform4fv(cells, layout.cells);
      lastLayout = layout;
    }
    gl.clear(gl.COLOR_BUFFER_BIT);
    if (scrollProgress >= 1) return;
    gl.uniform1f(progress, scrollProgress);
    gl.uniform1f(time, phase);
    gl.drawArrays(gl.POINTS, 0, layout.compact ? mobilePoints : desktopPoints);
  };
}

export function initHeroParticles(canvas, scene, staticHero) {
  const hero = scene.querySelector('.hero');
  const copy = hero.querySelector('.hero-copy');
  const toggle = hero.querySelector('.hero-motion-toggle');
  const toggleIcon = toggle.querySelector('i');
  const toggleLabel = toggle.querySelector('span');
  const metrics = [...scene.querySelectorAll('.impact-grid article')];
  if (metrics.length !== 4) return;
  const gl = canvas.getContext('webgl', {
    alpha: true, antialias: false, depth: false, stencil: false,
    powerPreference: 'low-power', preserveDrawingBuffer: true,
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
    const elapsed = previousFrameTime === null ? 1 / 60 : Math.min((now - previousFrameTime) / 1000, 0.08);
    previousFrameTime = now;
    const moving = displayed !== target || filteredProgress !== target;
    if (displayed === null) {
      displayed = filteredProgress = target;
    } else if (moving) {
      // Two stages of damping keep velocity continuous when a wheel tick changes the target.
      const step = scrollResponse * Math.min(elapsed, 1 / 30);
      const retention = Math.exp(-step);
      const firstError = filteredProgress - target;
      displayed = target + (displayed - target + firstError * step) * retention;
      filteredProgress = target + firstError * retention;
      if (Math.abs(displayed - target) < 0.0008 && Math.abs(filteredProgress - target) < 0.0008) {
        displayed = filteredProgress = target;
      }
    }
    const drifting = !paused && displayed < 0.98;
    if (drifting) ambientPhase = (ambientPhase + elapsed * 0.72) % phasePeriod;
    // Scroll tracks the display refresh rate. Only ambient motion is capped at 30 fps.
    if (dirty || moving || (drifting && now - lastPaintTime >= idleFrameInterval - 1)) {
      draw(layout, displayed, ambientPhase + displayed * 3.5);
      lastPaintTime = now;
    }
    if (dirty) {
      scene.classList.add('has-particles');
      toggle.hidden = false;
      dirty = false;
    }
    if (drifting || displayed !== target || filteredProgress !== target) requestRender();
    else previousFrameTime = null;
  }

  function measure() {
    const box = scene.getBoundingClientRect();
    if (!box.width || !box.height) return;
    const compact = compactLayout.matches;
    if (!compact || box.width !== layout?.width) viewportHeight = window.innerHeight;
    const seam = hero.offsetHeight;
    const start = Math.max(0, window.scrollY + box.top - 72);
    const peak = start + Math.max(viewportHeight * 0.23, seam - viewportHeight * 0.54);
    const end = Math.max(peak + viewportHeight * 0.28, window.scrollY + box.bottom - viewportHeight * 0.23);
    const text = copy.getBoundingClientRect();
    // Cap the total framebuffer area as well as DPR, particularly on tall phones.
    const pixelRatio = Math.min(devicePixelRatio || 1, compact ? 1.35 : 1.5,
      Math.sqrt(1700000 / (box.width * box.height)));
    layout = {
      compact, seam, start, peak, end, pixelRatio, width: box.width, height: box.height,
      copy: [text.left - box.left, text.top - box.top, text.right - box.left, text.bottom - box.top],
      cells: metrics.flatMap(metric => {
        const rect = metric.getBoundingClientRect();
        return [rect.left - box.left, rect.top - box.top, rect.width, rect.height];
      }),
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
  });
  const visibility = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    resume();
  });
  const size = new ResizeObserver(measure);
  for (const element of [scene, hero, copy, ...metrics]) size.observe(element);
  visibility.observe(scene);
  window.addEventListener('resize', measure);
  window.addEventListener('scroll', requestRender, { passive: true });
  window.addEventListener('pageshow', resume);
  document.addEventListener('visibilitychange', resume);
  staticHero.addEventListener('change', resume);
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    draw = null;
    scene.classList.remove('has-particles');
    toggle.hidden = true;
  });
  canvas.addEventListener('webglcontextrestored', () => {
    draw = createRenderer(gl);
    measure();
    resume();
  });
  measure();
}
