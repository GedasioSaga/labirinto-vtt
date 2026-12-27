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
import type { ConcealZone, Drawing, FloorPiece, Light, MapData, PinceladaDeTextura, Region, RegionPoint, Token, Wall } from '../../types/map'
import { gasOndePassa } from '../../regras/gas'
import { emCimaDeEscondido } from '../../regras/interior/oQueEstaEmCima'
import type { GasDaCena } from '../../types/mapa/gas'
import type { PlanMemory } from './tiposDaVista'
import type { faseDasZonasOcultas } from './faseDasZonasOcultas'
import { reguaDaZona } from './moraNaZona'
import { drawingSamplePoints, floorPieceSamples, interiorSamples, isStrokeDrawing, mostly, propSamplePoints, stairSamples, wallMidpoint, wallSamples } from './amostras'
import { drawingOutline, floorInCells, hasHiddenStretch, listaSemIds, wallRunsWhere, wallStepSamples } from './pincelNoChao'
import { mergeSecretDoorSeams, secretDoorAsWall, vestirComoAVizinha } from './paredesDaPortaSecreta'
import { clippedIslandId, drawingAreaRing, floorOutsideZones, regionOutsideZones, type ZoneProbe, zoneProbes, zonesRevealedByFloor, zonesRevealedByOutline } from './recorteNaZona'
import { carrierIdOf } from '../carry'
import { passengerIdsOf } from '../vehicle'
import { stairMidpoint } from '../stairCurve'
import { cellCenter } from '../concealBrush'
import { pointInRing, signedArea } from '../floorContour'
import { type CaminhoDePincel, caminhoMoraEm, caminhosParaJogador } from '../penhasco'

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
}

/** Recortes guardados por lista; passou disso, descarta o mais antigo (zona nova a cada edição, então é raro). */
const MAX_CORTES_POR_LISTA = 8

/**
 * O corte de uma lista do mapa, guardado pela referência dela e pelas zonas: a ficha andando não muda nenhuma das duas,
 * e a lista cortada tem de voltar a MESMA, senão o contorno do chão e o "só o que mudou" refazem tudo a cada passo.
 */
function cortesPorLista<T>(): (lista: T[], chave: string, cortar: (lista: T[]) => T[]) => T[] {
  const guardados = new WeakMap<T[], Map<string, T[]>>()
  return (lista, chave, cortar) => {
    let cortes = guardados.get(lista)
    const guardado = cortes?.get(chave)
    if (guardado !== undefined) return guardado
    const cortada = cortar(lista)
    if (cortes === undefined) {
      cortes = new Map()
      guardados.set(lista, cortes)
    }
    if (cortes.size >= MAX_CORTES_POR_LISTA) {
      const maisAntigo = cortes.keys().next()
      if (maisAntigo.done !== true) cortes.delete(maisAntigo.value)
    }
    cortes.set(chave, cortada)
    return cortada
  }
}
const paredesCortadas = cortesPorLista<Wall>()
const chaoCortado = cortesPorLista<FloorPiece>()
const salasCortadas = cortesPorLista<Region>()
const desenhosCortados = cortesPorLista<Drawing>()
const texturasCortadas = cortesPorLista<PinceladaDeTextura>()

/** O contorno de antes do corte, por Sala cortada na zona. Só o recorte o lê (`contornoAntesDaZona`); no pacote vai o cortado. */
const contornoInteiro = new WeakMap<Region, RegionPoint[]>()

/** O escuro e o raio de visão da Sala valem nela inteira: só até o corte, o pedaço na zona seria diferente e a desenharia. */
export function contornoAntesDaZona(sala: Region): RegionPoint[] {
  return contornoInteiro.get(sala) ?? sala.points
}

const numeroDaZona = new WeakMap<ConcealZone, number>()
let ultimoNumeroDeZona = 0
/** As zonas numa chave curta: a store é imutável, então zona mexida (ou pintada pelo pincel) é objeto novo e ganha outro número. */
function chaveDasZonas(zonas: readonly ConcealZone[]): string {
  return zonas
    .map((zona) => {
      let numero = numeroDaZona.get(zona)
      if (numero === undefined) {
        ultimoNumeroDeZona += 1
        numero = ultimoNumeroDeZona
        numeroDaZona.set(zona, numero)
      }
      return numero
    })
    .join(',')
}

/** O gás sem as casas da zona: `{ gas }` com o que sobra, ou `{ gas: undefined }` (o campo sai do recorte). */
function comGasForaDaZona(gas: GasDaCena, foraDaZona: (p: RegionPoint) => boolean): { gas: GasDaCena | undefined } {
  return { gas: gasOndePassa(gas, foraDaZona) }
}

/** A mesma referência quando nada saiu: quem guarda conta pela lista não refaz nada. */
function ficam<T>(lista: T[], fica: (item: T) => boolean): T[] {
  const restam = lista.filter(fica)
  return restam.length === lista.length ? lista : restam
}

/**
 * A passagem escondida (porta, alçapão, janela) como a parede lisa que o jogador conhece ali: segura o olhar e o passo,
 * sem porta, janela nem grade. É a regra da porta secreta (`secretDoorAsWall`), para o que a zona esconde.
 */
function passagemComoParede(wall: Wall): Wall {
  const { janela: _janela, janelaDePerto: _perto, grade: _grade, ...lisa } = wall
  return { ...lisa, blocksLight: true, blocksMove: true, door: null }
}

/**
 * As fichas que seguem à vista dentro da zona: as de jogador e, desde 27/12/2026, quem vai com elas. O veículo em que uma delas vai
 * e todos a bordo, quem uma delas leva junto, e o veículo que ela largou ali enquanto ninguém o muda de lugar
 * (`Token.largadaNaZona`): a jogadora acabou de vê-los, e sumir só ali marcaria o lugar.
 */
function comQuemVaiJunto(map: MapData, deJogador: ReadonlySet<string>): ReadonlySet<string> {
  const ficam = new Set(deJogador)
  for (const t of map.tokens) {
    if (t.largadaNaZona !== undefined && t.largadaNaZona.x === t.x && t.largadaNaZona.y === t.y) ficam.add(t.id)
    if (t.veiculo === undefined) continue
    const aBordo = passengerIdsOf(map, t.id)
    if (aBordo.some((id) => deJogador.has(id))) for (const id of [t.id, ...aBordo]) ficam.add(id)
  }
  for (const t of map.tokens) if (deJogador.has(carrierIdOf(t) ?? '')) ficam.add(t.id)
  return ficam
}

/**
 * O mapa do recorte sem o que mora na zona oculta. O que MORA (o miolo, ou a maior parte, dentro dela) sai; o que só
 * passa por ela fica INTEIRO, porque o corte na borda desenharia a zona. A forma que só ENTRA nela (o corredor, o nicho
 * que termina lá dentro) contaria o caminho do segredo: sai cortada na borda, como se acabasse ali (`recorteNaZona.ts`).
 *
 * A ficha de jogador (`fichasQueFicam`: as deste recorte, as dos colegas e as marcadas) continua à vista dentro da zona,
 * com a luz e o pino que andam com ela (decisão do dono, 0.6.39): o colega que some ao pisar marca o lugar. Quem vai com
 * ela também fica (`comQuemVaiJunto`). A ficha do mestre some.
 *
 * PINCEL DE REVELAR: a célula pintada não é escondida (`inConcealZone`), então o que cabe nela fica. A forma com um
 * pedaço pintado e outro escondido é julgada como antes do pincel, pelo anel inteiro: sai, e o chão dela volta só nas
 * células pintadas.
 */
export function mapaSemOQueMoraNaZona(ctx: {
  map: MapData
  mapaInteiro: MapData
  remembered: PlanMemory | undefined
  zonas: ReturnType<typeof faseDasZonasOcultas>
  fichasQueFicam: ReadonlySet<string>
}): MapaSemAZona {
  const { map, mapaInteiro, remembered } = ctx
  const fichasQueFicam = comQuemVaiJunto(map, ctx.fichasQueFicam)
  const { playerConcealZones, zones, inConcealZone: escondido, anyInConcealZone: algumEscondido } = ctx.zonas
  const chave = chaveDasZonas(playerConcealZones)
  const { pintada, noAnel, mora, aguaMora } = reguaDaZona(ctx.zonas)
  const foraDaZona = (p: RegionPoint): boolean => !escondido(p)
  /** As células que o pincel pintou e que nenhuma outra zona esconde. */
  const celulasPintadas = [
    ...new Set(
      zones.flatMap((zona) =>
        [...zona.unveiled].filter((celula) => {
          const centro = cellCenter(celula)
          return centro !== null && pointInRing(centro, zona.ring) && !escondido(centro)
        }),
      ),
    ),
  ]

  const sondas = zoneProbes(playerConcealZones.map((zona) => zona.points))
  /** As zonas em que a forma só ENTRA, com um pedaço que termina lá dentro. Com pincel, só se sobra trecho escondido. */
  const entraEm = (contorno: RegionPoint[]): ZoneProbe[] => {
    const entrou = zonesRevealedByOutline(contorno, sondas)
    return entrou.length > 0 && pintada && !hasHiddenStretch({ points: contorno, closed: true }, escondido) ? [] : entrou
  }

  // ------------------------------------------------------------------ as paredes

  const pertoDaZona = (w: Wall): boolean =>
    zones.some((z) => Math.max(w.x1, w.x2) >= z.minX && Math.min(w.x1, w.x2) <= z.maxX && Math.max(w.y1, w.y2) >= z.minY && Math.min(w.y1, w.y2) <= z.maxY)
  /** Com pincel, a parede inteira dentro da zona sai só nos trechos pintados, mesmo com as duas pontas pintadas. */
  const inteiraNoAnel = (w: Wall): boolean => pintada && (wallStepSamples(w) ?? wallSamples(w)).every(noAnel)
  /** A porta pintada só no meio: o batente escondido faria sombra fora do pintado, então ela vai só com o trecho à mostra. */
  const passagemNoPintado = (w: Wall): Wall[] => {
    const meio = wallMidpoint(w)
    const aMostra = wallRunsWhere(w, (p) => !escondido(p)).find(
      (t) => meio.x >= Math.min(t.x1, t.x2) - 1 && meio.x <= Math.max(t.x1, t.x2) + 1 && meio.y >= Math.min(t.y1, t.y2) - 1 && meio.y <= Math.max(t.y1, t.y2) + 1,
    )
    return aMostra === undefined ? [w] : [{ ...aMostra, id: w.id }]
  }
  /**
   * A parede que TERMINA na zona é aparada na borda, um passo antes dela (`wallRunsWhere`); a que tem as duas pontas
   * fora atravessa inteira. O pedaço leva o id da parede: um sufixo contaria que ali houve corte.
   */
  const aparada = (w: Wall): Wall[] => {
    if (!pertoDaZona(w)) return [w]
    const comecaDentro = escondido({ x: w.x1, y: w.y1 })
    const terminaDentro = escondido({ x: w.x2, y: w.y2 })
    if (w.door !== null || w.janela === true) return pintada && (comecaDentro || terminaDentro) ? passagemNoPintado(w) : [w]
    if (!comecaDentro && !terminaDentro && !inteiraNoAnel(w)) return [w]
    const deFora = wallRunsWhere(w, (p) => !escondido(p))
    if (deFora.length === 0) return []
    if (pintada) return deFora.map((trecho, i) => ({ ...trecho, id: i === 0 ? w.id : clippedIslandId(`parede|${w.id}`, i) }))
    const primeiro = deFora[0]
    const ultimo = deFora[deFora.length - 1]
    return [
      {
        ...w,
        ...(comecaDentro ? { x1: primeiro.x1, y1: primeiro.y1 } : {}),
        ...(terminaDentro ? { x2: ultimo.x2, y2: ultimo.y2 } : {}),
      },
    ]
  }
  /**
   * As paredes sem a zona. A passagem com o meio na zona vira parede lisa e some na emenda das vizinhas da mesma reta
   * (`mergeSecretDoorSeams`, a da porta secreta); as paredes que se encontram lá dentro emendam também, senão a parede
   * feita em dois pedaços ficaria com um vão do tamanho da zona.
   */
  const semAZonaNasParedes = (walls: Wall[]): Wall[] => {
    const dentro = new Set<string>()
    const encostam = new Set<string>()
    const passagens = new Set<string>()
    // Porta secreta com o pincel por cima: vira parede e emenda ANTES do corte, senão o pedaço pintado sairia com o id dela.
    const secretas = new Set(pintada ? walls.filter((w) => pertoDaZona(w) && secretDoorAsWall(w) !== w).map((w) => w.id) : [])
    const semSecretas = secretas.size === 0 ? walls : mergeSecretDoorSeams(vestirComoAVizinha(walls.map((w) => (secretas.has(w.id) ? secretDoorAsWall(w) : w)), secretas), secretas)
    const lisas = semSecretas.map((w) => {
      if (!pertoDaZona(w)) return w
      const passagem = w.door !== null || w.janela === true
      const comecaDentro = escondido({ x: w.x1, y: w.y1 })
      const terminaDentro = escondido({ x: w.x2, y: w.y2 })
      if (passagem ? !escondido(wallMidpoint(w)) : !comecaDentro && !terminaDentro && !inteiraNoAnel(w)) return w
      encostam.add(w.id)
      if (passagem || (comecaDentro && terminaDentro)) dentro.add(w.id)
      if (!passagem) return w
      passagens.add(w.id)
      return passagemComoParede(w)
    })
    if (encostam.size === 0) return walls
    return mergeSecretDoorSeams(mergeSecretDoorSeams(vestirComoAVizinha(lisas, passagens), dentro), encostam).flatMap(aparada)
  }

  // ------------------------------------------------------------------ o chão, as Salas e os desenhos

  const semAZonaNoChao = (floor: FloorPiece[]): FloorPiece[] => {
    let mudou = false
    const saida = floor.flatMap((peca): FloorPiece[] => {
      const amostras = floorPieceSamples(peca)
      const moraNela = pintada ? mostly(amostras, noAnel) : algumEscondido(amostras) && mostly(amostras, escondido)
      const entrou = moraNela ? [] : zonesRevealedByFloor(peca, sondas)
      if (!moraNela && entrou.length === 0) return [peca]
      mudou = true
      const deFora = moraNela ? [] : floorOutsideZones(peca, entrou)
      const pedaco = celulasPintadas.length > 0 ? floorInCells(peca, celulasPintadas) : null
      // O pintado da peça que também tem um pedaço de fora é outra peça: id opaco, sem sufixo que conte o corte.
      return pedaco === null ? deFora : [...deFora, { ...pedaco, id: moraNela ? peca.id : clippedIslandId(`${peca.id}|pincel`, 1) }]
    })
    return mudou ? saida : floor
  }
  /** A Sala que guarda o que há nela: secreta, ou sob teto. Fora do mapa, o que é dela apareceria. */
  const guardaOQueEDela = (r: Region): boolean => r.secret === true || r.room?.roof === true
  /**
   * A Sala que guarda o que há nela (secreta, ou sob teto) e tem um pedaço pintado continua no mapa: sem ela, o pincel
   * mostraria o que é dela. A secreta fechada não vai no pacote.
   */
  const guardaOPintado = (r: Region): boolean =>
    guardaOQueEDela(r) &&
    celulasPintadas.some((celula) => {
      const centro = cellCenter(celula)
      return centro !== null && pointInRing(centro, r.points)
    })
  const salaFica = (r: Region): boolean => guardaOPintado(r) || !mora(interiorSamples(r.points, r.points), () => ({ points: r.points, closed: true }))
  const semAZonaNasSalas = (lista: Region[]): Region[] => {
    const saida = lista.flatMap((sala): Region[] => {
      if (guardaOPintado(sala)) return [sala]
      const entrou = entraEm(sala.points)
      if (entrou.length === 0) return salaFica(sala) ? [sala] : []
      const points = regionOutsideZones(sala.points, entrou)
      if (points === null) return []
      // A área manda: o nicho cheio de cantos dentro da zona não some com a cozinha que está quase toda fora dela.
      const quaseTodaFora = Math.abs(signedArea(points)) * 2 > Math.abs(signedArea(sala.points))
      // A que guarda o que há nela fica com o pedaço de fora, por menor que seja: a ficha dali apareceria (22/12/2026).
      if (!quaseTodaFora && !guardaOQueEDela(sala) && !salaFica(sala)) return []
      const cortada = { ...sala, points }
      contornoInteiro.set(cortada, sala.points)
      return [cortada]
    })
    return saida.length === lista.length && saida.every((sala, i) => sala === lista[i]) ? lista : saida
  }
  // Traço com uma ponta na zona desenharia o que ela esconde, e a forma com área que só entra nela também: saem inteiros,
  // que desenho não se corta. A que mora nela segue a régua da maioria.
  const desenhoFica = (d: Drawing): boolean => {
    if (isStrokeDrawing(d)) return !algumEscondido(drawingSamplePoints(d))
    const area = drawingAreaRing(d)
    return !mora(drawingSamplePoints(d), () => drawingOutline(d)) && (area === null || entraEm(area).length === 0)
  }

  // ------------------------------------------------------------------ o terreno

  /** Caminho de pincel (textura, neblina, ambiente, penhasco): o que mora na zona sai; pintado em parte, sai só o pintado. */
  const semAZonaNoCaminho = <T extends CaminhoDePincel>(traco: T): T[] => {
    if (!pintada) return caminhoMoraEm(traco, escondido) ? [] : [traco]
    if (!caminhoMoraEm(traco, noAnel) || !traco.pontos.some(escondido)) return [traco]
    return caminhosParaJogador([traco], () => true, escondido)
  }
  const semAZonaNosCaminhos = <T extends CaminhoDePincel>(lista: T[] | undefined): T[] | undefined => {
    if (lista === undefined) return undefined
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
  const objetoFica = (p: MapData['props'][number]): boolean => !algumEscondido(propSamplePoints(p))
  const escadaFica = (s: MapData['stairs'][number]): boolean => {
    const meio = stairMidpoint(s)
    return !(meio !== null && escondido(meio)) && !algumEscondido(stairSamples(s))
  }
  const linhaFica = (l: MapData['lines'][number]): boolean => !algumEscondido(l.points)
  const marcadorFica = (m: MapData['markers'][number]): boolean => foraDaZona({ x: m.cx, y: m.cy })
  const noLugarFica = (d: NonNullable<MapData['documentos']>[number] | NonNullable<MapData['desafios']>[number]): boolean =>
    d.lugar.tipo !== 'ponto' || foraDaZona(d.lugar)

  const walls = paredesCortadas(map.walls, chave, semAZonaNasParedes)
  const floor = chaoCortado(map.floor, chave, semAZonaNoChao)
  const regions = salasCortadas(map.regions, chave, semAZonaNasSalas)
  const drawings = desenhosCortados(map.drawings, chave, (lista) => ficam(lista, desenhoFica))
  const texturas = map.texturas === undefined ? undefined : texturasCortadas(map.texturas, chave, semAZonaNasTexturas)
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
    lines: ficam(map.lines, linhaFica),
    markers: ficam(map.markers, marcadorFica),
    // Campo opcional ausente continua ausente.
    ...(texturas === undefined ? {} : { texturas }),
    ...(map.neblinaPintada === undefined ? {} : { neblinaPintada: semAZonaNosCaminhos(map.neblinaPintada) }),
    ...(map.ambientePintado === undefined ? {} : { ambientePintado: semAZonaNosCaminhos(map.ambientePintado) }),
    ...(map.penhascos === undefined ? {} : { penhascos: semAZonaNosCaminhos(map.penhascos) }),
    ...(map.aguas === undefined
      ? {}
      : {
          aguas: ficam(map.aguas, (agua) => !aguaMora(agua, map.grid)),
        }),
    ...(map.carimbos === undefined ? {} : { carimbos: ficam(map.carimbos, foraDaZona) }),
    ...(map.pocas === undefined ? {} : { pocas: ficam(map.pocas, foraDaZona) }),
    // GÁS PINTADO: a casa cujo centro mora na zona sai (o gás que sobra fica; sem casa, o campo some).
    ...(map.gas === undefined ? {} : comGasForaDaZona(map.gas, foraDaZona)),
    ...(map.marcas === undefined ? {} : { marcas: ficam(map.marcas, foraDaZona) }),
    ...(map.documentos === undefined ? {} : { documentos: ficam(map.documentos, noLugarFica) }),
    // O selo do desafio é um pino no lugar dele (`pinosDosDesafios`); o posto num objeto some com o objeto.
    ...(map.desafios === undefined ? {} : { desafios: ficam(map.desafios, noLugarFica) }),
  }

  /** A lista da cena inteira sem o que saiu da do piso: a mesma da do piso, quando a cena tem um piso só. */
  const naCenaInteira = <T extends { id: string }>(inteira: T[], doPiso: T[], cortada: T[]): T[] => {
    if (inteira === doPiso || cortada === doPiso) return cortada === doPiso ? inteira : cortada
    const restam = new Set(cortada.map((item) => item.id))
    return listaSemIds(inteira, new Set(doPiso.filter((item) => !restam.has(item.id)).map((item) => item.id)))
  }
  const inteiroCortado: MapData = {
    ...mapaInteiro,
    tokens: naCenaInteira(mapaInteiro.tokens, map.tokens, tokens),
    floor: naCenaInteira(mapaInteiro.floor, map.floor, floor),
    regions: naCenaInteira(mapaInteiro.regions, map.regions, regions),
    drawings: naCenaInteira(mapaInteiro.drawings, map.drawings, drawings),
    ...(mapaInteiro.texturas === undefined || map.texturas === undefined || texturas === undefined
      ? {}
      : { texturas: naCenaInteira(mapaInteiro.texturas, map.texturas, texturas) }),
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
  const lembrancaCortada = (r: PlanMemory): PlanMemory => ({
    walls: cortarLembranca(r.walls, semAZonaNasParedes, (plan, novo) => ({ ...plan, walls: novo }), (plan) => plan.walls),
    floor: cortarLembranca(r.floor, semAZonaNoChao, (plan, novo) => ({ ...plan, floor: novo }), (plan) => plan.floor),
    regions: cortarLembranca(r.regions, semAZonaNasSalas, (plan, novo) => ({ ...plan, regions: novo }), (plan) => plan.regions),
    drawings: cortarLembranca(r.drawings, (lista) => ficam(lista, desenhoFica), (plan, novo) => ({ ...plan, drawings: novo }), (plan) => plan.drawings),
    markers: cortarLembranca(r.markers, (lista) => ficam(lista, marcadorFica), (plan, novo) => ({ ...plan, markers: novo }), (plan) => plan.markers),
    lines: cortarLembranca(r.lines, (lista) => ficam(lista, linhaFica), (plan, novo) => ({ ...plan, lines: novo }), (plan) => plan.lines),
    stairs: cortarLembranca(r.stairs, (lista) => ficam(lista, escadaFica), (plan, novo) => ({ ...plan, stairs: novo }), (plan) => plan.stairs),
    pins: cortarLembranca(r.pins, (lista) => ficam(lista, pinoFica), (plan, novo) => ({ ...plan, pins: novo }), (plan) => plan.pins),
    ...(r.construcoes === undefined
      ? {}
      : { construcoes: cortarLembranca(r.construcoes, (lista) => ficam(lista, objetoFica), (plan, novo) => ({ ...plan, construcoes: novo }), (plan) => plan.construcoes) }),
  })

  return {
    map: cortado,
    mapaInteiro: inteiroCortado,
    remembered: remembered === undefined ? undefined : lembrancaCortada(remembered),
    devolverALembranca: (plan) => voltas.reduce((atual, volta) => volta(atual), plan),
  }
}
