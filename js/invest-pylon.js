/* Display renderer for the saved pylon geometry, connections and normalized modal displacements. */
(async () => {
  const canvas = document.querySelector('canvas');
  const select = document.getElementById('pylon-mode-select');
  const status = document.getElementById('pylon-status');
  const connections = document.getElementById('pylon-connections');
  const interior = document.getElementById('pylon-interior');
  const gl = canvas.getContext('webgl', { antialias: true });
  const palette = [[.196,.125,.408],[.153,.435,.882],[.212,.753,.729],
    [.87,.953,.412],[.976,.635,.231],[.725,.165,.141]];
  let yaw = -.37, pitch = .47, zoom = 1, request = 0, displayed = 2;
  let frame = 0;
  const get = async file => {
    const response = await fetch('pylon-display/' + file + '?v=connections-1');
    if (!response.ok) throw new Error('Display data unavailable');
    return response;
  };
  try {
    if (!gl) throw new Error('WebGL unavailable');
    const [info, surface] = await Promise.all([
      get('structure.json').then(r => r.json()), get('structure.bin').then(r => r.arrayBuffer())
    ]);
    const program = gl.createProgram();
    const shader = (type, source) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, source);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(program, s);
    };
    shader(gl.VERTEX_SHADER, `
      attribute vec3 p;
      attribute vec3 u;
      uniform vec2 angle;
      uniform vec2 scale;
      uniform mediump float pointSize;
      varying float magnitude;
      void main() {
        vec3 v = p * 1.09223 + u * .095;
        gl_PointSize = max(1., pointSize);
        float c = cos(angle.x), s = sin(angle.x);
        vec3 w = vec3(c*v.x - s*v.y, s*v.x + c*v.y, v.z);
        float cp = cos(angle.y), sp = sin(angle.y);
        gl_Position = vec4(w.x * scale.x, (cp*w.z - sp*w.y) * scale.y,
          .45 * (sp*w.z + cp*w.y), 1.);
        magnitude = min(length(u), 1.);
      }`);
    const blend = palette.slice(1).map((b,i) => {
      const vec = a => 'vec3(' + a.map(x => x.toFixed(3)).join(',') + ')';
      return `if (m <= ${i+1}.0) return mix(${vec(palette[i])}, ${vec(b)}, clamp(m - ${i}.0, 0., 1.));`;
    }).join('\n');
    shader(gl.FRAGMENT_SHADER, `
      precision mediump float;
      varying float magnitude;
      uniform bool wire;
      uniform vec4 detailColor;
      uniform mediump float pointSize;
      vec3 shade(float m) { ${blend} return vec3(.725,.165,.141); }
      void main() {
        if (detailColor.a > 0.) {
          if (pointSize > 0. && distance(gl_PointCoord, vec2(.5)) > .49) discard;
          gl_FragColor = detailColor;
          return;
        }
        vec3 c = shade(magnitude * 5.);
        gl_FragColor = vec4(wire ? mix(c, vec3(.025,.06,.1), .62) : c, wire ? .51 : 1.);
      }`);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    const attrib = (name, data, usage) => {
      const id = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, id);
      gl.bufferData(gl.ARRAY_BUFFER, data, usage);
      const location = gl.getAttribLocation(program, name);
      gl.enableVertexAttribArray(location);
      gl.vertexAttribPointer(location, 3, gl.SHORT, true, 0, 0);
      return id;
    };
    const positions = info.vertices * 3;
    attrib('p', new Int16Array(surface, 0, positions), gl.STATIC_DRAW);
    const modeBuffer = attrib('u', positions * 2, gl.DYNAMIC_DRAW);
    const indices = (start, count) => {
      const b = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(surface, start * 2, count), gl.STATIC_DRAW);
      return b;
    };
    let offset = positions;
    const groups = {};
    for (const [name, count] of Object.entries(info.groups)) {
      groups[name] = { buffer: indices(offset, count), count };
      offset += count;
    }
    const renderGroup = (name, primitive) => {
      const { buffer, count } = groups[name];
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buffer);
      gl.drawElements(primitive, count, gl.UNSIGNED_SHORT, 0);
    };
    const angle = gl.getUniformLocation(program, 'angle');
    const scale = gl.getUniformLocation(program, 'scale');
    const wire = gl.getUniformLocation(program, 'wire');
    const detailColor = gl.getUniformLocation(program, 'detailColor');
    const pointSize = gl.getUniformLocation(program, 'pointSize');
    const renderDetail = (name, color, size = 0) => {
      gl.uniform4fv(detailColor, color);
      gl.uniform1f(pointSize, size);
      renderGroup(name, size ? gl.POINTS : gl.LINES);
    };
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.clearColor(.063,.122,.188,1);
    gl.polygonOffset(1, 1);
    function draw() {
      frame = 0;
      const ratio = Math.min(devicePixelRatio || 1, 2);
      const w = Math.max(1, Math.round(canvas.clientWidth * ratio));
      const h = Math.max(1, Math.round(canvas.clientHeight * ratio));
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      const fit = Math.min(w * .80, h * 1.45) * zoom;
      gl.viewport(0, 0, w, h);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniform2f(angle, yaw, pitch);
      gl.uniform2f(scale, fit/w, fit/h);
      gl.enable(gl.DEPTH_TEST);
      gl.uniform4f(detailColor, 0, 0, 0, 0);
      gl.uniform1f(pointSize, 0);
      gl.uniform1i(wire, 0);
      gl.enable(gl.POLYGON_OFFSET_FILL);
      renderGroup('shell', gl.TRIANGLES);
      gl.disable(gl.POLYGON_OFFSET_FILL);
      gl.uniform1i(wire, 1);
      renderGroup('shellEdges', gl.LINES);

      // Context overlays remain visible through the shell as the model rotates.
      gl.disable(gl.DEPTH_TEST);
      if (interior.checked) {
        renderDetail('frames', [.72, .82, 1, .48]);
        renderDetail('channels', [.78, .72, 1, .55]);
      }
      if (connections.checked) {
        renderDetail('ties', [1, .72, .31, .22]);
        renderDetail('links', [.48, 1, .82, 1]);
        renderDetail('linkJoints', [.48, 1, .82, 1], 5 * ratio);
        renderDetail('mounts', [1, .78, .40, 1], 7 * ratio);
        renderDetail('anchors', [.48, 1, .82, 1], 8 * ratio);
      }
    }
    const schedule = () => { if (!frame) frame = requestAnimationFrame(draw); };
    const shape = async index => {
      const token = ++request;
      status.textContent = `Loading mode ${index + 1}…`;
      try {
        const file = 'mode-' + String(index + 1).padStart(2, '0') + '.bin';
        const data = await get(file).then(r => r.arrayBuffer());
        if (token !== request) return;
        if (data.byteLength !== positions * 2) throw new Error('Incomplete display field');
        gl.bindBuffer(gl.ARRAY_BUFFER, modeBuffer);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Int16Array(data));
        displayed = index;
        status.textContent = '';
        schedule();
      } catch (error) {
        if (token !== request) return;
        select.value = String(displayed);
        status.textContent = 'The selected vibration mode could not load.';
        console.error(error);
      }
    };
    select.replaceChildren(...info.frequencies.map((f, i) => new Option(`Mode ${i+1} · ${f.toFixed(3)} Hz`, i)));
    select.value = String(displayed);
    await shape(displayed);
    select.disabled = false;
    select.addEventListener('change', () => shape(Number(select.value)));
    connections.addEventListener('change', schedule);
    interior.addEventListener('change', schedule);
    new ResizeObserver(schedule).observe(canvas);
    let last;
    canvas.addEventListener('pointerdown', e => {
      if (last) return;
      canvas.setPointerCapture(e.pointerId);
      last = [e.pointerId, e.clientX, e.clientY];
    });
    canvas.addEventListener('pointermove', e => {
      if (last?.[0] !== e.pointerId) return;
      yaw += (e.clientX-last[1]) * .009;
      pitch += (e.clientY-last[2]) * .009;
      last = [e.pointerId, e.clientX, e.clientY];
      schedule();
    });
    canvas.addEventListener('lostpointercapture', () => { last = null; });
    canvas.addEventListener('keydown', e => {
      if (e.key === 'ArrowLeft') yaw -= .16;
      else if (e.key === 'ArrowRight') yaw += .16;
      else if (e.key === 'ArrowUp') pitch -= .16;
      else if (e.key === 'ArrowDown') pitch += .16;
      else if (e.key === '+' || e.key === '=') zoom = Math.min(2.8, zoom * 1.12);
      else if (e.key === '-') zoom = Math.max(.5, zoom / 1.12);
      else if (e.key === 'Home') { yaw = -.37; pitch = .47; zoom = 1; }
      else return;
      e.preventDefault();
      schedule();
    });
  } catch (error) {
    status.textContent = 'The interactive model could not load. A WebGL-capable browser is required.';
    console.error(error);
  }
})();

addEventListener('keydown', event => {
  if (event.key === 'Escape' && window.parent !== window) {
    window.parent.postMessage({type:'axiophys-demo-close'}, location.origin);
  }
});
