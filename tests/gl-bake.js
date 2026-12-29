// Loaded only by tests/acceleration.py. Reuse the same mesh, two-sided
// lighting, lens and billboard cache. Only the offscreen bake changes.
async () => {
  const { resetViews } = await import('./src/mesh.js')
  const { surface } = await import('./src/paint.js')
  const { render } = await import('./src/view.js')
  const { verify } = await import('./src/tape.js')
  const { demolition } = await import('./src/examples.js')
  const { pilot } = await import('./src/pilot.js')
  await document.fonts.ready
  await Promise.all([...document.images].map(img => img.decode()))
  const canvas = document.createElement('canvas')
  canvas.width = 660
  canvas.height = 760
  const gl = canvas.getContext('webgl2', { antialias: false })
  if (!gl) return { unavailable: 'WebGL 2 context creation failed' }
  const ext = gl.getExtension('WEBGL_debug_renderer_info')
  const renderer = gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER)
  const program = gl.createProgram()
  function shader(type, source) {
    const sh = gl.createShader(type)
    gl.shaderSource(sh, source)
    gl.compileShader(sh)
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(sh))
    gl.attachShader(program, sh)
  }
  shader(gl.VERTEX_SHADER, `#version 300 es
    layout(location=0) in vec3 point;
    layout(location=1) in vec3 normal;
    layout(location=2) in vec4 base;
    uniform vec3 co, si;
    uniform vec4 lens;
    flat out vec3 rgb;
    vec3 rotate(vec3 p) {
      vec2 v = mat2(co.z,si.z,-si.z,co.z)*p.xy;
      vec2 a = mat2(co.x,-si.x,si.x,co.x)*vec2(v.x,p.z);
      return vec3(a.x,mat2(co.y,si.y,-si.y,co.y)*vec2(v.y,a.y));
    }
    void main() {
      vec3 p = rotate(point);
      p.z += lens.w;
      gl_Position = vec4(2.*lens.z*vec2(p.x,-p.y)/lens.xy, p.z-100., p.z);
      vec3 n = normalize(rotate(normal));
      n *= -sign(dot(n,p));
      float sky = (1.-n.y)*.5;
      float light = max(0.,dot(n,vec3(-.45,-.76,-.47)));
      float rim = pow(max(0.,dot(n,vec3(.88,-.55,.3))),3.);
      float spec = pow(max(0.,dot(n,vec3(-.26,-.44,-.86))),19.)*90.;
      vec3 lit = base.rgb*(.23+.44*sky+.75*light) + spec +
                 vec3(126,164,199)*rim + vec3(0,5,11)*sky;
      rgb = mix(lit,base.rgb,base.a)/255.;
    }`)
  shader(gl.FRAGMENT_SHADER, `#version 300 es
    precision highp float;
    flat in vec3 rgb;
    out vec4 color;
    void main() { color = vec4(rgb,1.); }`)
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program))
  gl.useProgram(program)
  gl.enable(gl.DEPTH_TEST)
  gl.disable(gl.DITHER)
  const uniforms = ['co','si','lens'].map(name => gl.getUniformLocation(program, name))
  const buffers = new Map()
  function upload(m, id) {
    const data = new Float32Array(m.faces.length * 30)
    let offset = 0
    for (const [i,j,k,rgb] of m.faces) {
      const a = m.vertices[i], b = m.vertices[j], c = m.vertices[k]
      const [x,y,z] = b.map((n,d) => n-a[d])
      const [u,v,w] = c.map((n,d) => n-a[d])
      for (const p of [a,b,c]) {
        data.set([...p, y*w-z*v, z*u-x*w, x*v-y*u,
          (rgb>>16)&255, (rgb>>8)&255, rgb&255, +(rgb>0xffffff)], offset)
        offset += 10
      }
    }
    const buffer = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW)
    buffers.set(id, buffer)
  }
  let triangles = 0
  function bake(m, w, h, yaw, pitch, bank, focal, distance, id) {
    if (w > canvas.width || h > canvas.height) throw Error('Plate exceeds GL buffer')
    if (!buffers.has(id)) upload(m, id)
    gl.bindBuffer(gl.ARRAY_BUFFER, buffers.get(id))
    for (let i=0; i<3; i++) {
      gl.enableVertexAttribArray(i)
      gl.vertexAttribPointer(i, i===2?4:3, gl.FLOAT, false, 40, 12*i)
    }
    gl.uniform3fv(uniforms[0], [yaw,pitch,bank].map(Math.cos))
    gl.uniform3fv(uniforms[1], [yaw,pitch,bank].map(Math.sin))
    gl.uniform4f(uniforms[2], w, h, focal, distance)
    gl.viewport(0, canvas.height-h, w, h)
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    gl.drawArrays(gl.TRIANGLES, 0, 3*m.faces.length)
    triangles += m.faces.length
    const c = surface(w,h)
    c.drawImage(canvas, 0, 0, w, h, 0, 0, w, h)
    return c.canvas
  }

  const c = surface(1280,720)
  const results = {}
  const states = {
    pump: verify(demolition().a)(530),
    dock: verify(pilot('pier'))(6760),
    fleet: verify(pilot('star','Arcade',24,6,{control:(s,i)=>({...i,fire:false})}))(390),
    eclipse: verify(pilot('star'))(18700),
  }
  const now = () => performance.now()
  for (const [name,s] of Object.entries(states)) {
    function frame() {
      const start = now()
      render(c,s)
      c.getImageData(0,0,1,1)
      return now()-start
    }
    // Warm both implementations and compare complete frames before timing.
    function pixels(alternate) {
      resetViews(alternate)
      triangles = 0
      frame()
      return c.getImageData(0,0,1280,720).data
    }
    const cpu = pixels(null), trial = pixels(bake)
    let changed = 0
    for (let i=0; i<cpu.length; i+=4) {
      if (Math.max(...[0,1,2].map(j=>Math.abs(cpu[i+j]-trial[i+j]))) > 8) changed++
    }
    if (!triangles || changed > 1280*720*0.01) throw Error(name+' plate mismatch: '+changed)
    const samples = {cpu:[], gl:[], cpuHit:[], glHit:[]}
    results[name] = {triangles,changed,samples}
    for (let i=0; i<24; i++) {
      for (const key of i%2 ? ['gl','cpu'] : ['cpu','gl']) {
        resetViews(key==='cpu'?null:bake)
        samples[key].push(frame())
        samples[key+'Hit'].push(frame())
      }
    }
    for (const [key,values] of Object.entries(samples)) {
      values.sort((a,b)=>a-b)
      samples[key] = [0.5,0.95].map(q=>+values[Math.ceil(q*values.length)-1].toFixed(3))
    }
    if (gl.isContextLost() || gl.getError()) throw Error('GL error on '+name)
  }
  resetViews(null)
  for (const buffer of buffers.values()) gl.deleteBuffer(buffer)
  return {renderer, results}
}
