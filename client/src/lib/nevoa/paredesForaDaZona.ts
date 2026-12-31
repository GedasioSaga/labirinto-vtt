/**
 * AS PAREDES SEM A ZONA OCULTA (27/12/2026): segura o passo a parede que está na tela dela, do jeito que está lá. O recorte
 * (`zonaComoChao.ts`) e o juiz do passo (`escondidoDosJogadores.ts`, `mapaDoPasso`) cortam aqui, com a mesma conta: antes o mestre
 * respondia "Parede no caminho" onde ela só via chão, e a sala escondida aparecia no esbarrão.
 *
 * - Inteira na zona: some, mesmo de beira a beira.
 * - Termina na zona: fica o pedaço de fora. Só passa por ela: fica inteira, e segura lá dentro também.
 * - Porta, janela ou grade com o meio na zona: a parede lisa em volta dela, mesmo aberta; se a parede some, some junto.
 * - Em cima da BEIRA (a ferramenta da zona gruda no mesmo ímã da parede): a que só fecha o escondido sai com ele, seja de uma
 *   Sala ou solta. A que também é parede de um lugar que ela vê fica (`comodoNaBeira.ts`).
 * - Portão de muralha (P32): some. O muro liso no lugar dele é da cidade (`cidadeEscondida.ts`), e segura.
 * - Da Sala: a parede faz o que o contorno dela fez (31/12/2026). O contorno foi inteiro, ela vai inteira. O contorno foi cortado, ela vai
 *   até o corte, e no corte reto há uma parede lisa (`FechoDaSala`): quem está do outro lado não olha para dentro de uma sala fechada.
 */
import type { MapData, Region, RegionPoint, Wall } from '../../types/map'
import { pointInRing } from '../floorContour'
import { wallMidpoint, wallSamples } from './amostras'
import { portoesNaZona } from './cidadeEscondida'
import { type LugarNaZona, paredesDaBeira, type ParedeDaBeira, semOsTrechosDaBeira } from './comodoNaBeira'
import { chaveDasZonas, chaveDosObjetos, cortesPorLista } from './cortesDaZona'
import { reguaDaZona, type ZonasAtivas } from './moraNaZona'
import { mergeSecretDoorSeams, secretDoorAsWall, vestirComoAVizinha, type WallLine } from './paredesDaPortaSecreta'
import { wallRunsWhere, wallStepSamples } from './pincelNoChao'
import { clippedIslandId, cortesDoContorno } from './recorteNaZona'
import { salasSemAZona } from './salasForaDaZona'

/** Até onde a parede ainda está em cima da beira da zona, em px. */
const BEIRA = 2
/** Os quatro lados de um ponto da parede: a zona de um lado só é a beira dela, em qualquer das quatro bordas. */
const LADOS: readonly RegionPoint[] = [{ x: -BEIRA, y: -BEIRA }, { x: BEIRA, y: -BEIRA }, { x: BEIRA, y: BEIRA }, { x: -BEIRA, y: BEIRA }]
/** Quantas amostras seguidas (`wallStepSamples`) a parede que só encosta a ponta na beira pode ter em cima dela. */
const SO_A_PONTA = 2
/** O toco que sobra fora da zona, em px: menor que isto é a grossura da beira, e não um pedaço de parede. */
const TOCO = 2 * BEIRA
/** Até onde a ponta da parede aparada, que para um passo antes da zona, ainda é a que chega no corte da Sala, em px. */
const NO_CORTE = 8 * BEIRA

/** O que a zona faz com uma parede: que pontas ficam escondidas, e que pontos não vão para a tela. */
interface NaZona {
  comeca: boolean
  termina: boolean
  some: (p: RegionPoint) => boolean
}
const FORA: NaZona = { comeca: false, termina: false, some: () => false }
const DENTRO: NaZona = { comeca: true, termina: true, some: () => true }

/** A parede lisa em que uma Sala cortada acaba. */
export interface FechoDaSala {
  readonly parede: Wall
  /** O contorno da Sala, já cortado: quem está dentro dela não tem parede ali, o chão segue. */
  readonly sala: RegionPoint[]
}

export interface ReguaDasParedes {
  /** As zonas e as Salas de que o corte depende, para guardá-lo. */
  chave: string
  cortar: (walls: Wall[]) => Wall[]
  /** Os fechos das Salas cortadas, pelas paredes que `cortar` devolveu. */
  fechos: (cortadas: Wall[]) => FechoDaSala[]
  /** A porta, janela ou grade que a zona esconde: na tela dela, parede lisa ou nada. */
  passagemEscondida: (wall: Wall) => boolean
}

/**
 * A passagem escondida (porta, alçapão, janela) como a parede lisa que o jogador conhece ali: segura o olhar e o passo,
 * sem porta, janela nem grade. É a regra da porta secreta (`secretDoorAsWall`), para o que a zona esconde.
 */
function passagemComoParede(wall: Wall): Wall {
  const { janela: _janela, janelaDePerto: _perto, grade: _grade, ...lisa } = wall
  return { ...lisa, blocksLight: true, blocksMove: true, door: null }
}

const fechos = new WeakSet<Wall>()
/** O fecho não está no mapa do mestre: a tela dela o mostra pelo que ela vê e explorou, e a lembrança não o guarda. */
export const ehFecho = (w: Wall): boolean => fechos.has(w)

function fechoDaSala(vizinha: Wall, id: string, a: RegionPoint, b: RegionPoint): Wall {
  const { curva: _curva, ...reta } = passagemComoParede(vizinha)
  const fecho = { ...reta, id, x1: a.x, y1: a.y, x2: b.x, y2: b.y }
  fechos.add(fecho)
  return fecho
}

const longe = (a: RegionPoint, b: RegionPoint): number => Math.hypot(a.x - b.x, a.y - b.y)

const ehPassagem = (w: Wall): boolean => w.door !== null || w.janela === true

const beirasGuardadas = cortesPorLista<Wall, ReadonlyMap<string, ParedeDaBeira>>()
const NENHUMA_NA_BEIRA: ReadonlyMap<string, ParedeDaBeira> = new Map()

type NaFila = 'meio' | 'primeiro' | 'ultimo'

/**
 * A PAREDE CURVA num lugar fechado é julgada como a parede que ela é, e não pedaço por pedaço: o que fica entre dois pedaços de fora é o
 * MEIO de uma curva que só passa, e fica inteiro. O primeiro e o último de fora só podem acabar no lugar pelo lado que não segue.
 */
export function pedacosQuePassam(walls: readonly Wall[], escondido: (p: RegionPoint) => boolean): ReadonlyMap<string, NaFila> {
  const curvas = new Map<string, Wall[]>()
  for (const w of walls) if (w.curva !== undefined) curvas.set(w.curva.id, [...(curvas.get(w.curva.id) ?? []), w])
  const saida = new Map<string, NaFila>()
  for (const pedacos of curvas.values()) {
    const fila = [...pedacos].sort((a, b) => (a.curva?.n ?? 0) - (b.curva?.n ?? 0))
    const deFora = fila.map((w) => (wallStepSamples(w) ?? wallSamples(w)).some((p) => !escondido(p)))
    const [primeiro, ultimo] = [deFora.indexOf(true), deFora.lastIndexOf(true)]
    if (primeiro < 0 || primeiro === ultimo) continue
    fila.slice(primeiro, ultimo + 1).forEach((w, i) => saida.set(w.id, i === 0 ? 'primeiro' : i === ultimo - primeiro ? 'ultimo' : 'meio'))
  }
  return saida
}

/** Da parede curva que ela lembra e que o mestre já refez, os pedaços ligados a um do lado de fora: seguem como ela os viu. */
export function curvasLembradas(lembradas: readonly Wall[], noMapa: ReadonlySet<string>, escondido: (p: RegionPoint) => boolean): [string, NaFila][] {
  const refeitas = lembradas.filter((w) => w.curva !== undefined && !noMapa.has(w.id))
  const comLadoDeFora = new Set(refeitas.filter((w) => (wallStepSamples(w) ?? wallSamples(w)).some((p) => !escondido(p))).map((w) => w.curva?.id))
  return refeitas.filter((w) => comLadoDeFora.has(w.curva?.id)).map((w) => [w.id, 'meio'])
}

type MapaDasParedes = Pick<MapData, 'walls' | 'regions' | 'grid'> & Partial<Pick<MapData, 'cidade'>>

/**
 * `naSecreta`: as Salas como a sala secreta as cortou (`soltaNaSecreta.ts`), e não a zona. Nela a porta em cima da beira segue a parede
 * em que está, nos quatro lados.
 */
export function reguaDasParedes({ walls: doMapa, regions, grid, cidade }: MapaDasParedes, zonas: ZonasAtivas, naSecreta?: Region[]): ReguaDasParedes {
  const beiraIgual = naSecreta !== undefined
  const { zones, inConcealZone: escondido } = zonas
  const regua = reguaDaZona(zonas)
  const { pintada, noAnel } = regua
  const portoesDeLa = portoesNaZona(cidade, doMapa, `zona:${chaveDasZonas(zonas.playerConcealZones)}`, regua, escondido)
  const salasQueFicam = naSecreta ?? salasSemAZona(regions, zonas)
  const doMestre = new Set(regions)
  /** Com o pincel, a parede sai pelo que está pintado, e não pelo contorno. */
  const salasCortadas = pintada ? [] : salasQueFicam.filter((r) => !doMestre.has(r) && cortesDoContorno(r.points).length > 0)
  const comContorno = new Set(pintada ? [] : salasQueFicam.filter((r) => doMestre.has(r)).map((r) => r.id))
  const ficaram = new Set(salasQueFicam.map((r) => r.id))
  const cobertas = new Set(regions.filter((r) => !ficaram.has(r.id)).map((r) => r.id))
  const daSalaQueSaiu = (w: Wall): boolean => w.regionId !== undefined && cobertas.has(w.regionId)
  const chave = [chaveDasZonas(zonas.playerConcealZones), [...cobertas].join(), chaveDosObjetos(salasQueFicam.map((r) => r.points)), regions.filter((r) => r.secret === true).map((r) => r.id), [...portoesDeLa].join()].join('|')

  const emVolta = (p: RegionPoint): RegionPoint[] => LADOS.map((lado) => ({ x: p.x + lado.x, y: p.y + lado.y }))
  const lugarDe = (p: RegionPoint): LugarNaZona => {
    const escondidos = emVolta(p).filter(escondido).length
    return escondidos === 0 ? 'fora' : escondidos === LADOS.length ? 'dentro' : 'beira'
  }
  const encostaNaZona = (p: RegionPoint): boolean => lugarDe(p) !== 'fora'

  const pertoDaZona = (w: WallLine): boolean =>
    zones.some(
      (z) => Math.max(w.x1, w.x2) >= z.minX - BEIRA && Math.min(w.x1, w.x2) <= z.maxX + BEIRA && Math.max(w.y1, w.y2) >= z.minY - BEIRA && Math.min(w.y1, w.y2) <= z.maxY + BEIRA,
    )
  const pelasPontas = (w: Wall, some: NaZona['some'], naPonta: NaZona['some'] = some): NaZona => ({
    comeca: naPonta({ x: w.x1, y: w.y1 }),
    termina: naPonta({ x: w.x2, y: w.y2 }),
    some,
  })
  /** Pela parede de agora e, na lembrança, pela que ela lembra. */
  let naFila = pintada ? null : pedacosQuePassam(doMapa, escondido)
  const olhar = (w: Wall): NaZona => {
    const lugar = naFila?.get(w.id)
    if (!pertoDaZona(w) || lugar === 'meio') return FORA
    const naZona = olharSo(w)
    return lugar === undefined ? naZona : lugar === 'primeiro' ? { ...naZona, termina: false } : { ...naZona, comeca: false }
  }
  const olharSo = (w: Wall): NaZona => {
    // Com o pincel a beira fica como era: o que está pintado também tem borda, e ela não é segredo.
    const amostras = pintada ? null : wallStepSamples(w)
    if (amostras === null) return pelasPontas(w, escondido)
    const lugares = amostras.map(lugarDe)
    if (!lugares.includes('dentro')) {
      const naBeira = lugares.filter((lugar) => lugar === 'beira').length
      return daSalaQueSaiu(w) && (naBeira === lugares.length || naBeira > SO_A_PONTA) ? pelasPontas(w, encostaNaZona) : FORA
    }
    // A que entra e acaba na beira do outro lado termina na zona: inteira, desenharia a divisória que há lá dentro.
    return lugares.includes('fora') ? pelasPontas(w, escondido, encostaNaZona) : DENTRO
  }
  const olhadas = new WeakMap<Wall, NaZona>()
  const naZona = (w: Wall): NaZona => {
    const pronta = olhadas.get(w) ?? olhar(w)
    olhadas.set(w, pronta)
    return pronta
  }

  /** Com pincel, a parede inteira dentro da zona sai só nos trechos pintados, mesmo com as duas pontas pintadas. */
  const inteiraNoAnel = (w: Wall): boolean => pintada && (wallStepSamples(w) ?? wallSamples(w)).every(noAnel)
  /** A zona esconde um pedaço dela. A que tem as duas pontas fora só passa, e fica inteira. */
  const perdeUmPedaco = (w: Wall): boolean => naZona(w).comeca || naZona(w).termina || (pertoDaZona(w) && inteiraNoAnel(w))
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
    const { comeca, termina, some } = naZona(w)
    if (ehPassagem(w)) return pintada && (comeca || termina) ? passagemNoPintado(w) : [w]
    if (!perdeUmPedaco(w) || (w.regionId !== undefined && comContorno.has(w.regionId))) return [w]
    const trechos = wallRunsWhere(w, (p) => !some(p))
    if (pintada) return trechos.map((trecho, i) => ({ ...trecho, id: i === 0 ? w.id : clippedIslandId(`parede|${w.id}`, i) }))
    const deFora = trechos.filter((t) => Math.hypot(t.x2 - t.x1, t.y2 - t.y1) > TOCO)
    if (deFora.length === 0) return []
    const primeiro = deFora[0]
    const ultimo = deFora[deFora.length - 1]
    return [
      {
        ...w,
        ...(comeca ? { x1: primeiro.x1, y1: primeiro.y1 } : {}),
        ...(termina ? { x2: ultimo.x2, y2: ultimo.y2 } : {}),
      },
    ]
  }
  /**
   * A emenda só vale para a parede que passa pela zona, ou quando um dos pedaços já ia ser aparado. Emendar a de fora, que
   * só encosta na beira, na divisória que some lá dentro tiraria um passo da ponta dela: a tela mudaria por causa do segredo.
   */
  const emendaVale = (emendada: Wall, pedacos: readonly Wall[]): boolean =>
    pintada || !perdeUmPedaco(emendada) || pedacos.some((w) => perdeUmPedaco(w) && aparada(w).length > 0)

  const daParaSalaAVista = (w: Wall): boolean => emVolta(wallMidpoint(w)).some((p) => !escondido(p) && salasQueFicam.some((r) => r.room !== undefined && pointInRing(p, r.points)))
  /** As paredes que correm em cima da beira e o que sobra de cada uma. Com o pincel, a beira fica como era. */
  const naBeira = (): ReadonlyMap<string, ParedeDaBeira> =>
    pintada
      ? NENHUMA_NA_BEIRA
      : beirasGuardadas(doMapa, chave, (walls) => paredesDaBeira({ walls, salas: regions, salasQueFicam, cobertas, grid, beira: BEIRA, lugarDe, escondido, pertoDaZona, daParaSalaAVista }))
  const semABeira = (walls: Wall[]): Wall[] => {
    const decididas = naBeira()
    if (!walls.some((w) => decididas.has(w.id))) return walls
    return walls.flatMap((w) => {
      const decidida = decididas.get(w.id)
      return decidida === undefined ? [w] : semOsTrechosDaBeira(w, decidida)
    })
  }

  const passagemEscondida = (w: Wall): boolean => {
    const meio = wallMidpoint(w)
    const naLinha = lugarDe(meio) === 'beira'
    if (escondido(meio) && !(beiraIgual && naLinha)) return true
    if (pintada || !naLinha) return false
    // Em cima da beira do sul ou do leste, a porta do escondido ficaria sozinha no chão liso. A que está na parede de um
    // lugar que ela vê fica.
    const decidida = naBeira().get(w.id)
    return decidida === undefined ? daSalaQueSaiu(w) && !daParaSalaAVista(w) : semOsTrechosDaBeira(w, decidida).length === 0
  }

  /**
   * As paredes sem a zona. A passagem com o meio na zona vira parede lisa e some na emenda das vizinhas da mesma reta
   * (`mergeSecretDoorSeams`, a da porta secreta); as paredes que se encontram lá dentro emendam também, senão a parede
   * feita em dois pedaços ficaria com um vão do tamanho da zona.
   */
  const cortar = (todas: Wall[]): Wall[] => {
    if (naFila !== null && todas !== doMapa) naFila = new Map([...naFila, ...curvasLembradas(todas, new Set(doMapa.map((w) => w.id)), escondido)])
    const walls = semABeira(portoesDeLa.size === 0 ? todas : todas.filter((w) => !portoesDeLa.has(w.id)))
    const dentro = new Set<string>()
    /** As que só têm uma ponta lá: emendam depois, que a corrente com uma de dentro já foi olhada. */
    const entram = new Set<string>()
    const passagens = new Set<string>()
    // Porta secreta com o pincel por cima: vira parede e emenda ANTES do corte, senão o pedaço pintado sairia com o id dela.
    const secretas = new Set(pintada ? walls.filter((w) => pertoDaZona(w) && secretDoorAsWall(w) !== w).map((w) => w.id) : [])
    const semSecretas = secretas.size === 0 ? walls : mergeSecretDoorSeams(vestirComoAVizinha(walls.map((w) => (secretas.has(w.id) ? secretDoorAsWall(w) : w)), secretas), secretas)
    const lisas = semSecretas.map((w) => {
      const passagem = ehPassagem(w)
      if (!pertoDaZona(w) || (passagem ? !passagemEscondida(w) : !perdeUmPedaco(w))) return w
      if (passagem || (naZona(w).comeca && naZona(w).termina)) dentro.add(w.id)
      else entram.add(w.id)
      if (!passagem) return w
      passagens.add(w.id)
      return passagemComoParede(w)
    })
    if (dentro.size + entram.size === 0) return walls
    return ateOCorte(mergeSecretDoorSeams(mergeSecretDoorSeams(vestirComoAVizinha(lisas, passagens), dentro, emendaVale), entram, emendaVale).flatMap(aparada))
  }

  /** Cada ponta de corte das Salas, e onde a parede que chega nela acaba: no canto que o lado de fora aponta ou no próprio corte. */
  const pontas = salasCortadas.flatMap((r) =>
    cortesDoContorno(r.points).flatMap((corte) => {
      const canto = corte.length > 2 ? corte[1] : null
      return [corte[0], corte[corte.length - 1]].map((em) => ({ sala: r.id, em, ate: canto ?? em }))
    }),
  )
  /** A parede aparada da Sala cortada, até onde o contorno dela vai: aparada um passo antes, deixaria uma fresta. */
  const ateOCorte = (walls: Wall[]): Wall[] => {
    if (pontas.length === 0) return walls
    return walls.map((w) => {
      if (w.regionId === undefined || ehPassagem(w)) return w
      const [a, b] = [{ x: w.x1, y: w.y1 }, { x: w.x2, y: w.y2 }]
      const chega = (ponta: RegionPoint, outra: RegionPoint): RegionPoint => pontas.find((p) => p.sala === w.regionId && longe(p.em, ponta) <= NO_CORTE && longe(p.em, outra) > longe(ponta, outra))?.ate ?? ponta
      const [de, ate] = [chega(a, b), chega(b, a)]
      return de === a && ate === b ? w : { ...w, x1: de.x, y1: de.y, x2: ate.x, y2: ate.y }
    })
  }
  /** Só onde a parede da Sala chega dos dois lados do corte: a Área sem parede continua aberta. */
  const fechosDe = (cortadas: Wall[]): FechoDaSala[] =>
    salasCortadas.flatMap((r) => {
      const dela = cortadas.filter((w) => w.regionId === r.id)
      const queChega = (p: RegionPoint): Wall | undefined => dela.find((w) => Math.min(longe(p, { x: w.x1, y: w.y1 }), longe(p, { x: w.x2, y: w.y2 })) <= NO_CORTE)
      return cortesDoContorno(r.points).flatMap((corte, i): FechoDaSala[] => {
        const [de, ate] = [corte[0], corte[corte.length - 1]]
        const vizinha = corte.length > 2 || queChega(ate) === undefined ? undefined : queChega(de)
        return vizinha === undefined ? [] : [{ parede: fechoDaSala(vizinha, clippedIslandId(`fecho|${r.id}`, i), de, ate), sala: r.points }]
      })
    })

  return { chave, cortar, fechos: fechosDe, passagemEscondida }
}

const paredesCortadas = cortesPorLista<Wall>()
const fechosGuardados = cortesPorLista<Wall, FechoDaSala[]>()
const paredesFechadas = cortesPorLista<Wall>()

export interface ParedesSemAZona {
  readonly walls: Wall[]
  /** As mesmas paredes com os fechos das Salas cortadas, menos os da Sala em que um dos `olhos` está: dali o chão segue. */
  readonly para: (olhos: readonly RegionPoint[]) => Wall[]
}

/** As paredes do mapa sem as zonas ativas. A mesma lista quando nada saiu. */
export function paredesSemAZona(map: MapaDasParedes, zonas: ZonasAtivas, regua: ReguaDasParedes = reguaDasParedes(map, zonas)): ParedesSemAZona {
  const walls = paredesCortadas(map.walls, regua.chave, regua.cortar)
  const fechos = fechosGuardados(walls, regua.chave, regua.fechos)
  return {
    walls,
    para: (olhos) => {
      const ficam = fechos.flatMap(({ parede, sala }) => (olhos.some((p) => pointInRing(p, sala)) ? [] : [parede]))
      return ficam.length === 0 ? walls : paredesFechadas(walls, `${regua.chave}|${ficam.map((w) => w.id).join()}`, (lista) => [...lista, ...ficam])
    },
  }
}
