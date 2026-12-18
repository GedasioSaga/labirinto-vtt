// A CIDADE CHEIA (Cidade viva, docs/planos/cidade-viva/PLANO.md, "A cidade cheia"; 17/12/2026).
//
// O termômetro de toda versão: a mesa do peso da rotina (`mapaDaRotina.ts`: 8 salas, 80 figurantes, 30 fichas com
// vida, 5 jogadoras) mais N casas mobiliadas, semeada numa CÓPIA da campanha (a pasta de dados de um app de prova, no
// molde do `semear.ts`) e medida pelo `medir.ts --modo peso`. O `resumir` tira do `medida-peso.json` o que a cota lê:
// o trabalho do quadro (p50, p95, máx) no mestre e nas jogadoras medidas, o intervalo do rAF, os quadros perdidos, as
// tarefas longas e os bytes gzip da vida.
//
// As casas saem de uma lista fixa por `criarMovel` (nunca pelo arranjo do interior) e ficam nas duas faixas livres a
// oeste e a leste do pátio, fora do caminho dos robôs (o `medir.ts` anda pelas caixas do `mapaA` original: o pátio, a
// sala 2 e a sala 6). As duas vagas do meio ficam vazias, para não tapar as portas laterais do pátio.
//
// COMO RODA (bash, da raiz):
//   node_modules/.bin/esbuild client/desempenho/rotina-no-app/cidadeCheia.ts --bundle --platform=node --format=cjs \
//     --outfile=<scratch>/cidadeCheia.cjs
//   node <scratch>/cidadeCheia.cjs semear com.labirinto.noite<...> --casas 0|10 [--senta]
//   (o medir.ts --modo peso, ver o cabeçalho dele, com --saida <pasta>)
//   node <scratch>/cidadeCheia.cjs resumir <pasta>/medida-peso.json --casas 0 --versao B0 \
//     --saida docs/desempenho/cidade-viva/base-B0.json
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { criarMovel } from '../../src/lib/doMobilia/catalogo'
import { buildRoomFromDraft } from '../../src/lib/drawingFactory'
import { addDoorOnWall, addProp, addRoom } from '../../src/lib/mapFactory'
import { serializeMap } from '../../src/lib/mapFile'
import type { TipoMobilia } from '../../src/lib/mobilia/tipos'
import type { MapData } from '../../src/types/map'
import { SENTA_LIGADO } from '../../src/types/mapa/genteDeFundo'
import { CENA_A, discoDaRotina, GRADE_DA_ROTINA } from '../mapaDaRotina'

// ---------------------------------------------------------------- as casas

/** A casa tem 6 x 5 casas de chão, com a porta no meio da parede de baixo. */
const LARGURA_DA_CASA = 6
const ALTURA_DA_CASA = 5
const CASAS_MAXIMAS = 10

/** O canto de cima à esquerda de cada casa, em casas: 5 a oeste do pátio (x 0 a 13) e 5 a leste (x 39 a 52). */
const CANTOS_DAS_CASAS: ReadonlyArray<readonly [number, number]> = [
  [0, 12], [7, 12], [0, 18], [0, 24], [7, 24],
  [39, 12], [46, 12], [46, 18], [39, 24], [46, 24],
]

/** Os 24 móveis de uma casa: o tipo e o centro em casas, a partir do canto de dentro (quarto, mesa posta, cozinha). */
const MOVEIS_DA_CASA: ReadonlyArray<readonly [TipoMobilia, number, number]> = [
  ['camaDeCasal', 1, 1], ['criadoMudo', 2.4, 0.35], ['guardaRoupa', 3.65, 0.35], ['armario', 5.2, 0.3],
  ['tapete', 3.5, 2.6], ['mesa', 3.5, 2.6],
  ['cadeira', 2.25, 2.6], ['cadeira', 4.75, 2.6], ['cadeira', 3, 1.8], ['cadeira', 4, 1.8], ['cadeira', 3, 3.4], ['cadeira', 4, 3.4],
  ['pratos', 3, 2.6], ['pratos', 4, 2.6],
  ['bau', 0.55, 2.6], ['barril', 0.4, 3.35], ['caixa', 0.42, 4.1],
  ['fogao', 5.5, 1.6], ['pia', 5.5, 2.6], ['balde', 5.7, 3.4],
  ['aparador', 1.45, 4.75], ['lampiao', 5.7, 4], ['vaso', 4.2, 4.75], ['jardineira', 5.3, 4.75],
]
// A porta fica de x 2,5 a 3,5 na parede de baixo: nada encosta nesse vão. Os ids das paredes que a porta parte saem
// sorteados pelo `addDoorOnWall`; a forma da casa e os móveis são sempre os mesmos.

/** A cena com as `casas` primeiras casas: as paredes, a porta e os 24 móveis de cada uma. */
export function comCasas(mapa: MapData, casas: number): MapData {
  const g = GRADE_DA_ROTINA
  let map = mapa
  for (const [n, [x0, y0]] of CANTOS_DAS_CASAS.slice(0, casas).entries()) {
    const id = `casa-${n + 1}`
    const paredes: [string, string, string, string] = [`${id}-cima`, `${id}-direita`, `${id}-baixo`, `${id}-esquerda`]
    const inicio = { x: x0 * g, y: y0 * g }
    const fim = { x: (x0 + LARGURA_DA_CASA) * g, y: (y0 + ALTURA_DA_CASA) * g }
    const montada = buildRoomFromDraft(id, paredes, inicio, fim, '#7a5a3a', undefined, `Casa ${n + 1}`)
    map = addRoom(map, montada.region, montada.walls)
    map = addDoorOnWall(map, paredes[2], { x: (x0 + LARGURA_DA_CASA / 2) * g, y: fim.y }, g, 'normal')
    for (const [k, [tipo, cx, cy]] of MOVEIS_DA_CASA.entries()) {
      map = addProp(map, criarMovel(tipo, { x: (x0 + cx) * g, y: (y0 + cy) * g }, g, `${id}-movel-${k + 1}`))
    }
  }
  return map
}

/** Quantos figurantes cada casa ganha com `--senta` (10 casas = 30, e o pátio fica com os 50 de sempre). */
const GENTE_POR_CASA = 3

/**
 * C3 da V2 (`--senta`): a gente que senta. Cada casa ganha uma área de 3 figurantes com o Senta ligado, ANTES das da
 * rotina (o teto de 80 por cena enche na ordem das áreas); o pátio segue com 50, também com o Senta, e as salas 1 e 5
 * saem para a conta fechar em 80.
 */
export function comSenta(mapa: MapData, casas: number): MapData {
  const doPatio = (mapa.gente ?? []).filter((a) => a.sala === 'sala-patio').map((a) => ({ ...a, senta: { ...SENTA_LIGADO } }))
  const dasCasas = CANTOS_DAS_CASAS.slice(0, casas).map((_, n) => ({ id: `gente-casa-${n + 1}`, sala: `casa-${n + 1}`, quantidade: GENTE_POR_CASA, senta: { ...SENTA_LIGADO } }))
  return { ...mapa, gente: [...dasCasas, ...doPatio] }
}

// ---------------------------------------------------------------- argumentos

function arg(nome: string, padrao = ''): string {
  const i = process.argv.indexOf(`--${nome}`)
  return i >= 0 ? (process.argv[i + 1] ?? padrao) : padrao
}

function casasPedidas(): number {
  const casas = Number(arg('casas', '0'))
  if (!Number.isInteger(casas) || casas < 0 || casas > CASAS_MAXIMAS) throw new Error(`--casas de 0 a ${CASAS_MAXIMAS}: ${arg('casas')}`)
  return casas
}

// ---------------------------------------------------------------- semear

function semear(identificador: string, casas: number): void {
  if (!/^com\.labirinto\.noite[a-z0-9]*$/.test(identificador)) throw new Error(`só app de prova (com.labirinto.noite…): ${identificador}`)
  const appdata = process.env.APPDATA
  if (appdata === undefined) throw new Error('sem APPDATA')
  const dados = join(appdata, identificador)
  if (!existsSync(dados)) throw new Error(`${dados} não existe: faça a cópia antes`)
  const { arquivos, mapas } = discoDaRotina(1)
  const mapaA = mapas.get(CENA_A)
  if (mapaA === undefined) throw new Error('sem a cena A')
  let gravados = 0
  for (const [caminho, original] of Object.entries(arquivos)) {
    if (!caminho.startsWith('C:/appdata/maps/')) continue
    // Sem casas, o mapa sai byte a byte igual ao do `semear.ts` (a base B0).
    const comAsCasas = comCasas(mapaA, casas)
    const texto = casas > 0 && caminho.endsWith('/map.json') ? serializeMap(process.argv.includes('--senta') ? comSenta(comAsCasas, casas) : comAsCasas) : original
    const destino = join(dados, caminho.slice('C:/appdata/'.length))
    mkdirSync(dirname(destino), { recursive: true })
    writeFileSync(destino, texto)
    gravados += 1
    console.log(`gravado ${destino} (${(texto.length / 1024).toFixed(1)} KB, ${casas} casas)`)
  }
  if (gravados === 0) throw new Error('nenhum arquivo da mesa da rotina')
}

// ---------------------------------------------------------------- resumir

const campo = (v: unknown, k: string): unknown => (typeof v === 'object' && v !== null ? Reflect.get(v, k) : undefined)
const lista = (v: unknown): unknown[] => (Array.isArray(v) ? v : [])
const numero = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : 0)
const r1 = (n: number): number => Math.round(n * 10) / 10
const soma = (valores: readonly number[]): number => valores.reduce((s, v) => s + v, 0)
const pct = (o: readonly number[], p: number): number => (o.length === 0 ? 0 : o[Math.min(o.length - 1, Math.floor((o.length - 1) * p))])
function resumo(valores: readonly number[]): { n: number; p50: number; p95: number; max: number } {
  const o = [...valores].sort((a, b) => a - b)
  return { n: o.length, p50: r1(pct(o, 0.5)), p95: r1(pct(o, 0.95)), max: r1(o[o.length - 1] ?? 0) }
}

/** As fatias da cota (PLANO.md): interiores, a gente que senta, o prédio e as zonas; o teto do trabalho do quadro. */
const FATIAS_MS = { I: 0.5, C: 1.0, A: 1.0, B: 0.5 }
const TETO_MS = 12

/** Uma tela (mestre ou jogadora medida) nas 3 janelas: o trabalho junto de todas e o resto janela a janela. */
function daTela(janelas: readonly unknown[], nome: string) {
  const telas = janelas.map((j) => lista(campo(j, 'telas')).find((t) => campo(t, 'nome') === nome))
  const trabalho = telas.flatMap((t) => lista(campo(t, 'trabalho_do_quadro_cru_ms')).map(numero))
  return {
    trabalho_do_quadro_ms: resumo(trabalho),
    trabalho_por_janela_ms: telas.map((t, i) => ({ janela: i + 1, com_pico: campo(janelas[i], 'com_pico') === true, ...resumo(lista(campo(t, 'trabalho_do_quadro_cru_ms')).map(numero)) })),
    intervalo_raf_ms: telas.map((t, i) => ({ janela: i + 1, p50: numero(campo(t, 'quadro_p50_ms')), p95: numero(campo(t, 'quadro_p95_ms')), max: numero(campo(t, 'quadro_max_ms')) })),
    quadros_perdidos: soma(telas.map((t) => numero(campo(t, 'quadros_perdidos')))),
    tarefas_longas: { n: soma(telas.map((t) => numero(campo(t, 'longas_n')))), max_ms: Math.max(0, ...telas.map((t) => numero(campo(t, 'longas_max_ms')))) },
  }
}

/** Os bytes da vida de cada jogadora, janela a janela: gzip por segundo e o maior envio. */
function daVida(janelas: readonly unknown[]) {
  const nomes = [...new Set(janelas.flatMap((j) => lista(campo(j, 'envios')).map((e) => String(campo(e, 'jogadora')))))]
  return nomes.map((jogadora) => {
    const envios = janelas.map((j) => lista(campo(j, 'envios')).find((e) => campo(e, 'jogadora') === jogadora))
    const porSegundo = envios.map((e) => numero(campo(e, 'vida_gzip_bytes_por_segundo')))
    return {
      jogadora,
      vida_gzip_bytes_por_segundo: porSegundo,
      vida_gzip_bytes_por_segundo_media: Math.round(soma(porSegundo) / Math.max(1, porSegundo.length)),
      maior_envio_gzip_bytes: Math.max(0, ...envios.map((e) => numero(campo(e, 'maior_envio_gzip_bytes')))),
    }
  })
}

function resumir(arquivo: string, casas: number, versao: string, saida: string): void {
  const medida: unknown = JSON.parse(readFileSync(arquivo, 'utf8'))
  const janelas = lista(campo(medida, 'janelas'))
  if (janelas.length === 0) throw new Error(`${arquivo}: sem janelas (é a medida --modo peso?)`)
  const mestre = daTela(janelas, 'mestre')
  const ana = daTela(janelas, 'Ana')
  const bia = daTela(janelas, 'Bia')
  if (mestre.trabalho_do_quadro_ms.n === 0) throw new Error('o mestre sem trabalho do quadro: o app foi montado sem a sonda do quadro?')
  const somaDasFatias = FATIAS_MS.I + FATIAS_MS.C + FATIAS_MS.A + FATIAS_MS.B
  const pior = Math.max(mestre.trabalho_do_quadro_ms.p95, ana.trabalho_do_quadro_ms.p95, bia.trabalho_do_quadro_ms.p95)
  const resultado = {
    versao,
    casas,
    medido_em: campo(medida, 'gerado_em'),
    fonte: arquivo,
    mesa: '80 figurantes, 30 fichas com vida, 5 jogadoras (Ana e Bia medidas, 1920x1080), 3 janelas de 60 s, a 2ª com o tiro no pátio',
    ...(arg('nota') === '' ? {} : { nota_da_mesa: arg('nota') }),
    placa_do_mestre: campo(medida, 'placa_do_mestre'),
    placa_das_jogadoras: campo(medida, 'placa_das_jogadoras'),
    telas: campo(medida, 'telas'),
    mestre,
    jogadoras: { Ana: ana, Bia: bia },
    vida: daVida(janelas),
    cota: {
      fatias_ms: FATIAS_MS,
      soma_das_fatias_ms: somaDasFatias,
      teto_ms: TETO_MS,
      b0_p95_mestre_ms: mestre.trabalho_do_quadro_ms.p95,
      b0_p95_pior_tela_ms: pior,
      b0_mais_fatias_ms: r1(pior + somaDasFatias),
      passa_do_teto: pior + somaDasFatias > TETO_MS,
      nota: 'B0 é o p95 do trabalho do quadro das 3 janelas juntas; vale a pior tela (mestre, Ana ou Bia), porque o teto é o mesmo para a jogadora',
    },
  }
  mkdirSync(dirname(saida), { recursive: true })
  writeFileSync(saida, `${JSON.stringify(resultado, null, 1)}\n`)
  console.log(`gravado ${saida}`)
  console.log(`trabalho do quadro p95: mestre ${mestre.trabalho_do_quadro_ms.p95} ms, Ana ${ana.trabalho_do_quadro_ms.p95} ms, Bia ${bia.trabalho_do_quadro_ms.p95} ms; B0 + ${somaDasFatias} = ${resultado.cota.b0_mais_fatias_ms} ms (teto ${TETO_MS})`)
}

// ---------------------------------------------------------------- entrada

const [acao, alvo] = process.argv.slice(2)
if (acao === 'semear') semear(alvo ?? '', casasPedidas())
else if (acao === 'resumir') resumir(alvo ?? '', casasPedidas(), arg('versao', 'B0'), arg('saida', 'docs/desempenho/cidade-viva/base-B0.json'))
else throw new Error('uso: cidadeCheia semear <com.labirinto.noite…> --casas 0|10 | resumir <medida-peso.json> --casas N --versao B0 --saida <arquivo>')
