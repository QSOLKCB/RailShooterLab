// Run with Bun. Inline every runtime asset, including both OFL notices.
import { join } from 'node:path'
const root = join(import.meta.dir, '..')
// Bun labels bundled modules relative to the working directory.
process.chdir(root)
const read = async (file) => Bun.file(join(root, 'site', file)).text()
async function inline(source) {
  for (const [url, ext] of source.matchAll(/assets\/[\w-]+\.(webp|svg|woff2)/g)) {
    const mime = { woff2: 'font/woff2', webp: 'image/webp', svg: 'image/svg+xml' }[ext]
    const bytes = await Bun.file(join(root, 'site', url)).arrayBuffer()
    source = source.replaceAll(url, 'data:' + mime + ';base64,' + Buffer.from(bytes).toString('base64'))
  }
  return source
}
const result = await Bun.build({
  entrypoints: [join(root, 'site/src/main.js')],
  format: 'iife',
  target: 'browser',
})
if (!result.success) throw new AggregateError(result.logs)
const js = await result.outputs[0].text()
const css = await read('style.css')
const licenses = await Promise.all(['Russo', 'Space'].map((name) => read('assets/' + name + '-OFL.txt')))
const html = (await read('index.html'))
  .replace('<link rel="stylesheet" href="style.css">', () => '<style>' + css + '</style>')
  .replace(
    '<script type="module" src="src/main.js"></script>',
    () => '<script>' + js.replaceAll('</script', '<\\/script') + '</script>',
  )
const notes = await Promise.all(['NOTICE', 'LICENSE'].map((name) => Bun.file(join(root, name)).text()))
if (html.includes('src="src/main.js"') || html.includes('href="style.css"')) throw Error('Inline tags changed')
const packed = await inline(html)
const out = join(root, 'build/RailShooterLab.html')
await Bun.write(
  out,
  packed +
    '\n<!-- Rail Shooter Lab · QSOL-IMC\n' +
    [...notes, ...licenses].join('\n').replaceAll('--', '- -') +
    '\n-->\n',
)
console.log(out, Bun.file(out).size)
