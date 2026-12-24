import type { TipoMobilia } from '../../types/map'
import { ehMovelDoChao, tamanhoPadrao } from '../../lib/doMobilia/catalogo'
import { epocaDoObjeto } from '../../lib/mobilia/epocaDoObjeto'
import { posicaoValida } from '../posicaoValida'
import type { Arranjo } from './arranjo'
import type { OpcoesDaArrumacaoNova } from './arrumacoesNovas'
import { type Ret, sobrepoe } from './baseDaSala'
import { caixaDa, chaoDa } from './chaoDaSala'
import { semChegada } from './chegadaNaMalha'
import { contextoDaGrade, DIRECAO_DO_LADO, type PecaPosta } from './colocacao'
import { BIT_DO_LADO, girar, LADOS, type GradeDaSala } from './gradeDaSala'
import { idDaPeca } from './grupoDoQuarto'
import { pecaEm } from './lugarDoGrupo'
import type { VarianteDoInterior } from './modelos'
import { ESSENCIAIS } from './regua/comodos'
import { ladoDaPorta } from './zonas'

/*
 * A CELA APERTADA (24/12/2026, item 17; o caso do 3x3 com portas em paredes vizinhas): a arrumação de `arrumacaoCela.ts`
 * anda de casa em casa, e ali a casa da frente de uma porta mais a da outra não deixam 2 casas inteiras juntas em parede
 * nenhuma: a cela saía só com o balde. A cama cabe se a beira dela passar um palmo para dentro da casa da porta, sem
 * entrar no vão nem no arco. Aqui a CAMA ENTRA PRIMEIRO, no mundo e em passos de 1/16 de casa, e o resto depois, no que
 * sobrou: com o lado comprido na parede; senão, só com a cabeceira nela. Quando nem assim (a cama tem 1 de fundo, e o
 * banco, 0,7), é o banco de pedra que serve de cama (`docs/design/referencias-casas/cela.md` §2 A). Quem chama:
 * `arrumacaoCela.ts`.
 */

/** O passo ao longo da parede e o que afasta as costas até a peça valer, em casas; e até quanto. */
const PASSO = 1 / 16
const PASSO_DA_FACE = 1 / 32
const ATE_A_FACE = 0.3
/** A casa da frente da porta fica livre, menos esta beira de cada lado do vão (a mesma da régua). */
const BEIRA_DO_VAO = 0.1
/** Até aqui da parede vizinha a peça está no canto. */
const NO_CANTO = 0.3
/** A cama deitada no desenho: as costas dela são o lado comprido, e a cabeceira fica à direita. */
const DEITADAS: ReadonlySet<TipoMobilia> = new Set<TipoMobilia>(['catreDeFerro'])
/** O quanto a sorte muda a ordem dos lugares parecidos. */
const PESO_DA_SORTE = 0.6
/** CE-3: quanto vale cada casa de distância das portas: o caminho de uma à outra passa pelo lado livre, e não em volta da cama. */
const PESO_DA_PORTA = 0.8
const entreMeios = (a: Ret, b: Ret): number => Math.hypot(a.x1 + a.x2 - b.x1 - b.x2, a.y1 + a.y2 - b.y1 - b.y2) / 2

const deDeitar = ESSENCIAIS.cela[0]
/** A sala tem onde deitar (a mesma conta da régua). */
export const temOndeDeitar = (pecas: readonly PecaPosta[]): boolean => pecas.some((p) => deDeitar.serve(p.tipo))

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

/** Arruma a cela em que a de sempre não acha lugar para a cama; `null` = nem o banco de deitar cabe, ou a sala não tem porta. */
export function celaApertada(g: GradeDaSala, variante: VarianteDoInterior, o: OpcoesDaArrumacaoNova, sorte: () => number): Arranjo | null {
  const cx = contextoDaGrade(g)
  const portas = frentesDasPortas(g)
  if (cx === null || portas.length === 0) return null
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
            if (!portas.some((z) => sobrepoe(z, r))) {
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
    if (epocaDoObjeto(tipo) !== 'ambas' && epocaDoObjeto(tipo) !== o.epoca) return false
    const nova = lugares(peca, tipo, cabeceira).find((p) => semChegada(g, k, [...pecas, p], []) === 0)
    if (nova !== undefined) pecas.push(nova)
    return nova !== undefined
  }

  const cama = idDaCama(variante)
  const camas = camasDa(variante, o)
  const deitou = camas.some((tipo) => por(cama, tipo)) || camas.some((tipo) => DEITADAS.has(tipo) && por(cama, tipo, true)) || por(cama, 'bancoDePedra')
  if (!deitou) return null
  const presa: TipoMobilia = daMasmorra(variante) ? 'grilhoesDeParede' : 'corrente'
  if (o.epoca === 'medieval') por(idDaPeca(variante, presa), presa)
  if (o.epoca === 'medieval' || !por(idDaPeca(variante, 'vasoComPiaDeAco'), 'vasoComPiaDeAco')) por(idDaPeca(variante, 'baldeDeDejetos'), 'baldeDeDejetos')
  if (!daMasmorra(variante)) por(idDaPeca(variante, 'mesinhaDeCela'), 'mesinhaDeCela')
  return pecas.some((p) => p.peca === variante.principal) ? { pecas, faltou: [], variante: variante.id } : null
}

/** Na masmorra o foco são os grilhões, e a cama é a palha. */
const daMasmorra = (v: VarianteDoInterior): boolean => v.id === 'masmorra'
const idDaCama = (v: VarianteDoInterior): string => (daMasmorra(v) ? 'palha' : v.principal)

/** As camas da variante na riqueza da cena. */
function camasDa(v: VarianteDoInterior, o: OpcoesDaArrumacaoNova): TipoMobilia[] {
  const peca = v.pecas.find((p) => p.id === idDaCama(v))
  return (peca?.candidatos ?? []).filter((c) => (c.padroes === undefined || c.padroes.includes(o.padrao)) && !ehMovelDoChao(c.tipo) && c.tipo !== 'camaDeCasal').map((c) => c.tipo)
}
