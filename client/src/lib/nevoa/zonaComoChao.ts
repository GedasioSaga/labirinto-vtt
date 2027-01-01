/**
 * ZONA OCULTA COMO CHÃO (0.6.39): o mapa do recorte sem o que mora na zona oculta, para o resto das fases rodarem como se a zona não existisse.
 *
 * Antes cada fase perguntava "está na zona?" e cortava do seu jeito, e cada corte desenhava a borda: a parede partida,
 * o rio aparado, a sombra que parava nela, o colega que sumia ao pisar. Agora a zona é resolvida UMA vez, aqui: o que
 * mora nela sai do mapa, o que só passa por ela fica inteiro, e daí para baixo nada sabe que ela existe. É isso que faz
 * a mesa com a zona mandar ao jogador o mesmo que a mesa sem nada ali (`net/hostSession.zonaOculta.test.ts`).
 *
 * Só roda com zona ativa para este jogador: sem ela, o recorte segue com o mapa de sempre, sem custo.
 */
import type { Abismo, Agua, Drawing, FloorPiece, Light, MapData, MapLine, PinceladaDeTextura, RegionPoint, Token } from '../../types/map'
import { bordaDoMapa } from '../../regras/bordaDoMapa'
import { gasOndePassa } from '../../regras/gas'
import { emCimaDeEscondido } from '../../regras/interior/oQueEstaEmCima'
import type { GasDaCena } from '../../types/mapa/gas'
import type { BlocoDoQuintal, CasaVista } from '../../types/mapa/cidade'
import { gradeDaCidade } from './estiloParaJogador'
import type { Terreno } from './terrenoLembrado'
import type { PlanMemory } from './tiposDaVista'
import type { faseDasZonasOcultas } from './faseDasZonasOcultas'
import { largadoAqui } from './largadoNaZona'
import { comQuemVaiJunto } from './quemVaiJunto'
import { reguaDaZona } from './moraNaZona'
import { noCampo } from './noCampo'
import { chaoSobOTeto } from './chaoSobOTeto'
import { centroDoTirado } from '../../regras/bordas/semMato'
import { chaveDasZonas, cortesPorLista } from './cortesDaZona'
import { gasPeloLadoDeFora } from './gasParaJogador'
import { pisoDe } from '../pisoDaEntidade'
import { drawingSamplePoints, interiorSamples, isStrokeDrawing, propSamplePoints, stairSamples } from './amostras'
import { aguasSemAsIlhasDe, ladoDaCasa, marSemAZona, pecaNaZona } from './marEscondido'
import { drawingOutline, floorInCells, listaSemIds } from './pincelNoChao'
import { paredesSemAZona, reguaDasParedes } from './paredesForaDaZona'
import { clippedIslandId, drawingAreaRing, floorOutsideZones } from './recorteNaZona'
import { reguaDasSalas, salasSemAZona } from './salasForaDaZona'
import { stairMidpoint } from '../stairCurve'
import { trilhosSemAZona } from './trilhosParaJogador'
import { blocosSemAZona, cavernasSemAZona, comOTapadoDeVolta, enfeitesSemAZona, passagensSemAZona, type CavernaLembrada } from './cavernaEscondida'
import { DESCONHECIDA } from '../../regras/caverna/malha'
import { relevosDoMapa, soORelevo } from '../../regras/relevo/dePe'
import { alturasSemAZona, comORelevoDeVolta, lembradoSemAZona, type RelevoLembrado } from './relevoEscondido'
import { linhasDaCaverna } from './trechosDoRelevo'
import { lugarDaVista } from '../../regras/cidade/modelos'
import { blocoSemOEscondido, casaMora, cidadeSemOQueMora, lotesQueSairam } from './cidadeEscondida'
import { cidadeInteira, lembrancaDoMuroRefeito, muroQuePassa } from './cidadeParaJogador'
import { ruaForaDo, ruasQueSaemEmTrechos } from './ruaEmTrechos'
import { type CaminhoDePincel, caminhoMoraEm, caminhosParaJogador } from '../penhasco'
import { abismoMoraEm } from '../abismo'

/** O que o recorte usa no lugar do mapa quando há zona oculta ativa. */
export interface MapaSemAZona {
  /** O mapa do piso do grupo, sem o que mora na zona. */
  map: MapData
  /** O mapa da cena inteira sem as mesmas fichas e o mesmo chão: senão a ficha tirada pareceria estar em outro piso. */
  mapaInteiro: MapData
  /** A memória da planta com o mesmo corte: o que ele já viu ali some enquanto a zona estiver ligada. */
  remembered: PlanMemory | undefined
  /** Põe de volta na memória nova o que a zona só escondeu: com a zona fora, a lembrança volta como era. */
  devolverALembranca: (plan: PlanMemory) => PlanMemory
  /** A água que ela lembra de antes (`aguaLembrada.ts`), sem a ilha que a zona de hoje esconde; `null` = ela mora na zona. */
  cortarAgua: (agua: Agua) => Agua | null
  /** O terreno que ela lembra de antes (`terrenoLembrado.ts`), com o corte do de agora. */
  cortarTerreno: (terreno: Terreno) => Terreno
  /** Idem para a rua que ela lembra (`ruasLembradas.ts`). A mesma peça volta nos mesmos objetos. */
  cortarRua: (peca: FloorPiece) => readonly FloorPiece[]
  /** O pincel de revelar pintou um pedaço: o abismo e o barranco ainda se julgam na hora de sair (`faseDoPacote.ts`). */
  pintada: boolean
}

const chaoCortado = cortesPorLista<FloorPiece>()
const desenhosCortados = cortesPorLista<Drawing>()
const texturasCortadas = cortesPorLista<PinceladaDeTextura>()
// O pintado também: a lembrança dela (`terrenoLembrado.ts`) só procura mudança na lista que é outra.
type ItemDoTerreno<C extends keyof Terreno> = Extract<NonNullable<Terreno[C]>, readonly unknown[]>[number]
const neblinasCortadas = cortesPorLista<ItemDoTerreno<'neblinaPintada'>>()
const ambientesCortados = cortesPorLista<ItemDoTerreno<'ambientePintado'>>()
const penhascosCortados = cortesPorLista<ItemDoTerreno<'penhascos'>>()
const carimbosCortados = cortesPorLista<ItemDoTerreno<'carimbos'>>()
const abismosCortados = cortesPorLista<ItemDoTerreno<'abismos'>>()
const semMatoCortado = cortesPorLista<ItemDoTerreno<'semMato'>>()
const pocasCortadas = cortesPorLista<ItemDoTerreno<'pocas'>>()

const ruasCortadas = new WeakMap<FloorPiece, { readonly chave: string; readonly pecas: readonly FloorPiece[] }>()
function ruaCortada(peca: FloorPiece, chave: string, cortar: (peca: FloorPiece) => readonly FloorPiece[]): readonly FloorPiece[] {
  const antes = ruasCortadas.get(peca)
  if (antes?.chave === chave) return antes.pecas
  const pecas = cortar(peca)
  ruasCortadas.set(peca, { chave, pecas })
  return pecas
}

const gasesCortados = new WeakMap<GasDaCena, { readonly chave: string; readonly gas: GasDaCena | undefined }>()
/** O gás sem as casas da zona: `{ gas }` com o que sobra, ou `{ gas: undefined }` (o campo sai do recorte). */
function comGasForaDaZona(gas: GasDaCena, chave: string, foraDaZona: (p: RegionPoint) => boolean): { gas: GasDaCena | undefined } {
  const antes = gasesCortados.get(gas)
  if (antes?.chave === chave) return antes
  const cortado = { chave, gas: gasOndePassa(gas, foraDaZona) }
  gasesCortados.set(gas, cortado)
  return cortado
}

/** A mesma referência quando nada saiu: quem guarda conta pela lista não refaz nada. */
function ficam<T>(lista: T[], fica: (item: T) => boolean): T[] {
  const restam = lista.filter(fica)
  return restam.length === lista.length ? lista : restam
}

/**
 * As fichas que seguem à vista dentro da zona: as de jogador, quem vai com elas (`quemVaiJunto.ts`) e o veículo que uma delas
 * largou ali enquanto ninguém o muda de lugar (`Token.largadaNaZona`): a jogadora acabou de vê-los, e sumir só ali marcaria o lugar.
 */
function asQueSeguemAVista(map: MapData, deJogador: ReadonlySet<string>): ReadonlySet<string> {
  const ficam = comQuemVaiJunto(map, deJogador)
  for (const t of map.tokens) if (largadoAqui(t)) ficam.add(t.id)
  return ficam
}

/**
 * O mapa do recorte sem o que mora na zona oculta. O que MORA nela sai; o que só passa por ela fica INTEIRO, porque o corte
 * na borda desenharia a zona. A forma que só ENTRA nela (o corredor, o nicho que termina lá dentro) contaria o caminho do
 * segredo: sai cortada na borda, como se acabasse ali. É a regra dos lugares fechados (`formaNoLugar.ts`), a mesma da sala
 * secreta: lá dentro, só o lado de fora decide o que aparece (31/12/2026).
 *
 * A ficha de jogador (`fichasQueFicam`: as deste recorte, as dos colegas e as marcadas) continua à vista dentro da zona,
 * com a luz e o pino que andam com ela (decisão do dono, 0.6.39): o colega que some ao pisar marca o lugar. Quem vai com
 * ela também fica (`comQuemVaiJunto`), e o item que ela largou ali (`largadoNaZona.ts`). A ficha do mestre some.
 *
 * PINCEL DE REVELAR: a célula pintada não é escondida (`inConcealZone`), então o que cabe nela fica. A forma com um
 * pedaço pintado e outro escondido é julgada pelo anel inteiro e pela maioria: sai, e o chão dela volta só nas células
 * pintadas.
 */
export function mapaSemOQueMoraNaZona(ctx: {
  map: MapData
  mapaInteiro: MapData
  remembered: PlanMemory | undefined
  zonas: ReturnType<typeof faseDasZonasOcultas>
  fichasQueFicam: ReadonlySet<string>
  /** As fichas de quem olha: o túnel em que uma delas pisa segue aberto. */
  delaMesma: ReadonlySet<string>
}): MapaSemAZona {
  const { map, mapaInteiro, remembered } = ctx
  const fichasQueFicam = asQueSeguemAVista(map, ctx.fichasQueFicam)
  const dela = map.tokens.filter((t) => ctx.delaMesma.has(t.id))
  const { playerConcealZones, inConcealZone: escondido, anyInConcealZone: algumEscondido } = ctx.zonas
  const chave = chaveDasZonas(playerConcealZones)
  const { pintada, noAnel, mora, aguaMora, forma: formaDaZona } = reguaDaZona(ctx.zonas)
  const forma = formaDaZona(map.grid)
  const chao = pintada ? null : chaoSobOTeto({ tetos: [], sobTeto: () => false, segredos: playerConcealZones.map(({ points }) => ({ ring: points })), emSegredo: escondido, grid: map.grid, encosta: 0 })
  const foraDaZona = (p: RegionPoint): boolean => !escondido(p)
  const pisoDaZona = pisoDe(playerConcealZones[0])
  const reguaSalas = reguaDasSalas(ctx.zonas)
  const { celulasPintadas, entraEm } = reguaSalas
  const reguaParedes = reguaDasParedes(map, ctx.zonas)

  // ------------------------------------------------------------------ o chão, as Salas e os desenhos

  const emTrechos = ruasQueSaemEmTrechos(map)
  const naZona = pecaNaZona(ctx.zonas)
  const semAZonaNoChao = (floor: FloorPiece[]): FloorPiece[] => {
    let mudou = false
    const saida = floor.flatMap((peca): readonly FloorPiece[] => {
      if (chao !== null && !emTrechos(peca)) {
        const ficam = chao.escondida(peca) ? [] : chao.deFora(peca)
        mudou ||= ficam.length !== 1 || ficam[0] !== peca
        return ficam
      }
      if (forma !== null) {
        const rua = forma.rua(peca)
        mudou ||= rua !== peca
        return rua === null ? [] : [rua]
      }
      const { mora: moraNela, entrou } = naZona(peca)
      if (!moraNela && entrou.length === 0) return [peca]
      mudou = true
      // CIDADE (P30): a rua cortada continua rua, para sair em trechos; virada em área, iria inteira.
      if (emTrechos(peca)) return ruaForaDo(peca, map.grid, escondido)
      const deFora = moraNela ? [] : floorOutsideZones(peca, entrou)
      const pedaco = celulasPintadas.length > 0 ? floorInCells(peca, celulasPintadas) : null
      // O pintado da peça que também tem um pedaço de fora é outra peça: id opaco, sem sufixo que conte o corte.
      return pedaco === null ? deFora : [...deFora, { ...pedaco, id: moraNela ? peca.id : clippedIslandId(`${peca.id}|pincel`, 1) }]
    })
    return mudou ? saida : floor
  }
  // Com o pincel, o traço com uma ponta na zona e a forma com área que só entra nela saem inteiros.
  const desenhoFica = (d: Drawing): boolean => {
    if (isStrokeDrawing(d)) return !algumEscondido(drawingSamplePoints(d))
    const area = drawingAreaRing(d)
    return !mora(drawingSamplePoints(d), () => drawingOutline(d)) && (area === null || entraEm(area).length === 0)
  }

  // ------------------------------------------------------------------ o terreno

  /** Com o pincel, o caminho pintado (textura, neblina, ambiente, penhasco) que mora na zona sai só no pedaço à mostra. */
  const semAZonaNoCaminho = <T extends CaminhoDePincel>(traco: T): T[] => {
    if (!caminhoMoraEm(traco, noAnel) || !traco.pontos.some(escondido)) return [traco]
    return caminhosParaJogador([traco], () => true, escondido)
  }
  const semAZonaNosCaminhos = <T extends CaminhoDePincel>(lista: T[]): T[] => {
    const saida = lista.flatMap(semAZonaNoCaminho)
    return saida.length === lista.length && saida.every((traco, i) => traco === lista[i]) ? lista : saida
  }
  /** O caminho pintado que TERMINA na zona para na entrada dela; o que só passa por ela fica inteiro. */
  const semAsPontasNaZona = <T extends CaminhoDePincel>(traco: T): T => {
    const primeiro = traco.pontos.findIndex(foraDaZona)
    let ultimo = traco.pontos.length - 1
    while (ultimo > primeiro && !foraDaZona(traco.pontos[ultimo])) ultimo -= 1
    if (primeiro < 0 || (primeiro === 0 && ultimo === traco.pontos.length - 1)) return traco
    return { ...traco, pontos: traco.pontos.slice(primeiro, ultimo + 1) }
  }
  const semAZonaNasTexturas = (lista: PinceladaDeTextura[]): PinceladaDeTextura[] => {
    const saida = lista.flatMap((passo): PinceladaDeTextura[] => {
      if (passo.tipo === 'pincel' || passo.tipo === 'borracha') return semAZonaNoCaminho(passo).map(semAsPontasNaZona)
      if ((passo.tipo !== 'balde' && passo.tipo !== 'esvaziar') || passo.alvo.tipo !== 'area') return [passo]
      const area = passo.alvo.pontos
      return mora(interiorSamples(area, area), () => ({ points: area, closed: true })) || entraEm(area).length > 0 ? [] : [passo]
    })
    return saida.length === lista.length && saida.every((passo, i) => passo === lista[i]) ? lista : saida
  }

  // ------------------------------------------------------------------ o que tem um lugar só

  const fichasTiradas = new Set(map.tokens.filter((t) => !fichasQueFicam.has(t.id) && escondido(t)).map((t) => t.id))
  const fichasDoMapa = new Set(map.tokens.map((t) => t.id))
  const tokens: Token[] = fichasTiradas.size === 0 ? map.tokens : map.tokens.filter((t) => !fichasTiradas.has(t.id))
  /** O que anda preso a uma ficha segue a ficha, e não o ponto: sai com a do mestre, fica com a do jogador. */
  const presoFica = (ficha: string | undefined, lugar: RegionPoint): boolean =>
    ficha !== undefined && fichasDoMapa.has(ficha) ? !fichasTiradas.has(ficha) : foraDaZona(lugar)
  const luzFica = (l: Light): boolean => presoFica(l.attachedTokenId, l)
  const pinoFica = (p: MapData['pins'][number]): boolean => presoFica(p.presoA, p)
  const objetoFica = (p: MapData['props'][number]): boolean => largadoAqui(p) || !algumEscondido(propSamplePoints(p))
  const escadaFica = (s: MapData['stairs'][number]): boolean => {
    const meio = stairMidpoint(s)
    return !(meio !== null && escondido(meio)) && !algumEscondido(stairSamples(s))
  }
  const desenhosDeFora = (lista: Drawing[]): Drawing[] => (forma === null ? ficam(lista, desenhoFica) : forma.desenhos(lista))
  const linhasDeFora = (lista: MapLine[]): MapLine[] => (forma === null ? ficam(lista, (l) => !algumEscondido(l.points)) : forma.linhas(lista))
  const abismoFica = (abismo: Abismo): boolean => !abismoMoraEm(abismo, map.grid, escondido)
  const marcadorFica = (m: MapData['markers'][number]): boolean => foraDaZona({ x: m.cx, y: m.cy })
  const noLugarFica = (d: NonNullable<MapData['documentos']>[number] | NonNullable<MapData['desafios']>[number]): boolean =>
    d.lugar.tipo !== 'ponto' || foraDaZona(d.lugar)

  const aguasDeFora = (aguas: Agua[]): Agua[] => (forma === null ? ficam(aguas, (agua) => !aguaMora(agua, map.grid)) : forma.aguas(aguas))

  const walls = paredesSemAZona(map, ctx.zonas, reguaParedes).para(dela)
  const floor = chaoCortado(map.floor, chave, semAZonaNoChao)
  const regions = salasSemAZona(map.regions, ctx.zonas, reguaSalas)
  const drawings = desenhosCortados(map.drawings, `${chave}|${map.grid}`, desenhosDeFora)
  /** O pintado, as poças, os trilhos e o gás sem o que mora na zona. Campo ausente continua ausente. */
  const cortarTerreno = (terreno: Terreno, lembrado: boolean): Terreno => ({
    ...(terreno.texturas === undefined ? {} : { texturas: forma === null ? texturasCortadas(terreno.texturas, chave, semAZonaNasTexturas) : forma.texturas(terreno.texturas) }),
    ...(terreno.neblinaPintada === undefined ? {} : { neblinaPintada: forma === null ? neblinasCortadas(terreno.neblinaPintada, chave, semAZonaNosCaminhos) : forma.neblinas(terreno.neblinaPintada) }),
    ...(terreno.ambientePintado === undefined ? {} : { ambientePintado: forma === null ? ambientesCortados(terreno.ambientePintado, chave, semAZonaNosCaminhos) : forma.ambientes(terreno.ambientePintado) }),
    ...(terreno.penhascos === undefined ? {} : { penhascos: forma === null ? penhascosCortados(terreno.penhascos, chave, semAZonaNosCaminhos) : forma.penhascos(terreno.penhascos) }),
    ...(terreno.carimbos === undefined ? {} : { carimbos: carimbosCortados(terreno.carimbos, chave, (lista) => ficam(lista, foraDaZona)) }),
    ...(terreno.abismos === undefined ? {} : { abismos: forma === null ? abismosCortados(terreno.abismos, `${chave}|${map.grid}`, (lista) => ficam(lista, abismoFica)) : forma.contornados(terreno.abismos) }),
    // Com o pincel, quem decide é o recorte: a peça que mora na zona não sai, e a que tem um pedaço à mostra sai.
    ...(terreno.barranco === undefined ? {} : { barranco: forma === null ? terreno.barranco : forma.barranco(terreno.barranco, lembrado) }),
    ...(terreno.abismoPintado === undefined ? {} : { abismoPintado: forma === null ? terreno.abismoPintado : forma.pintado(terreno.abismoPintado, lembrado) }),
    // TRILHOS: a linha que termina na zona para na entrada dela; a que só passa segue inteira, sem a ponte e o túnel de lá.
    ...(terreno.trilhos === undefined ? {} : { trilhos: trilhosSemAZona(terreno.trilhos, escondido, chave, map.grid) }),
    ...(terreno.pocas === undefined ? {} : { pocas: pocasCortadas(terreno.pocas, chave, (lista) => ficam(lista, foraDaZona)) }),
    // MATO TIRADO À MÃO: o vão limpo dentro da zona contaria que o mestre mexeu ali.
    ...(terreno.semMato === undefined ? {} : { semMato: semMatoCortado(terreno.semMato, `${chave}|${map.grid}`, (lista) => ficam(lista, (casa) => casa.x >= 0 || foraDaZona(centroDoTirado(casa, map.grid)))) }),
    // GÁS PINTADO: dentro da zona vale o que há em volta. Com o pincel, a casa cujo centro está escondido sai (sem casa, o campo some).
    ...(terreno.gas === undefined ? {} : { gas: pintada ? comGasForaDaZona(terreno.gas, chave, foraDaZona).gas : gasPeloLadoDeFora(terreno.gas, pisoDaZona, playerConcealZones, escondido, lembrado) }),
  })
  const terreno = cortarTerreno(map, false)
  const cortado: MapData = {
    ...map,
    walls,
    floor,
    regions,
    drawings,
    tokens,
    lights: ficam(map.lights, luzFica),
    pins: ficam(map.pins ?? [], pinoFica),
    // A mesa com um canto na zona sai inteira: o que está em cima dela não fica no ar do lado de fora.
    props: ficam(map.props, (p) => objetoFica(p) && !emCimaDeEscondido(p, map.props, (m) => !objetoFica(m))),
    stairs: ficam(map.stairs, escadaFica),
    lines: linhasDeFora(map.lines),
    markers: ficam(map.markers, marcadorFica),
    ...terreno,
    // O mar com terra (P46) perde a ilha que mora na zona: ali ele segue liso.
    ...(map.aguas === undefined ? {} : { aguas: aguasDeFora(aguasSemAsIlhasDe(map.aguas, chave, ladoDaCasa(map), escondido)) }),
    // CIDADE (P30): a casa que mora na zona sai com os fundos de lá, antes da visão; a que só encosta fica inteira.
    ...(map.cidade === undefined ? {} : { cidade: cidadeSemOQueMora(map.cidade, `zona:${chave}`, mora, escondido, { borda: bordaDoMapa(map), zona: true, pintada }) }),
    // CAVERNA: o túnel fechado que passa por ela vira rocha, e o pedaço de salão aberto segue chão (`cavernaEscondida.ts`).
    ...(map.cavernas === undefined ? {} : { cavernas: cavernasSemAZona(map, { chave, escondido, noAnel }, dela) }),
    // RELEVO: o que mora na zona sai, e o morro que só passa por ela fica inteiro (`relevoEscondido.ts`).
    ...(map.alturas === undefined ? {} : { alturas: alturasSemAZona(map, chave, escondido, (agua) => aguaMora(agua, map.grid), forma) }),
    ...(map.marcas === undefined ? {} : { marcas: ficam(map.marcas, foraDaZona) }),
    ...(map.documentos === undefined ? {} : { documentos: ficam(map.documentos, noLugarFica) }),
    // O selo do desafio é um pino no lugar dele (`pinosDosDesafios`); o posto num objeto some com o objeto.
    ...(map.desafios === undefined ? {} : { desafios: ficam(map.desafios, noLugarFica) }),
  }

  /** A lista da cena inteira com a do piso já cortada: a mesma da do piso, quando a cena tem um piso só. */
  const naCenaInteira = <T extends { id: string }>(inteira: T[], doPiso: T[], cortada: T[]): T[] => {
    if (inteira === doPiso || cortada === doPiso) return cortada === doPiso ? inteira : cortada
    const restam = new Map(cortada.map((item) => [item.id, item]))
    const saem = listaSemIds(inteira, new Set(doPiso.filter((item) => !restam.has(item.id)).map((item) => item.id)))
    return doPiso.some((item) => (restam.get(item.id) ?? item) !== item) ? saem.map((item) => restam.get(item.id) ?? item) : saem
  }
  const inteiroCortado: MapData = {
    ...mapaInteiro,
    tokens: naCenaInteira(mapaInteiro.tokens, map.tokens, tokens),
    floor: naCenaInteira(mapaInteiro.floor, map.floor, floor),
    regions: naCenaInteira(mapaInteiro.regions, map.regions, regions),
    drawings: naCenaInteira(mapaInteiro.drawings, map.drawings, drawings),
    ...(mapaInteiro.texturas === undefined || map.texturas === undefined || terreno.texturas === undefined
      ? {}
      : { texturas: naCenaInteira(mapaInteiro.texturas, map.texturas, terreno.texturas) }),
  }

  // ------------------------------------------------------------------ a memória da planta

  const voltas: ((plan: PlanMemory) => PlanMemory)[] = []
  /**
   * Corta uma lista lembrada e guarda como desfazer: o que a zona tirou inteiro volta, e o que ela aparou volta como
   * era, a menos que o recorte já tenha trocado a lembrança (viu de novo) ou a esquecido (viu o lugar vazio).
   */
  const cortarLembranca = <T extends { id: string }>(
    lembrado: ReadonlyMap<string, T>,
    cortar: (lista: T[]) => T[],
    trocar: (plan: PlanMemory, novo: ReadonlyMap<string, T>) => PlanMemory,
    ler: (plan: PlanMemory) => ReadonlyMap<string, T> | undefined,
  ): ReadonlyMap<string, T> => {
    const antes = [...lembrado.values()]
    const depois = cortar(antes)
    if (depois === antes) return lembrado
    const porId = new Map(depois.map((item) => [item.id, item]))
    voltas.push((plan) => {
      const novo = new Map(ler(plan))
      for (const item of depois) if (!lembrado.has(item.id) && novo.get(item.id) === item) novo.delete(item.id)
      for (const [id, original] of lembrado) {
        const aparado = porId.get(id)
        if (aparado === undefined ? !novo.has(id) : novo.get(id) === aparado) novo.set(id, original)
      }
      return trocar(plan, novo)
    })
    return porId
  }
  const grade = gradeDaCidade(map, remembered)
  /** A MURALHA (P32) que só passa pela zona fica inteira também na lembrança, refeita sem o portão de lá: o buraco no muro mostraria a zona. */
  const semAZonaNasCasas = (lista: CasaVista[]): CasaVista[] => {
    const [antes, depois] = [map.cidade, cortado.cidade].map((c) => (c?.muralhas === undefined && c?.obras === undefined ? undefined : cidadeInteira(c).casas))
    const doMuro = (c: CasaVista): boolean => c.m !== undefined && antes?.has(c.id) === true
    const passa = forma === null ? null : muroQuePassa(lista, (c) => casaMora(lugarDaVista(c), grade, mora), doMuro)
    // A parte de monumento que ainda está no mapa sai ou fica com a de agora: o que sai inteiro sai inteiro da lembrança.
    const fica = (c: CasaVista): boolean => doMuro(c) || passa?.has(c) === true || (c.o !== undefined && antes?.has(c.id) === true ? depois?.has(c.id) === true : !casaMora(lugarDaVista(c), grade, mora))
    const saida = lembrancaDoMuroRefeito(lista.filter(fica), antes, depois)
    return saida.length === lista.length && saida.every((c, i) => c === lista[i]) ? lista : saida
  }
  const semAZonaNoQuintal = (lista: BlocoDoQuintal[]): BlocoDoQuintal[] => {
    const lotes = map.cidade === undefined ? [] : lotesQueSairam(map.cidade, cortado.cidade ?? {})
    const fica = noCampo(map.cidade, escondido)
    const saida = lista.flatMap((b) => blocoSemOEscondido(b, grade, escondido, fica, lotes) ?? [])
    return saida.length === lista.length && saida.every((b, i) => b === lista[i]) ? lista : saida
  }
  /** CAVERNA: célula por célula, porque um bloco tem o tapado e o que ela está vendo. */
  const cavernaCortada = (lembrada: CavernaLembrada): CavernaLembrada => {
    const { grade: daCaverna } = lembrada.cara
    const blocos = blocosSemAZona(lembrada.blocos, map, daCaverna, { chave, escondido, noAnel }, dela, DESCONHECIDA, map.cavernas?.find((c) => c.grade === daCaverna)?.blocos)
    const cara = enfeitesSemAZona(passagensSemAZona(lembrada.cara, linhasDaCaverna(map), linhasDaCaverna(cortado), escondido), { chave, escondido, noAnel })
    if (blocos === lembrada.blocos && cara === lembrada.cara) return lembrada
    const tapada = { cara, blocos }
    voltas.push((plan) => (plan.caverna === undefined ? plan : { ...plan, caverna: comOTapadoDeVolta(plan.caverna, lembrada, tapada, map) }))
    return tapada
  }
  const relevoCortado = (lembrado: RelevoLembrado): RelevoLembrado => {
    const [inteira, semEla] = [map, cortado].map((m) => relevosDoMapa(soORelevo(m)).at(0)?.malha)
    if (inteira === undefined || semEla === undefined || inteira === semEla) return lembrado
    const tapado = lembradoSemAZona(lembrado, inteira, semEla)
    if (tapado !== lembrado) voltas.push((plan) => ({ ...plan, relevo: comORelevoDeVolta(plan.relevo, lembrado, tapado, semEla) }))
    return tapado
  }
  const lembrancaCortada = (r: PlanMemory): PlanMemory => ({
    walls: cortarLembranca(r.walls, reguaParedes.cortar, (plan, novo) => ({ ...plan, walls: novo }), (plan) => plan.walls),
    floor: cortarLembranca(r.floor, semAZonaNoChao, (plan, novo) => ({ ...plan, floor: novo }), (plan) => plan.floor),
    regions: cortarLembranca(r.regions, reguaSalas.cortar, (plan, novo) => ({ ...plan, regions: novo }), (plan) => plan.regions),
    drawings: cortarLembranca(r.drawings, desenhosDeFora, (plan, novo) => ({ ...plan, drawings: novo }), (plan) => plan.drawings),
    markers: cortarLembranca(r.markers, (lista) => ficam(lista, marcadorFica), (plan, novo) => ({ ...plan, markers: novo }), (plan) => plan.markers),
    lines: cortarLembranca(r.lines, linhasDeFora, (plan, novo) => ({ ...plan, lines: novo }), (plan) => plan.lines),
    stairs: cortarLembranca(r.stairs, (lista) => ficam(lista, escadaFica), (plan, novo) => ({ ...plan, stairs: novo }), (plan) => plan.stairs),
    pins: cortarLembranca(r.pins, (lista) => ficam(lista, pinoFica), (plan, novo) => ({ ...plan, pins: novo }), (plan) => plan.pins),
    ...(r.construcoes === undefined
      ? {}
      : { construcoes: cortarLembranca(r.construcoes, (lista) => ficam(lista, objetoFica), (plan, novo) => ({ ...plan, construcoes: novo }), (plan) => plan.construcoes) }),
    ...(r.casas === undefined
      ? {}
      : { casas: cortarLembranca(r.casas, semAZonaNasCasas, (plan, novo) => ({ ...plan, casas: novo }), (plan) => plan.casas) }),
    ...(r.quintal === undefined ? {} : { quintal: cortarLembranca(r.quintal, semAZonaNoQuintal, (plan, novo) => ({ ...plan, quintal: novo }), (plan) => plan.quintal) }),
    ...(r.caverna === undefined ? {} : { caverna: cavernaCortada(r.caverna) }),
    ...(r.relevo === undefined ? {} : { relevo: relevoCortado(r.relevo) }),
    // A água lembrada vai inteira: quem tira dela o que a zona esconde é `cortarAgua`, no recorte dela.
    ...(r.aguas === undefined ? {} : { aguas: r.aguas }),
    // O terreno lembrado também: quem o corta é `cortarTerreno`.
    ...(r.terreno === undefined ? {} : { terreno: r.terreno }),
    // As ruas mexidas também: quem tira o pedaço da zona é `cortarRua`.
    ...(r.ruas === undefined ? {} : { ruas: r.ruas }),
    ...(r.estilo === undefined ? {} : { estilo: r.estilo }),
  })

  return {
    map: cortado,
    mapaInteiro: inteiroCortado,
    remembered: remembered === undefined ? undefined : lembrancaCortada(remembered),
    devolverALembranca: (plan) => voltas.reduce((atual, volta) => volta(atual), plan),
    cortarAgua: (agua) => aguasDeFora([marSemAZona(agua, chave, ladoDaCasa(map), escondido)]).at(0) ?? null,
    cortarTerreno: (lembrado) => cortarTerreno(lembrado, true),
    cortarRua: (peca) => ruaCortada(peca, chave, (rua) => semAZonaNoChao([rua])),
    pintada,
  }
}
