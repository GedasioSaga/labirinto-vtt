/**
 * O BLOCO DO QUINTAL (P30): os fundos das casas em bytes, por quadrado de 16 x 16 casas. É o que o mapa grava e o que vai
 * para a jogadora. A ordem é a do lugar: não conta de que casa é cada peça, nem qual nasceu antes. Pura.
 */
import type { BlocoDoQuintal } from '../../types/mapa/cidade'
import { gravarBits } from '../gas'
import { bytesDoPiso, lerPiso, type PisoNoQuintal } from './imperio/pecasEmBytes'
import { bytesDoRetalho, lerRetalho, type RetalhoDoChao } from './retalho'

/** De 8 para 16, o nome e as aspas de cada bloco custam menos da metade: 22 KB no arquivo de 3.000 casas. */
export const LADO_DO_BLOCO = 16

/** As peças pintadas dos fundos, na ordem dos bytes: peça nova entra no FIM. */
export const PECAS_DO_QUINTAL = [
  'poco', 'estatua', 'chafariz', 'laranjeira', 'barril', 'horta0', 'horta90', 'galinheiro0', 'galinheiro90', 'troncos0', 'troncos90', 'varal0', 'varal90',
  'copa0', 'copa1', 'copa2', 'copa3', 'copa4', 'copa5', 'copa6', 'moita0', 'moita1', 'moita2',
  'barraca0', 'barraca1', 'carroca', 'banco0', 'banco90', 'canteiro',
  // O porto e a beira do mar (`mar/porto.ts`). O barco tem os quatro rumos pintados.
  'navio0', 'navio90', 'navio180', 'navio270', 'navioDeDois0', 'navioDeDois90', 'navioDeDois180', 'navioDeDois270',
  'pesqueiro0', 'pesqueiro90', 'pesqueiro180', 'pesqueiro270', 'veleiro0', 'veleiro90', 'veleiro180', 'veleiro270',
  'cargueiro0', 'cargueiro90', 'cargueiro180', 'cargueiro270', 'velaAberta0', 'velaAberta90', 'velaAberta180', 'velaAberta270',
  'balsa0', 'balsa90', 'balsa180', 'balsa270', 'bote0', 'bote90', 'bote180', 'bote270', 'guindaste0', 'guindaste90', 'guindaste180', 'guindaste270',
  'caixas', 'sacos', 'cordas', 'barrilDePeixe', 'caixoteDePeixe', 'banca', 'toldo', 'rede',
  'palmeira0', 'palmeira1', 'rochaDoMar0', 'rochaDoMar1', 'rochedo', 'pedraDaPraia',
  // A cidade branca e azul (`vidaBranca.ts`). O guarda-sol traz a cor da lona no nome; o moinho, o tamanho em `tam`.
  'moitaFlor0', 'moitaFlor1', 'moitaFlor2', 'copaManso0', 'copaManso1', 'copaOliva0', 'copaOliva1', 'sol0', 'sol1', 'farolete', 'campanario', 'moinho',
  // A capital do império (`imperio/vidaDoImperio.ts`).
  'pinheiro0', 'pinheiro1', 'pinheiro2', 'pinheiro3', 'guindaste', 'muroEmRuina0', 'muroEmRuina1',
  // O terreno em volta (`emVolta/vidaDoTerreno.ts`). O número no fim é o jeito dela, ou o quarto de volta em que foi pintada.
  'acacia0', 'acacia1', 'acacia2', 'cacto0', 'cacto1', 'cacto2', 'arbusto0', 'arbusto1', 'arenito0', 'arenito1', 'arenito2', 'caveira', 'ossada0', 'ossada90', 'tenda0', 'tenda1',
  'camelo0', 'camelo90', 'camelo180', 'camelo270', 'estaca', 'torreEmRuina', 'ourico0', 'ourico1', 'ourico2', 'lamina0', 'lamina1', 'lamina2', 'ima0x0', 'ima0x90', 'ima1x0', 'ima1x90',
  'escoria0', 'escoria1', 'placa0', 'placa90', 'chapa0', 'chapa90', 'sucata0', 'sucata90', 'engrenagem', 'espinheiro0', 'espinheiro1', 'metalica0', 'metalica1', 'paraRaio', 'puas',
  // A neve em volta (`emVolta/vidaDoCampo.ts`). Peça nova entra sempre no fim: o arquivo guarda o lugar dela na lista.
  'pinheiro0Nevado', 'pinheiro1Nevado', 'pinheiro2Nevado', 'pinheiro3Nevado',
  // O moinho que o mestre virou e o de pás paradas (`moinho.ts`): neles o giro é para que lado as pás olham.
  'moinhoVirado', 'moinhoParado',
] as const
export type NomeDaPecaDoQuintal = (typeof PECAS_DO_QUINTAL)[number]
export type BarcoDoPorto = 'navio' | 'navioDeDois' | 'pesqueiro' | 'veleiro' | 'cargueiro' | 'velaAberta' | 'balsa' | 'bote'

/** Quanto o desenho de uma peça passa do meio dela, em casas: o mastro e a sombra do navio vão longe. */
export const alcanceDaPeca = (nome: NomeDaPecaDoQuintal, tam: number): number => (nome.startsWith('navio') ? 7.5 : nome.startsWith('moinho') ? ALCANCE_DO_MOINHO * tam + 3 : nome === 'campanario' ? 9 : 4)
/** Da torre do moinho de tamanho 1 até onde a sombra dele chega. */
const ALCANCE_DO_MOINHO = 19

/** Tudo em casas da grade da cidade; `giro` em radianos. */
export type PecaDoQuintal =
  | { readonly tipo: 'objeto'; readonly peca: NomeDaPecaDoQuintal; readonly x: number; readonly y: number; readonly giro: number; readonly tam: number }
  | { readonly tipo: 'patio'; readonly x: number; readonly y: number; readonly raio: number; readonly jeito: number }
  | { readonly tipo: 'puxado'; readonly x: number; readonly y: number; readonly giro: number; readonly frente: number; readonly fundo: number; readonly jeito: number }
  | { readonly tipo: 'mureta'; readonly x: number; readonly y: number; readonly giro: number; readonly comp: number; readonly sebe: boolean }
  /** Um pedaço de uma tira de roça. `metade`: de que ponta da tira ele é; a outra beira dele emenda no par. */
  | { readonly tipo: 'roca'; readonly x: number; readonly y: number; readonly giro: number; readonly frente: number; readonly fundo: number; readonly planta: number; readonly metade: -1 | 1 }
  /** O puxado da cidade branca: `jeito`, de 0 a 999, é a semente do que há em cima dele (`vesteDoAnexo`). */
  | { readonly tipo: 'anexo'; readonly x: number; readonly y: number; readonly giro: number; readonly frente: number; readonly fundo: number; readonly jeito: number }
  /** O arco de uma parede a outra, por cima do beco, e a escada que toma a largura dele. O `x, y` é o meio. */
  | { readonly tipo: 'arco' | 'escada'; readonly x: number; readonly y: number; readonly giro: number; readonly comp: number; readonly larga: number }
  /** Um pedaço do chão de um monumento. */
  | PisoNoQuintal
  | ChaoDaAreia
  /** Um pedaço da praça, da plantação ou do caminho que o mestre desenhou (`retalho.ts`). */
  | RetalhoDoChao

/** O que se pinta na própria areia em volta da cidade. Nos três redondos, `frente` é o raio; a trilha vai ao longo do `giro`. */
export interface ChaoDaAreia {
  readonly tipo: 'daAreia'
  readonly qual: 'oasis' | 'poca' | 'cratera' | 'trilha' | 'leira'
  readonly x: number
  readonly y: number
  readonly giro: number
  readonly frente: number
  readonly fundo: number
  /** De 0 a 999: o desenho da margem, ou a planta da leira. */
  readonly jeito: number
}
const CHAOS_DA_AREIA: readonly ChaoDaAreia['qual'][] = ['oasis', 'poca', 'cratera', 'trilha', 'leira']

/** O que se pinta num ponto só: a barraca, o banco, a copa. */
export type PecaPintada = Extract<PecaDoQuintal, { readonly tipo: 'objeto' }>

const TIPO_PATIO = 200
const TIPO_PUXADO = 201
const TIPO_MURO = 202
const TIPO_SEBE = 203
const TIPO_ROCA = 204
const TIPO_ANEXO = 205
const TIPO_ARCO = 206
const TIPO_ESCADA = 207
const TIPO_PISO = 208
const TIPO_DA_AREIA = 209
const TIPO_RETALHO = 210
/** Quantas plantas de roça o pintor tem (`TINTAS_DA_ROCA`, `texturas/cidade/pintor.ts`). */
export const PLANTAS_DA_ROCA = 4
const VOLTA = Math.PI * 2
/** Frações da casa em que cada medida se guarda. */
const NO_LUGAR = 100
const NA_MEDIDA = 20
const NO_TAMANHO = 100

const ID_DO_BLOCO = /^(-?\d{1,5}),(-?\d{1,5})$/

const byte = (v: number): number => Math.min(255, Math.max(0, Math.round(v)))
const dois = (v: number): number[] => {
  const n = Math.min(65535, Math.max(0, Math.round(v)))
  return [n >> 8, n & 255]
}
const voltaEm = (giro: number, partes: number): number => Math.round(((((giro % VOLTA) + VOLTA) % VOLTA) / VOLTA) * partes) % partes

function bytesDaPeca(p: PecaDoQuintal, x0: number, y0: number): number[] {
  const lugar = [...dois((p.x - x0) * NO_LUGAR), ...dois((p.y - y0) * NO_LUGAR)]
  switch (p.tipo) {
    case 'objeto': return [PECAS_DO_QUINTAL.indexOf(p.peca), ...lugar, voltaEm(p.giro, 256), byte(p.tam * NO_TAMANHO)]
    case 'patio': return [TIPO_PATIO, ...lugar, byte(p.raio * NA_MEDIDA), byte(p.jeito)]
    case 'puxado': return [TIPO_PUXADO, ...lugar, ...dois(voltaEm(p.giro, 65536)), byte(p.frente * NA_MEDIDA), byte(p.fundo * NA_MEDIDA), byte(p.jeito)]
    case 'roca': return [TIPO_ROCA, ...lugar, ...dois(voltaEm(p.giro, 65536)), byte(p.frente * NA_MEDIDA), byte(p.fundo * NA_MEDIDA), p.planta + (p.metade === 1 ? PLANTAS_DA_ROCA : 0)]
    case 'anexo': return [TIPO_ANEXO, ...lugar, ...dois(voltaEm(p.giro, 65536)), byte(p.frente * NA_MEDIDA), byte(p.fundo * NA_MEDIDA), ...dois(p.jeito)]
    case 'arco':
    case 'escada': return [p.tipo === 'arco' ? TIPO_ARCO : TIPO_ESCADA, ...lugar, ...dois(voltaEm(p.giro, 65536)), byte(p.comp * NA_MEDIDA), byte(p.larga * NA_MEDIDA)]
    case 'daAreia': return [TIPO_DA_AREIA, ...lugar, ...dois(voltaEm(p.giro, 65536)), byte(p.frente * NA_MEDIDA), byte(p.fundo * NA_MEDIDA), ...dois(p.jeito), CHAOS_DA_AREIA.indexOf(p.qual)]
    case 'piso': return [TIPO_PISO, ...lugar, ...bytesDoPiso(p)]
    case 'retalho': return [TIPO_RETALHO, ...lugar, ...dois(voltaEm(p.giro, 65536)), ...bytesDoRetalho(p)]
    case 'mureta': return [p.sebe ? TIPO_SEBE : TIPO_MURO, ...lugar, ...dois(voltaEm(p.giro, 65536)), byte(p.comp * NA_MEDIDA)]
  }
}

function porConteudo(a: readonly number[], b: readonly number[]): number {
  // Do lugar para o tipo: os quatro bytes do lugar vêm depois do primeiro.
  for (const i of [3, 4, 1, 2, 0, 5, 6, 7, 8, 9, 10]) {
    const d = (a[i] ?? -1) - (b[i] ?? -1)
    if (d !== 0) return d
  }
  return 0
}

export const idDoBloco = (x: number, y: number): string => `${Math.floor(x / LADO_DO_BLOCO)},${Math.floor(y / LADO_DO_BLOCO)}`

export function lugarDoBloco(id: string): readonly [coluna: number, linha: number] | null {
  const lugar = ID_DO_BLOCO.exec(id)
  return lugar === null ? null : [Number(lugar[1]), Number(lugar[2])]
}

/** As peças em blocos, na ordem do lugar do bloco. */
export function gravarQuintal(pecas: readonly PecaDoQuintal[]): BlocoDoQuintal[] {
  const porBloco = new Map<string, number[][]>()
  for (const p of pecas) {
    const id = idDoBloco(p.x, p.y)
    const bytes = bytesDaPeca(p, Math.floor(p.x / LADO_DO_BLOCO) * LADO_DO_BLOCO, Math.floor(p.y / LADO_DO_BLOCO) * LADO_DO_BLOCO)
    const lista = porBloco.get(id)
    if (lista === undefined) porBloco.set(id, [bytes])
    else lista.push(bytes)
  }
  const lugar = (id: string): readonly [number, number] => lugarDoBloco(id) ?? [0, 0]
  return [...porBloco]
    .sort(([a], [b]) => lugar(a)[1] - lugar(b)[1] || lugar(a)[0] - lugar(b)[0])
    .map(([id, lista]) => ({ id, p: gravarBits(Uint8Array.from(lista.sort(porConteudo).flat())) }))
}

/** O mesmo bloco só com `pecas`. Fica no lugar dele, mesmo com a peça arredondada em cima da divisa. */
export function blocoCom(id: string, pecas: readonly PecaDoQuintal[]): BlocoDoQuintal {
  const [coluna, linha] = lugarDoBloco(id) ?? [0, 0]
  const bytes = pecas.map((p) => bytesDaPeca(p, coluna * LADO_DO_BLOCO, linha * LADO_DO_BLOCO))
  return { id, p: gravarBits(Uint8Array.from(bytes.sort(porConteudo).flat())) }
}

const lidos = new WeakMap<BlocoDoQuintal, readonly PecaDoQuintal[]>()

/** As peças do bloco; o que não se entende (arquivo de fora) termina a leitura dele. Guardada pelo próprio bloco. */
export function lerBlocoDoQuintal(bloco: BlocoDoQuintal): readonly PecaDoQuintal[] {
  let pecas = lidos.get(bloco)
  if (pecas === undefined) {
    pecas = ler(bloco)
    lidos.set(bloco, pecas)
  }
  return pecas
}

function ler(bloco: BlocoDoQuintal): PecaDoQuintal[] {
  const lugar = lugarDoBloco(bloco.id)
  if (lugar === null) return []
  let cru: string
  try {
    cru = atob(bloco.p)
  } catch {
    return []
  }
  const b = (i: number): number => cru.charCodeAt(i)
  const pecas: PecaDoQuintal[] = []
  let i = 0
  while (i + 7 <= cru.length) {
    const tipo = b(i)
    const x = lugar[0] * LADO_DO_BLOCO + ((b(i + 1) << 8) | b(i + 2)) / NO_LUGAR
    const y = lugar[1] * LADO_DO_BLOCO + ((b(i + 3) << 8) | b(i + 4)) / NO_LUGAR
    if (tipo < PECAS_DO_QUINTAL.length) {
      pecas.push({ tipo: 'objeto', peca: PECAS_DO_QUINTAL[tipo], x, y, giro: (b(i + 5) / 256) * VOLTA, tam: b(i + 6) / NO_TAMANHO })
      i += 7
      continue
    }
    if (tipo === TIPO_PATIO) {
      pecas.push({ tipo: 'patio', x, y, raio: b(i + 5) / NA_MEDIDA, jeito: b(i + 6) })
      i += 7
      continue
    }
    if (tipo === TIPO_PISO) {
      const de = i + 5
      const lido = lerPiso((k) => b(de + k), cru.length - de, x, y)
      if (lido === null) break
      pecas.push(lido.piso)
      i = de + lido.bytes
      continue
    }
    const giro = (((b(i + 5) << 8) | b(i + 6)) / 65536) * VOLTA
    if (tipo === TIPO_RETALHO) {
      const de = i + 7
      const lido = lerRetalho((k) => b(de + k), cru.length - de, x, y, giro)
      if (lido === null) break
      pecas.push(lido.retalho)
      i = de + lido.bytes
      continue
    }
    if (tipo === TIPO_PUXADO && i + 10 <= cru.length) {
      pecas.push({ tipo: 'puxado', x, y, giro, frente: b(i + 7) / NA_MEDIDA, fundo: b(i + 8) / NA_MEDIDA, jeito: b(i + 9) })
      i += 10
      continue
    }
    if (tipo === TIPO_ANEXO && i + 11 <= cru.length) {
      pecas.push({ tipo: 'anexo', x, y, giro, frente: b(i + 7) / NA_MEDIDA, fundo: b(i + 8) / NA_MEDIDA, jeito: (b(i + 9) << 8) | b(i + 10) })
      i += 11
      continue
    }
    const qual = CHAOS_DA_AREIA[b(i + 11)]
    if (tipo === TIPO_DA_AREIA && i + 12 <= cru.length && qual !== undefined) {
      pecas.push({ tipo: 'daAreia', qual, x, y, giro, frente: b(i + 7) / NA_MEDIDA, fundo: b(i + 8) / NA_MEDIDA, jeito: (b(i + 9) << 8) | b(i + 10) })
      i += 12
      continue
    }
    if ((tipo === TIPO_ARCO || tipo === TIPO_ESCADA) && i + 9 <= cru.length) {
      pecas.push({ tipo: tipo === TIPO_ARCO ? 'arco' : 'escada', x, y, giro, comp: b(i + 7) / NA_MEDIDA, larga: b(i + 8) / NA_MEDIDA })
      i += 9
      continue
    }
    if (tipo === TIPO_ROCA && i + 10 <= cru.length) {
      const jeito = b(i + 9)
      pecas.push({ tipo: 'roca', x, y, giro, frente: b(i + 7) / NA_MEDIDA, fundo: b(i + 8) / NA_MEDIDA, planta: jeito % PLANTAS_DA_ROCA, metade: jeito >= PLANTAS_DA_ROCA ? 1 : -1 })
      i += 10
      continue
    }
    if ((tipo === TIPO_MURO || tipo === TIPO_SEBE) && i + 8 <= cru.length) {
      pecas.push({ tipo: 'mureta', x, y, giro, comp: b(i + 7) / NA_MEDIDA, sebe: tipo === TIPO_SEBE })
      i += 8
      continue
    }
    break
  }
  return pecas
}
