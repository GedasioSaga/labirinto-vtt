/**
 * A VIDA DA CAPITAL (P57): o que cada monumento põe no chão, a avenida com árvores em fila, estátuas, estandartes e arcos do triunfo, os
 * marcos da estrada, o aqueduto de pé e a árvore de cada terra. Tudo sai do lugar, e nada daqui se grava como objeto. Pura.
 */
import type { EstiloDoImperio } from '../../../types/mapa/imperio'
import type { NomeDaPecaDoQuintal, PecaDoQuintal } from '../blocoDoQuintal'
import { caixaDosPontos, comprimento, curto, dentroDoContorno, medirLinha, pontoMaisPerto, sorte, type Ponto } from '../contas'
import { aguaEm } from '../mar/campo'
import { campoDaCena } from '../mar/campoDaCena'
import { linhaDaMuralha, type CenaDaCidade, type RuaDaCena } from '../terreno'
import { LARGURA_DO_AQUEDUTO, lancesDoAqueduto, pilaresDoAqueduto } from './aqueduto'
import { empilhar, type PilhaDeCorpos } from './corpos'
import { FABRICA_DO_IMPERIO, TINTAS_DO_IMPERIO, escolhasCompletas, type EscolhasCompletas } from './estilos'
import { monumentosDePe } from './monumentos'
import { criarCanteiro, desbotada, partesDoMonumento, type ObraDoCanteiro } from './obras'
import { arcoDoTriunfo } from './obrasClassicas'
import { portalDeHonra } from './obrasOrientais'
import type { CorpoDoMonumento } from './tiposDasObras'

type CenaComObras = Pick<CenaDaCidade, 'imperio' | 'monumentos' | 'aquedutos' | 'ruas' | 'muralhas' | 'mar'>

/** A cada tantos quadrados de avenida, um lugar de árvore de cada lado; a cada tantos lugares, uma estátua. */
const [CADA_ARVORE, CADA_ESTATUA] = [5.2, 4]
/** Rua mais larga que isto é avenida; a partir da outra, cabem nela a estátua e o estandarte. */
export const AVENIDA = 6.9
const AVENIDA_LARGA = 8
/** Onde, na avenida principal, cada arco quer ficar (0 = fora da cidade, 1 = no palácio). */
const ARCOS = [0.4, 0.66, 0.88]
const CADA_MARCO = 17
const [ALTO_DO_AQUEDUTO, VAO_DO_ARCO] = [8, 5.6]
const ARVORE_DA_AVENIDA: Readonly<Record<EstiloDoImperio, readonly [peca: NomeDaPecaDoQuintal, tam: number]>> = { classico: ['pinheiro1', 0.86], oriental: ['copa2', 0.95], deserto: ['palmeira0', 1.05] }

/** A copa que cresce nesta terra; `null` deixa a de sempre. */
export function arvoreDoImperio(estilo: EstiloDoImperio, x: number, y: number, raio: number, h: number): PecaDoQuintal | null {
  const s = sorte(431, Math.round(x * 4), Math.round(y * 4))
  const de = (peca: NomeDaPecaDoQuintal, tam: number): PecaDoQuintal => ({ tipo: 'objeto', peca, x: curto(x), y: curto(y), giro: 0, tam: curto(tam) })
  if (estilo === 'deserto') return s < 0.8 ? de(h < 0.5 ? 'palmeira0' : 'palmeira1', Math.min(1.15, 0.7 + raio * 0.2)) : null
  return s < (estilo === 'classico' ? 0.34 : 0.3) ? de(PINHEIROS[Math.min(3, Math.floor(h * 4))], Math.min(1.1, 0.5 + raio * 0.22)) : null
}
const PINHEIROS: readonly NomeDaPecaDoQuintal[] = ['pinheiro0', 'pinheiro1', 'pinheiro2', 'pinheiro3']

interface LugaresDaAvenida {
  readonly arcos: ObraDoCanteiro[]
  readonly beira: { readonly x: number; readonly y: number; readonly k: number; readonly larga: boolean }[]
}
const avenidas = new WeakMap<readonly RuaDaCena[], { readonly muralhas: CenaDaCidade['muralhas']; readonly aquedutos: CenaDaCidade['aquedutos']; readonly lugares: LugaresDaAvenida }>()

/** Os lugares da avenida que não atrapalham cruzamento, portão, ponte nem aqueduto. Só muda quando o chão muda. */
function lugaresDaAvenida(cena: CenaComObras): LugaresDaAvenida {
  const { ruas, muralhas = [], aquedutos = [] } = cena
  const antes = avenidas.get(ruas)
  if (antes !== undefined && antes.muralhas === cena.muralhas && antes.aquedutos === cena.aquedutos) return antes.lugares
  const campo = campoDaCena(cena)
  const abertas = ruas.filter((r) => !r.beco && r.obra?.feitio === undefined && r.linha.length > 1)
  // A mais larga primeiro: é nela que os arcos ficam.
  const daVia = abertas.filter((r) => r.largura >= AVENIDA).sort((a, b) => b.largura - a.largura)
  const outras = abertas.map((r) => ({ r, caixa: caixaDosPontos(r.linha, r.largura / 2 + 8) }))
  const muros = muralhas.map(linhaDaMuralha)
  const livre = (rua: RuaDaCena, x: number, y: number, folga: number): boolean => !(campo !== null && aguaEm(campo, x, y) > -1.4 - folga)
    && !outras.some(({ r, caixa }) => r !== rua && x > caixa[0] && x < caixa[2] && y > caixa[1] && y < caixa[3] && pontoMaisPerto(r.linha, x, y).d < r.largura / 2 + 0.5 + folga)
    && !muros.some((l) => pontoMaisPerto(l, x, y).d < 4.5 + folga) && !aquedutos.some((a) => pontoMaisPerto(a.p, x, y).d < 2 + folga)
  const lugares: LugaresDaAvenida = { arcos: [], beira: [] }
  for (const [i, rua] of daVia.entries()) {
    const medida = medirLinha(rua.linha)
    // A rua que virou avenida pode fazer curva: o rumo é o de cada lugar.
    const rumoEm = (s: number): Ponto => {
      const [a, b] = [medida.em(Math.max(0, s - 1)), medida.em(Math.min(medida.total, s + 1))]
      const l = comprimento(b[0] - a[0], b[1] - a[1]) || 1
      return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]
    }
    if (i === 0) {
      for (const onde of ARCOS) {
        for (let k = 0; k < 30; k += 1) {
          const s = medida.total * onde + (k % 2 ? 1 : -1) * k * 0.8
          const [x, y] = medida.em(s)
          if (!livre(rua, x, y, 2.4) || lugares.arcos.some((v) => comprimento(v.x - x, v.y - y) < 24)) continue
          const [ux, uy] = rumoEm(s)
          lugares.arcos.push({ tipo: null, x, y, giro: Math.atan2(uy, ux) + Math.PI / 2, w: 1, d: 1 })
          break
        }
      }
    }
    const beira = rua.largura / 2 - 1.15
    for (let s = 3, k = 0; s < medida.total - 4; s += CADA_ARVORE, k += 1) {
      const [[x, y], [ux, uy]] = [medida.em(s), rumoEm(s)]
      for (const lado of [1, -1]) {
        const [px, py] = [x - uy * lado * beira, y + ux * lado * beira]
        if (livre(rua, px, py, 0) && !lugares.arcos.some((v) => comprimento(v.x - x, v.y - y) < 4)) lugares.beira.push({ x: px, y: py, k, larga: rua.largura > AVENIDA_LARGA })
      }
    }
  }
  avenidas.set(ruas, { muralhas: cena.muralhas, aquedutos: cena.aquedutos, lugares })
  return lugares
}

const completas = (cena: Pick<CenaDaCidade, 'imperio'>): EscolhasCompletas | null => (cena.imperio === undefined ? null : escolhasCompletas(cena.imperio))

/** O castelo da cidade murada não tem império que lhe dê estilo nem riqueza: a pedra dele sai na cor em que foi escrita. */
const DO_CASTELO = escolhasCompletas({ ...FABRICA_DO_IMPERIO, riqueza: 0.8 })
const comoSeErguem = (cena: Pick<CenaDaCidade, 'imperio' | 'monumentos'>): EscolhasCompletas | null => completas(cena) ?? (monumentosDePe(cena).length === 0 ? null : DO_CASTELO)

/** O que vai com o quintal: os pisos e as peças de cada monumento, e a árvore e a estátua da avenida. */
export function vidaDoImperio(cena: CenaComObras, pecas: PecaDoQuintal[]): void {
  const E = comoSeErguem(cena)
  if (E === null) return
  const por = (peca: NomeDaPecaDoQuintal, x: number, y: number, giro: number, tam: number): void => { pecas.push({ tipo: 'objeto', peca, x: curto(x), y: curto(y), giro, tam: curto(tam) }) }
  for (const m of monumentosDePe(cena)) {
    const partes = partesDoMonumento(m, E)
    for (const p of partes.pisos) pecas.push({ ...p, tipo: 'piso' })
    for (const p of partes.pecas) por(p.peca, p.x, p.y, p.giro, p.tam)
  }
  if (cena.imperio === undefined) return
  const [daRua, tam] = ARVORE_DA_AVENIDA[E.estilo]
  for (const { x, y, k, larga } of lugaresDaAvenida(cena).beira) {
    const q = sorte(433, Math.round(x), Math.round(y))
    if (larga && k % CADA_ESTATUA === 0) {
      if (q < 0.3 + E.riqueza) por('estatua', x, y, 0, 1.05)
      else por('moita1', x, y, 0, 0.8)
    } else if (q < E.mata * 1.9) por(daRua, x, y, 0, tam)
  }
}

/** Os corpos que não são de monumento nenhum: aqueduto, arcos, estandartes e marcos de estrada. */
function corposDaCidade(cena: CenaComObras, E: EscolhasCompletas): CorpoDoMonumento[] {
  const claro = desbotada(TINTAS_DO_IMPERIO[E.estilo].cais, E.riqueza)
  const tom = claro.map((v) => v * 0.9)
  const corpos: CorpoDoMonumento[] = []
  for (const a of cena.aquedutos ?? []) {
    for (const p of pilaresDoAqueduto(cena, a)) corpos.push({ f: 0, x: p.x, y: p.y, giro: p.giro, w: 1.5, d: LARGURA_DO_AQUEDUTO + 0.7, z0: 0, z1: ALTO_DO_AQUEDUTO - 0.6, topo: 'plano', tom })
    for (const l of lancesDoAqueduto(cena, a)) corpos.push({ f: 0, x: l.x, y: l.y, giro: l.giro, w: l.comprido, d: LARGURA_DO_AQUEDUTO, z0: VAO_DO_ARCO, z1: ALTO_DO_AQUEDUTO, topo: 'aqueduto', tom: claro })
  }
  const { arcos, beira } = lugaresDaAvenida(cena)
  for (const m of arcos) {
    const k = criarCanteiro(m, E)
    if (E.estilo === 'oriental') portalDeHonra(k, 0, 0, 10.4, 8)
    else arcoDoTriunfo(k, 0, 0, 10.4, 3.4)
    corpos.push(...k.corpos)
  }
  for (const { x, y, k: vez } of beira) {
    if (vez % CADA_ESTATUA !== 2) continue
    const k = criarCanteiro({ tipo: null, x, y, giro: 0, w: 1, d: 1 }, E)
    k.estandarte(0, 0, 6)
    corpos.push(...k.corpos)
  }
  // O marco de pedra a cada tanto de estrada, do lado de fora de todos os muros.
  const deFora = (cena.muralhas ?? []).filter((m) => m.fechada).map((m) => m.p)
  for (const r of cena.ruas) {
    if (r.beco || r.largura <= 5 || r.linha.length < 2 || deFora.length === 0) continue
    const medida = medirLinha(r.linha)
    for (let s = 6; s < medida.total; s += CADA_MARCO) {
      const [[x, y], [bx, by]] = [medida.em(s), medida.em(Math.min(medida.total, s + 1))]
      if (deFora.some((p) => dentroDoContorno(p, x, y))) continue
      const giro = Math.atan2(by - y, bx - x)
      corpos.push({ f: 0, x: x - Math.sin(giro) * (r.largura / 2 + 0.7), y: y + Math.cos(giro) * (r.largura / 2 + 0.7), giro, w: 0.9, d: 0.8, z0: 0, z1: 3, topo: 'plano', tom: claro })
    }
  }
  return corpos
}

/** Tudo o que está de pé na capital, ou no castelo, e não é casa nem muro, em pilhas. */
export function pilhasDaCapital(cena: CenaComObras): PilhaDeCorpos[] {
  const E = comoSeErguem(cena)
  if (E === null) return []
  return empilhar([...monumentosDePe(cena).flatMap((m) => partesDoMonumento(m, E).corpos), ...(cena.imperio === undefined ? [] : corposDaCidade(cena, E))])
}
