/**
 * A VISTA DO JOGADOR NO HOST (ideias 3, 4 e 5): o corte de cada jogadora, no molde dos `*NoHost.ts`. O `snapshotFor`
 * chama `vistaDoPredioPara` em toda tela; a mensagem `vista.predio` (`protocoloDaVista.ts`) só sai quando o que ela
 * vê mudou (a chave por conexão, `enviadas`), então a imagem do retrato não viaja a cada passo.
 * - Retrato: os andares do prédio (cenas com o mesmo `andar.predio`), o retrato mais novo deles, e o que ela
 *   conhece = andares onde tem memória, mais o andar onde está. O andar secreto que ela não achou não entra em
 *   nada; a imagem é montada pelo mestre (`HostSessionOptions.comporRetrato`) só com os pedaços conhecidos.
 * - Fundo da cena: qual é, a cor, a hora e o efeito da altura (`regras/vistaDoPredio.ts`).
 * - Olhar para baixo: cada abertura que ela enxerga; o andar de baixo já levado para a tela dela, só o que cai na
 *   abertura, e as fichas só no "Ao vivo". Ver de cima não conta como visitar: o andar de baixo não ganha memória. O andar
 *   passa antes pelo corte do recorte (`lib/nevoa/andarVistoDeCima.ts`): sala secreta, zona oculta, camada e piso.
 * - A LEMBRANÇA DA ABERTURA (29/12/2026, a regra de `net/sessao/lembrancaDeCima.ts`): a última vista de cada uma fica na memória
 *   do piso em que ela está (`PlayerMemory.aberturas`), sem as fichas, e vai apagada quando ela se afasta. O que o mestre muda lá
 *   embaixo só chega quando ela olha de novo; o que está escondido dela agora sai a cada tela (`lembrancaDoAndarDeCima`), também
 *   para quem recebeu a lembrança de outra pessoa. A própria abertura segue o lugar dela no mapa de cima (`lugarEscondidoDela`).
 */
import type { AberturaParaBaixo, MapData, PedidoDoRetrato, Region, RegionPoint } from '../types/map'
import { isPointExplored } from '../lib/exploration'
import { allPlayerTokens, emptyPlanMemory, type PlanMemory, type PlayerMapView } from '../lib/fogFilter'
import { interiorSamples, mostly } from '../lib/nevoa/amostras'
import { andarVistoDeCima, lembrancaDoAndarDeCima, type QuemOlhaDeCima } from '../lib/nevoa/andarVistoDeCima'
import { lugarEscondidoDela } from '../lib/nevoa/escondidoDela'
import { pisoDe } from '../lib/pisos'
import { tokenAsSeenByPlayer } from '../lib/tokenPublicName'
import { COR_DA_SALA_DE_BAIXO, corBoa, letraECorDaFicha } from '../lib/vista/coresDaVista'
import { fundoNoLugarDoEscuro } from '../regras/fundoDaCena'
import { andaresDoPredio, andaresNaImagem, comporRetrato, efeitoDeFora, ordemDosAndares, retratoQueVale } from '../regras/vistaDoPredio'
import { alcancaAbertura, amostrasDaAbertura, areaVistaDeCima, cortarPelaJanela, deBaixoParaCima, dentroDoPoligono, focoDoOlho, janelaConvexa, olhoPermitido, paredesAMostra, quemApareceDeCima, salasAMostra, TAMANHO_DE_BAIXO, trechoNaJanela } from '../regras/olharParaBaixo'
import type { AberturaLembrada, PlayerMemory } from './memoriaNoHost'
import type { BaixoNoFio, ForaNoFio, RetratoNoFio, VistaDoPredioHostMessage } from './protocoloDaVista'
import { allScenes, type HostScene, type HostWorld } from './sessao/mundoDaSessao'
import { quemPisaNoChao } from '../regras/ferrovia/naCena'

/** O tipo mora em `types/mapa/vista.ts` (o compositor de `lib/vista/` também o lê); a sessão e o teste leem daqui. */
export type { PedidoDoRetrato }

/** Monta a imagem da jogadora (`data:image/...`); `null` = ainda não dá (a imagem do mestre está carregando). */
export type ComporRetrato = (pedido: PedidoDoRetrato) => string | null

export interface ContextoDaVistaNoHost {
  /** Por jogador, a chave do que saiu da última vez. Registrado como `'conexao'`: a conexão nova recebe de novo. */
  enviadas: Map<string, string>
  /** `piso` ausente = o piso em que ela está. */
  existingMemory: (playerId: string, map: MapData, piso?: number) => Pick<PlayerMemory, 'secretRooms' | 'aberturas' | 'exp'> | undefined
  ownership: Record<string, string[]>
  /** "Revelar para…": por zona, a quem o mestre a abriu. Ausente = a zona ativa esconde de todos. */
  secretReveals: ReadonlyMap<string, ReadonlySet<string>>
  comporRetrato?: ComporRetrato
}

type PlantaDeBaixo = Pick<MapData, 'regions' | 'walls'>
const SEM_PLANTA: PlantaDeBaixo = { regions: [], walls: [] }
/** Quanto a planta de baixo passa da abertura, em casas: o bastante para o traço da beira do corte ficar fora da vista. */
const FOLGA_DA_JANELA = 0.5

/** A abertura é a que ela viu: mesmo lugar, mesma altura e mesmo fundo. Mudou, a lembrança não vale mais. */
function ehAMesma(a: AberturaParaBaixo, vista: AberturaParaBaixo): boolean {
  return a.altura === vista.altura && a.fundo === vista.fundo && a.pontos.length === vista.pontos.length && a.pontos.every((p, i) => p.x === vista.pontos[i]?.x && p.y === vista.pontos[i]?.y)
}

/** Como o olho leva um ponto do andar de baixo à tela de cima. */
function levarParaCima(abertura: AberturaParaBaixo, olho: RegionPoint, casa: number): (p: RegionPoint) => RegionPoint {
  const foco = focoDoOlho(abertura, olhoPermitido(abertura, olho, casa))
  return (p) => deBaixoParaCima(p, foco, abertura)
}

/** A abertura com a planta, já na tela de cima, pelo olho de quem olhou. */
function noFio({ abertura, olho }: Pick<AberturaLembrada, 'abertura' | 'olho'>, planta: PlantaDeBaixo, casa: number): BaixoNoFio {
  const base: BaixoNoFio = { pontos: abertura.pontos, fundo: abertura.fundo, altura: abertura.altura, alcanca: olho !== null }
  if (olho === null) return base
  const levar = levarParaCima(abertura, olho, casa)
  const salas = planta.regions.map((r) => ({ pontos: r.points.map(levar), cor: corBoa(r.fillColor, COR_DA_SALA_DE_BAIXO) }))
  const paredes = planta.walls.map((w): [number, number, number, number] => {
    const a = levar({ x: w.x1, y: w.y1 })
    const b = levar({ x: w.x2, y: w.y2 })
    return [a.x, a.y, b.x, b.y]
  })
  return { ...base, ...(salas.length > 0 ? { salas } : {}), ...(paredes.length > 0 ? { paredes } : {}) }
}

export function criarVistaDoPredioNoHost(ctx: ContextoDaVistaNoHost) {
  const { enviadas, existingMemory, ownership, secretReveals, comporRetrato: compor } = ctx

  /** O pedido do retrato da jogadora (só os andares que ela conhece levam faixa), ou `null`. */
  function pedidoDoRetrato(playerId: string, scene: HostScene, world: HostWorld): PedidoDoRetrato | null {
    const andares = andaresDoPredio(scene.map, allScenes(world).map((s) => s.map))
    const retrato = retratoQueVale(andares)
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
    // Na cena escura (só se vê onde há luz) o escuro é da cena: o que ela não vê continua preto.
    const noEscuro = map.dark !== true && fundoNoLugarDoEscuro(fora)
    return {
      paisagem: fora.paisagem,
      ...(fora.cor === undefined ? {} : { cor: fora.cor }),
      ...(fora.hora === undefined ? {} : { hora: fora.hora }),
      ...efeitoDeFora(fora),
      ...(fora.vida === undefined ? {} : { vida: fora.vida }),
      ...(noEscuro ? { noEscuro: true as const } : {}),
    }
  }

  /** As fichas dela neste mapa, pelo centro. A do túnel do trem não chega à janela de cima. */
  function olhosDela(playerId: string, map: MapData): RegionPoint[] {
    const minhas = quemPisaNoChao(map, ownership[playerId])
    return map.tokens.filter((t) => minhas.has(t.id)).map((t) => ({ x: t.x, y: t.y }))
  }

  const quemOlha = (playerId: string, andar: MapData, piso = 0): QuemOlhaDeCima => ({
    fichasDeJogador: allPlayerTokens(ownership),
    reveladoAEla: (id) => secretReveals.get(id)?.has(playerId) === true,
    salasDescobertas: existingMemory(playerId, andar, piso)?.secretRooms,
  })

  /** A abertura num lugar do mapa de cima que está fechado a ela agora: não vai, e a lembrança espera o lugar reabrir. */
  function emLugarEscondido(playerId: string, map: MapData): (a: AberturaParaBaixo) => boolean {
    const minhas = quemPisaNoChao(map, ownership[playerId])
    const piso = pisoDe(map.tokens.find((t) => minhas.has(t.id)) ?? {})
    const escondido = lugarEscondidoDela(map, piso, quemOlha(playerId, map, piso))
    return ({ pontos }) => mostly(interiorSamples(pontos, pontos), escondido)
  }

  /** O andar de baixo pela abertura, como ela vê agora: o que vai à tela de cima, e o que fica lembrado. Quem anda lá nunca fica. */
  function baixoDe(playerId: string, abertura: AberturaParaBaixo, olho: RegionPoint | null, andar: MapData | undefined, casa: number): { vista: BaixoNoFio; lembranca: AberturaLembrada } {
    if (olho === null || abertura.fundo !== 'andar' || andar === undefined) return { vista: noFio({ abertura, olho }, SEM_PLANTA, casa), lembranca: { abertura, olho, planta: emptyPlanMemory() } }
    const deBaixo = andarVistoDeCima(andar, quemOlha(playerId, andar))
    const levar = levarParaCima(abertura, olho, casa)
    // Só o pedaço que a abertura mostra, com uma folga para a beira do corte não aparecer na tela.
    const janela = janelaConvexa(areaVistaDeCima(abertura, olho, casa))
    const folga = FOLGA_DA_JANELA * casa
    const naJanela = (r: Region): Region[] => {
      const points = cortarPelaJanela(r.points, janela, folga)
      return points.length < 3 ? [] : [{ ...r, points }]
    }
    // Só a planta à mostra: sala secreta ou escondida, parede secreta e o nome de nada viajam.
    const regions = salasAMostra(deBaixo.regions).flatMap(naJanela)
    const walls = paredesAMostra(deBaixo.walls).flatMap((w) => trechoNaJanela(w, janela, folga) ?? [])
    const fichas = quemApareceDeCima(abertura, olho, deBaixo.tokens.map((t) => ({ x: t.x - (abertura.prumo?.x ?? 0), y: t.y - (abertura.prumo?.y ?? 0), t })), casa).map(({ t }) => {
      const p = levar({ x: t.x, y: t.y })
      // A letra sai do nome que os jogadores recebem: a do nome de trabalho entregaria o disfarce.
      const { letra, cor } = letraECorDaFicha(tokenAsSeenByPlayer(t, false))
      return { x: p.x, y: p.y, r: ((t.size ?? 1) * casa * TAMANHO_DE_BAIXO[abertura.altura]) / 2, cor, letra }
    })
    const planta: PlanMemory = { ...emptyPlanMemory(), regions: new Map(regions.map((r) => [r.id, r])), walls: new Map(walls.map((w) => [w.id, w])) }
    return { vista: { ...noFio({ abertura, olho }, { regions, walls }, casa), ...(fichas.length > 0 ? { fichas } : {}) }, lembranca: { abertura, olho, planta } }
  }

  /** O que ela lembra das aberturas, levado à tela como ela olhou e cortado pelo que está escondido dela agora. */
  function lembrancaNoFio(playerId: string, andarDe: (a: AberturaParaBaixo) => MapData | undefined, casa: number): (vista: AberturaLembrada) => BaixoNoFio {
    const cortes = new Map<MapData, (planta: PlanMemory) => PlantaDeBaixo>()
    return (vista) => {
      const andar = vista.olho === null ? undefined : andarDe(vista.abertura)
      // A cena de baixo saiu da mesa: não há como dizer o que está escondido nela, e nada dela vai.
      if (andar === undefined) return noFio(vista, SEM_PLANTA, casa)
      const cortar = cortes.get(andar) ?? lembrancaDoAndarDeCima(andar, quemOlha(playerId, andar))
      cortes.set(andar, cortar)
      return noFio(vista, cortar(vista.planta), casa)
    }
  }

  function baixosDe(playerId: string, scene: HostScene, world: HostWorld, view: PlayerMapView): BaixoNoFio[] {
    const aberturas = scene.map.aberturas ?? []
    const memoria = existingMemory(playerId, scene.map)
    if (aberturas.length === 0 && memoria?.aberturas === undefined) return []
    const casa = scene.map.grid
    const olhos = olhosDela(playerId, scene.map)
    const enxerga = (p: RegionPoint) => view.vision.some((anel) => dentroDoPoligono(p, anel))
    const andarDe = ({ cenaDeBaixo }: AberturaParaBaixo) => (cenaDeBaixo === undefined ? undefined : allScenes(world).find((s) => s.sceneId === cenaDeBaixo)?.map)
    const comoLembra = lembrancaNoFio(playerId, andarDe, casa)
    const escondida = emLugarEscondido(playerId, scene.map)
    const lista: BaixoNoFio[] = []
    const aVista = new Set<string>()
    for (const a of aberturas) {
      if (!amostrasDaAbertura(a).some(enxerga) || escondida(a)) continue
      aVista.add(a.id)
      const olho = alcancaAbertura(a, olhos, enxerga, casa)
      const guardada = memoria?.aberturas?.get(a.id)
      if (olho === null && guardada !== undefined && guardada.olho !== null && ehAMesma(a, guardada.abertura)) {
        lista.push({ ...comoLembra(guardada), lembrada: true })
        continue
      }
      const { vista, lembranca } = baixoDe(playerId, a, olho, andarDe(a), casa)
      if (memoria !== undefined) (memoria.aberturas ??= new Map()).set(a.id, lembranca)
      lista.push(vista)
    }
    // As que ela lembra e não vê, até ver o lugar sem elas. A lembrança dura enquanto o chão em volta estiver lembrado.
    for (const [id, vista] of memoria?.aberturas ?? []) {
      if (aVista.has(id) || escondida(vista.abertura)) continue
      const pontos = amostrasDaAbertura(vista.abertura)
      if (memoria === undefined || pontos.some(enxerga) || !pontos.some((p) => isPointExplored(memoria.exp, p))) memoria?.aberturas?.delete(id)
      else lista.push(comoLembra(vista))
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
