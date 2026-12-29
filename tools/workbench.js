// One UTF-8 JSON request and one response per line, including invalid lines.
// Do not read an entire pipe into memory or wait for EOF between commands.
import { createAgent, protocol } from './agent.js'
import { maxBytes } from '../site/src/tape.js'

export async function* requests(stream) {
  const decoder = new TextDecoder('utf-8', { fatal: true })
  let size = 0, bytes = new Uint8Array(4096)
  function parse() {
    const error = (code, message) => ({ format: protocol, op: null, ok: false, error: { code, message } })
    if (size > maxBytes) return { reply: error('size', 'Request exceeds 16 MiB.') }
    try {
      return { data: JSON.parse(decoder.decode(bytes.subarray(0, size))) }
    } catch {
      return { reply: error('json', 'Expected a UTF-8 JSON object on one line.') }
    }
  }
  for await (const chunk of stream) {
    for (let start = 0; start < chunk.length;) {
      const lf = chunk.indexOf(10, start)
      const end = lf < 0 ? chunk.length : lf
      const length = size + end - start
      if (length <= maxBytes) {
        if (length > bytes.length) {
          const grown = new Uint8Array(Math.min(maxBytes, Math.max(length, 2 * bytes.length)))
          grown.set(bytes)
          bytes = grown
        }
        bytes.set(chunk.subarray(start, end), size)
      }
      size = length
      if (lf < 0) break
      yield parse()
      size = 0
      start = lf + 1
    }
  }
  if (size) yield parse()
}

if (import.meta.main) {
  const send = createAgent()
  for await (const { data, reply } of requests(Bun.stdin.stream())) {
    const line = JSON.stringify(reply ?? send(data)) + '\n'
    await Bun.write(Bun.stdout, line)
  }
}
