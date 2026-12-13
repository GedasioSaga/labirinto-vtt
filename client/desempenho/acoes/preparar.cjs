#!/usr/bin/env node
'use strict'
/*
 * PREPARAR A MEDIÇÃO (0.6.39): as cópias dos mapas e os dois builds (antes e depois). Rode da raiz do repositório.
 *
 *   node client/desempenho/acoes/preparar.cjs --mapas                          # só as cópias (segundos)
 *   node scripts/pesado.cjs -- node client/desempenho/acoes/preparar.cjs --builds --lados antes     # antes de consertar
 *   node scripts/pesado.cjs -- node client/desempenho/acoes/preparar.cjs --builds --lados depois    # depois de consertar
 *   node client/desempenho/acoes/preparar.cjs --limpar                         # apaga fontes, builds e cópias do %TEMP%
 *
 * OPÇÕES
 *   --lados antes,depois     quais lados construir
 *   --antes <ref>            código do lado "antes"  (padrão 4f087afb4; `arvore` = o que está na pasta agora)
 *   --depois <ref>           código do lado "depois" (padrão arvore)
 *   --origem <pasta>         a cópia de segurança dos mapas (só leitura)
 *
 * O QUE FAZ
 *   Mapas: procura na cópia de segurança o map.json com 1.321, 442, 240, 152 e 124 paredes e copia a pasta de cada um
 *   para %TEMP%/labirinto-desempenho/mapas/p<paredes>. Pasta que guarda OUTRA cena (outro map.json) fica de fora. O SHA256
 *   de cada arquivo da origem fica em %TEMP%/labirinto-desempenho/mapas/origem.json, fora do repositório.
 *
 *   Builds: cada lado sai do seu código, em %TEMP%/labirinto-desempenho/lados/: `dist-<lado>` (produção com a sonda,
 *   VITE_LAB_SONDA=1, sem minificar) e `recorte-<lado>.cjs` (a sessão do mestre num pacote só, para o recorte-puro.cjs).
 *   O commit antigo sai com `git archive` para uma pasta do %TEMP%, sem worktree. A junção `node_modules` de lá aponta
 *   para o node_modules do repositório e só existe durante o build: quem apagar a pasta depois não alcança o de verdade.
 */
const { spawnSync } = require('node:child_process')
const crypto = require('node:crypto')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const c = require('./comum.cjs')

const ORIGEM = path.join(os.homedir(), 'Documents', 'Labirinto-copias', '2026-12-13-antes-da-0.6.39', 'maps')
const NODE_MODULES = path.join(c.RAIZ, 'node_modules')
/** O que o build do editor lê do repositório: o client e os PNG do Desenhado (src/texturas/desenhado/arquivos.ts). */
const CAMINHOS_DO_BUILD = ['client', 'godot/desenhado/exportado', 'package.json']

const args = c.lerArgs(
  process.argv.slice(2),
  { mapas: false, builds: false, limpar: false, lados: c.LADOS, antes: c.REF_ANTES, depois: 'arvore', origem: ORIGEM },
  __filename,
)

const sha256 = (arquivo) => crypto.createHash('sha256').update(fs.readFileSync(arquivo)).digest('hex')

// ---------------------------------------------------------------- mapas

/** As pastas com um map.json, em qualquer profundidade. */
function pastasComMapa(pasta) {
  const achadas = fs.existsSync(path.join(pasta, 'map.json')) ? [pasta] : []
  for (const item of fs.readdirSync(pasta, { withFileTypes: true })) if (item.isDirectory()) achadas.push(...pastasComMapa(path.join(pasta, item.name)))
  return achadas
}

/** Copia os arquivos da pasta e as subpastas que não guardam outra cena. Devolve `{ caminho relativo: sha256 da origem }`. */
function copiarPasta(origem, destino, prefixo = '') {
  fs.mkdirSync(destino, { recursive: true })
  const somas = {}
  for (const item of fs.readdirSync(origem, { withFileTypes: true })) {
    const de = path.join(origem, item.name)
    const para = path.join(destino, item.name)
    if (item.isDirectory()) {
      if (pastasComMapa(de).length === 0) Object.assign(somas, copiarPasta(de, para, `${prefixo}${item.name}/`))
      continue
    }
    if (!item.isFile()) continue
    const soma = sha256(de)
    fs.copyFileSync(de, para)
    if (sha256(para) !== soma) throw new Error(`a cópia de ${prefixo}${item.name} saiu diferente da origem`)
    somas[`${prefixo}${item.name}`] = soma
  }
  return somas
}

function prepararMapas() {
  if (!fs.existsSync(args.origem)) throw new Error(`a cópia de segurança não está em ${args.origem}`)
  const porParedes = new Map()
  for (const pasta of pastasComMapa(args.origem)) {
    const arquivo = path.join(pasta, 'map.json')
    let paredes
    try {
      paredes = JSON.parse(fs.readFileSync(arquivo, 'utf8')).walls.length
    } catch {
      continue // map.json que não abre não é nenhum dos cinco
    }
    porParedes.set(paredes, [...(porParedes.get(paredes) ?? []), pasta])
  }
  const registro = {}
  for (const paredes of c.PAREDES) {
    const candidatas = porParedes.get(paredes) ?? []
    if (candidatas.length === 0) throw new Error(`nenhum mapa com ${paredes} paredes na origem`)
    // Mais de um com a mesma contagem: fica o maior arquivo, e o registro diz quantos eram.
    const [escolhida] = [...candidatas].sort((a, b) => fs.statSync(path.join(b, 'map.json')).size - fs.statSync(path.join(a, 'map.json')).size)
    const destino = c.pastaDoMapa(paredes)
    fs.rmSync(destino, { recursive: true, force: true })
    const somas = copiarPasta(escolhida, destino)
    registro[`p${paredes}`] = { origem: escolhida, candidatas_com_a_mesma_contagem: candidatas.length, sha256: somas }
    console.log(`[preparar] p${paredes}: ${Object.keys(somas).length} arquivo(s), map.json sha256 ${somas['map.json'].slice(0, 16)}...${candidatas.length > 1 ? ` (${candidatas.length} mapas com essa contagem; ficou o maior)` : ''}`)
  }
  fs.writeFileSync(path.join(c.PASTA_DOS_MAPAS, 'origem.json'), `${JSON.stringify(registro, null, 1)}\n`)
}

// ---------------------------------------------------------------- builds

function rodar(comando, argumentos, opcoes) {
  const r = spawnSync(comando, argumentos, { stdio: 'inherit', ...opcoes })
  if (r.error) throw r.error
  if (r.status !== 0) throw new Error(`${path.basename(comando)} saiu com ${r.status}`)
}

const ehJuncao = (caminho) => fs.lstatSync(caminho, { throwIfNoEntry: false })?.isSymbolicLink() === true

/** Tira a junção sem entrar nela (o alvo é o node_modules de verdade do repositório). */
function tirarJuncao(fonte) {
  const juncao = path.join(fonte, 'node_modules')
  if (ehJuncao(juncao)) fs.unlinkSync(juncao)
}

/** O código do lado numa pasta: a própria árvore, ou o commit aberto no %TEMP%. */
function abrirFonte(lado, ref, commit) {
  if (ref === 'arvore') return c.RAIZ
  const fonte = path.join(c.PASTA_DOS_LADOS, `fonte-${lado}`)
  const marca = path.join(fonte, '.commit')
  if (fs.existsSync(marca) && fs.readFileSync(marca, 'utf8') === commit) return fonte
  tirarJuncao(fonte)
  fs.rmSync(fonte, { recursive: true, force: true })
  fs.mkdirSync(fonte, { recursive: true })
  const pacote = path.join(c.PASTA_DOS_LADOS, `fonte-${lado}.tar`)
  console.log(`[preparar] ${lado}: abrindo ${commit.slice(0, 9)} em ${fonte}`)
  rodar('git', ['-C', c.RAIZ, 'archive', '--format=tar', `--output=${pacote}`, commit, ...CAMINHOS_DO_BUILD])
  // O tar do Windows (bsdtar): o do Git Bash lê "C:" como nome de máquina.
  const tar = process.platform === 'win32' ? path.join(process.env.SystemRoot ?? 'C:/Windows', 'System32', 'tar.exe') : 'tar'
  rodar(tar, ['-xf', pacote, '-C', fonte])
  fs.rmSync(pacote)
  fs.writeFileSync(marca, commit)
  return fonte
}

function construirDist(lado, fonte) {
  const dist = path.join(c.PASTA_DOS_LADOS, `dist-${lado}`)
  console.log(`[preparar] ${lado}: build de produção com a sonda em ${dist}`)
  // O mesmo build do scripts/medir-desempenho.cjs.
  rodar(process.execPath, [path.join(NODE_MODULES, 'vite', 'bin', 'vite.js'), 'build', '--outDir', dist, '--emptyOutDir', '--sourcemap', '--minify', 'false', '--logLevel', 'warn'], {
    cwd: path.join(fonte, 'client'),
    env: { ...process.env, VITE_LAB_SONDA: '1', NODE_OPTIONS: process.env.NODE_OPTIONS ?? '--max-old-space-size=8192' },
  })
  return dist
}

/** A sessão do mestre e as contas do recorte num pacote de Node (só `lib/`, `types/` e `regras/`: nem React nem Pixi). */
function construirRecorte(lado, fonte) {
  const saida = path.join(c.PASTA_DOS_LADOS, `recorte-${lado}.cjs`)
  const esbuild = require(path.join(NODE_MODULES, 'esbuild'))
  esbuild.buildSync({
    stdin: {
      contents: [
        "export { createHostSession } from './net/hostSession'",
        "export { filterMapForPlayer } from './lib/fogFilter'",
        "export { buildFloorOutline, mapFloorClip } from './lib/floorContour'",
        "export { deserializeMap } from './lib/mapFile'",
      ].join('\n'),
      resolveDir: path.join(fonte, 'client', 'src'),
      sourcefile: 'entrada-do-recorte.ts',
      loader: 'ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node20',
    outfile: saida,
    nodePaths: [NODE_MODULES],
    // Imagem e folha de estilo não entram em conta nenhuma do recorte.
    loader: { '.png': 'empty', '.webp': 'empty', '.jpg': 'empty', '.svg': 'empty', '.css': 'empty' },
    define: { 'import.meta.env': JSON.stringify({ DEV: false, PROD: true, MODE: 'production', BASE_URL: '/' }) },
    logLevel: 'warning',
  })
  return saida
}

function prepararLado(lado) {
  const ref = args[lado]
  const marca = c.marcaDoRef(ref)
  const fonte = abrirFonte(lado, ref, marca.commit)
  const juncao = path.join(fonte, 'node_modules')
  const precisaDeJuncao = fonte !== c.RAIZ
  const inicio = Date.now()
  try {
    if (precisaDeJuncao) {
      tirarJuncao(fonte)
      fs.symlinkSync(NODE_MODULES, juncao, 'junction')
    }
    const recorte = construirRecorte(lado, fonte)
    const dist = construirDist(lado, fonte)
    fs.writeFileSync(c.arquivoDoLado(lado), `${JSON.stringify({ lado, marca, dist, recorte, feito_em: new Date().toISOString() }, null, 1)}\n`)
  } finally {
    if (precisaDeJuncao) tirarJuncao(fonte)
  }
  console.log(`[preparar] ${lado}: ${marca.commit.slice(0, 9)}${marca.suja ? ' + mudanças por commitar' : ''}, pronto em ${Math.round((Date.now() - inicio) / 1000)} s`)
}

// ---------------------------------------------------------------- limpar

/** Só as pastas que este roteiro cria, e a junção primeiro. */
function limpar() {
  for (const lado of c.LADOS) tirarJuncao(path.join(c.PASTA_DOS_LADOS, `fonte-${lado}`))
  for (const pasta of [c.PASTA_DOS_LADOS, c.PASTA_DOS_MAPAS]) fs.rmSync(pasta, { recursive: true, force: true })
  console.log('[preparar] fontes, builds e cópias apagados do %TEMP%')
}

function main() {
  if (!args.mapas && !args.builds && !args.limpar) throw new Error('diga --mapas, --builds ou --limpar (veja --help)')
  if (args.limpar) return limpar()
  if (args.mapas) prepararMapas()
  if (args.builds) {
    // Só os builds pesam no disco (perto de 1 GB os dois lados); as cópias dos mapas são alguns MB.
    console.log(`[preparar] ${c.exigirDisco()} GB livres`)
    fs.mkdirSync(c.PASTA_DOS_LADOS, { recursive: true })
    for (const lado of args.lados) {
      if (!c.LADOS.includes(lado)) throw new Error(`lado desconhecido: ${lado}`)
      prepararLado(lado)
    }
  }
}

try {
  main()
} catch (erro) {
  console.error(`[preparar] ${erro.message}`)
  process.exit(1)
}
