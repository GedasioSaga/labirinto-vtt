import { posicaoValida } from '../posicaoValida'
import type { Epoca } from '../../types/mapa/epoca'
import type { TipoMobilia } from '../../types/map'
import { tamanhoPadrao } from '../../lib/doMobilia/catalogo'
import { epocaDoObjeto } from '../../lib/mobilia/epocaDoObjeto'
import { type Ret, sobrepoe } from './baseDaSala'
import { caixaDa, chaoDa } from './chaoDaSala'
import { semChegada } from './chegadaNaMalha'
import { contextoDaGrade, DIRECAO_DO_LADO, type PecaPosta } from './colocacao'
import { BIT_DO_LADO, girar, LADOS, type GradeDaSala } from './gradeDaSala'
import { pecaEm } from './lugarDoGrupo'
import { ladoDaPorta } from './zonas'

/*
 * A SALA APERTADA (24/12/2026; saiu da `celaApertada.ts`): põe uma peça de cada vez no mundo, de costas na parede e em
 * passos de 1/16 de casa, onde a arrumação de casa em casa não acha lugar: a sala de 3 casas com 3 ou 4 portas. A frente
 * de cada porta fica livre, e nenhuma peça entra se tira o caminho de alguém. Quem chama: `celaApertada.ts` (a cama
 * primeiro) e `outroCaminho.ts` (qualquer modelo, quando nada mais coube).
 */

/** O passo ao longo da parede e o que afasta as costas até a peça valer, em casas; e até quanto. */
const PASSO = 1 / 16
const PASSO_DA_FACE = 1 / 32
const ATE_A_FACE = 0.3
/** A casa da frente da porta fica livre, menos esta beira de cada lado do vão (a mesma da régua). */
const BEIRA_DO_VAO = 0.1
/** Até aqui da parede vizinha a peça está no canto. */
const NO_CANTO = 0.3
/** O quanto a sorte muda a ordem dos lugares parecidos. */
const PESO_DA_SORTE = 0.6
/** CE-3: quanto vale cada casa de distância das portas: o caminho de uma à outra passa pelo lado livre, e não em volta da cama. */
const PESO_DA_PORTA = 0.8
const entreMeios = (a: Ret, b: Ret): number => Math.hypot(a.x1 + a.x2 - b.x1 - b.x2, a.y1 + a.y2 - b.y1 - b.y2) / 2

/** O que não pode ter peça: a frente de cada porta, sem a beira do vão. */
function frentesDasPortas(g: GradeDaSala): Ret[] {
  return g.portas.filter((p) => !p.secreta).flatMap((p): Ret[] => {
    const casas = p.frente[0] ?? [p.ancora]
    const lado = ladoDaPorta(g, p.ancora)
    if (lado === undefined) return []
    const [cs, ls] = [casas.map((i) => i % g.colunas), casas.map((i) => Math.floor(i / g.colunas))]
    const r: Ret = { x1: Math.min(...cs), y1: Math.min(...ls), x2: Math.max(...cs) + 1, y2: Math.max(...ls) + 1 }
    return [DIRECAO_DO_LADO[lado].x === 0 ? { ...r, x1: r.x1 + BEIRA_DO_VAO, x2: r.x2 - BEIRA_DO_VAO } : { ...r, y1: r.y1 + BEIRA_DO_VAO, y2: r.y2 - BEIRA_DO_VAO }]
  })
}

/** As casas em que já há alguém ou alguma coisa: o objeto que ficou, a ficha do preso, o pino do mestre. */
function casasTomadas(g: GradeDaSala): Ret[] {
  const out: Ret[] = []
  for (let i = 0; i < g.dentro.length; i += 1) {
    if (g.ocupada[i] !== 1 && g.reservada?.[i] !== 1) continue
    const [c, l] = [i % g.colunas, Math.floor(i / g.colunas)]
    out.push({ x1: c, y1: l, x2: c + 1, y2: l + 1 })
  }
  return out
}

/** A sala com as peças já postas e o jeito de pôr a próxima. */
export interface SalaApertada {
  /** Quantas portas com a frente livre (a secreta não conta). */
  readonly portas: number
  readonly pecas: readonly PecaPosta[]
  /** Põe a peça no melhor lugar que não tira o caminho de ninguém; com a `cabeceira`, só ela vai na parede. `false` = não coube. */
  readonly por: (peca: string, tipo: TipoMobilia, cabeceira?: boolean) => boolean
}

/** A sala vazia, pronta para receber peça a peça; `null` = a grade não tem chão. */
export function salaApertada(g: GradeDaSala, epoca: Epoca, sorte: () => number): SalaApertada | null {
  const cx = contextoDaGrade(g)
  const portas = frentesDasPortas(g)
  const semPeca = [...portas, ...casasTomadas(g)]
  if (cx === null) return null
  const k = chaoDa(g)
  const pecas: PecaPosta[] = []

  /** Os lugares da peça de costas numa parede (ou só com a `cabeceira` nela), o canto primeiro, já de pé no mundo. */
  const lugares = (peca: string, tipo: TipoMobilia, cabeceira: boolean): PecaPosta[] => {
    const t = tamanhoPadrao(tipo, 'frente', 1)
    const out: { p: PecaPosta; nota: number }[] = []
    for (const [n, lado] of LADOS.entries()) {
      const d = DIRECAO_DO_LADO[lado]
      const para = cabeceira ? LADOS[(n + 3) % 4] : lado
      const costas = girar(d, { x: 0, y: 0 }, g.quadro.giro)
      for (let i = 0; i < g.dentro.length; i += 1) {
        if (g.dentro[i] === 0 || (g.encosto[i] & BIT_DO_LADO[lado]) === 0) continue
        const [c, l] = [i % g.colunas, Math.floor(i / g.colunas)]
        for (let q = 0; q < 1; q += PASSO)
          for (let f = 0; f <= ATE_A_FACE; f += PASSO_DA_FACE) {
            // Das costas na divisa da casa (o eixo da parede) para dentro, até sair do corpo dela.
            const fora = (cabeceira ? t.width : t.height) / 2 + f
            const x = d.x === 0 ? c + q : (d.x < 0 ? c : c + 1) - d.x * fora
            const y = d.y === 0 ? l + q : (d.y < 0 ? l : l + 1) - d.y * fora
            const p: PecaPosta = { ...pecaEm(g, peca, tipo, x, y, para), costas }
            if (!posicaoValida(p, { ...cx, outras: [] }).ok || pecas.some((z) => sobrepoe(caixaDa(g, z), caixaDa(g, p)))) continue
            const r = caixaDa(g, p)
            if (!semPeca.some((z) => sobrepoe(z, r))) {
              const doCanto = Math.min(d.x === 0 ? r.x1 : r.y1, d.x === 0 ? g.colunas - r.x2 : g.linhas - r.y2)
              out.push({ p, nota: (doCanto > NO_CANTO ? 1 : 0) - PESO_DA_PORTA * portas.reduce((soma, z) => soma + entreMeios(z, r), 0) + sorte() * PESO_DA_SORTE })
            }
            break
          }
      }
    }
    return out.sort((a, b) => a.nota - b.nota).map((z) => z.p)
  }
  /** Põe a peça no melhor lugar que não tira o caminho de ninguém. */
  const por = (peca: string, tipo: TipoMobilia, cabeceira = false): boolean => {
    if (epocaDoObjeto(tipo) !== 'ambas' && epocaDoObjeto(tipo) !== epoca) return false
    const nova = lugares(peca, tipo, cabeceira).find((p) => semChegada(g, k, [...pecas, p], []) === 0)
    if (nova !== undefined) pecas.push(nova)
    return nova !== undefined
  }
  return { portas: portas.length, pecas, por }
}
