// O gráfico do movimento: quanto a imagem muda a cada 0,1 s e quanto o som pesa no mesmo instante, um painel por animação. Sem navegador.
// Rodar da raiz do repositório: node docs/design/animacoes-de-lugar/fonte/ferramentas/grafico.mjs <saida.jpg> [lugar]
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { ESTILOS } from '../estilos/indice.js'
import { somInteiro } from '../som/sons.js'
import { TAXA } from '../som/instrumentos.js'
import { roteiro } from './roteiro.mjs'

const AQUI = path.dirname(fileURLToPath(import.meta.url))
const sharp = createRequire(import.meta.url)(path.resolve(AQUI, '..', '..', '..', '..', '..', 'node_modules', 'sharp'))
const [saida, foto = 'vale'] = process.argv.slice(2)
const PASSO_S = 0.1
const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'grafico-'))
const paineis = []
try {
  for (const e of ESTILOS) {
    const D = e.info.duracaoS
    const n = Math.round(D / PASSO_S)
    const r = await roteiro({ qual: e.apelido, foto, W: 1920, H: 1080, sharp, fotos: path.join(AQUI, '..', 'lugares'), us: Array.from({ length: n + 1 }, (_, i) => Math.min(1, (i * PASSO_S) / D)), opcoes: {} })
    const [arq, folha] = [path.join(pasta, 'r.json'), path.join(pasta, `${e.apelido}.png`)]
    fs.writeFileSync(arq, JSON.stringify({ ...r, largura: 240, colunas: 10, folha: true }))
    execFileSync('python', [path.join(AQUI, 'olhar.py'), arq, folha])
    const [esq] = somInteiro(e, {})
    const som = Array.from({ length: n }, (_, i) => { let s = 0; const [a, b] = [i, i + 1].map((x) => Math.min(esq.length, Math.round(x * PASSO_S * TAXA))); for (let j = a; j < b; j++) s += esq[j] ** 2; return Math.sqrt(s / Math.max(1, b - a)) })
    paineis.push({ nome: e.info.nome, D, forte: e.info.forte * D, folha, n, som })
    process.stdout.write('.')
  }
  fs.writeFileSync(path.join(pasta, 'p.json'), JSON.stringify({ paineis, passo: PASSO_S }))
  console.log(`\n${execFileSync('python', [path.join(AQUI, 'grafico.py'), path.join(pasta, 'p.json'), saida], { encoding: 'utf8' })}`)
} finally { fs.rmSync(pasta, { recursive: true, force: true }) }
