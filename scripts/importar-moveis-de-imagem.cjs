#!/usr/bin/env node
// IMPORTAR OS MÓVEIS DE IMAGEM DAS 8 SALAS (20/12/2026): lê os `.json` e os PNG do estúdio
// (`~/jogos/texturas-labirinto/exportado/<sala>-lote1` e `-lote2`) e a curadoria
// (`scripts/importar-moveis-de-imagem.curadoria.cjs`) e GERA:
//   - `client/src/lib/mobilia/doMovelDeImagem/ids.ts` (os ids, sem import: `tipos.ts` os lê);
//   - `client/src/lib/mobilia/doMovelDeImagem/<sala>.ts` (os dados de cada sala) e `todos.ts` (as 8 juntas);
//   - os PNG em `client/src/texturas/moveisDeImagem/imagens/<id>.png`;
//   - a PINTURA de quem tem cor à escolha (a Marinha, 25/12/2026), em `client/src/texturas/moveisDeImagem/pintura/`: a
//     máscara (`<id>.mascara.png`) e as outras versões (`<id>.<versao>.png`);
//   - a parte gerada de `client/src/texturas/moveisDeImagem/imagens/CREDITOS.md` (depois do marcador).
// A taverna, lote 1, já entrou à mão (3c4d48d19) e não é tocada. Os da lista FORA da curadoria não entram.
//
// Uso: node scripts/importar-moveis-de-imagem.cjs [--estudio <pasta exportado>] [--conferir]
//   --conferir: só valida e diz o que faria, sem escrever nada.
'use strict'

const fs = require('fs')
const os = require('os')
const path = require('path')
const { SALAS, FORA, JA_ENCAIXADOS } = require('./importar-moveis-de-imagem.curadoria.cjs')

const RAIZ = path.resolve(__dirname, '..')
const PASTA_DOS_DADOS = path.join(RAIZ, 'client/src/lib/mobilia/doMovelDeImagem')
const PASTA_DAS_IMAGENS = path.join(RAIZ, 'client/src/texturas/moveisDeImagem/imagens')
const PASTA_DA_PINTURA = path.join(RAIZ, 'client/src/texturas/moveisDeImagem/pintura')
const CREDITOS = path.join(PASTA_DAS_IMAGENS, 'CREDITOS.md')
const TIPOS = path.join(RAIZ, 'client/src/lib/mobilia/tipos.ts')
const MARCADOR = '<!-- GERADO por scripts/importar-moveis-de-imagem.cjs: daqui para baixo, não edite à mão -->'

/** A convenção do estúdio: px por casa e a margem em volta, em casas. */
const PX_POR_CASA = 128
const MARGEM_EM_CASAS = 0.125
/** Folga do arredondamento do estúdio, em px. */
const FOLGA_PX = 1
/** Ids por linha nas listas geradas. */
const IDS_POR_LINHA = 5
/** O PNG RGBA de 8 bits: profundidade 8, tipo de cor 6. */
const PROFUNDIDADE_RGBA = 8
const COR_RGBA = 6

const LADOS = ['norte', 'sul', 'leste', 'oeste']
/** Como cada sala se escreve nos nomes gerados: o título, a preposição e o nome em código. */
const NOMES = {
  taverna: { titulo: 'Taverna', de: 'da', codigo: 'Taverna' },
  salaDeEstar: { titulo: 'Sala de estar', de: 'da', codigo: 'SalaDeEstar' },
  quarto: { titulo: 'Quarto', de: 'do', codigo: 'Quarto' },
  cozinha: { titulo: 'Cozinha', de: 'da', codigo: 'Cozinha' },
  banheiro: { titulo: 'Banheiro', de: 'do', codigo: 'Banheiro' },
  loja: { titulo: 'Loja', de: 'da', codigo: 'Loja' },
  adega: { titulo: 'Adega', de: 'da', codigo: 'Adega' },
  oficina: { titulo: 'Oficina', de: 'da', codigo: 'Oficina' },
  marinha: { titulo: 'Marinha', de: 'da', codigo: 'Marinha' },
  cassino: { titulo: 'Cassino', de: 'do', codigo: 'Cassino' },
}

function argumento(nome) {
  const i = process.argv.indexOf(nome)
  return i >= 0 ? process.argv[i + 1] : undefined
}

const ESTUDIO = argumento('--estudio') ?? path.join(os.homedir(), 'jogos/texturas-labirinto/exportado')
const SO_CONFERIR = process.argv.includes('--conferir')

const camel = (nome) => nome.replace(/-([a-z0-9])/g, (_, c) => c.toUpperCase())
const aspas = (texto) => `'${String(texto).split('\\').join('\\\\').split("'").join("\\'")}'`
const maiusculas = (codigo) => codigo.replace(/([a-z])([A-Z])/g, '$1_$2').toUpperCase()
/** Um valor simples do `.json` (número, texto, objeto) escrito em TypeScript. */
const emTs = (v) => (typeof v === 'string' ? aspas(v) : typeof v === 'object' ? `{ ${Object.entries(v).map(([k, x]) => `${k}: ${emTs(x)}`).join(', ')} }` : String(v))
const lista = (itens) => `[${itens.map(aspas).join(', ')}]`

/** "um banco" / "uma cômoda"; a sigla do começo (TV) fica como está. */
function artigoDe(item) {
  if (item.artigo !== undefined) return item.artigo
  const r = item.rotulo
  const inicio = r.length > 1 && r[1] === r[1].toLowerCase() ? r[0].toLowerCase() + r.slice(1) : r
  return `${item.f ? 'uma' : 'um'} ${inicio}`
}

/** Largura, altura, profundidade e tipo de cor do PNG, pelo cabeçalho. */
function cabecalhoDoPng(arquivo) {
  const b = fs.readFileSync(arquivo)
  if (b.toString('ascii', 12, 16) !== 'IHDR') throw new Error(`${arquivo}: não é PNG`)
  return { w: b.readUInt32BE(16), h: b.readUInt32BE(20), profundidade: b[24], cor: b[25] }
}

/** O lado que encosta, pelo começo do texto do estúdio ("norte (costas a 0)", "oeste (...)"); o resto é solto. */
function ladoQueEncosta(texto) {
  if (typeof texto !== 'string') return null
  const m = /^(norte|sul|leste|oeste)\b/.exec(texto.trim())
  return m !== null && LADOS.includes(m[1]) ? m[1] : null
}

function erro(msg) {
  throw new Error(`importar-moveis-de-imagem: ${msg}`)
}

function lerTiposExistentes() {
  const texto = fs.readFileSync(TIPOS, 'utf8')
  return new Set([...texto.matchAll(/'([A-Za-z0-9_]+)'/g)].map((m) => m[1]))
}

/** Lê e valida tudo; devolve as salas com os móveis prontos para gerar. */
function montar() {
  const existentes = lerTiposExistentes()
  const vistos = new Map()
  const ignorados = []
  const fora = []
  const salas = []
  for (const [chave, sala] of Object.entries(SALAS)) {
    const moveis = []
    for (const lote of ['lote1', 'lote2']) {
      const pasta = `${sala.pasta}-${lote}`
      const dir = path.join(ESTUDIO, pasta)
      // A sala de um lote só (a Marinha) não tem a segunda pasta.
      if (sala[lote] === undefined && !fs.existsSync(dir)) continue
      if (!fs.existsSync(dir)) erro(`falta a pasta do estúdio ${dir}`)
      const itens = sala[lote] ?? []
      const arquivos = fs.readdirSync(dir)
      const jsons = arquivos.filter((a) => a.endsWith('.json'))
      // Nome com ponto no meio (`x.mascara.png`, `x.aberta.png`) é parte de outra peça, não peça solta.
      for (const png of arquivos.filter((a) => /^[^.]+\.png$/.test(a))) if (!jsons.includes(png.replace(/\.png$/, '.json'))) ignorados.push(`${pasta}/${png}`)
      for (const j of jsons) {
        const nome = JSON.parse(fs.readFileSync(path.join(dir, j), 'utf8')).nome
        if (itens.some((i) => i.e === nome)) continue
        if (FORA[nome] !== undefined) fora.push({ pasta, nome, motivo: FORA[nome] })
        else if (chave === 'taverna' && lote === 'lote1' && JA_ENCAIXADOS.includes(nome)) continue
        else erro(`${pasta}/${j}: nem na curadoria, nem FORA`)
      }
      for (const item of itens) {
        const arquivoJson = jsons.find((j) => JSON.parse(fs.readFileSync(path.join(dir, j), 'utf8')).nome === item.e)
        if (arquivoJson === undefined) erro(`${pasta}: a curadoria pede ${item.e}, que o estúdio não tem`)
        const json = JSON.parse(fs.readFileSync(path.join(dir, arquivoJson), 'utf8'))
        const id = item.id ?? camel(json.nome)
        if (!/^[a-z][A-Za-z0-9]*$/.test(id)) erro(`${pasta}/${item.e}: id inválido ${id}`)
        if (existentes.has(id)) erro(`${pasta}/${item.e}: o id ${id} já existe no catálogo (prefixe com a sala na curadoria)`)
        if (vistos.has(id)) erro(`${pasta}/${item.e}: o id ${id} repete ${vistos.get(id)}`)
        vistos.set(id, `${pasta}/${item.e}`)
        if (json.pxPorCasa !== PX_POR_CASA || json.margemCasas !== MARGEM_EM_CASAS) erro(`${pasta}/${item.e}: fora da convenção (128 px por casa, 0,125 de margem)`)
        const png = path.join(dir, json.arquivo)
        const cab = cabecalhoDoPng(png)
        if (cab.profundidade !== PROFUNDIDADE_RGBA || cab.cor !== COR_RGBA) erro(`${pasta}/${json.arquivo}: não é RGBA de 8 bits (sem alfa)`)
        const [lw, lh] = json.casasDaImagem
        const ew = (lw + 2 * MARGEM_EM_CASAS) * PX_POR_CASA
        const eh = (lh + 2 * MARGEM_EM_CASAS) * PX_POR_CASA
        if (Math.abs(cab.w - ew) > FOLGA_PX || Math.abs(cab.h - eh) > FOLGA_PX) erro(`${pasta}/${json.arquivo}: ${cab.w}x${cab.h} px, esperado ${ew}x${eh}`)
        const pintura = []
        if (json.pinta === true) {
          for (const v of [null, ...(json.versoes ?? []).slice(1).map((versao) => versao.id)]) {
            const base = v === null ? json.nome : `${json.nome}.${v}`
            for (const sufixo of v === null ? ['.mascara'] : ['', '.mascara']) {
              const de = path.join(dir, `${base}${sufixo}.png`)
              const c = cabecalhoDoPng(de)
              if (c.w !== cab.w || c.h !== cab.h) erro(`${de}: a máscara e a versão têm o tamanho da imagem`)
              pintura.push({ de, para: `${id}${v === null ? '' : `.${v}`}${sufixo}.png` })
            }
          }
        }
        const encosta = ladoQueEncosta(json.encostaNaParede)
        const onde = item.uso?.papel === 'mesa' ? 'mesa' : encosta !== null ? 'parede' : 'chao'
        moveis.push({ id, item, json, png, pintura, lote: pasta, encosta, onde, artigo: artigoDe(item) })
      }
    }
    salas.push({ chave, ...NOMES[chave], pasta: sala.pasta, moveis })
  }
  return { salas, ignorados, fora }
}

function textoDoMovel(m) {
  const { item, json } = m
  const [w, h] = json.casas
  const [iw, ih] = json.casasDaImagem
  const linhas = [
    `  ${m.id}: {`,
    `    rotulo: ${aspas(item.rotulo)}, artigo: ${aspas(m.artigo)}, tamanho: { largura: ${w}, altura: ${h} }, redonda: ${item.redonda === true},`,
    `    arquivo: ${aspas(`${m.id}.png`)}, casasDaImagem: { largura: ${iw}, altura: ${ih} }, encosta: ${m.encosta === null ? 'null' : aspas(m.encosta)}, onde: ${aspas(m.onde)},`,
    `    grupo: ${aspas(item.grupo)}, epoca: ${aspas(item.epoca)}, glifo: ${aspas(item.glifo)}, lote: ${aspas(m.lote)}, estudio: ${aspas(json.nome)},`,
    `    palavras: ${lista(item.palavras)},`,
  ]
  if (item.uso !== undefined) {
    const u = item.uso
    const lugares = u.lugares === undefined ? '' : `, lugares: ${u.lugares}`
    linhas.push(`    uso: { papel: ${aspas(u.papel)}, frente: ${lista(u.frente)}${lugares} },`)
  }
  if (json.pinta === true) linhas.push('    pinta: true,')
  if (json.paleta !== undefined) linhas.push(`    paleta: ${aspas(json.paleta)},`)
  if (json.fio !== undefined) linhas.push(`    fio: ${aspas(json.fio)},`)
  if (json.alturaDaSombra !== undefined) linhas.push(`    alturaDaSombra: ${json.alturaDaSombra},`)
  if (json.versoes !== undefined) linhas.push(`    versoes: [${json.versoes.map((v) => `{ id: ${aspas(v.id)}, nome: ${aspas(v.nome)} }`).join(', ')}],`)
  if (json.luz !== undefined) linhas.push(`    luz: ${emTs(json.luz)},`)
  if (json.repete !== undefined) linhas.push(`    repete: ${emTs(json.repete)},`)
  if (json.texto !== undefined) linhas.push(`    texto: ${aspas(json.texto)},`)
  if (json.lampadas !== undefined) {
    const { cor, corre, pontos } = json.lampadas
    linhas.push(`    lampadas: { cor: ${aspas(cor)}, corre: ${aspas(corre)}, pontos: [${pontos.map((p) => `[${p.join(', ')}]`).join(', ')}] },`)
  }
  linhas.push('  },')
  return linhas.join('\n')
}

const CABECALHO = (sobre) => `/*
 * GERADO por \`scripts/importar-moveis-de-imagem.cjs\`: não edite à mão (mude a curadoria,
 * \`scripts/importar-moveis-de-imagem.curadoria.cjs\`, e rode o script). ${sobre}
 */
`

function arquivoDaSala(s) {
  const C = maiusculas(s.codigo)
  const de = s.de === 'do' ? 'Do' : 'Da'
  const ids = `Id${de}${s.codigo}`
  return `${CABECALHO(`Os móveis de imagem ${s.de} ${s.titulo.toLowerCase()} (o estúdio em \`~/jogos/texturas-labirinto/exportado/${s.pasta}-lote1\` e \`-lote2\`): a pegada, a imagem e o lado que encosta vêm do \`.json\` do estúdio; o nome, o grupo, a época, as palavras e o uso, da curadoria.`)}import type { DadosDoMovelDeImagem } from './forma'
import type { ${ids} } from './ids'

export const MOVEIS_${s.de.toUpperCase()}_${C}: Readonly<Record<${ids}, DadosDoMovelDeImagem>> = {
${s.moveis.map(textoDoMovel).join('\n')}
}

/** Um valor por móvel ${s.de} ${s.titulo.toLowerCase()}, com a chave exata de cada um (sem cast). */
export function porMovel${de}${s.codigo}<T>(valor: (m: DadosDoMovelDeImagem) => T): Readonly<Record<${ids}, T>> {
  const m = MOVEIS_${s.de.toUpperCase()}_${C}
  return {
${s.moveis.map((m) => `    ${m.id}: valor(m.${m.id}),`).join('\n')}
  }
}
`
}

function linhasDeIds(ids) {
  const linhas = []
  for (let i = 0; i < ids.length; i += IDS_POR_LINHA) linhas.push(`  ${ids.slice(i, i + IDS_POR_LINHA).map(aspas).join(', ')},`)
  return linhas.join('\n')
}

function arquivoDosIds(salas) {
  const blocos = salas.map((s) => {
    const de = s.de === 'do' ? 'Do' : 'Da'
    const C = `IDS_${s.de.toUpperCase()}_${maiusculas(s.codigo)}`
    return `export const ${C} = [\n${linhasDeIds(s.moveis.map((m) => m.id))}\n] as const\nexport type Id${de}${s.codigo} = (typeof ${C})[number]\n`
  })
  const todas = salas.map((s) => `...IDS_${s.de.toUpperCase()}_${maiusculas(s.codigo)}`).join(', ')
  return `${CABECALHO('Os ids dos móveis de imagem das 8 salas, SEM import nenhum: `tipos.ts`, que não importa nada que importe algo, os lê para o `TipoMobilia`.')}
${blocos.join('\n')}
/** Os ids das 8 salas, na ordem das salas e dos lotes. */
export const IDS_DOS_MOVEIS_DAS_SALAS = [${todas}] as const
export type IdDeMovelDasSalas = (typeof IDS_DOS_MOVEIS_DAS_SALAS)[number]
`
}

function arquivoDeTodos(salas) {
  const nome = (s) => ({ de: s.de === 'do' ? 'Do' : 'Da', C: `${s.de.toUpperCase()}_${maiusculas(s.codigo)}` })
  const imports = salas.map((s) => `import { MOVEIS_${nome(s).C}, porMovel${nome(s).de}${s.codigo} } from './${s.chave}'`).join('\n')
  const idsImport = salas.map((s) => `IDS_${nome(s).C}`).join(', ')
  return `${CABECALHO('As 8 salas juntas: os dados, um valor por móvel (`porMovelDasSalas`, a chave exata sem cast) e as salas na ordem.')}import type { DadosDoMovelDeImagem } from './forma'
import { ${idsImport}, IDS_DOS_MOVEIS_DAS_SALAS, type IdDeMovelDasSalas } from './ids'
${imports}

export const MOVEIS_DAS_SALAS: Readonly<Record<IdDeMovelDasSalas, DadosDoMovelDeImagem>> = {
${salas.map((s) => `  ...MOVEIS_${nome(s).C},`).join('\n')}
}

/** Um valor por móvel das 8 salas, com a chave exata de cada um. */
export function porMovelDasSalas<T>(valor: (m: DadosDoMovelDeImagem) => T): Readonly<Record<IdDeMovelDasSalas, T>> {
  return {
${salas.map((s) => `    ...porMovel${nome(s).de}${s.codigo}(valor),`).join('\n')}
  }
}

export function ehMovelDasSalas(tipo: string | undefined): tipo is IdDeMovelDasSalas {
  return IDS_DOS_MOVEIS_DAS_SALAS.some((t) => t === tipo)
}

/** As 8 salas, na ordem, com os ids de cada uma (os testes e a folha de conferência leem). */
export const SALAS_DOS_MOVEIS: readonly { readonly sala: string; readonly ids: readonly IdDeMovelDasSalas[] }[] = [
${salas.map((s) => `  { sala: ${aspas(s.titulo)}, ids: IDS_${nome(s).C} },`).join('\n')}
]
`
}

/** A seção "Referências vistas" do README do lote, sem o caminho da pasta do usuário. */
function referenciasDoReadme(pasta) {
  const arquivo = path.join(ESTUDIO, pasta, 'README.md')
  if (!fs.existsSync(arquivo)) return '(o lote não tem README no estúdio)'
  const linhas = fs.readFileSync(arquivo, 'utf8').split(/\r?\n/)
  const i = linhas.findIndex((l) => /^##\s+Refer/.test(l))
  if (i < 0) return '(o README do lote não lista referências)'
  const fim = linhas.findIndex((l, j) => j > i && /^##\s/.test(l))
  const barra = String.fromCharCode(92)
  return linhas
    .slice(i + 1, fim < 0 ? undefined : fim)
    .join('\n')
    .split(`C:${barra}Users${barra}`).join('~' + barra)
    .replace(/~\\[^\\\s`]+\\/g, '~\\')
    .replace(/C:\/Users\/[^/\s`]+\//g, '~/')
    .replace(/^###/gm, '####')
    .trim()
}

function textoDosCreditos(salas, ignorados, fora) {
  const partes = [
    MARCADOR,
    '',
    '## As 8 salas, lotes 1 e 2 (encaixados em 20/12/2026)',
    '',
    'Aprovação: o dono viu as 8 folhas do lote 2 e disse "gostei de tudo pode aplicar tudo" (20/12/2026). Os lotes 1 da',
    'sala de estar, do quarto, da cozinha, do banheiro, da loja, da adega e da oficina o dono NÃO viu: entraram APROVADOS POR',
    'DELEGAÇÃO dele ("o que falta para eu decidir faça o recomendado"). A taverna, lote 1, é a seção de cima.',
    '',
    'A Marinha entrou em 25/12/2026, a pedido do dono (a torre, os fios e os painéis comunicadores), ainda sem a revisão dele.',
    '',
    'O Cassino, lote 1, entrou em 26/12/2026, a pedido do dono ("você também faz objetos que teria em casinos, todos"), ainda',
    'sem a revisão dele: a folha numerada espera o sim ou não de cada um.',
    '',
    'Autoria e licença: desenhos feitos para este projeto no estúdio, por código, sem imagem de terceiros copiada (a mesma',
    'regra da taverna, lote 1). As referências que cada lote OLHOU estão abaixo, como o README do estúdio as lista; nenhuma',
    'imagem de referência, folha de prova ou recorte de comparação veio para o repo: só os PNG exportados.',
    '',
    'Ficaram FORA (as notas do estúdio os apontam como os mais fracos; voltam quando o estúdio os refizer):',
    '',
    ...fora.map((f) => `- \`${f.pasta}/${f.nome}\`: ${f.motivo}`),
    '',
    'Ignorados (PNG sem `.json` no estúdio, versões antigas):',
    '',
    ...ignorados.map((a) => `- \`${a}\``),
    '',
  ]
  for (const s of salas) {
    for (const lote of ['lote1', 'lote2']) {
      const pasta = `${s.pasta}-${lote}`
      const deste = s.moveis.filter((m) => m.lote === pasta)
      if (deste.length === 0) continue
      partes.push(`### ${s.titulo}, ${lote === 'lote1' ? 'lote 1' : 'lote 2'}`, '', '| Arquivo no app | Arquivo do estúdio | Nome no painel |', '|---|---|---|')
      for (const m of deste) partes.push(`| \`${m.id}.png\` | \`${m.json.arquivo}\` | ${m.item.rotulo} |`)
      partes.push('', `Referências vistas pelo lote (do README de \`${pasta}\`):`, '', referenciasDoReadme(pasta), '')
    }
  }
  return partes.join('\n')
}

function escrever(arquivo, texto) {
  if (SO_CONFERIR) return
  fs.mkdirSync(path.dirname(arquivo), { recursive: true })
  fs.writeFileSync(arquivo, texto.replace(/\r\n/g, '\n'), 'utf8')
}

function main() {
  const { salas, ignorados, fora } = montar()
  for (const s of salas) escrever(path.join(PASTA_DOS_DADOS, `${s.chave}.ts`), arquivoDaSala(s))
  escrever(path.join(PASTA_DOS_DADOS, 'ids.ts'), arquivoDosIds(salas))
  escrever(path.join(PASTA_DOS_DADOS, 'todos.ts'), arquivoDeTodos(salas))
  if (!SO_CONFERIR) fs.mkdirSync(PASTA_DA_PINTURA, { recursive: true })
  for (const s of salas) {
    for (const m of s.moveis) {
      if (SO_CONFERIR) continue
      fs.copyFileSync(m.png, path.join(PASTA_DAS_IMAGENS, `${m.id}.png`))
      for (const { de, para } of m.pintura) fs.copyFileSync(de, path.join(PASTA_DA_PINTURA, para))
    }
  }
  const antes = fs.readFileSync(CREDITOS, 'utf8').replace(/\r\n/g, '\n')
  const i = antes.indexOf(MARCADOR)
  const cabeca = (i < 0 ? antes : antes.slice(0, i)).replace(/\s*$/, '\n\n')
  escrever(CREDITOS, `${cabeca}${textoDosCreditos(salas, ignorados, fora)}`)
  const porGrupo = {}
  for (const s of salas) for (const m of s.moveis) porGrupo[m.item.grupo] = (porGrupo[m.item.grupo] ?? 0) + 1
  for (const s of salas) console.log(`${s.titulo}: ${s.moveis.length} encaixados`)
  console.log(`total: ${salas.reduce((n, s) => n + s.moveis.length, 0)}; fora: ${fora.map((f) => f.nome).join(', ')}`)
  console.log(`ignorados: ${ignorados.join(', ')}`)
  console.log(`novos por grupo: ${JSON.stringify(porGrupo)}`)
  if (SO_CONFERIR) console.log('(--conferir: nada escrito)')
}

main()
