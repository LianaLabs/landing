// The meshes in studio.glb share a vertex buffer and one index buffer.
const vertexSource = `#version 300 es
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in vec2 uv;
uniform vec2 view;
uniform vec3 offset;
uniform float zoom;
out vec2 texcoord;
out vec3 surface;

void main() {
  float a = view.x, b = view.y;
  mat3 orbit = mat3(cos(a),0.,-sin(a), 0.,1.,0., sin(a),0.,cos(a));
  mat3 incline = mat3(1.,0.,0., 0.,cos(b),sin(b), 0.,-sin(b),cos(b));
  vec3 world = position + offset;
  vec3 p = incline * orbit * world;
  surface = incline * orbit * normal;
  texcoord = uv;
  gl_Position = vec4(p.xy * vec2(1.,1.4) * zoom, -p.z*.1, 1.);
}`;
const fragmentSource = `#version 300 es
precision highp float;
in vec2 texcoord;
in vec3 surface;

uniform float lift;
uniform float part;
uniform bool picking;
uniform sampler2D atlas;
out vec4 pixel;

void main() {
  if (picking) {
    pixel = vec4(part/255.,0.,0.,1.);
    return;
  }
  vec3 n = normalize(surface);
  vec3 light = normalize(vec3(-.48,.8,.65));
  vec3 albedo = texture(atlas,texcoord).rgb;
  float highlight = pow(max(0., dot(n,normalize(light+vec3(0.,0.,1.)))),52.);
  float edge = pow(1.-abs(n.z),4.);
  pixel = vec4(albedo * (1. + lift*.065) + vec3(1.,.91,.75) * (highlight*.095 + edge*.025),1.);
}`;

/** @param {WebGL2RenderingContext} gl @param {ArrayBuffer} file */
async function prepareStudio(gl, file) {
  const program = gl.createProgram();
  for (const [type, source] of /** @type {const} */ ([
    [gl.VERTEX_SHADER, vertexSource],
    [gl.FRAGMENT_SHADER, fragmentSource],
  ])) {
    const shader = gl.createShader(type);
    if (!shader) throw new Error('WebGL unavailable');
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS))
    throw new Error(gl.getProgramInfoLog(program) || 'Shader failure');
  gl.useProgram(program);
  gl.enable(gl.DEPTH_TEST);

  // GLB 2.0 JSON chunk, followed by a single BIN chunk. Only the studio layout is supported.
  const header = new DataView(file);
  const size = header.getUint32(12, true);
  const model = JSON.parse(new TextDecoder().decode(new Uint8Array(file, 20, size)));
  for (const { target, byteOffset, byteLength } of model.bufferViews.slice(0, 2)) {
    gl.bindBuffer(target, gl.createBuffer());
    gl.bufferData(target, new Uint8Array(file, 28 + size + byteOffset, byteLength), gl.STATIC_DRAW);
  }
  for (const [i, name] of ['POSITION', 'NORMAL', 'TEXCOORD_0'].entries()) {
    const field = model.accessors[model.meshes[0].primitives[0].attributes[name]];
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(
      i,
      i === 2 ? 2 : 3,
      field.componentType,
      !!field.normalized,
      model.bufferViews[0].byteStride,
      field.byteOffset ?? 0,
    );
  }
  const image = model.images[0];
  const data = model.bufferViews[image.bufferView];
  const texture = await createImageBitmap(
    new Blob([new Uint8Array(file, 28 + size + data.byteOffset, data.byteLength)], {
      type: image.mimeType,
    }),
  );
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, texture);
  gl.generateMipmap(gl.TEXTURE_2D);
  texture.close();
  /** @type {{count:number,byteOffset:number,demo:number,receipt:boolean}[]} */
  const ranges = model.meshes.map(
    /** @param {{primitives:{indices:number}[],extras:{demo:number},name:string}} mesh */ mesh => ({
      ...model.accessors[mesh.primitives[0].indices],
      demo: mesh.extras.demo,
      receipt: mesh.name === 'Printed quote',
    }),
  );
  const uniforms = Object.fromEntries(
    ['view', 'zoom', 'offset', 'part', 'picking', 'lift'].map(key => [
      key,
      gl.getUniformLocation(program, key),
    ]),
  );
  return { ranges, uniforms };
}

/** @param {HTMLCanvasElement} canvas */
async function mountStudio(canvas) {
  const context = canvas.getContext('webgl2', { alpha: true, antialias: true });
  if (!context) return;
  const gl = context;
  const stage = /** @type {HTMLElement} */ (canvas.closest('.studio-stage'));
  const introPanel = /** @type {HTMLElement} */ (stage.querySelector('.studio-intro'));
  const links = /** @type {NodeListOf<HTMLAnchorElement>} */ (
    stage.querySelectorAll('.work-jump a')
  );
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const response = await fetch('studio.glb');
  if (!response.ok) return;
  const { ranges, uniforms: u } = await prepareStudio(gl, await response.arrayBuffer());
  let visible = false,
    frameId = 0,
    pointerX = 0,
    pointerY = 0,
    hovered = -1,
    focused = -1;
  let yaw = 0,
    pitch = 0,
    scroll = 0;
  const lifts = [0, 0, 0];
  /** @type {PointerEvent | null} */
  let pointer = null;
  const result = new Uint8Array(4);

  /** @param {boolean} picking */
  function draw(picking) {
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniform2f(u.view, yaw, pitch);
    gl.uniform1f(u.zoom, 0.253 - scroll * 0.006);
    gl.uniform1i(u.picking, Number(picking));
    ranges.forEach(({ count, byteOffset, demo, receipt }) => {
      const lift = lifts[demo];
      gl.uniform1f(u.part, demo + 1);
      gl.uniform1f(u.lift, lift);
      gl.uniform3f(
        u.offset,
        (demo - 1) * lift * 0.06,
        lift * 0.095 - (receipt ? lift * 0.08 : 0),
        lift * 0.24,
      );
      gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, byteOffset);
    });
  }

  // Render one depth-tested pixel so that the frontmost visible mesh owns the hit.
  /** @param {MouseEvent} event */
  function pick(event) {
    const rect = canvas.getBoundingClientRect();
    const x = Math.floor(((event.clientX - rect.left) * canvas.width) / rect.width);
    const y =
      canvas.height - 1 - Math.floor(((event.clientY - rect.top) * canvas.height) / rect.height);
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(x, y, 1, 1);
    draw(true);
    gl.readPixels(x, y, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, result);
    gl.disable(gl.SCISSOR_TEST);
    return result[0] - 1;
  }

  function schedule() {
    if (visible && !frameId) frameId = requestAnimationFrame(render);
  }
  function render() {
    frameId = 0;
    if (!visible) return;
    if (pointer) {
      hovered = pointer.target === canvas ? pick(pointer) : -1;
      canvas.style.cursor = hovered >= 0 ? 'pointer' : '';
      pointer = null;
    }
    const box = stage.getBoundingClientRect();
    const intro = introPanel.getBoundingClientRect();
    const distance = box.height - intro.height;
    const progress = motion.matches
      ? 0
      : Math.max(
          0,
          Math.min(1, distance > 1 ? (intro.top - box.top) / distance : -box.top / box.height),
        );
    const step = progress > 0.04 ? Math.min(2, Math.floor(progress * 3)) : -1;
    const active = focused >= 0 ? focused : hovered >= 0 ? hovered : step;
    /** @param {number} from @param {number} to */
    function ease(from, to) {
      if (motion.matches || Math.abs(to - from) < 0.001) return to;
      schedule();
      return from + (to - from) * 0.14;
    }
    scroll = ease(scroll, progress);
    yaw = ease(yaw, motion.matches ? 0 : pointerX * 0.065 + Math.sin(scroll * 2 * Math.PI) * 0.071);
    pitch = ease(pitch, motion.matches ? 0 : pointerY * 0.043 + scroll * 0.037);
    links.forEach((link, i) => {
      link.classList.toggle('is-active', active === i);
      lifts[i] = ease(lifts[i], !motion.matches && active === i ? 1 : 0);
    });
    draw(false);
    canvas.classList.add('ready');
  }
  function resize() {
    const scale = Math.min(window.devicePixelRatio, 2);
    canvas.width = Math.round(canvas.clientWidth * scale);
    canvas.height = Math.round(canvas.clientHeight * scale);
    gl.viewport(0, 0, canvas.width, canvas.height);
    schedule();
  }
  new ResizeObserver(resize).observe(canvas);
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    stage.classList.toggle('in-view', visible);
    if (visible) schedule();
  });
  observer.observe(canvas);
  stage.addEventListener('pointermove', event => {
    if (!visible || event.pointerType === 'touch') return;
    const rect = introPanel.getBoundingClientRect();
    pointerX = (2 * (event.clientX - rect.left)) / rect.width - 1;
    pointerY = (2 * (event.clientY - rect.top)) / rect.height - 1;
    pointer = event;
    schedule();
  });
  stage.addEventListener('pointerleave', () => {
    hovered = -1;
    pointer = null;
    pointerX = pointerY = 0;
    schedule();
  });
  canvas.addEventListener('click', event => {
    if (!visible) return;
    const hit = pick(event);
    draw(false);
    links[hit]?.click();
  });
  links.forEach((link, i) => {
    for (const name of ['focus', 'pointerenter', 'blur', 'pointerleave']) {
      link.addEventListener(name, () => {
        focused = name === 'focus' || name === 'pointerenter' ? i : -1;
        schedule();
      });
    }
  });
  canvas.addEventListener('webglcontextlost', () => {
    observer.disconnect();
    stage.classList.remove('in-view');
    visible = false;
    canvas.classList.remove('ready');
  });
  addEventListener('scroll', schedule, { passive: true });
  motion.addEventListener('change', schedule);
}
const studioCanvas = /** @type {HTMLCanvasElement} */ (
  document.querySelector('.studio-model canvas')
);
mountStudio(studioCanvas).catch(error => console.error(error));
