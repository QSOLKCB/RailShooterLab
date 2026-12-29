// Run against the current checkout or a PR #7 archive using armoury.py.
async ({ reference, current }) => {
  const { pilot } = await import('./src/pilot.js')
  const { verify } = await import('./src/tape.js')
  const { render } = await import('./src/view.js')
  const { step, shipY } = await import('./src/sim.js')
  const { muzzle, cannons } = await import('./src/models.js')
  const { mesh, raster } = await import('./src/mesh.js')
  const { forge, previewModel, views } = await import('./src/foundry.js')
  const { weapons } = await import('./src/arsenal.js')
  const { surface, text, box } = await import('./src/paint.js')
  await Promise.all([...document.images].map(img => img.decode()))
  await document.fonts.ready

  // Independent extrusion from the Foundry handoff. Share only the
  // lab camera and software raster so the same scale can be compared.
  function proof(solids, length) {
    const m = mesh()
    const xs = solids.flatMap(([, rings]) => rings[0].map(p => p[0]))
    const mid = (Math.max(...xs) + Math.min(...xs)) / 2
    const k = length / (Math.max(...xs) - Math.min(...xs))
    for (const [color, rings] of solids)
      m.solid(rings.map(r => r.map(([x,y,z]) => [-z*k,-y*k,(mid-x)*k])), color)
    return m
  }
  function plate(m) {
    const ys = m.vertices.map(v=>v[1])
    const mid = (Math.min(...ys)+Math.max(...ys))/2
    const k = Math.min(1,241/(Math.max(...ys)-Math.min(...ys)))
    for (const v of m.vertices) {
      v[0]*=k
      v[1]=(v[1]-mid)*k
      v[2]*=k
    }
    return raster(m,512,332,-1.24,0.14,0,825,760)
  }
  function traces(c, s, reduced, scale) {
    const path = []
    const line = c.lineTo.bind(c)
    c.lineTo = (x,y) => {
      path.push(c.getTransform().transformPoint({x,y}))
      line(x,y)
    }
    render(c, s, true, false, reduced)
    c.lineTo = line
    const origins = s.game==='pier' ? [muzzle(s,reduced)] : [-1,1].map(d => {
      const [x,y] = cannons(s,d,reduced)
      return [s.x+x,shipY(s)+y]
    })
    const at = (p,x,y) => p && Math.hypot(p.x-x*scale,p.y-y*scale)<1e-5
    const shots = s.effects.filter(e=>e.kind==='shot' && e.volley===s.shots)
    if (!shots.length) throw Error('Missing tracer')
    for (const [a,b] of origins) for (const {x,y} of shots)
      if (!path.some((p,i)=>at(p,a,b) && at(path[i+1],x,y)))
        throw Error('Tracer disconnected from model or aim')
  }
  const data = {}
  for (const game of ['pier','star']) {
    const pier = game==='pier'
    const stats = []
    const c = surface(1120, 854)
    const salvo = surface(960, 540)
    box(c,0,0,1120,854,'#0c121e')
    const headings = [reference ? 'FOUNDRY PARTS' : 'SLOT', 'ARMOURY', 'IN PLAY   /   1280', 'IN PLAY   /   960']
    headings.forEach((label,i)=>text(c,label,[136,394,672,965][i],32,16,'#d2ddef'))
    for (const [slot,w] of weapons[game].entries()) {
      const top = 46+202*slot
      box(c,0,top,1120,2,'#293949')
      text(c,w.name,136,top+28,19,w.color)
      const m = mesh()
      forge(m,w,380)
      if (reference) {
        const source = proof(reference[w.name],380)
        c.drawImage(plate(source),15,top+30,242,157)
      }
      c.drawImage(previewModel(w),258,top+11,272,176)
      if (current) {
        for (let i=0;i<views;i++) {
          const img = previewModel(w,i), {width,height} = img
          const rgba = img.getContext('2d').getImageData(0,0,width,height).data
          let visible = 0
          for (let j=3;j<rgba.length;j+=4) {
            if (!rgba[j]) continue
            const x=(j>>2)%width, y=Math.floor((j>>2)/width)
            if (x<2 || y<2 || x>=width-2 || y>=height-2)
              throw Error('Clipped '+w.name+' view '+i)
            visible++
          }
          if (visible<3500) throw Error('Missing '+w.name+' view '+i)
        }
        if (previewModel(w,-1)!==previewModel(w,views-1)) throw Error('Cache key did not wrap')
      }
      const run = pilot(game,'Arcade',24,0,{slot,control:(s,i)=>s.ticks<320 ?
        {...i,x:640,y:286,fire:s.ticks===240} : i})
      const read = verify(run)
      const state = read(241)
      if (state.slot!==slot || state.shots!==1) throw Error('Missing test volley')
      stats.push([w.name,m.faces.length,state.effects.filter(e=>e.kind==='shot').length])
      for (const width of [1280,960]) {
        const v = surface(width,width*9/16)
        const k = width/1280
        function frame(tick,reduced) {
          const s = read(tick), before = JSON.stringify(s)
          render(v,s,true,false,reduced)
          if (JSON.stringify(s)!==before) throw Error('Presentation changed state')
          return v.canvas.toDataURL()
        }
        for (const reduced of [false,true]) {
          const fired = frame(241,reduced)
          read(0)
          if (fired!==frame(241,reduced)) throw Error('Recoil seek mismatch')
          if (width===1280 && !reduced)
            salvo.drawImage(v.canvas, (slot%2)*480, Math.floor(slot/2)*270, 480, 270)
          if (current) {
            const aim = structuredClone(read(241))
            traces(v,aim,reduced,k)
            // Recoil and steering change the origin, never the resolved endpoints.
            for (let i=0;i<7;i++) step(aim,{x:950,y:196,guard:!pier})
            traces(v,aim,reduced,k)
          }
          if (reduced) continue
          frame(240,false)
          const dx = width===1280?535:830
          c.drawImage(v.canvas,(pier?808:640)*k-142,(pier?600:440)*k-93,284,186,dx,top+8,284,186)
        }
      }
    }
    const encode = ctx => ctx.canvas.toDataURL('image/webp',0.93).split(',')[1]
    data[game] = {sheet:encode(c), volley:encode(salvo), stats}
  }
  return data
}
