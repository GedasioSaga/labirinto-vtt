// Mede os catorze sons e guarda cada um em .wav. Rodar da raiz do repositório:
//   node docs/design/animacoes-de-lugar/fonte/ferramentas/ouvir.mjs [pasta para os .wav]
import fs from 'node:fs'
import path from 'node:path'
import { ESTILOS } from '../estilos/indice.js'
import { somInteiro } from '../som/sons.js'
import { TAXA } from '../som/instrumentos.js'
import { estalo, forcaPercebida, pico } from '../som/medir.js'

const pasta = process.argv[2]
const dB = (x) => (20 * Math.log10(Math.max(1e-9, x))).toFixed(1)
function wav([e, d]) {
  const b = Buffer.alloc(44 + e.length * 4)
  b.write('RIFF', 0); b.writeUInt32LE(36 + e.length * 4, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22)
  b.writeUInt32LE(TAXA, 24); b.writeUInt32LE(TAXA * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(e.length * 4, 40)
  for (let i = 0; i < e.length; i++) { b.writeInt16LE(Math.round(e[i] * 32767), 44 + i * 4); b.writeInt16LE(Math.round(d[i] * 32767), 46 + i * 4) }
  return b
}
if (pasta) fs.mkdirSync(pasta, { recursive: true })
console.log('animação          LUFS   pico dB  degrau  pontas   ms para escrever')
for (const [i, e] of ESTILOS.entries()) {
  const t0 = performance.now()
  const s = somInteiro(e, {})
  const ms = performance.now() - t0
  const { degrau, pontas } = estalo(s)
  console.log(e.apelido.padEnd(16), forcaPercebida(s).toFixed(1).padStart(6), dB(pico(s)).padStart(8), degrau.toFixed(3).padStart(7), pontas.toFixed(4).padStart(7), ms.toFixed(0).padStart(8))
  if (pasta) fs.writeFileSync(path.join(pasta, `${String(i + 1).padStart(2, '0')}-${e.apelido}.wav`), wav(s))
}
