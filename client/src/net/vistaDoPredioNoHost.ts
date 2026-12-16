/**
 * A VISTA DO JOGADOR NO HOST (ideias 3, 4 e 5): o corte de cada jogadora, no molde dos `*NoHost.ts`. O `snapshotFor`
 * chama `vistaDoPredioPara` em toda tela; a mensagem `vista.predio` (`protocoloDaVista.ts`) só sai quando o que ela
 * vê mudou (a chave por conexão, `enviadas`), então a imagem do retrato não viaja a cada passo.
 * - Retrato: os andares do prédio (cenas com o mesmo `andar.predio`), o retrato mais novo deles, e o que ela
 *   conhece = andares onde tem memória, mais o andar onde está. O andar secreto que ela não achou não entra em
 *   nada; a imagem é montada pelo mestre (`HostSessionOptions.comporRetrato`) só com os pedaços conhecidos.
 * - Lado de fora: a paisagem e o efeito da altura (`regras/vistaDoPredio.ts`).
 * - Olhar para baixo: cada abertura que ela enxerga; o andar de baixo já levado para a tela dela, só o que cai na
 *   abertura, e as fichas só no "Ao vivo". Ver de cima não conta como visitar: nada aqui cria memória.
 */
import type { MapData, RegionPoint, Token } from '../types/map'
import type { PlayerMapView } from '../lib/fogFilter'
import { sameBuilding } from '../lib/buildingFloors'
import { andaresNaImagem, comporRetrato, efeitoDeFora, ordemDosAndares, type PedacoDoRetrato } from '../regras/vistaDoPredio'
import { alcancaAbertura, areaVistaDeCima, caixaDe, deBaixoParaCima, dentroDoPoligono, focoDoOlho, olhoPermitido, quemApareceDeCima, TAMANHO_DE_BAIXO } from '../regras/olharParaBaixo'
import type { AjusteDaImagem, AberturaParaBaixo } from '../types/map'
import type { BaixoNoFio, ForaNoFio, RetratoNoFio, VistaDoPredioHostMessage } from './protocoloDaVista'
import { allScenes, type HostScene, type HostWorld } from './sessao/mundoDaSessao'

/** O que o mestre monta: a imagem do prédio e os pedaços que ela conhece (com a faixa de cada um na imagem dele). */
export interface PedidoDoRetrato {
  imagem: string
  ajuste?: AjusteDaImagem
  pedacos: readonly PedacoDoRetrato[]
}

/** Monta a imagem da jogadora (`data:image/...`); `null` = ainda não dá (a imagem do mestre está carregando). */
export type ComporRetrato = (pedido: PedidoDoRetrato) => string | null

export interface ContextoDaVistaNoHost {
  /** Por jogador, a chave do que saiu da última vez. Registrado como `'conexao'`: a conexão nova recebe de novo. */
  enviadas: Map<string, string>
  existingMemory: (playerId: string, map: MapData, piso: number) => unknown
  ownership: Record<string, string[]>
  comporRetrato?: ComporRetrato
}

const COR_DA_SALA = '#5b6170'
const COR_DA_FICHA = '#c0503a'
const corBoa = (c: string | null | undefined, padrao: string) => (typeof c === 'string' && /^#[0-9a-fA-F]{6}$/.test(c) ? c : padrao)

/** O andar de cada cena do prédio: o primeiro com cada nome vale, e o andar dela vence o de outra com o mesmo nome. */
function andaresDoPredio(scene: HostScene, world: HostWorld): { rotulo: string; secreto: boolean; map: MapData }[] {
  const aqui = scene.map.andar
  if (aqui === undefined) return []
  const lista = [{ rotulo: aqui.rotulo, secreto: aqui.secreto === true, map: scene.map }]
  for (const outra of allScenes(world)) {
    const andar = outra.map.andar
    if (andar === undefined || outra.map.id === scene.map.id || !sameBuilding(aqui, andar) || lista.some((a) => a.rotulo === andar.rotulo)) continue
    lista.push({ rotulo: andar.rotulo, secreto: andar.secreto === true, map: outra.map })
  }
  return lista
}

export function criarVistaDoPredioNoHost(ctx: ContextoDaVistaNoHost) {
  const { enviadas, existingMemory, ownership, comporRetrato: compor } = ctx

  /** O pedido do retrato da jogadora (só os andares que ela conhece levam faixa), ou `null`. */
  function pedidoDoRetrato(playerId: string, scene: HostScene, world: HostWorld): PedidoDoRetrato | null {
    const andares = andaresDoPredio(scene, world)
    const retrato = andares.map((a) => a.map.retrato).reduce((mais, r) => (r !== undefined && (mais === undefined || r.em > mais.em) ? r : mais), undefined as MapData['retrato'])
    if (retrato === undefined || retrato.desligado === true) return null
    const naImagem = andaresNaImagem(ordemDosAndares(andares, retrato.divisas), retrato.divisas)
    const conhece = (rotulo: string) => {
      const andar = andares.find((a) => a.rotulo === rotulo)
      return andar !== undefined && existingMemory(playerId, andar.map, 0) !== undefined
    }
    const pedacos = comporRetrato(naImagem, conhece, scene.map.andar?.rotulo ?? null, retrato.nomes)
    return { imagem: retrato.imagem, ...(retrato.ajuste === undefined ? {} : { ajuste: retrato.ajuste }), pedacos }
  }

  function foraDe(map: MapData): ForaNoFio | undefined {
    const fora = map.ladoDeFora
    if (fora === undefined || fora.desligado === true) return undefined
    return { paisagem: fora.paisagem, ...efeitoDeFora(fora) }
  }

  /** As fichas dela neste mapa, pelo centro. */
  function olhosDela(playerId: string, map: MapData): RegionPoint[] {
    const minhas = new Set(ownership[playerId] ?? [])
    return map.tokens.filter((t) => minhas.has(t.id)).map((t) => ({ x: t.x, y: t.y }))
  }

  /** O andar de baixo pela abertura, como ela vê agora, já na tela de cima. */
  function baixoDe(abertura: AberturaParaBaixo, olho: RegionPoint | null, deBaixo: MapData | undefined, casa: number): BaixoNoFio {
    const base: BaixoNoFio = { pontos: abertura.pontos, fundo: abertura.fundo, altura: abertura.altura, alcanca: olho !== null }
    if (olho === null || abertura.fundo !== 'andar' || deBaixo === undefined) return base
    const area = areaVistaDeCima(abertura, olho, casa)
    const c = caixaDe(area)
    const f = focoDoOlho(abertura, olhoPermitido(abertura, olho, casa))
    const levar = (p: RegionPoint) => deBaixoParaCima(p, f, abertura)
    const naCaixa = (ps: readonly RegionPoint[]) => {
      const b = caixaDe(ps)
      return b.x1 >= c.x0 && b.x0 <= c.x1 && b.y1 >= c.y0 && b.y0 <= c.y1
    }
    // Só a planta à mostra: sala secreta ou escondida, parede secreta e o nome de nada viajam.
    const salas = deBaixo.regions
      .filter((r) => r.secret !== true && r.hidden !== true && r.points.length >= 3 && naCaixa(r.points))
      .map((r) => ({ pontos: r.points.map(levar), cor: corBoa(r.fillColor, COR_DA_SALA) }))
    const paredes = deBaixo.walls
      .filter((w) => w.door?.secret !== true && naCaixa([{ x: w.x1, y: w.y1 }, { x: w.x2, y: w.y2 }]))
      .map((w): [number, number, number, number] => {
        const a = levar({ x: w.x1, y: w.y1 })
        const b = levar({ x: w.x2, y: w.y2 })
        return [a.x, a.y, b.x, b.y]
      })
    const visiveis = deBaixo.tokens.filter((t: Token) => t.hidden !== true && t.secret !== true)
    const fichas = quemApareceDeCima(abertura, olho, visiveis.map((t) => ({ x: t.x - (abertura.prumo?.x ?? 0), y: t.y - (abertura.prumo?.y ?? 0), t })), casa).map(({ t }) => {
      const p = levar({ x: t.x, y: t.y })
      return { x: p.x, y: p.y, r: ((t.size ?? 1) * casa * TAMANHO_DE_BAIXO[abertura.altura]) / 2, cor: corBoa(t.color, COR_DA_FICHA), letra: (t.name.trim()[0] ?? '?').toUpperCase() }
    })
    return { ...base, ...(salas.length > 0 ? { salas } : {}), ...(paredes.length > 0 ? { paredes } : {}), ...(fichas.length > 0 ? { fichas } : {}) }
  }

  function baixosDe(playerId: string, scene: HostScene, world: HostWorld, view: PlayerMapView): BaixoNoFio[] {
    const aberturas = scene.map.aberturas ?? []
    if (aberturas.length === 0) return []
    const casa = scene.map.grid
    const olhos = olhosDela(playerId, scene.map)
    const enxerga = (p: RegionPoint) => view.vision.some((anel) => dentroDoPoligono(p, anel))
    const lista: BaixoNoFio[] = []
    for (const a of aberturas) {
      const pontos = [...a.pontos, { x: (caixaDe(a.pontos).x0 + caixaDe(a.pontos).x1) / 2, y: (caixaDe(a.pontos).y0 + caixaDe(a.pontos).y1) / 2 }]
      if (!pontos.some(enxerga)) continue
      const deBaixo = a.cenaDeBaixo === undefined ? undefined : allScenes(world).find((s) => s.sceneId === a.cenaDeBaixo)?.map
      lista.push(baixoDe(a, alcancaAbertura(a, olhos, enxerga, casa), deBaixo, casa))
    }
    return lista
  }

  /** A mensagem `vista.predio` desta tela, só se mudou desde a última (vazia quando ela deixou de ter vista). */
  function vistaDoPredioPara(playerId: string, scene: HostScene, world: HostWorld, view: PlayerMapView): VistaDoPredioHostMessage[] {
    const pedido = pedidoDoRetrato(playerId, scene, world)
    const fora = foraDe(scene.map)
    const baixo = baixosDe(playerId, scene, world, view)
    const chavePedido = pedido === null ? '' : JSON.stringify({ i: pedido.imagem.length > 64 ? `${pedido.imagem.length}:${pedido.imagem.slice(-64)}` : pedido.imagem, a: pedido.ajuste, p: pedido.pedacos })
    const chave = JSON.stringify([chavePedido, fora, baixo])
    const antes = enviadas.get(playerId)
    if (antes === chave || (antes === undefined && pedido === null && fora === undefined && baixo.length === 0)) return []
    const imagem = pedido === null ? null : (compor?.(pedido) ?? null)
    // A imagem ainda carregando: sai o resto, e a chave fica sem o retrato para a próxima tela tentar de novo.
    enviadas.set(playerId, pedido !== null && imagem === null ? JSON.stringify(['', fora, baixo]) : chave)
    const retrato: RetratoNoFio | undefined =
      pedido === null || imagem === null
        ? undefined
        : {
            imagem,
            andares: pedido.pedacos.filter((p) => p.tipo === 'aceso').map((p) => ({ nome: p.nome, d0: p.d0, d1: p.d1, ...(p.aqui ? { aqui: true as const } : {}) })),
            fumacas: pedido.pedacos.filter((p) => p.tipo === 'fumaca').map((p) => ({ d0: p.d0, d1: p.d1 })),
          }
    return [{ type: 'vista.predio', ...(retrato === undefined ? {} : { retrato }), ...(fora === undefined ? {} : { fora }), ...(baixo.length > 0 ? { baixo } : {}) }]
  }

  return { vistaDoPredioPara }
}
