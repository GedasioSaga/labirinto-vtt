/**
 * AS FRESTAS DE UM MAPA INTEIRO (28/12/2026): o mapa desenhado antes de a ferramenta Parede encostar sozinha guarda os cantos
 * que quase se tocam, e por eles passam a luz e a visão. Aqui se acham todos, com a conta da ferramenta
 * (`lib/encostarParede.ts`) e a régua de `regras/fresta.ts`. A névoa não muda: quem fecha é a parede, crescendo.
 *
 * Puro: devolve as pontas que andariam e para onde. Quem aplica é `fecharFrestas` (`stores/mapa/fatiaDasParedesESalas.ts`).
 */
import type { MapData, RegionPoint, Wall } from '../types/map'
import { criarVizinhas, distanciaDoTrecho, emendaDaPonta, FRESTA_FECHADA_CASAS, pontasDaParede } from '../regras/fresta'
import { contextoDeCamadas } from './camadas/consulta'
import { cresceReto, encostarPonta, JA_ENCOSTA_PX, paredeAoLado, paredePodeCrescer, type PontaQueCresce } from './encostarParede'
import { visibleWalls } from './layers'
import { comCamadaApagadaOcultaDoJogador, lugarEscondidoNoPiso } from './nevoa/escondidoDosJogadores'
import { mapaDoPiso, pisoDe } from './pisos'

/** Um vão que o mestre pode fechar: as pontas que crescem e o lugar em que as paredes se encontram. */
export interface Fresta {
  /** As pontas que andam: a mesma fresta achada de novo tem o mesmo id. */
  readonly id: string
  readonly piso: number
  readonly onde: RegionPoint
  readonly pontas: readonly PontaQueCresce[]
}

/** Um vão pequeno que fica como está: nenhuma das paredes dali pode crescer até a outra. */
export interface VaoQueFica {
  readonly piso: number
  readonly onde: RegionPoint
}

export interface FrestasDoMapa {
  readonly frestas: readonly Fresta[]
  readonly ficam: readonly VaoQueFica[]
}

/** Fechar um canto pode abrir caminho para o vizinho: a volta se repete até nada mudar, no máximo isto. */
const VOLTAS = 3
/** Até onde uma ponta olha, em casas: a diagonal da régua dos dois lados do canto, com sobra. */
const ALCANCE_CASAS = 1

/** A ponta `ponta` (0 ou 1) da parede, com a oposta. */
function pontaDe(w: Wall, ponta: 0 | 1): { p: RegionPoint; oposta: RegionPoint } {
  const [a, b] = pontasDaParede(w)
  return ponta === 0 ? { p: a, oposta: b } : { p: b, oposta: a }
}

function comPonta(w: Wall, ponta: 0 | 1, { x, y }: RegionPoint): Wall {
  return ponta === 0 ? { ...w, x1: x, y1: y } : { ...w, x2: x, y2: y }
}

function distancia(a: RegionPoint, b: RegionPoint): number {
  return Math.hypot(a.x - b.x, a.y - b.y)
}

function toca(p: RegionPoint, w: Wall): boolean {
  return distanciaDoTrecho(p, ...pontasDaParede(w)) <= JA_ENCOSTA_PX
}

/** A quantos px da reta `a`-`b` está `p`; o sinal diz de que lado. */
function ladoDaReta(p: RegionPoint, a: RegionPoint, b: RegionPoint): number {
  return ((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x)) / (distancia(a, b) || 1)
}

/** As duas paredes se cruzam: a ponta de uma passou do corpo da outra, e ali não há vão. Uma na linha da outra não se cruza. */
function cruzam(a: Wall, b: Wall): boolean {
  const [a1, a2] = pontasDaParede(a)
  const [b1, b2] = pontasDaParede(b)
  const [deA1, deA2] = [ladoDaReta(a1, b1, b2), ladoDaReta(a2, b1, b2)]
  if (Math.abs(deA1) <= JA_ENCOSTA_PX && Math.abs(deA2) <= JA_ENCOSTA_PX) return false
  return deA1 * deA2 <= 0 && ladoDaReta(b1, a1, a2) * ladoDaReta(b2, a1, a2) <= 0
}

const chaveDaPonta = ({ id, ponta }: Pick<PontaQueCresce, 'id' | 'ponta'>): string => `${id}#${ponta}`

/**
 * O que os jogadores não veem: a parede invisível, a de camada escondida deles, a de Sala oculta e a que mora inteira numa zona
 * ou Sala oculta. A que está à vista não se junta a ela: o encontro das duas mostraria onde ela está.
 */
function criarEscondida(map: MapData, doPiso: MapData, lugarEscondido: (p: RegionPoint) => boolean): (w: Wall) => boolean {
  const dosJogadores = contextoDeCamadas(comCamadaApagadaOcultaDoJogador(map))
  const salasOcultas = new Set(doPiso.regions.filter((r) => r.secret === true || r.hidden === true).map((r) => r.id))
  return (w) => {
    // A parede de imagem importada nasce invisível porque a imagem já a mostra: não é segredo.
    if (w.hidden === true && w.naImagem !== true) return true
    if (!dosJogadores.jogadorVeItem('parede', w)) return true
    if (w.regionId !== undefined && salasOcultas.has(w.regionId)) return true
    const [a, b] = pontasDaParede(w)
    return lugarEscondido(a) && lugarEscondido(b) && lugarEscondido({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 })
  }
}

interface FrestaEmObra {
  onde: RegionPoint
  pontas: PontaQueCresce[]
}

/** As frestas de um piso: as paredes dele, que mudam a cada canto fechado, e o que já se fechou. */
function procurarNoPiso(map: MapData, piso: number, fora: readonly Fresta[]): FrestasDoMapa {
  const doPiso = mapaDoPiso(map, piso)
  const casa = map.grid
  const regua = casa * FRESTA_FECHADA_CASAS
  const paredes = visibleWalls(doPiso.walls, doPiso)
  const atuais = new Map(paredes.map((w) => [w.id, w]))
  // A geometria de partida serve à procura inteira: nenhuma ponta anda mais que a régua.
  const daColuna = criarVizinhas(paredes, casa, (ALCANCE_CASAS + FRESTA_FECHADA_CASAS) * casa)
  const perto = (p: RegionPoint, menos: string): Wall[] =>
    daColuna(p.x).flatMap((w) => {
      const atual = atuais.get(w.id)
      return atual === undefined || atual.id === menos || distanciaDoTrecho(p, ...pontasDaParede(atual)) > ALCANCE_CASAS * casa ? [] : [atual]
    })

  const camadas = contextoDeCamadas(doPiso)
  const lugarEscondido = lugarEscondidoNoPiso(map)(piso)
  const contaDaEscondida = criarEscondida(map, doPiso, lugarEscondido)
  const jaMedidas = new Map<string, boolean>()
  /** Pela parede de partida: crescer até a vizinha não a tira do esconderijo nem a põe lá. */
  const escondida = (w: Wall): boolean => {
    const pronta = jaMedidas.get(w.id)
    if (pronta !== undefined) return pronta
    const nova = contaDaEscondida(w)
    jaMedidas.set(w.id, nova)
    return nova
  }

  const puladas = fora.filter((f) => f.piso === piso)
  const pontasPuladas = new Set(puladas.flatMap((f) => f.pontas.map(chaveDaPonta)))
  const pulada = (w: Wall, ponta: 0 | 1): boolean => pontasPuladas.has(chaveDaPonta({ id: w.id, ponta })) || puladas.some((f) => distancia(f.onde, pontaDe(w, ponta).p) <= regua)
  const podeAndar = (w: Wall, ponta: 0 | 1): boolean => paredePodeCrescer(w, camadas) && !pulada(w, ponta)
  /** Nenhuma parede toca a ponta, escondida ou não. */
  const semNinguem = (w: Wall, ponta: 0 | 1): boolean => {
    const { p } = pontaDe(w, ponta)
    return !perto(p, w.id).some((o) => toca(p, o))
  }
  /** A porta e o trecho que deixa passar: por cima deles a parede não cresce. */
  const aberturas = paredes.filter((w) => w.door !== null || !w.blocksMove)
  const aberturasPerto = criarVizinhas(aberturas, casa, ALCANCE_CASAS * casa)
  /** Até a ponta da abertura, sim; por cima dela, para o outro lado, não. */
  const fechaAbertura = ({ id, de, ate }: PontaQueCresce): boolean => {
    const noCaminho = aberturasPerto(de.x).filter((o) => o.id !== id && !pontasDaParede(o).some((q) => distancia(q, ate) <= JA_ENCOSTA_PX))
    const dona = { id, x1: de.x, y1: de.y, x2: de.x, y2: de.y }
    return noCaminho.length > 0 && emendaDaPonta(de, dona, { x1: ate.x, y1: ate.y, x2: ate.x, y2: ate.y }, casa, noCaminho) === null
  }

  /**
   * A parede que chega torta gira um fio de pixel, e quem se apoiava no corpo dela se solta. Quem pode crescer vai junto;
   * `null` = alguém ficaria solto, ou a porta da outra ponta sairia do alinhamento.
   */
  const apoiadas = (w: Wall, nova: Wall, oposta: RegionPoint): PontaQueCresce[] | null => {
    const juntas: PontaQueCresce[] = []
    for (const o of atuais.values()) {
      if (o.id === w.id) continue
      if (o.door !== null && pontasDaParede(o).some((q) => distancia(q, oposta) <= JA_ENCOSTA_PX)) return null
      for (const ponta of [0, 1] as const) {
        const { p: q, oposta: longe } = pontaDe(o, ponta)
        if (!toca(q, w) || toca(q, nova) || cruzam(o, nova)) continue
        const ate = podeAndar(o, ponta) ? cresceReto(q, longe, pontasDaParede(nova), casa) : null
        if (ate === null) return null
        juntas.push({ id: o.id, ponta, de: q, ate })
      }
    }
    return juntas
  }

  /** As pontas que fecham o vão da `ponta` de `w`, a dela primeiro; `null` = nada a fechar ali, ou não dá. */
  const fechar = (w: Wall, ponta: 0 | 1): FrestaEmObra | null => {
    const { p, oposta } = pontaDe(w, ponta)
    if (distancia(p, oposta) === 0 || !podeAndar(w, ponta) || !semNinguem(w, ponta)) return null
    const classe = escondida(w)
    const vizinhas = perto(p, w.id).filter((o) => escondida(o) === classe)
    if (vizinhas.length === 0) return null
    const { ate, vizinhas: queVem } = encostarPonta(p, oposta, vizinhas, casa, (o, dela) => podeAndar(o, dela) && semNinguem(o, dela))
    const andou = distancia(p, ate) > 0
    if (!andou && queVem.length === 0) return null
    const pontas = [...(andou ? [{ id: w.id, ponta, de: p, ate }] : []), ...queVem]
    if (andou && Math.abs(ladoDaReta(ate, oposta, p)) > JA_ENCOSTA_PX) {
      const junto = apoiadas(w, comPonta(w, ponta, ate), oposta)
      if (junto === null) return null
      pontas.push(...junto)
    }
    // A ponta que sai de um lugar à vista não entra no escondido, nem o contrário.
    if (pontas.some((v) => lugarEscondido(v.de) !== lugarEscondido(v.ate) || fechaAbertura(v))) return null
    return { onde: ate, pontas }
  }

  const emObra: FrestaEmObra[] = []
  /** O canto de várias paredes é uma fresta só, ainda que cada uma se feche na sua vez. */
  const juntar = (nova: FrestaEmObra): void => {
    const mesma = emObra.find((f) => distancia(f.onde, nova.onde) <= regua || f.pontas.some((v) => nova.pontas.some((n) => chaveDaPonta(n) === chaveDaPonta(v))))
    if (mesma === undefined) {
      emObra.push(nova)
      return
    }
    for (const n of nova.pontas) {
      const antes = mesma.pontas.findIndex((v) => chaveDaPonta(v) === chaveDaPonta(n))
      const deAntes = mesma.pontas[antes]
      if (deAntes === undefined) mesma.pontas.push(n)
      else mesma.pontas[antes] = { ...n, de: deAntes.de }
    }
  }
  for (let volta = 0, mudou = true; mudou && volta < VOLTAS; volta += 1) {
    mudou = false
    for (const { id } of paredes) {
      for (const ponta of [0, 1] as const) {
        const w = atuais.get(id)
        const achada = w === undefined ? null : fechar(w, ponta)
        if (achada === null) continue
        for (const v of achada.pontas) {
          const dela = atuais.get(v.id)
          if (dela !== undefined) atuais.set(v.id, comPonta(dela, v.ponta, v.ate))
        }
        juntar(achada)
        mudou = true
      }
    }
  }

  const ficam: VaoQueFica[] = []
  for (const w of atuais.values()) {
    for (const ponta of [0, 1] as const) {
      const { p, oposta } = pontaDe(w, ponta)
      if (distancia(p, oposta) === 0 || !semNinguem(w, ponta) || ficam.some((f) => distancia(f.onde, p) <= regua)) continue
      const portas = aberturasPerto(p.x)
      if (perto(p, w.id).some((o) => !cruzam(w, o) && !paredeAoLado(p, oposta, o) && emendaDaPonta(p, w, o, casa, portas) !== null)) ficam.push({ piso, onde: p })
    }
  }
  return { frestas: emObra.map(({ onde, pontas }) => ({ id: `${piso}:${pontas.map(chaveDaPonta).sort().join()}`, piso, onde, pontas })), ficam }
}

/** Na ordem em que se lê o andar: de cima para baixo, da esquerda para a direita. */
const naOrdem = (a: VaoQueFica, b: VaoQueFica): number => a.onde.y - b.onde.y || a.onde.x - b.onde.x

/**
 * As frestas do mapa, andar por andar (as paredes de um não encostam nas de outro), e os vãos que ficam. `fora`: as que o
 * mestre pulou; as pontas delas não andam.
 */
export function procurarFrestas(map: MapData, fora: readonly Fresta[] = []): FrestasDoMapa {
  if (!(map.grid > 0) || !Number.isFinite(map.grid)) return { frestas: [], ficam: [] }
  const pisos = [...new Set(map.walls.map(pisoDe))].sort((a, b) => a - b)
  const achados = pisos.map((piso) => procurarNoPiso(map, piso, fora))
  return { frestas: achados.flatMap((a) => [...a.frestas].sort(naOrdem)), ficam: achados.flatMap((a) => [...a.ficam].sort(naOrdem)) }
}
