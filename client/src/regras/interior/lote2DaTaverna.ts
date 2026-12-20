import type { TipoMobilia } from '../../types/map'
import { ehMovelDeCimaDaMesa, tamanhoPadrao } from '../../lib/doMobilia/catalogo'
import { usoDoObjeto } from '../../lib/mobilia/usoDoObjeto'
import type { QuantidadeDoInterior } from './arranjo'
import type { PecaPosta } from './colocacao'
import { BIT_DO_LADO, cantosDoObjeto, doMundoAoQuadro, LADOS, OPOSTO, vizinha, type GradeDaSala, type Lado } from './gradeDaSala'
import { posicaoValida } from '../posicaoValida'
import { conferirNoMundo } from './naFace'
import { tocaACaixa } from './paredeTorta'
import { ehRenteAoPiso } from './rentesAoPiso'
import { casaLocal, deDentro, por, temEncosto, type Salao } from './salao'

/*
 * O LOTE 2 DA TAVERNA NA ARRUMAÇÃO (3ª volta, 20/12/2026; o dono aprovou a folha: "gostei de tudo pode aplicar tudo").
 * As regras com número moram em `docs/design/referencias-casas/taverna.md` §2, "Lote 2: onde cada objeto vai":
 *   - L2-1 a soleira diante da boca de toda lareira de parede (`comSoleiras`, no mundo, depois do puxão até a face);
 *   - L2-2 a estante de barris em baias na parede de trás do balcão (`arrumacaoTaverna.ts`, `porBalcaoDe`);
 *   - L2-3 e L2-4 o reservado medieval na D e o banco v2 na série de reserva (`mesasDaTaverna.ts`);
 *   - L2-5 o chapéu e a capa no prego, o 1º perto da porta (`notaDaPorta` no `porNaParede` de `arrumacaoTaverna.ts`);
 *   - L2-6 o cesto pendurado junto de uma parede (`porCesto`);
 *   - as canecas e o jarro (L2-7) ficam fora: o catálogo não os marca como de cima da mesa.
 * O chapéu e o cesto pendem (não contam no teto, `PECAS_DA_PAREDE` em `salao.ts`) e saem se tiram a chegada a pé
 * (`semPenduradoQueTapa`); a soleira é rente ao piso (`rentesAoPiso.ts`).
 */

export const SOLEIRA: TipoMobilia = 'soleiraDeLareira'
export const ESTANTE_DE_BARRIS: TipoMobilia = 'estanteDeAdega'
export const CHAPEU: TipoMobilia = 'chapeuECapaNoPrego'
const CESTO: TipoMobilia = 'cestoDoTeto'
const RESERVADO: TipoMobilia = 'reservadoMedieval'
/** Os ids das peças penduradas do lote 2 (fora do teto de peças, como a tocha). */
export const PECA_DO_CHAPEU = 'chapeus'
export const PECA_DO_CESTO = 'cestos'
/** A lareira de parede que ganha a soleira (a de coifa do lote 1). */
const LAREIRA_DE_PAREDE: TipoMobilia = 'lareiraDeCoifa'
/** L2-1: da frente da lareira ao lado norte da soleira, em casas. */
const FOLGA_DA_SOLEIRA = 0.02
/** L2-5 e L2-6: quantos chapéus e cestos pela quantidade (com os enfeites ligados); o chapéu varia primeiro. */
export const CHAPEUS_DA_QUANTIDADE: Readonly<Record<QuantidadeDoInterior, number>> = { pouca: 0, media: 1, cheia: 2 }
export const CESTOS_DA_QUANTIDADE: Readonly<Record<QuantidadeDoInterior, number>> = { pouca: 0, media: 1, cheia: 1 }
/**
 * L2-5: o 1º chapéu vai a até `PERTO_DA_PORTA` casas (de meio de casa a meio de casa) da casa de dentro de uma porta,
 * que fica a meia casa do vão: o meio do chapéu fica a até 3,5 casas do meio da porta (a regra).
 */
const PERTO_DA_PORTA = 3
/** O quanto a casa perto da porta vale a mais que a sorte (de 0 a 1): sempre na frente das outras. */
const NOTA_PERTO_DA_PORTA = 10
/** L2-6: o meio do cesto a esta distância da face da parede, em casas. */
const CESTO_DA_FACE = 0.4
/**
 * L2-6: o meio do cesto a pelo menos `CESTO_LONGE_DA_PORTA` casas do meio de uma porta; medido da casa de dentro da
 * porta (a meia casa do vão) ao meio da casa do cesto, a conta leva 1 casa a mais.
 */
const CESTO_LONGE_DA_PORTA = 2
const MARGEM_DA_ANCORA = 1

/** O chapéu e o cesto da quantidade (ausente = Média). */
export function penduradosDaQuantidade(q: QuantidadeDoInterior | undefined): { chapeus: number; cestos: number } {
  const quantidade = q ?? 'media'
  return { chapeus: CHAPEUS_DA_QUANTIDADE[quantidade], cestos: CESTOS_DA_QUANTIDADE[quantidade] }
}

/** As casas de dentro das portas (não secretas), no quadro local do salão. */
function portasLocais(s: Salao): { u: number; v: number }[] {
  return s.g.portas.filter((p) => !p.secreta).map((p) => casaLocal(s, p.ancora))
}

/** L2-5: a nota da casa de parede pela porta (a perto de uma porta, na frente). */
export function notaDaPorta(s: Salao): (u: number, v: number) => number {
  const portas = portasLocais(s)
  return (u, v) => (portas.some((p) => Math.hypot(p.u - u, p.v - v) <= PERTO_DA_PORTA + 1e-9) ? NOTA_PERTO_DA_PORTA : 0)
}

/**
 * L2-6: o cesto pendurado junto de uma parede lisa, numa casa livre fora do canto e longe da porta, com o meio a
 * `CESTO_DA_FACE` da face. Sem giro no mundo: a sombra dele já vem deslocada para o sudeste (a luz de cima à esquerda).
 */
export function porCesto(s: Salao): boolean {
  const semGiro = LADOS[(LADOS.length - s.k) % LADOS.length]
  const portas = portasLocais(s)
  const casas: { u: number; v: number; lado: Lado; nota: number }[] = []
  for (let u = s.u1; u <= s.u2; u += 1) {
    casas.push({ u, v: s.v1, lado: 'norte', nota: s.sorte() })
    casas.push({ u, v: s.v2, lado: 'sul', nota: s.sorte() })
  }
  for (let v = s.v1; v <= s.v2; v += 1) {
    casas.push({ u: s.u1, v, lado: 'oeste', nota: s.sorte() })
    casas.push({ u: s.u2, v, lado: 'leste', nota: s.sorte() })
  }
  casas.sort((p, q) => q.nota - p.nota)
  const d = s.face + CESTO_DA_FACE
  for (const c of casas) {
    if (!deDentro(s, c.u, c.v) || !temEncosto(s, c.u, c.v, c.lado)) continue
    if (LADOS.some((l) => l !== c.lado && l !== OPOSTO[c.lado] && temEncosto(s, c.u, c.v, l))) continue
    if (portas.some((p) => Math.hypot(p.u - c.u, p.v - c.v) < CESTO_LONGE_DA_PORTA + MARGEM_DA_ANCORA)) continue
    const centro = c.lado === 'norte' ? { x: c.u + 0.5, y: c.v + d } : c.lado === 'sul' ? { x: c.u + 0.5, y: c.v + 1 - d } : c.lado === 'oeste' ? { x: c.u + d, y: c.v + 0.5 } : { x: c.u + 1 - d, y: c.v + 0.5 }
    if (por(s, PECA_DO_CESTO, CESTO, centro, semGiro, { bloco: { u: c.u, v: c.v, w: 1, h: 1 }, chegada: [OPOSTO[c.lado]] }) !== null) return true
  }
  return false
}

const barraOPasso = (p: PecaPosta): boolean => !ehRenteAoPiso(p.tipo) && !ehMovelDeCimaDaMesa(p.tipo)

/**
 * L2-1: a soleira diante da boca de cada lareira de parede, já no mundo (depois do puxão até a face): centrada, o lado
 * norte a `FOLGA_DA_SOLEIRA` da frente da lareira, virada como ela, logo depois dela na lista. Entra só se cabe como
 * está (a conferência do mundo, com as peças que barram); senão a lareira fica sem ela.
 */
export function comSoleiras(g: GradeDaSala, pecas: readonly PecaPosta[]): PecaPosta[] {
  const firmes = pecas.filter(barraOPasso).map((p) => ({ x: p.x, y: p.y, largura: p.largura, altura: p.altura, giro: p.giro }))
  const t = tamanhoPadrao(SOLEIRA, 'frente', g.lado)
  const out: PecaPosta[] = []
  for (const p of pecas) {
    out.push(p)
    if (p.tipo !== LAREIRA_DE_PAREDE) continue
    const a = (p.giro * Math.PI) / 180
    // A frente da lareira é o sul do desenho (as costas, o norte, vão na parede).
    const frente = { x: -Math.sin(a), y: Math.cos(a) }
    const passo = p.altura / 2 + FOLGA_DA_SOLEIRA * g.lado + t.height / 2
    const soleira: PecaPosta = { peca: 'soleira', tipo: SOLEIRA, x: p.x + frente.x * passo, y: p.y + frente.y * passo, giro: p.giro, largura: t.width, altura: t.height }
    const conferida = conferirNoMundo(g, [soleira], [false], firmes).pecas[0]
    if (conferida !== undefined && conferida.x === soleira.x && conferida.y === soleira.y) out.push(soleira)
  }
  return out
}

/** As casas da grade que a pegada de verdade da peça toca (a conta do `arranjo.test.ts`). */
export function casasNoMundo(g: GradeDaSala, p: PecaPosta): number[] {
  const q = cantosDoObjeto({ x: p.x, y: p.y, width: p.largura, height: p.altura, rotation: p.giro }, 1)
    .map((c) => doMundoAoQuadro(g.quadro, c))
    .map((c) => ({ x: (c.x - g.quadro.origem.x) / g.lado, y: (c.y - g.quadro.origem.y) / g.lado }))
  const xs = q.map((c) => c.x)
  const ys = q.map((c) => c.y)
  const out: number[] = []
  for (let l = Math.max(0, Math.floor(Math.min(...ys))); l <= Math.min(g.linhas - 1, Math.floor(Math.max(...ys))); l += 1)
    for (let c = Math.max(0, Math.floor(Math.min(...xs))); c <= Math.min(g.colunas - 1, Math.floor(Math.max(...xs))); c += 1) if (tocaACaixa(q, c, l, c + 1, l + 1)) out.push(l * g.colunas + c)
  return out
}

/**
 * A chegada a pé da porta da rua (a primeira porta que não é secreta): as portas sem caminho mais as peças que barram
 * (não a mesa) sem casa vizinha alcançada. A conta dos aceites (`aceiteNoMundo.testkit.ts`, `contarChegada`).
 */
function semChegadaDaRua(g: GradeDaSala, pecas: readonly PecaPosta[]): number {
  const casas = pecas.map((p) => (barraOPasso(p) ? casasNoMundo(g, p) : []))
  const barrada = Uint8Array.from(g.ocupada)
  for (const lista of casas) for (const i of lista) barrada[i] = 1
  const portas = g.portas.filter((p) => !p.secreta).map((p) => p.ancora)
  const alcancada = new Uint8Array(g.dentro.length)
  const fila = portas.slice(0, 1).filter((i) => barrada[i] === 0)
  for (const i of fila) alcancada[i] = 1
  for (let k = 0; k < fila.length; k += 1)
    for (const lado of LADOS) {
      const j = vizinha(g, fila[k], lado)
      if (j < 0 || (g.barra[fila[k]] & BIT_DO_LADO[lado]) !== 0 || g.dentro[j] === 0 || barrada[j] === 1 || alcancada[j] === 1) continue
      alcancada[j] = 1
      fila.push(j)
    }
  const chega = (lista: readonly number[]): boolean => lista.some((i) => LADOS.some((lado) => { const j = vizinha(g, i, lado); return j >= 0 && (g.barra[i] & BIT_DO_LADO[lado]) === 0 && alcancada[j] === 1 }))
  const semChegada = pecas.filter((p, k) => barraOPasso(p) && usoDoObjeto(p.tipo)?.papel !== 'mesa' && !chega(casas[k])).length
  return portas.filter((i) => alcancada[i] === 0).length + semChegada
}

/** Os pendurados que o `semPenduradoQueTapa` confere (o enfeite da variante já passou pelo `semEnfeiteQueTapa`). */
const CONFERIDOS_NA_CHEGADA: ReadonlySet<string> = new Set(['tochas', PECA_DO_CHAPEU, PECA_DO_CESTO])

/**
 * A tocha, o chapéu e o cesto que, no mundo, tiram a chegada a pé de alguém ou ficam sem ela saem, do último para o
 * primeiro, cada um só se tirá-lo melhora a conta. A tocha entrou na 3ª volta: com o chapéu antes dela, a sorte mudou e
 * uma tocha da taverna de porto ficou num bolso da parede, sem casa vizinha alcançada (`arranjo.test.ts`, s98 14x13).
 */
export function semPenduradoQueTapa(g: GradeDaSala, pecas: readonly PecaPosta[]): PecaPosta[] {
  let atuais = [...pecas]
  let conta = semChegadaDaRua(g, atuais)
  for (let k = atuais.length - 1; k >= 0 && conta > 0; k -= 1) {
    if (!CONFERIDOS_NA_CHEGADA.has(atuais[k].peca)) continue
    const semEla = atuais.filter((_, m) => m !== k)
    const contaSemEla = semChegadaDaRua(g, semEla)
    if (contaSemEla >= conta) continue
    atuais = semEla
    conta = contaSemEla
  }
  return atuais
}

/** O que pende da parede e anda ao longo dela na conferência do mundo: o enfeite, a tocha, o chapéu e o cesto. */
const PENDURADOS: ReadonlySet<string> = new Set(['enfeites', 'tochas', PECA_DO_CHAPEU, PECA_DO_CESTO])
/** A casa livre na frente da estante de barris (L2-2) e da entrada do reservado (L2-3), em casas. */
const FRENTE_LIVRE = 1

/**
 * O pendurado que, andado ao longo da parede na conferência do mundo, entra na casa livre da frente da estante de barris
 * ou do reservado sai (a âncora da taverna de porto desviava da lenha e tapava a quina da frente da estante, s168 18x12).
 */
export function semPenduradoNaFrente(g: GradeDaSala, pecas: readonly PecaPosta[]): PecaPosta[] {
  const frentes = pecas
    .filter((p) => p.tipo === ESTANTE_DE_BARRIS || p.tipo === RESERVADO)
    .map((p) => {
      const a = (p.giro * Math.PI) / 180
      const passo = p.altura / 2 + (FRENTE_LIVRE * g.lado) / 2
      return { x: p.x - Math.sin(a) * passo, y: p.y + Math.cos(a) * passo, largura: p.largura, altura: FRENTE_LIVRE * g.lado, giro: p.giro }
    })
  if (frentes.length === 0) return [...pecas]
  const livre = (p: PecaPosta): boolean => posicaoValida({ x: p.x, y: p.y, largura: p.largura, altura: p.altura, giro: p.giro }, { paredes: [], portas: [], lado: g.lado, outras: frentes }).ok
  return pecas.filter((p) => !PENDURADOS.has(p.peca) || livre(p))
}
