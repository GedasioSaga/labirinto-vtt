// Ver uma animação em quadros parados, sem abrir navegador (pinta com o olhar.py). Rodar da raiz do repositório:
//   node docs/design/animacoes-de-lugar/fonte/ferramentas/olhar.mjs lugares                        pinta de novo os lugares de prova
//   node .../olhar.mjs <animação|todas> <lugar|sem> <saida.jpg> [u1,u2,...] [--palco 1920x1080] [--largura 480] [--material nome] [--opcoes {json}]
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { VERTICE_PECA, VERTICE_TELA } from '../pintura/base.js'
import { quadroDeSorteio } from '../conta/planos.js'
import { LUGARES } from './lugares.js'
import { crua } from './roteiro.mjs'

const AQUI = path.dirname(fileURLToPath(import.meta.url))
const FOTOS = path.join(AQUI, '..', 'lugares')
const RAIZ = path.resolve(AQUI, '..', '..', '..', '..', '..')
const sharp = createRequire(import.meta.url)(path.join(RAIZ, 'node_modules', 'sharp'))
const pintar = (roteiro, saida) => {
  const arq = path.join(os.tmpdir(), `olhar-${process.pid}.json`)
  fs.writeFileSync(arq, JSON.stringify(roteiro))
  try { process.stdout.write(execFileSync('python', [path.join(AQUI, 'olhar.py'), arq, saida], { encoding: 'utf8', maxBuffer: 1e8 })) } catch (e) { process.stdout.write(String(e.stdout ?? e)); process.exitCode = 1 } finally { fs.rmSync(arq, { force: true }) }
}
const opcao = (nome, padrao) => { const i = process.argv.indexOf(`--${nome}`); return i < 0 ? padrao : process.argv[i + 1] }
const [qual, foto = 'vale', saida = 'olhar.jpg', quando] = process.argv.slice(2)

if (qual === 'lugares') {
  const so = process.argv[3]
  for (const [nome, l] of Object.entries(LUGARES)) {
    if (so && so !== nome) continue
    const png = path.join(os.tmpdir(), `lugar-${nome}.png`)
    pintar({ W: l.w, H: l.h, verticeTela: VERTICE_TELA, verticePeca: VERTICE_PECA, programas: { l: l.frag }, comuns: { uPt: 1, uSemente: 0 }, texturasComuns: { uBranco: 'branco' }, texturas: {}, assados: [], quadros: [{ rotulo: nome, texturas: { branco: crua(quadroDeSorteio(), 256) }, assados: [], comuns: {}, passos: [{ p: 'l', mistura: 'cheia' }] }] }, png)
    if (process.exitCode) break
    await sharp(png).webp({ quality: 78, effort: 6 }).toFile(path.join(FOTOS, `${nome}.webp`))
    fs.rmSync(png)
    console.log(nome, Math.round(fs.statSync(path.join(FOTOS, `${nome}.webp`)).size / 1024), 'KB')
  }
} else {
  const { roteiro } = await import('./roteiro.mjs')
  const [W, H] = opcao('palco', '1920x1080').split('x').map(Number)
  const r = await roteiro({ qual, foto, W, H, sharp, fotos: FOTOS, us: quando?.startsWith('--') || !quando ? null : quando.split(',').map(Number), material: opcao('material', null), opcoes: JSON.parse(opcao('opcoes', '{}')) })
  pintar({ ...r, largura: Number(opcao('largura', '480')), colunas: Number(opcao('colunas', '4')), folha: r.quadros.length > 1 }, saida)
}
