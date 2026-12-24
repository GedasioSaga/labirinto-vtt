import { ehMovelDoChao } from '../../../lib/doMobilia/catalogo'
import { usoDoObjeto } from '../../../lib/mobilia/usoDoObjeto'
import type { Prop, Region, RegionPoint } from '../../../types/map'
import { acabarNoMundo } from '../acabamento/indice'
import { movelDaPeca } from '../aplicar'
import type { Arranjo } from '../arranjo'
import { doMundoAoQuadro, doQuadroAoMundo, gradeDaSala, objetosDaSala, type GradeDaSala, type MapaDaGrade } from '../gradeDaSala'
import { comOMeioDaSala } from '../meioDaSala'
import type { AjustesDoAcabamento } from '../meusArranjos'
import type { ModeloDeInterior } from '../modelos'
import { conferirNoMundo } from '../naFace'
import { ehModeloDaRegua } from '../regua/comodos'
import { conferirSala } from '../regua/faltas'
import { saidaDaVez } from '../saidaDaVez'
import type { PlantaGerada } from './gerador'
import { mobiliarOComodo, type PedidoDoComodo } from './mobiliaDoComodo'
import type { ComodoDoPrograma } from './programa'

/*
 * O CÔMODO COMO SALA DO MAPA (24/12/2026; o dono, depois de aprovar o Mobiliar: "faz a mesma coisa com o criar
 * comodos"). Até aqui cada cômodo era arranjado num recorte da grade da casa, sem as paredes no mundo e sem os passos
 * que o Mobiliar ganhou depois (a conferência na face da parede e o meio da sala): 55% dos cômodos passavam na régua
 * dele. Aqui o cômodo vira uma sala de verdade, com as paredes que a planta acabou de pôr, e passa pelos MESMOS passos
 * de `mobiliarSala` (`../aplicar.ts`), na mesma ordem: passo novo lá entra aqui também.
 */

/**
 * Quantos arranjos se tentam por cômodo atrás de um sem falta na régua do Mobiliar. Com a parede grossa do mapa (20 px),
 * 3 deixavam 7,6% dos cômodos com falta e 8 deixam 3,5% (24/12/2026); quase todo cômodo para na 1ª.
 */
const TENTATIVAS_POR_COMODO = 8
/** O jantar sem a mesa vale menos que qualquer outro arranjo dele. */
const JANTAR_SEM_MESA = 100
/** O que fica até tantas casas da casa entra na conta das paredes e dos objetos. */
const EM_VOLTA = 2

/** O mapa com só o que está em volta da casa: num mapa grande, cada cômodo leria todas as paredes. */
export function mapaEmVolta(mapa: MapaDaGrade, casa: Region): MapaDaGrade {
  const folga = EM_VOLTA * mapa.grid
  const xs = casa.points.map((p) => p.x)
  const ys = casa.points.map((p) => p.y)
  const [x1, x2, y1, y2] = [Math.min(...xs) - folga, Math.max(...xs) + folga, Math.min(...ys) - folga, Math.max(...ys) + folga]
  const toca = (ax: number, ay: number, bx: number, by: number): boolean => Math.max(ax, bx) >= x1 && Math.min(ax, bx) <= x2 && Math.max(ay, by) >= y1 && Math.min(ay, by) <= y2
  const alcance = (p: Prop): number => Math.hypot(p.width, p.height) / 2
  return {
    grid: mapa.grid,
    regions: mapa.regions,
    walls: mapa.walls.filter((w) => toca(w.x1, w.y1, w.x2, w.y2)),
    props: mapa.props.filter((p) => toca(p.x - alcance(p), p.y - alcance(p), p.x + alcance(p), p.y + alcance(p))),
  }
}

interface Caixa {
  readonly c1: number
  readonly c2: number
  readonly l1: number
  readonly l2: number
}

function caixaDas(casas: readonly number[], colunas: number): Caixa {
  const cs = casas.map((i) => i % colunas)
  const ls = casas.map((i) => Math.floor(i / colunas))
  return { c1: Math.min(...cs), c2: Math.max(...cs), l1: Math.min(...ls), l2: Math.max(...ls) }
}

/**
 * O cômodo `k` como sala: o retângulo das casas dele no mundo. O que encosta na beira da casa vai até o contorno dela,
 * porque a casa quase nunca tem um número inteiro de casas. `null` = o cômodo não é um retângulo. Com `casas`, só esse
 * pedaço dele.
 */
export function salaDoComodo(casa: Region, g: GradeDaSala, planta: PlantaGerada, k: number, casas: readonly number[] = planta.comodos[k].casas): Region | null {
  const q = caixaDas(casas, g.colunas)
  if ((q.c2 - q.c1 + 1) * (q.l2 - q.l1 + 1) !== casas.length) return null
  const todas = caixaDas(planta.comodos.flatMap((c) => c.casas), g.colunas)
  const noQuadro = casa.points.map((p) => doMundoAoQuadro(g.quadro, p))
  const { x: ox, y: oy } = g.quadro.origem
  // A beira da casa, quando sobra menos de uma casa até ela.
  const ate = (naGrade: number, daCasa: number): number => (Math.abs(daCasa - naGrade) < g.lado ? daCasa : naGrade)
  const x1 = q.c1 === todas.c1 ? ate(ox + q.c1 * g.lado, Math.min(...noQuadro.map((p) => p.x))) : ox + q.c1 * g.lado
  const y1 = q.l1 === todas.l1 ? ate(oy + q.l1 * g.lado, Math.min(...noQuadro.map((p) => p.y))) : oy + q.l1 * g.lado
  const x2 = q.c2 === todas.c2 ? ate(ox + (q.c2 + 1) * g.lado, Math.max(...noQuadro.map((p) => p.x))) : ox + (q.c2 + 1) * g.lado
  const y2 = q.l2 === todas.l2 ? ate(oy + (q.l2 + 1) * g.lado, Math.max(...noQuadro.map((p) => p.y))) : oy + (q.l2 + 1) * g.lado
  const points: RegionPoint[] = [{ x: x1, y: y1 }, { x: x2, y: y1 }, { x: x2, y: y2 }, { x: x1, y: y2 }].map((p) => doQuadroAoMundo(g.quadro, p))
  return { ...casa, id: `${casa.id}:comodo:${k}`, parentId: undefined, planta: undefined, points }
}

/** Os retângulos de um cômodo que não é um: cada trecho de fileira que se repete na de baixo. O maior primeiro. */
function retangulosDo(casas: readonly number[], colunas: number): number[][] {
  const dele = new Set(casas)
  const feitos: { c1: number; c2: number; ate: number; casas: number[] }[] = []
  for (const i of [...casas].sort((a, b) => a - b)) {
    // Só começa um trecho na casa sem vizinha à esquerda.
    if (i % colunas > 0 && dele.has(i - 1)) continue
    const l = Math.floor(i / colunas)
    const trecho = [i]
    while ((i % colunas) + trecho.length < colunas && dele.has(i + trecho.length)) trecho.push(i + trecho.length)
    const [c1, c2] = [i % colunas, (i % colunas) + trecho.length - 1]
    const deCima = feitos.find((r) => r.c1 === c1 && r.c2 === c2 && r.ate === l - 1)
    if (deCima === undefined) feitos.push({ c1, c2, ate: l, casas: trecho })
    else {
      deCima.ate = l
      deCima.casas.push(...trecho)
    }
  }
  return feitos.map((r) => r.casas).sort((a, b) => b.length - a.length)
}

/** O que o quintal em L repete nos dois pedaços; o resto (o poço, o forno, o varal, o galinheiro) é um só. */
const REPETEM_NO_QUINTAL: ReadonlySet<string> = new Set(['horta', 'canteiroDeFlores', 'bancoDePraca'])

/**
 * O quintal em volta da casa (em L ou em U): cada pedaço reto dele é mobiliado como uma sala. Inteiro, ele ia pelo
 * recorte e as peças se juntavam num canto, com o lado comprido vazio (24/12/2026). `null` = nenhum pedaço serviu.
 */
export function* mobiliarOQuintalEmL(mapa: MapaDaGrade, casa: Region, g: GradeDaSala, planta: PlantaGerada, k: number, modelo: ModeloDeInterior, pedido: PedidoDaSalaDoComodo): EmFatias<SalaMobiliada | null> {
  const { comodo, casas } = planta.comodos[k]
  let tudo: SalaMobiliada | null = null
  for (const [n, pedaco] of retangulosDo(casas, g.colunas).entries()) {
    const sala = salaDoComodo(casa, g, planta, k, pedaco)
    const feita = sala === null ? null : yield* mobiliarComoSala(mapa, sala, modelo, comodo, { ...pedido, semente: pedido.semente + n * TENTATIVAS_POR_COMODO })
    if (feita === null) continue
    if (tudo === null) {
      tudo = feita
      continue
    }
    const jaTem: ReadonlySet<string> = new Set(tudo.arranjo.pecas.map((p) => p.tipo))
    const novas: Arranjo['pecas'] = feita.arranjo.pecas.filter((p) => !jaTem.has(p.tipo) || REPETEM_NO_QUINTAL.has(p.tipo))
    tudo = { ...tudo, arranjo: { ...tudo.arranjo, pecas: [...tudo.arranjo.pecas, ...novas] } }
  }
  return tudo
}

/**
 * Uma conta que respira: cada `yield` é um ponto em que quem chama pode devolver a vez à tela. Um cômodo grande leva até
 * 8 tentativas, e inteiro ele segurava a tela por meio segundo na casa de 31x15 (24/12/2026).
 */
export type EmFatias<T> = Generator<undefined, T>

/** A mesma conta de uma vez só, para quem não tem tela esperando. */
export function deUmaVez<T>(conta: EmFatias<T>): T {
  for (;;) {
    const passo = conta.next()
    if (passo.done === true) return passo.value
  }
}

export interface PedidoDaSalaDoComodo extends PedidoDoComodo {
  readonly ajustes?: AjustesDoAcabamento
}

export interface SalaMobiliada {
  readonly recorte: GradeDaSala
  /** `pecas` já com o acabamento, na ordem em que vão ao mapa. */
  readonly arranjo: Arranjo
}

/**
 * Mobilia o cômodo pelos passos do Mobiliar: a variante do programa primeiro, depois as que o Mobiliar sorteia. Para no
 * primeiro arranjo sem falta na régua dele; sem nenhum, fica o de menos faltas. `mapa` já tem as paredes da planta. O
 * jantar usa o modelo da sala de estar, e quem o arruma é a planta: a mesa no meio, sem o grupo da sala. No jantar rico
 * pequeno a mesa de banquete não cabe, e da 2ª tentativa em diante a mesa é a da casa média.
 */
export function* mobiliarComoSala(mapa: MapaDaGrade, sala: Region, modelo: ModeloDeInterior, comodo: ComodoDoPrograma, pedido: PedidoDaSalaDoComodo): EmFatias<SalaMobiliada | null> {
  const comSala: MapaDaGrade = { ...mapa, regions: [...mapa.regions, sala] }
  const recorte = gradeDaSala(comSala, sala.id)
  if (recorte === null) return null
  const { epoca, padrao } = pedido
  const fixos = objetosDaSala(comSala, sala).map((p) => ({ x: p.x, y: p.y, largura: p.width, altura: p.height, giro: p.rotation ?? 0 }))
  const jantar = comodo.uso === 'jantar'
  const daRegua = ehModeloDaRegua(modelo.id) ? modelo.id : null
  let melhor: { feita: SalaMobiliada; faltas: number } | null = null
  for (let t = 0; t < TENTATIVAS_POR_COMODO; t += 1) {
    const semente = pedido.semente + t
    const variante = t === 0 ? comodo.variante : undefined
    const arranjo = jantar ? mobiliarOComodo(recorte, modelo, comodo, { epoca, padrao: t > 0 && padrao === 'rico' ? 'medio' : padrao, semente }) : saidaDaVez(recorte, modelo, { epoca, padrao, variante }, semente)
    yield
    const conferidas = conferirNoMundo(recorte, arranjo.pecas, arranjo.pecas.map((p) => ehMovelDoChao(p.tipo)), fixos).pecas
    const comMeio = comOMeioDaSala(recorte, conferidas, { modeloId: modelo.id, variante: arranjo.variante, epoca, padrao, semente, fixos })
    yield
    const pecas = acabarNoMundo(recorte, comMeio, { modeloId: modelo.id, epoca, padrao, semente, fixos, ajustes: pedido.ajustes })
    yield
    const props = [...comSala.props, ...pecas.map((p, n) => movelDaPeca(p, mapa.grid, `conta-${n}`, recorte.piso))]
    const semMesa = jantar && !pecas.some((p) => usoDoObjeto(p.tipo)?.papel === 'mesa')
    const faltas = (daRegua === null ? 0 : (conferirSala({ mapa: { ...comSala, props }, salaId: sala.id, modelo: daRegua, epoca })?.length ?? 0)) + (semMesa ? JANTAR_SEM_MESA : 0)
    if (melhor === null || faltas < melhor.faltas) melhor = { feita: { recorte, arranjo: { ...arranjo, pecas } }, faltas }
    if (faltas === 0) break
    yield
  }
  return melhor?.feita ?? null
}
