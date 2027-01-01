/**
 * A FORMA E O LUGAR FECHADO PARA ELA (30/12/2026; uma regra só desde 31/12): a sala secreta fechada e a zona oculta são chão aberto na
 * tela dela, e lá dentro só o lado de fora decide o que aparece. Quatro formas, a mesma conta para a tela e para o passo:
 * - a ÁREA (desenho cheio, balde, abismo, lago) que atravessa o lugar vai inteira; a que acaba lá dentro para na entrada, com corte reto;
 * - o CAMINHO (traço, linha, tinta, rio, penhasco, risco de barranco) com as duas pontas de fora vai inteiro; senão, sem a ponta de lá;
 *   a tinta que enche uma área é julgada como a área que ela é (`areaPintada.ts`);
 * - as CASAS (abismo por pincel, área alta, gás, relevo) são as de `casasNoLugar.ts`;
 * - a FILA (a parede curva, a muralha) é julgada como o caminho que ela é, nunca pedaço por pedaço.
 * O que mora lá não vai: a maior parte dentro e nada a mais de meia casa do lado de fora, a régua do Chão (`chaoSobOTeto.ts`).
 *
 * Na sala secreta o corte é só do que sai: a lembrança guarda a peça inteira, que volta quando ela acha a sala. Sem lugar fechado, tudo
 * aqui devolve o que recebeu.
 */
import type { Abismo, Agua, BarrancoDoMapa, Drawing, FloorPiece, MapData, MapLine, PinceladaDeTextura, Region, RegionPoint, Wall } from '../../types/map'
import { abismoMoraEm } from '../abismo'
import { abismosDoMapa } from '../abismoPintado'
import { aguaComEstaCurva, curvaGuardada, noFioDaAgua, pontosDoFio } from '../agua/forma'
import { flattenCurve } from '../dashPattern'
import { pisoDe } from '../pisoDaEntidade'
import { pointInPolygonInclusive } from '../roomNesting'
import { drawingSamplePoints, interiorSamples, mostly } from './amostras'
import { contornoDaPintura, pinturaAteADivisa, type Pintura } from './areaPintada'
import { boxOf, boxTouchesAny } from './caixas'
import { casasDeDentro, quadradosDeFora, type CasaDeDentro, type CasasDoLugar } from './casasNoLugar'
import { FOLGA_DE_FORA } from './chaoSobOTeto'
import { chaveDosObjetos } from './cortesDaZona'
import { DESVIO_DA_CURVA, emRedor } from './pecasNaBorda'
import { drawingAreaRing, passaPorDentro, regionOutsideZones, zoneProbes, zonesRevealedByOutline, type ZoneProbe } from './recorteNaZona'
import { ruaSemAsPontas } from './ruaEmTrechos'

type MapaDosAbismos = Pick<MapData, 'abismos' | 'abismoPintado' | 'walls'>
type Dentro = (p: RegionPoint) => boolean
type Lista<C extends 'neblinaPintada' | 'ambientePintado' | 'penhascos'> = NonNullable<MapData[C]>
type Pintado = NonNullable<MapData['abismoPintado']>

/** A sala secreta fechada ou a zona oculta. */
export interface Lugar {
  readonly id: string
  readonly points: RegionPoint[]
  readonly piso?: number
}

export interface FormaNoLugar {
  readonly dentro: Dentro
  /** O contorno fechado e o caminho aberto como saem; `null` = nada do lado de fora. O MESMO, quando nada entra. */
  readonly contorno: (pontos: RegionPoint[]) => RegionPoint[] | null
  readonly pontas: (pontos: RegionPoint[]) => RegionPoint[] | null
  /** Mora lá: a maior parte destas amostras dentro, e nenhum destes pontos a mais de meia casa do lado de fora. */
  readonly mora: (amostras: readonly RegionPoint[], pontos: readonly RegionPoint[]) => boolean
  /** A peça como sai; `null` = está toda no lugar. */
  readonly desenho: (d: Drawing) => Drawing | null
  readonly linha: (l: MapLine) => MapLine | null
  readonly agua: (a: Agua) => Agua | null
  readonly abismo: (a: Abismo) => Abismo | null
  /** A rua da cidade, que continua rua: a que acaba lá para na entrada. */
  readonly rua: (rua: FloorPiece) => FloorPiece | null
  readonly sala: (sala: Region) => Region | null
  /** O que cada casa de dentro tem na tela dela (`casasNoLugar.ts`). */
  readonly casas: <T>(o: Omit<CasasDoLugar<T>, 'lugares' | 'dentro'>) => readonly CasaDeDentro<T>[]
  /** As listas do mapa, cada uma a MESMA quando nada dela entra no lugar. */
  readonly desenhos: (lista: Drawing[]) => Drawing[]
  readonly linhas: (lista: MapLine[]) => MapLine[]
  readonly salas: (lista: Region[]) => Region[]
  readonly texturas: (lista: PinceladaDeTextura[]) => PinceladaDeTextura[]
  readonly neblinas: (lista: Lista<'neblinaPintada'>) => Lista<'neblinaPintada'>
  readonly ambientes: (lista: Lista<'ambientePintado'>) => Lista<'ambientePintado'>
  readonly penhascos: (lista: Lista<'penhascos'>) => Lista<'penhascos'>
  readonly aguas: (lista: Agua[]) => Agua[]
  readonly contornados: (lista: Abismo[]) => Abismo[]
  /** `lembrado`: é o que ela já viu, casa por casa (`terrenoLembrado.ts`), e não o que há no mapa agora. */
  readonly pintado: (p: Pintado, lembrado?: boolean) => Pintado
  readonly barranco: (b: BarrancoDoMapa, lembrado?: boolean) => BarrancoDoMapa
  /** Os abismos do mapa, rentes só às paredes de fora do lugar: a dele contaria onde ele está. */
  readonly abismos: (map: MapaDosAbismos) => readonly Abismo[] | undefined
  /** O mapa com os desenhos, o terreno e a água como saem, com as `lembradas` já no lugar delas. O MESMO, quando nada entra no lugar. */
  readonly mapa: (map: MapData, lembradas: Pick<MapData, 'barranco' | 'abismoPintado'> | null) => MapData
  /** Só o que segura o passo: a água, o barranco e os abismos, estes já juntos numa lista. */
  readonly doPasso: (map: MapData) => MapData
  /** Este contorno entra no lugar e já foi julgado aqui, cortado ou não: o que ele tem lá é do lado de fora, e não o desenho da sala. */
  readonly aparado: (pontos: readonly RegionPoint[]) => boolean
}

const igual = <T>(peca: T): T => peca
const nenhum = (): boolean => false
const TUDO_IGUAL: FormaNoLugar = {
  dentro: nenhum,
  contorno: igual,
  pontas: igual,
  mora: nenhum,
  desenho: igual,
  linha: igual,
  agua: igual,
  abismo: igual,
  rua: igual,
  sala: igual,
  casas: () => [],
  desenhos: igual,
  linhas: igual,
  salas: igual,
  texturas: igual,
  neblinas: igual,
  ambientes: igual,
  penhascos: igual,
  aguas: igual,
  contornados: igual,
  pintado: igual,
  barranco: igual,
  abismos: abismosDoMapa,
  mapa: igual,
  doPasso: igual,
  aparado: nenhum,
}

/** Partes de px guardadas no ponto do corte, e quantas vezes o lado é partido ao meio até chegar nele. */
const CENTESIMOS = 100
const VEZES = 24
/** Conjuntos de lugares fechados lembrados: um por jogadora, e um da zona, costumam bastar. */
const CONJUNTOS = 16

/** Onde o lado de `fora` a `dentro` entra no lugar. */
function entrada(fora: RegionPoint, dentro: RegionPoint, noLugar: Dentro): RegionPoint {
  let [a, b] = [0, 1]
  const em = (t: number): RegionPoint => ({ x: fora.x + (dentro.x - fora.x) * t, y: fora.y + (dentro.y - fora.y) * t })
  for (let i = 0; i < VEZES; i += 1) {
    const meio = (a + b) / 2
    if (noLugar(em(meio))) b = meio
    else a = meio
  }
  const { x, y } = em(a)
  return { x: Math.round(x * CENTESIMOS) / CENTESIMOS, y: Math.round(y * CENTESIMOS) / CENTESIMOS }
}

/** O caminho sem as pontas que acabam no lugar; o que ele tem no meio dele fica. `null` = nenhum ponto do lado de fora. */
function semAsPontas(pontos: RegionPoint[], noLugar: Dentro): RegionPoint[] | null {
  const primeiro = pontos.findIndex((p) => !noLugar(p))
  if (primeiro < 0) return null
  let ultimo = pontos.length - 1
  while (noLugar(pontos[ultimo])) ultimo -= 1
  if (primeiro === 0 && ultimo === pontos.length - 1) return pontos
  return [
    ...(primeiro === 0 ? [] : [entrada(pontos[primeiro], pontos[primeiro - 1], noLugar)]),
    ...pontos.slice(primeiro, ultimo + 1),
    ...(ultimo === pontos.length - 1 ? [] : [entrada(pontos[ultimo], pontos[ultimo + 1], noLugar)]),
  ]
}

/** O caminho com o meio de cada trecho: o de dois pontos só tem as pontas. */
const noCaminho = (pontos: readonly RegionPoint[]): RegionPoint[] => pontos.flatMap((p, i) => (i === 0 ? [p] : [{ x: (p.x + pontos[i - 1].x) / 2, y: (p.y + pontos[i - 1].y) / 2 }, { x: (p.x * 3 + pontos[i - 1].x) / 4, y: (p.y * 3 + pontos[i - 1].y) / 4 }, { x: (p.x + pontos[i - 1].x * 3) / 4, y: (p.y + pontos[i - 1].y * 3) / 4 }, p]))

/** A resposta de cada peça, enquanto ela é a mesma. */
function lembrando<A extends object, B>(conta: (a: A) => B): (a: A) => B {
  const prontas = new WeakMap<A, { readonly b: B }>()
  return (a) => {
    const pronta = prontas.get(a) ?? { b: conta(a) }
    prontas.set(a, pronta)
    return pronta.b
  }
}

/** A lista com cada item cortado; a MESMA quando nenhum muda. */
const listaDe = <T extends object>(corta: (item: T) => T | null): ((lista: T[]) => T[]) =>
  lembrando((lista) => {
    const saida = lista.flatMap((item) => corta(item) ?? [])
    return saida.length === lista.length && saida.every((item, i) => item === lista[i]) ? lista : saida
  })

/** Idem, com a peça que sai em pedaços: cada id uma vez só, que a lembrança pode trazer o pedaço e a peça inteira. */
const listaEmPedacos = <T extends { readonly id: string }>(corta: (item: T) => readonly T[]): ((lista: T[]) => T[]) => {
  const pedacos = lembrando(corta)
  return lembrando((lista) => {
    const ids = new Set<string>()
    const saida = lista.flatMap(pedacos).filter(({ id }) => !ids.has(id) && ids.add(id))
    return saida.length === lista.length && saida.every((item, i) => item === lista[i]) ? lista : saida
  })
}

/** Quem guarda conta pela lista de abismos recebe sempre a mesma. */
const emLista = lembrando((abismos: readonly Abismo[]): Abismo[] => [...abismos])

interface Regua {
  readonly lugares: readonly Lugar[]
  readonly dentro: Dentro
  readonly grid: number
  /** Até quantos px depois do corte a forma com área só encosta no lugar, e vai como é. */
  readonly encosta: number
}

function criar({ lugares, dentro, grid, encosta }: Regua): FormaNoLugar {
  const sondas: readonly ZoneProbe[] = zoneProbes(lugares.map((r) => r.points))
  const piso = pisoDe(lugares[0])
  const doPiso = (item: { readonly piso?: number }): boolean => pisoDe(item) === piso
  const aparados = new WeakSet<readonly RegionPoint[]>()
  const cabe = (folga: number, pontos: readonly RegionPoint[]): boolean => pontos.every((p) => lugares.some((r) => pointInPolygonInclusive(p, r.points, folga)))
  const mora: FormaNoLugar['mora'] = (amostras, pontos) => mostly(amostras, dentro) && cabe(grid * FOLGA_DE_FORA, pontos)
  const contorno = (pontos: RegionPoint[]): RegionPoint[] | null => {
    const entra = zonesRevealedByOutline(pontos, sondas, encosta)
    if (entra.length === 0) {
      if (passaPorDentro(pontos, sondas, encosta)) aparados.add(pontos)
      return pontos
    }
    const deFora = regionOutsideZones(pontos, entra, encosta)
    if (deFora !== null) aparados.add(deFora)
    return deFora
  }
  const pontas = (pontos: RegionPoint[]): RegionPoint[] | null => (boxTouchesAny(pontos, sondas) ? semAsPontas(pontos, dentro) : pontos)
  const traco = <T extends { points: RegionPoint[] }>(d: T): T | null => {
    const points = pontas(d.points)
    return points === null ? null : points === d.points ? d : { ...d, points }
  }
  /** A que só passa pelo lugar vai como foi desenhada, com os pontos dela. */
  const curva = (d: Extract<Drawing, { kind: 'curve' }>): Drawing | null => {
    const aberta = { ...d, points: flattenCurve(d.points, DESVIO_DA_CURVA) }
    const deFora = traco(aberta)
    return deFora === aberta ? d : deFora
  }
  const desenho = lembrando((d: Drawing): Drawing | null => {
    const amostras = drawingSamplePoints(d)
    if (mora(amostras, drawingAreaRing(d) ?? amostras)) return null
    switch (d.kind) {
      case 'text':
        return dentro(d) ? null : d
      case 'line': {
        const asDuas = [{ x: d.x1, y: d.y1 }, { x: d.x2, y: d.y2 }]
        const ficam = pontas(asDuas)
        if (ficam === null || ficam === asDuas) return ficam === null ? null : d
        const [a, b] = [ficam[0], ficam[ficam.length - 1]]
        return { ...d, x1: a.x, y1: a.y, x2: b.x, y2: b.y }
      }
      // Cortar os pontos de controle mudaria a curva inteira: corta-se o traçado já aberto.
      case 'curve':
        return d.points.some(dentro) ? curva(d) : d
      case 'freehand':
      case 'path':
        return traco(d)
      case 'polygon':
      case 'rect':
      case 'circle':
      case 'ellipse': {
        const cru = d.kind === 'polygon' ? d.points : drawingAreaRing(d)
        if (cru === null || contorno(cru) === cru) return d
        const redondo = d.kind === 'circle' ? emRedor(d.cx, d.cy, d.radius, d.radius) : d.kind === 'ellipse' ? emRedor(d.cx, d.cy, d.rx, d.ry) : cru
        const points = contorno(redondo)
        return points === null ? null : d.kind === 'polygon' ? { ...d, points } : { ...comuns(d), kind: 'polygon', points }
      }
    }
  })
  const linha = lembrando((l: MapLine): MapLine | null => {
    if (mora(l.closed ? interiorSamples(l.points, l.points) : l.points, l.points)) return null
    if (!l.closed) return traco(l)
    const points = contorno(l.points)
    return points === null ? null : points === l.points ? l : { ...l, points }
  })
  const abismo = lembrando((a: Abismo): Abismo | null => {
    if (!doPiso(a) || !boxTouchesAny(a.pontos, sondas)) return a
    if (abismoMoraEm(a, grid, dentro) && cabe(grid * FOLGA_DE_FORA, a.pontos)) return null
    const pontos = contorno(a.pontos)
    if (pontos === null || pontos === a.pontos) return pontos === null ? null : a
    return { ...a, pontos, ...(a.ilhas === undefined ? {} : { ilhas: a.ilhas.filter((ilha) => !ilha.every(dentro)) }) }
  })
  const rua = lembrando((peca: FloorPiece): FloorPiece | null => {
    if (!doPiso(peca) || peca.shape.kind !== 'corridor') return peca
    return mora(noCaminho(peca.shape.points), peca.shape.points) ? null : ruaSemAsPontas(peca, grid, dentro)
  })
  const sala = lembrando((r: Region): Region | null => {
    if (doPiso(r) && boxTouchesAny(r.points, sondas) && mora(interiorSamples(r.points, r.points), r.points)) return null
    const points = doPiso(r) ? contorno(r.points) : r.points
    return points === null ? null : points === r.points ? r : { ...r, points }
  })
  /** O mar sem a terra e a areia que são do lugar. */
  const semATerraDeLa = (a: Agua): Agua => {
    const ficam = (aneis: number[][] | undefined): number[][] | undefined => {
      const saem = aneis?.filter((anel) => !mostly(pontosDoFio(anel), dentro))
      return saem?.length === aneis?.length ? aneis : saem
    }
    const [ilhas, bancos] = [ficam(a.ilhas), ficam(a.bancos)]
    return ilhas === a.ilhas && bancos === a.bancos ? a : aguaComEstaCurva({ ...a, ilhas, bancos }, curvaGuardada(a, grid), grid)
  }
  /** Corta-se a curva já pronta: pelos pontos do mestre, a margem de fora andaria com o que ele muda lá dentro. */
  const agua = lembrando((a: Agua): Agua | null => {
    if (!doPiso(a)) return a
    const pontos = pontosDoFio(curvaGuardada(a, grid))
    if (!boxTouchesAny(pontos, sondas)) return a
    // A água que enche a sala passa um pouco mais das paredes dela que o piso, e a curva da margem, mais ainda: valem também os
    // pontos do mestre. A do tamanho do lugar tem a margem toda na borda dele: quem diz de quem ela é é o meio.
    const noMeio = (margem: RegionPoint[]): readonly RegionPoint[] => (a.tipo === 'rio' ? margem : interiorSamples(margem, margem))
    if (a.pontos.length > 0 && mora(noMeio(a.pontos), a.pontos)) return null
    if (mostly(noMeio(pontos), dentro) && cabe(grid, pontos)) return null
    if (a.tipo === 'rio' && a.anel === true) return a
    const ficam = a.tipo === 'rio' ? semAsPontas(pontos, dentro) : contorno(pontos)
    if (ficam === null || ficam.length < (a.tipo === 'rio' ? 2 : 3)) return null
    const inteira = semATerraDeLa(a)
    return ficam === pontos ? inteira : aguaComEstaCurva(inteira, ficam.flatMap((p) => [noFioDaAgua(p.x), noFioDaAgua(p.y)]), grid, { inteira: a, tirados: pontos.findIndex((p) => !dentro(p)) })
  })
  const caminho = <T extends { readonly pontos: RegionPoint[] }>(t: T): T | null => {
    if (mora(t.pontos, t.pontos)) return null
    const pontos = pontas(t.pontos)
    return pontos === null ? null : pontos === t.pontos ? t : { ...t, pontos }
  }
  const pintura = <T extends Pintura>(t: T): readonly T[] => {
    const area = boxTouchesAny(t.pontos, sondas) ? contornoDaPintura(t, grid) : null
    // O vaivém passa por toda a área: os pontos dele dizem onde está a maior parte dela.
    if (area !== null) return mora(t.pontos, area) ? [] : pinturaAteADivisa(t, area, sondas, grid)
    const risco = caminho(t)
    return risco === null ? [] : [risco]
  }
  const textura = (t: PinceladaDeTextura): readonly PinceladaDeTextura[] => {
    if (t.tipo === 'pincel' || t.tipo === 'borracha') return pintura(t)
    if (t.tipo === 'sala' || t.alvo.tipo !== 'area') return [t]
    if (mora(interiorSamples(t.alvo.pontos, t.alvo.pontos), t.alvo.pontos)) return []
    const pontos = contorno(t.alvo.pontos)
    if (pontos === null || pontos === t.alvo.pontos) return pontos === null ? [] : [t]
    return [{ ...t, alvo: { tipo: 'area', pontos } }]
  }
  const quadrados = <Q extends { readonly x: number; readonly y: number; readonly piso?: number }>(lista: Q[], lado: number, origem: RegionPoint, lembrado: boolean): Q[] => {
    const daqui = lista.filter(doPiso)
    const deFora = quadradosDeFora(daqui, { lugares: sondas, dentro, lado, origem, lembrado })
    return deFora === daqui ? lista : [...lista.filter((q) => !doPiso(q)), ...deFora]
  }
  const pintadoAssim = (lembrado: boolean) =>
    lembrando((p: Pintado): Pintado => {
      const deFora = quadrados(p.quadrados, p.quadrado, p.origem, lembrado)
      return deFora === p.quadrados ? p : { ...p, quadrados: deFora }
    })
  const [pintadoDeAgora, pintadoLembrado] = [pintadoAssim(false), pintadoAssim(true)]
  const pintado: FormaNoLugar['pintado'] = (p, lembrado = false) => (lembrado ? pintadoLembrado(p) : pintadoDeAgora(p))
  const riscos = listaDe((r: BarrancoDoMapa['riscos'][number]) => (doPiso(r) ? caminho(r) : r))
  // A rampa é um lugar só: a de dentro é do que o mestre pôs lá.
  const rampas = listaDe((r: BarrancoDoMapa['rampas'][number]) => (doPiso(r) && dentro(r) ? null : r))
  /** O pintado que ela lembra, já cortado: não se corta outra vez pela regra do de agora. */
  const lembrados = new WeakSet<Pintado>()
  const comoEstao = (p: Pintado): Pintado => {
    lembrados.add(p)
    return p
  }
  const barrancoAssim = (lembrado: boolean) =>
    lembrando((b: BarrancoDoMapa): BarrancoDoMapa => {
      const saem = { riscos: riscos(b.riscos), quadrados: quadrados(b.quadrados, b.quadrado, b.origem, lembrado), rampas: rampas(b.rampas) }
      return saem.riscos === b.riscos && saem.quadrados === b.quadrados && saem.rampas === b.rampas ? b : { ...b, ...saem }
    })
  const [barrancoDeAgora, barrancoLembrado] = [barrancoAssim(false), barrancoAssim(true)]
  const barranco: FormaNoLugar['barranco'] = (b, lembrado = false) => (lembrado ? barrancoLembrado(b) : barrancoDeAgora(b))
  const [desenhos, linhas, texturas, neblinas, ambientes, penhascos, aguas, contornados] = [
    listaDe(desenho),
    listaDe(linha),
    listaEmPedacos(textura),
    listaEmPedacos<Lista<'neblinaPintada'>[number]>(pintura),
    listaEmPedacos<Lista<'ambientePintado'>[number]>(pintura),
    listaDe<Lista<'penhascos'>[number]>(caminho),
    listaDe(agua),
    listaDe(abismo),
  ]
  const mapaCom = (lembradas: Parameters<FormaNoLugar['mapa']>[1], map: MapData): MapData => {
    const saem = {
      drawings: desenhos(map.drawings),
      ...(map.texturas === undefined ? {} : { texturas: texturas(map.texturas) }),
      ...(map.neblinaPintada === undefined ? {} : { neblinaPintada: neblinas(map.neblinaPintada) }),
      ...(map.ambientePintado === undefined ? {} : { ambientePintado: ambientes(map.ambientePintado) }),
      ...(map.penhascos === undefined ? {} : { penhascos: penhascos(map.penhascos) }),
      ...(map.barranco === undefined ? {} : { barranco: barranco(map.barranco, lembradas?.barranco !== undefined) }),
      // O de agora se corta com os outros abismos, que sabem das paredes (`abismos`); o lembrado vai para lá já cortado.
      ...(map.abismoPintado === undefined || lembradas?.abismoPintado === undefined ? {} : { abismoPintado: comoEstao(pintado(map.abismoPintado, true)) }),
    }
    const nadaMudou = saem.drawings === map.drawings && saem.texturas === map.texturas && saem.neblinaPintada === map.neblinaPintada && saem.ambientePintado === map.ambientePintado && saem.penhascos === map.penhascos && saem.barranco === map.barranco && (saem.abismoPintado ?? map.abismoPintado) === map.abismoPintado
    return nadaMudou ? map : { ...map, ...saem }
  }
  const mapasProntos = new WeakMap<MapData, MapData>()
  const mapa: FormaNoLugar['mapa'] = (map, lembradas) => {
    const pronto = mapasProntos.get(map) ?? mapaCom(lembradas, map)
    mapasProntos.set(map, pronto)
    return pronto
  }
  const ids = new Set(lugares.map((r) => r.id))
  const paredesDeFora = listaDe((w: Wall) => (w.regionId !== undefined && ids.has(w.regionId) ? null : w))
  const abismos: FormaNoLugar['abismos'] = ({ abismos: aMao, abismoPintado, walls }) =>
    abismosDoMapa({ abismos: aMao === undefined ? undefined : contornados(aMao), abismoPintado: abismoPintado === undefined || lembrados.has(abismoPintado) ? abismoPintado : pintado(abismoPintado), walls: paredesDeFora(walls) })
  const doPasso = (map: MapData): MapData => {
    const saem = {
      ...(map.aguas === undefined ? {} : { aguas: aguas(map.aguas) }),
      ...(map.barranco === undefined ? {} : { barranco: barranco(map.barranco) }),
    }
    const temAbismo = map.abismos !== undefined || map.abismoPintado !== undefined
    if (!temAbismo) return saem.aguas === map.aguas && saem.barranco === map.barranco ? map : { ...map, ...saem }
    const deFora = abismos(map)
    return { ...map, ...saem, abismos: deFora === undefined ? undefined : emLista(deFora), abismoPintado: undefined }
  }
  return { dentro, contorno, pontas, mora, desenho, linha, agua, abismo, rua, sala, casas: (o) => casasDeDentro({ ...o, lugares: sondas, dentro }), desenhos, linhas, salas: listaDe(sala), texturas, neblinas, ambientes, penhascos, aguas, contornados, pintado, barranco, abismos, mapa, doPasso, aparado: (pontos) => aparados.has(pontos) }
}

/** O que o desenho com área leva quando vira polígono, além da forma. */
function comuns(d: Extract<Drawing, { kind: 'rect' | 'circle' | 'ellipse' }>): Omit<Extract<Drawing, { kind: 'rect' }>, 'kind' | 'x' | 'y' | 'w' | 'h'> {
  if (d.kind === 'rect') {
    const { kind: _forma, x: _x, y: _y, w: _w, h: _h, ...resto } = d
    return resto
  }
  if (d.kind === 'circle') {
    const { kind: _forma, cx: _cx, cy: _cy, radius: _raio, ...resto } = d
    return resto
  }
  const { kind: _forma, cx: _cx, cy: _cy, rx: _rx, ry: _ry, ...resto } = d
  return resto
}

const prontas = new Map<string, FormaNoLugar>()
/**
 * `lugares`: os fechados para ela, de um piso só; `dentro`: o ponto está num deles. `encosta`: a forma com área que passa até isto da
 * borda, em casas, vai como é: meia casa na sala secreta, como o piso dela; nada na zona, que corta as Salas e as paredes na borda.
 */
export function formaNoLugar(lugares: readonly Lugar[], dentro: Dentro, grid: number, encosta = FOLGA_DE_FORA): FormaNoLugar {
  const inteiros = lugares.filter((r) => r.points.length >= 3 && boxOf(r.points) !== null)
  if (inteiros.length === 0) return TUDO_IGUAL
  const chave = `${grid}|${encosta}|${chaveDosObjetos(inteiros)}`
  const pronta = prontas.get(chave)
  if (pronta !== undefined) return pronta
  if (prontas.size >= CONJUNTOS) prontas.clear()
  const nova = criar({ lugares: inteiros, dentro, grid, encosta: grid * encosta })
  prontas.set(chave, nova)
  return nova
}
