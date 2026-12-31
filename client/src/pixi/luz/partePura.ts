import type { Matrix } from 'pixi.js'
import type { Light, MapData, Periodo, Prop, RegionPoint, RitmoDaLuz } from '../../types/map'
import {
  luzDoObjeto,
  raioDaLuzDoObjeto,
  raioDaLuzDosCarimbos,
  type FogoQueIlumina,
  type LuzDosCarimbosNaCelula,
} from '../../lib/luzDoFogo'
import type { FachoQueGira } from '../../lib/fachoDoFarol'
import { LUZ_POR_PERIODO, ambienteDaHora, ambienteDoPeriodo, periodoDaCena, type Ambiente, type CenaComTinta, type ExtrasDaLuz, type LuzDoJogador, type PeriodoLido } from '../../lib/periodo'
import { tresQuartosAtivo } from '../../lib/mobilia/vistaTresQuartos'
import { faseDoId } from '../../lib/ritmoDaLuz'
import { ambienteComTema, type AmbienteComTema, type EscolhaDoTema } from '../../lib/temasDoAmbiente'
import { computeVisibility, type Segment } from '../../lib/visibility'
import { corDaHoraDaCena } from '../../regras/luz/corDaHora'
import { areaDaLuz } from '../../regras/luz/formaDaLuz'
import type { FormaDaLuz } from '../../types/mapa/luzViva'

/**
 * A PARTE PURA DO MAPA DE LUZ (saiu de `pixi/mapaDeLuz.ts` em 22/12/2026, que a reexporta): a tinta do período, a queda e
 * o recorte de cada luz, a chave de revisão e a conta da vista. Sem Pixi vivo, testada sem placa de vídeo.
 */

// ───────────────────────────────────────────────────────────────────────────
// Números aprovados (protótipo L4a, decisão do usuário de 24/10/2026)
// ───────────────────────────────────────────────────────────────────────────

/** O mestre vê a tinta a 50% (D5): enxerga o mapa todo e ainda sabe que é noite. */
export const TINTA_NO_EDITOR = 0.5

/** A tinta tira do mestre até esta parte da luz do mapa. A noite forte da cidade cabe inteira; a escuridão total não apaga a tela dele. */
const MAIS_ESCURO_NO_EDITOR = 0.75

/**
 * A opacidade da tinta para o mestre. Na cidade com a cor da hora ele vê a tarde e a noite como a mesa, na medida da régua dela: pela metade,
 * saíam pálidas. Sem a cor da hora, e com o tema, segue pela metade.
 */
export function alfaDaTintaNoEditor(cena: CenaComTinta, periodo: Periodo, temTema: boolean): number {
  const quanto = periodo === 'dia' || temTema ? 0 : corDaHoraDaCena(cena)
  if (quanto === 0) return TINTA_NO_EDITOR
  const escurece = 1 - luminancia(canais(corDaTinta(ambienteDoPeriodo(cena, periodo))))
  const inteira = Math.min(1, MAIS_ESCURO_NO_EDITOR / Math.max(escurece, MAIS_ESCURO_NO_EDITOR))
  return TINTA_NO_EDITOR + (inteira - TINTA_NO_EDITOR) * quanto
}

/** Contorno creme da PRÓPRIA ficha do jogador, em px de tela (D2). */
export const CONTORNO_DA_FICHA_PX = 2.5
export const COR_DO_CONTORNO = 0xf3efe2
/** O fio escuro por fora do creme: separa a ficha do chão claro sob o lampião. */
export const FIO_DO_CONTORNO_PX = 1.2
export const COR_DO_FIO = 0x121214
export const ALFA_DO_FIO = 0.55
/** O contorno acende quando a tinta passa deste escuro (a conta do protótipo). */
const LUMINANCIA_SEM_CONTORNO = 0.88
const FAIXA_DO_CONTORNO = 0.3

/** A textura do mapa tem metade do lado da vista: a luz é suave, meia resolução basta (e custa 1/4). */
export const ESCALA_DO_MAPA_DE_LUZ = 0.5

/** Queda da luz do centro (0) até o alcance (1): curva quase quadrática, a do protótipo. */
export const QUEDA_DA_LUZ: readonly (readonly [number, number])[] = [
  [0, 1],
  [0.25, 0.82],
  [0.5, 0.5],
  [0.75, 0.2],
  [1, 0],
]

export const BRANCO = 0xffffff

// ───────────────────────────────────────────────────────────────────────────
// Parte pura: a tinta
// ───────────────────────────────────────────────────────────────────────────

/** A tinta pronta para desenhar. `null` em quem a devolve = sem tinta (dia). */
export interface Tinta {
  /**
   * O período da cena. Com TEMA pode ser o dia (cena interior com Escuro):
   * quem segue o período (sombra, neblina, água) lê daqui, e o dia é o de
   * sempre para eles — o tema é só a cor.
   */
  periodo: Periodo
  /** A cor do período (ou do tema) misturada ao branco na força dele, `0xRRGGBB`. */
  rgb: number
  /** Opacidade do sprite: 1 no jogador, `TINTA_NO_EDITOR` no mestre. */
  alfa: number
  /** `LUZ_POR_PERIODO` do período, ou o do tema (`ambienteComTema`). */
  fatorDaLuz: number
}

export function grampear01(valor: number): number {
  return Number.isFinite(valor) ? Math.min(1, Math.max(0, valor)) : 0
}

export function canais(cor: number): [number, number, number] {
  return [(cor >> 16) & 255, (cor >> 8) & 255, cor & 255]
}

/** De 0 (preto) a 1 (branco), dos três canais de 0 a 255. */
const luminancia = ([r, g, b]: readonly number[]): number => (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255

/** `#rrggbb` (já validado por `ambienteDoPeriodo`/`lerLuzDoJogador`) em número; torto vira branco. */
export function corDoHex(hex: string): number {
  const valor = /^#[0-9a-f]{6}$/i.test(hex) ? Number.parseInt(hex.slice(1), 16) : BRANCO
  return Number.isFinite(valor) ? valor : BRANCO
}

/** A cor da tinta: o branco misturado à cor do período na força dele (força 0 = branco). */
export function corDaTinta(ambiente: Ambiente): number {
  const forca = grampear01(ambiente.forca)
  const [r, g, b] = canais(corDoHex(ambiente.cor))
  const misturar = (canal: number) => Math.round(255 + (canal - 255) * forca)
  return (misturar(r) << 16) | (misturar(g) << 8) | misturar(b)
}

/**
 * A tinta de um ambiente já resolvido (período, e o tema por cima), ou `null`
 * quando não há o que tingir (cor branca, força 0, opacidade 0).
 */
export function tintaDoAmbiente(periodo: Periodo, ambiente: AmbienteComTema, alfa: number): Tinta | null {
  const rgb = corDaTinta(ambiente)
  const opacidade = grampear01(alfa)
  if (rgb === BRANCO || opacidade === 0) return null
  return { periodo, rgb, alfa: opacidade, fatorDaLuz: grampear01(ambiente.fatorDaLuz) }
}

/** A tinta do período, ou `null` quando não há o que escurecer (dia, força 0, opacidade 0). */
export function tintaDoPeriodo(periodo: Periodo, ambiente: Ambiente, alfa: number): Tinta | null {
  if (periodo === 'dia') return null
  return tintaDoAmbiente(periodo, { ...ambiente, fatorDaLuz: LUZ_POR_PERIODO[periodo] }, alfa)
}

/**
 * A tinta da cena aberta no editor: o período da CENA (`periodoDaCena` — a
 * interior fica de dia, D1) e o ambiente dela (`ambienteDoPeriodo`, D7). O
 * TEMA do piso em edição (`temaDoPiso`), quando há, substitui a cor e a força
 * do período e dá o fator das luzes (`ambienteComTema`), até de dia.
 * Com calendário (`extras.ceu`, item 44) o ambiente é o da hora, na mesma conta da jogadora. A `passagem` (item 13) é da
 * frente A2 e ainda não muda nada.
 */
export function tintaDaCena(
  cena: CenaComTinta & Pick<MapData, 'externa' | 'periodoFixo'>,
  sessao: PeriodoLido | null | undefined,
  alfa: number,
  tema?: EscolhaDoTema | null,
  extras?: ExtrasDaLuz,
): Tinta | null {
  const periodo = periodoDaCena(cena, sessao)
  const ceu = extras?.ceu ?? null
  const semTema: AmbienteComTema = ceu === null ? { ...ambienteDoPeriodo(cena, periodo), fatorDaLuz: LUZ_POR_PERIODO[periodo] } : ambienteDaHora(cena, ceu)
  return tintaDoAmbiente(periodo, ambienteComTema(semTema, tema), alfa)
}

/**
 * A tinta do jogador: o `snapshot.luz` da cena dele (ausente = dia). Sempre
 * cheia. O fator das luzes vem do tema quando chega (`luz.fatorDaLuz`);
 * senão é o do período.
 */
export function tintaDoJogador(luz: LuzDoJogador | null | undefined): Tinta | null {
  if (luz === null || luz === undefined) return null
  return tintaDoAmbiente(luz.periodo, { cor: luz.cor, forca: luz.forca, fatorDaLuz: luz.fatorDaLuz ?? LUZ_POR_PERIODO[luz.periodo] }, 1)
}

/**
 * Opacidade do contorno da própria ficha: some com tinta clara (dia, tarde
 * leve) e fica cheio quando escurece. A tinta efetiva é a que chega à tela
 * (branco misturado à tinta na opacidade do sprite).
 */
export function alfaDoContorno(tinta: Tinta | null): number {
  if (tinta === null) return 0
  const naTela = luminancia(canais(tinta.rgb).map((canal) => 255 + (canal - 255) * tinta.alfa))
  return grampear01((LUMINANCIA_SEM_CONTORNO - naTela) / FAIXA_DO_CONTORNO)
}

// ───────────────────────────────────────────────────────────────────────────
// Parte pura: a luz quente
// ───────────────────────────────────────────────────────────────────────────

/** A queda em `t` (0 = centro, 1 = alcance), linear entre as paradas de `QUEDA_DA_LUZ`. */
export function quedaDaLuz(t: number): number {
  if (!(t > 0)) return 1
  for (let i = 1; i < QUEDA_DA_LUZ.length; i += 1) {
    const [t1, f1] = QUEDA_DA_LUZ[i]
    if (t <= t1) {
      const [t0, f0] = QUEDA_DA_LUZ[i - 1]
      return f0 + ((f1 - f0) * (t - t0)) / (t1 - t0)
    }
  }
  return 0
}

/** Uma luz pronta para o mapa: o claro recortado pela parede e a força já no período. */
export interface LuzNoMapa {
  id: string
  x: number
  y: number
  raio: number
  cor: number
  forca: number
  poligono: RegionPoint[]
  /** "Crepita como fogo" (item que ilumina, `Light.crepita`): o claro treme no passo do fogo. */
  crepita?: boolean
  /** O ritmo da luz (`Light.ritmo`): o claro bate na conta de `lib/ritmoDaLuz.ts`. */
  ritmo?: RitmoDaLuz
  /** O raio claro e o cone (`Light.forma`). Ausente = a luz redonda de sempre. */
  forma?: FormaDaLuz
  /** Só com cone: a visibilidade sem o corte dele (`poligono` já vem cortado). */
  poligonoInteiro?: RegionPoint[]
}

/** Quanto da força de cada luz entra: o da tinta, igual para todas, ou um por lugar (na caverna escura entra inteira, `escuroDaCaverna.ts`). */
export type FatorDaLuz = number | ((onde: RegionPoint) => number)

const fatorEm = (fator: FatorDaLuz, onde: RegionPoint): number => grampear01(typeof fator === 'number' ? fator : fator(onde))

/** Cache do raycast por luz: a mesma pose com os mesmos obstáculos não recalcula. */
export type CacheDePoligonos = Map<string, { obstaculos: Segment[]; poligono: RegionPoint[] }>

/**
 * As luzes que somam claro: acesas, com alcance e com força no período. O
 * claro de cada uma é o MESMO raycast da visão (`computeVisibility`): a luz
 * para na parede como o olho pararia.
 */
export function luzesDoMapa(luzes: readonly Light[], obstaculos: Segment[], fatorDaLuz: FatorDaLuz, cache?: CacheDePoligonos): LuzNoMapa[] {
  const saida: LuzNoMapa[] = []
  for (const l of luzes) {
    const forca = grampear01(l.intensity) * fatorEm(fatorDaLuz, l)
    if (l.apagada === true || !(l.radius > 0) || forca <= 0) continue
    const chave = `${l.id}|${l.x}|${l.y}|${l.radius}`
    const guardado = cache?.get(chave)
    const poligono = guardado !== undefined && guardado.obstaculos === obstaculos ? guardado.poligono : computeVisibility({ x: l.x, y: l.y, ...(l.porCimaDoRelevo === true ? { olho: Infinity } : {}) }, obstaculos, l.radius, 'luz')
    cache?.set(chave, { obstaculos, poligono })
    if (poligono.length < 3) continue
    // O cache guarda a volta inteira: girar o cone não refaz o raycast.
    const area = areaDaLuz(l, poligono)
    saida.push({ id: l.id, x: l.x, y: l.y, raio: l.radius, cor: corDoHex(l.color), forca, poligono: area, ...(area === poligono ? {} : { poligonoInteiro: poligono }), ...(l.forma === undefined ? {} : { forma: l.forma }), ...(l.crepita === true ? { crepita: true } : {}), ...(l.ritmo === undefined ? {} : { ritmo: l.ritmo }) })
  }
  return saida
}

// ───────────────────────────────────────────────────────────────────────────
// Parte pura: a luz do objeto Fogo
// ───────────────────────────────────────────────────────────────────────────

/**
 * A LUZ DOS OBJETOS (decisão do mestre, 27/10/2026; alcance e tom refeitos em
 * 09/11/2026): à noite o Fogo, a fogueira, a lareira, a fornalha e o lampião
 * acendem uma luz no mapa, cada um no seu alcance e no seu tom. A tabela mora
 * em `lib/luzDoFogo.ts`, que a visão do jogador (`lib/fogFilter.ts`) também lê.
 */

/** Uma luz de fogo pronta: a luz de sempre, a fase do tremor e, no farol, os fachos que giram. */
export interface LuzDoFogo extends LuzNoMapa {
  fase: number
  facho?: FachoQueGira
  /** É lâmpada, e não fogo: a luz fica parada. */
  semTremer?: true
}

/**
 * O conteúdo que muda a luz dos fogos. O jogador recebe snapshot novo (listas
 * novas) a cada pacote: comparar a lista por identidade refaria o mapa de luz sem
 * nada ter mudado.
 */
export function conteudoDosFogos(fogos: readonly FogoQueIlumina[] | undefined): string {
  let chave = ''
  // O tipo entra na chave: cada objeto de luz tem o seu alcance e o seu tom, e a lareira apagada sai da lista. A cor, a força e o giro mudam
  // com a versão e com a ficha, sem nada mudar de lugar.
  for (const f of fogos ?? []) {
    const luz = luzDoObjeto(f)
    if (luz !== null) chave += `${f.id}|${f.mobilia}|${f.x}|${f.y}|${f.width}|${f.height}|${luz.cor}|${luz.forca}|${luz.alcanceEmCasas}|${luz.facho?.rumo ?? ''}|${luz.facho?.vezes ?? ''};`
  }
  return chave
}

/**
 * A luz de cada fogo (`hidden` não ilumina), recortada pela parede como as outras luzes.
 * `casa` = a grade do mapa em px de mundo: o alcance da luz é contado em casas dele (`raioDaLuzDoObjeto`).
 * `deOnde` = de onde a luz da peça sai: a que tem o meio dentro da rocha da caverna nasce no aberto (`luzNaRocha.ts`).
 */
export function luzesDosFogos(fogos: readonly FogoQueIlumina[], obstaculos: Segment[], fatorDaLuz: FatorDaLuz, cache?: CacheDePoligonos, casa?: number, deOnde: (fogo: FogoQueIlumina) => RegionPoint = (f) => f): LuzDoFogo[] {
  const saida: LuzDoFogo[] = []
  for (const f of fogos) {
    const luz = luzDoObjeto(f)
    if (luz === null) continue
    const raio = raioDaLuzDoObjeto(f, luz, casa)
    const { x, y } = deOnde(f)
    const fator = fatorEm(fatorDaLuz, { x, y })
    if (fator === 0) continue
    const chave = `${f.id}|${x}|${y}|${raio}`
    const guardado = cache?.get(chave)
    const poligono = guardado !== undefined && guardado.obstaculos === obstaculos ? guardado.poligono : computeVisibility({ x, y }, obstaculos, raio, 'luz')
    cache?.set(chave, { obstaculos, poligono })
    if (poligono.length < 3) continue
    saida.push({
      id: f.id,
      x,
      y,
      raio,
      cor: luz.cor,
      forca: luz.forca * fator,
      poligono,
      fase: faseDoId(f.id),
      ...(luz.facho !== undefined ? { facho: luz.facho } : {}),
      ...(luz.semTremer === true ? { semTremer: true as const } : {}),
    })
  }
  return saida
}

/** O facho na vista em que a peça está: na 3/4 a cabeça do holofote fica parada na imagem inteira, e a luz para com ela, no mesmo rumo. */
export function fachoNaVista(facho: FachoQueGira, peca: Pick<Prop, 'mobiliaTresQuartos'>, vistaDosMoveis: MapData['vistaDosMoveis']): FachoQueGira {
  return facho.rumo !== undefined && tresQuartosAtivo(peca, vistaDosMoveis) ? { ...facho, vezes: 0 } : facho
}

/** Uma luz pronta no palco dos fogos: `treme` = segue o tremor do fogo (a da rocha vulcânica); senão, parada (a dos cogumelos). */
export interface LuzQueTalvezTreme extends LuzDoFogo {
  treme: boolean
}

/**
 * O conteúdo que muda a luz dos carimbos: os pontos já juntados por célula
 * (`luzesDosCarimbos`). Mexer num carimbo que não ilumina não muda nada aqui.
 */
export function conteudoDosCarimbos(pontos: readonly LuzDosCarimbosNaCelula[]): string {
  let chave = ''
  for (const p of pontos) chave += `${p.id}|${p.x}|${p.y}|${p.alcanceEmCasas}|${p.forca};`
  return chave
}

/**
 * A LUZ DOS CARIMBOS QUE ILUMINAM (lote C6 de 14/11/2026): um ponto de luz por
 * célula (`luzesDosCarimbos` em `lib/luzDoFogo.ts`), recortado pela parede como
 * a do fogo e guardado na MESMA cache de polígono. `casa` = a grade do mapa em
 * px de mundo: o alcance é em casas dele.
 */
export function luzesDosPontosDeCarimbo(
  pontos: readonly LuzDosCarimbosNaCelula[],
  obstaculos: Segment[],
  fatorDaLuz: FatorDaLuz,
  cache?: CacheDePoligonos,
  casa?: number,
): LuzQueTalvezTreme[] {
  const saida: LuzQueTalvezTreme[] = []
  for (const p of pontos) {
    const fator = fatorEm(fatorDaLuz, p)
    if (fator === 0) continue
    const raio = raioDaLuzDosCarimbos(p, casa)
    const chave = `${p.id}|${p.x}|${p.y}|${raio}`
    const guardado = cache?.get(chave)
    const poligono = guardado !== undefined && guardado.obstaculos === obstaculos ? guardado.poligono : computeVisibility({ x: p.x, y: p.y }, obstaculos, raio, 'luz')
    cache?.set(chave, { obstaculos, poligono })
    if (poligono.length < 3) continue
    saida.push({ id: p.id, x: p.x, y: p.y, raio, cor: p.cor, forca: p.forca * fator, poligono, fase: faseDoId(p.id), treme: p.treme })
  }
  return saida
}

// ───────────────────────────────────────────────────────────────────────────
// Parte pura: a chave de revisão
// ───────────────────────────────────────────────────────────────────────────

/** Igualdade por valor de dado de mapa (listas, objetos simples, números, textos). Sem serializar. */
export function mesmoConteudo(a: unknown, b: unknown): boolean {
  if (a === b) return true
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false
  if (Array.isArray(a)) {
    if (!Array.isArray(b) || a.length !== b.length) return false
    for (let i = 0; i < a.length; i += 1) if (!mesmoConteudo(a[i], b[i])) return false
    return true
  }
  if (Array.isArray(b)) return false
  const chavesA = Object.keys(a)
  if (chavesA.length !== Object.keys(b).length) return false
  for (const chave of chavesA) {
    if (!Object.prototype.hasOwnProperty.call(b, chave)) return false
    if (!mesmoConteudo(Reflect.get(a, chave), Reflect.get(b, chave))) return false
  }
  return true
}

/** Número que só muda quando o conteúdo de que ele depende muda. */
export interface Revisao {
  de(refs: readonly unknown[]): number
}

/**
 * CHAVE DE REVISÃO no lugar do `JSON.stringify` do mapa: mesmas referências
 * (o patch do mestre mantém a referência de todo campo que não mudou) = mesma
 * revisão, sem olhar dentro; referência nova com o mesmo conteúdo (snapshot
 * inteiro) = mesma revisão, por comparação de valor sem montar texto;
 * conteúdo novo = número novo, nunca reaproveitado.
 */
export function criarRevisao(): Revisao {
  let anteriores: readonly unknown[] | null = null
  let numero = 0
  return {
    de(refs) {
      if (anteriores !== null && anteriores.length === refs.length && anteriores.every((valor, i) => valor === refs[i])) return numero
      const mesmo = anteriores !== null && mesmoConteudo(anteriores, refs)
      anteriores = refs
      if (!mesmo) numero += 1
      return numero
    },
  }
}

// ───────────────────────────────────────────────────────────────────────────
// Parte pura: a vista
// ───────────────────────────────────────────────────────────────────────────

/** A câmera como o mapa de luz a vê: posição e escala do mundo, tamanho da tela (px CSS). */
export interface Vista {
  x: number
  y: number
  escala: number
  largura: number
  altura: number
}

/** Mundo → pixel da textura a meia resolução. */
export function matrizDaVista(vista: Vista, saida: Matrix): Matrix {
  const k = ESCALA_DO_MAPA_DE_LUZ
  return saida.set(vista.escala * k, 0, 0, vista.escala * k, vista.x * k, vista.y * k)
}

export function chaveDaVista(vista: Vista): string {
  return `${vista.x}|${vista.y}|${vista.escala}|${vista.largura}|${vista.altura}`
}
