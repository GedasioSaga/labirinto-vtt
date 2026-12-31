// Escolhe os testes de código do TESTE CURTO: o que decide se uma mudança entra na main (27/12/2026).
//
//   node .github/testes/escolher-curto.cjs --base <commit> --parte 1 --partes 4
//
// Escreve em stdout os arquivos desta máquina, separados por espaço, e em stderr o que ficou de fora.
//
// O teste curto tem teto de 10 minutos, então a escolha tem orçamento de tempo, e não só de arquivos:
//  1. sempre, antes de tudo e fora da conta do que mudou: os de `SEMPRE`;
//  2. sempre: o núcleo que o dono mandou manter (puzzles, minigames, campanha inteira, formato do arquivo, segredos);
//  3. depois, do mais perto para o mais longe da mudança: o teste que mudou, quem importa o arquivo mudado, quem importa
//     quem importa, e assim por diante, até o orçamento acabar.
// O que não coube é contado em voz alta e roda no teste grande (testes.yml). `tempos.json` tem os arquivos demorados.
'use strict'
const { execFileSync } = require('node:child_process')
const fs = require('node:fs')
const path = require('node:path')

const RAIZ = path.resolve(__dirname, '..', '..')
const CLIENTE = path.join(RAIZ, 'client')
const FONTES = path.join(CLIENTE, 'src')

/**
 * Segundos de teste por máquina. Copiar e instalar levam mais 1 minuto; o resto até 9 é folga: a mesma conta de 240 já levou de
 * 270 a 505 s, conforme a máquina do dia. Por isso, em 31/12/2026, 3 máquinas de 240 viraram 4 de 190: a soma cresceu um pouco.
 */
const ORCAMENTO_POR_MAQUINA = 190
/** Medido em 27/12/2026: 405 arquivos em 330 a 460 s por máquina, com 4 processadores. */
const CUSTO_DE_ABRIR = 1
const TESTES_AO_MESMO_TEMPO = 3
/** Arquivo que sozinho passa disto só roda se ele mesmo mudou. */
const DEMORADO_S = 40

/**
 * O que `quemImporta` não enxerga: a pureza da nuvem lê os arquivos do disco em vez de importá-los, então nenhuma mudança chegava a
 * ela, e em 29/12/2026 ela ficou vermelha duas vezes na main com este teste verde. Medido na máquina daqui: 7 a 11 s.
 */
const SEMPRE = ['src/lib/nuvem/pureza.test.ts']
const NUCLEO = /puzzle|minigame|fechadura|alquimia|cassino|campanhaInteira|versaoDoFormato|nemONomeChega|voltaDaQueda/i
const EH_TESTE = /\.test\.tsx?$/
/**
 * O retrato do HTML inteiro do app (feito para a arrumação de 12/2026) muda a cada botão novo e daria conflito entre todas as
 * mudanças em paralelo: fica no teste grande, que continua cobrando. `plantaAntes` é cópia velha, fora do git.
 */
const FORA = /caracterizacao\.test\.|plantaAntes\//

const barra = (p) => p.replace(/\\/g, '/')

function arquivosDe(pasta) {
  const achados = []
  for (const item of fs.readdirSync(pasta, { withFileTypes: true })) {
    const inteiro = path.join(pasta, item.name)
    if (item.isDirectory()) achados.push(...arquivosDe(inteiro))
    else achados.push(barra(path.relative(CLIENTE, inteiro)))
  }
  return achados
}

/** Os globs simples de vitest.projetos.json ("a/b*.test.ts"): os projetos lento e desempenho não entram aqui. */
function foraDoRapido() {
  const projetos = JSON.parse(fs.readFileSync(path.join(CLIENTE, 'vitest.projetos.json'), 'utf8'))
  const globs = [...(projetos.lento ?? []), ...(projetos.desempenho ?? [])].map((item) => item.glob)
  const escapar = (texto) => texto.replace(/[.+^${}()|[\]\\]/g, '\\$&')
  return globs.map((glob) => new RegExp('^' + glob.split('**/').map((p) => escapar(p).replace(/\*/g, '[^/]*')).join('(?:.*/)?') + '$'))
}

const IMPORTA = /(?:from\s*|import\s*\(?\s*|importActual[^(]*\(\s*|vi\.mock\(\s*)['"](\.[^'"]+)['"]/g

/** Quem importa cada arquivo de client/src. */
function quemImporta(arquivos) {
  const existe = new Set(arquivos)
  const donos = new Map()
  const achar = (alvo) => [alvo, `${alvo}.ts`, `${alvo}.tsx`, `${alvo}/index.ts`, `${alvo}/index.tsx`].find((nome) => existe.has(nome))
  for (const arquivo of arquivos) {
    if (!/\.tsx?$/.test(arquivo)) continue
    const texto = fs.readFileSync(path.join(CLIENTE, arquivo), 'utf8')
    for (const [, pedido] of texto.matchAll(IMPORTA)) {
      const alvo = achar(path.posix.normalize(path.posix.join(path.posix.dirname(arquivo), pedido.split('?')[0])))
      if (alvo === undefined) continue
      if (!donos.has(alvo)) donos.set(alvo, new Set())
      donos.get(alvo).add(arquivo)
    }
  }
  return donos
}

/** A distância de cada arquivo até a mudança: 0 é o que mudou, 1 quem importa, 2 quem importa quem importa. */
function distancias(mudados, donos) {
  const longe = new Map(mudados.map((arquivo) => [arquivo, 0]))
  let fila = [...mudados]
  while (fila.length > 0) {
    const proxima = []
    for (const arquivo of fila) {
      for (const dono of donos.get(arquivo) ?? []) {
        if (longe.has(dono)) continue
        longe.set(dono, longe.get(arquivo) + 1)
        proxima.push(dono)
      }
    }
    fila = proxima
  }
  return longe
}

/** Escolhe e reparte. Pura: recebe tudo pronto, para o teste não precisar do repositório. */
function escolher({ testes, longe, tempos, partes }) {
  const custo = (arquivo) => CUSTO_DE_ABRIR + (tempos[arquivo] ?? 0) / TESTES_AO_MESMO_TEMPO
  const ordem = (arquivo) => (SEMPRE.includes(arquivo) ? -1 : longe.get(arquivo) === 0 ? 0 : NUCLEO.test(arquivo) ? 0.5 : (longe.get(arquivo) ?? Infinity))
  const candidatos = testes
    .filter((arquivo) => ordem(arquivo) !== Infinity)
    .sort((a, b) => ordem(a) - ordem(b) || custo(a) - custo(b) || (a < b ? -1 : 1))
  const maquinas = Array.from({ length: partes }, () => ({ arquivos: [], gasto: 0 }))
  const fora = []
  for (const arquivo of candidatos) {
    const demorado = (tempos[arquivo] ?? 0) > DEMORADO_S && ordem(arquivo) > 0
    const maquina = maquinas.reduce((a, b) => (b.gasto < a.gasto ? b : a))
    if (demorado || maquina.gasto + custo(arquivo) > ORCAMENTO_POR_MAQUINA) { fora.push(arquivo); continue }
    maquina.arquivos.push(arquivo)
    maquina.gasto += custo(arquivo)
  }
  return { maquinas, fora }
}

function mudadosDesde(base) {
  if (!/^[0-9a-f]{7,40}$/.test(base ?? '') || /^0+$/.test(base)) return []
  const saida = execFileSync('git', ['diff', '--name-only', '--no-renames', base, 'HEAD', '--', 'client/src'], { cwd: RAIZ, encoding: 'utf8', maxBuffer: 1 << 28 })
  return saida.split('\n').filter(Boolean).map((linha) => linha.replace(/^client\//, ''))
}

function principal() {
  const valor = (nome) => { const i = process.argv.indexOf(nome); return i < 0 ? undefined : process.argv[i + 1] }
  const partes = Number(valor('--partes') ?? 1)
  const parte = Number(valor('--parte') ?? 1)
  const arquivos = arquivosDe(FONTES)
  const lentos = foraDoRapido()
  const testes = arquivos.filter((a) => EH_TESTE.test(a) && !FORA.test(a) && !lentos.some((glob) => glob.test(a)))
  const mudados = mudadosDesde(valor('--base'))
  const tempos = JSON.parse(fs.readFileSync(path.join(__dirname, 'tempos.json'), 'utf8'))
  const { maquinas, fora } = escolher({ testes, longe: distancias(mudados, quemImporta(arquivos)), tempos, partes })
  const minha = maquinas[parte - 1]
  const total = maquinas.reduce((soma, m) => soma + m.arquivos.length, 0)
  console.error(`mudaram ${mudados.length} arquivos de client/src; ${total} arquivos de teste escolhidos em ${partes} máquinas; ${fora.length} ligados à mudança ficaram para o teste grande`)
  if (fora.length > 0) console.error(`os primeiros que ficaram de fora: ${fora.slice(0, 15).join(', ')}`)
  console.error(`esta máquina: ${minha.arquivos.length} arquivos, ${Math.round(minha.gasto)} s previstos`)
  process.stdout.write(minha.arquivos.join(' '))
}

module.exports = { escolher, distancias, SEMPRE }
if (require.main === module) principal()
