// Quanto cada programa demora para compilar no tradutor do navegador. Rodar da raiz do repositório:
//   node docs/design/animacoes-de-lugar/fonte/ferramentas/compilar.mjs [programa,...]
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { PROGRAMAS_BASE, VERTICE_PECA, VERTICE_TELA } from '../pintura/base.js'
import { encenar } from '../conta/encenar.js'
import { ESTILOS, PROGRAMAS } from '../estilos/indice.js'

const fontes = { ...PROGRAMAS_BASE, ...PROGRAMAS }
const usados = new Set()
const tons = { sombra: [0.1, 0.1, 0.1], luz: [0.8, 0.8, 0.8], vivo: [0.6, 0.5, 0.4], brilho: 0.5 }
for (const e of ESTILOS) {
  const c = encenar(e, { W: 1920, H: 1080, proporcao: 1.6, tons, opcoes: { nome: 'a', linha: 'b' } })
  for (const p of [...c.assados, ...[0.04, 0.2, 0.36, 0.5, 0.62, 0.78, 1].flatMap((u) => c.quadro(u * c.duracaoS).passos)]) usados.add(p.s ? `${p.p}+` : p.p)
}
const arq = path.join(os.tmpdir(), `programas-${process.pid}.json`)
fs.writeFileSync(arq, JSON.stringify(Object.fromEntries([...usados].map((q) => [q, [q.endsWith('+') ? VERTICE_PECA : VERTICE_TELA, fontes[q.replace('+', '')]]]))))
const { status } = spawnSync('python', [path.join(path.dirname(fileURLToPath(import.meta.url)), 'compilar.py'), arq, ...process.argv.slice(2)], { stdio: 'inherit' })
fs.rmSync(arq, { force: true })
process.exitCode = status
