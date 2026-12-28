/// <reference types="vite/client" />
/**
 * O TREM ANDANDO (28/12/2026, `regras/ferrovia/`): um tique a cada `TIQUE_DO_TREM_MS`, só no mestre. A viagem mora aqui, e não no mapa:
 * mudar o mapa a cada tique refaria o recorte de todas as jogadoras. O mapa só muda para levar quem vai em cima (`PASSO_DE_QUEM_VAI_MS`),
 * num passo que põe a ficha e o trem juntos, e para guardar o lugar de vez em quando. Fora do Ctrl+Z, como os NPCs.
 *
 * O que as jogadoras veem sai do `mundoComOsTrens`; quem corta para cada uma é `net/sessao/trensNaSessao.ts`. Pausa da cena, pausa dos
 * NPCs e batalha congelam o trem na hora, e na volta ele arranca do zero. Fora do editor (o menu) o relógio não anda. Na cena que ninguém
 * olha o trem espera, e quando alguém volta a ela a viagem segue de onde estava.
 */
import { create } from 'zustand'
import type { HostScene, HostWorld } from '../net/hostSession'
import { acompanharALinha, type LugarDoTrem } from '../regras/ferrovia/acompanhar'
import { cabeNaLinha, escalaDoTrem, MEDIDAS, pontasNoPercurso, posicionar, sDentroDaLinha } from '../regras/ferrovia/composicao'
import { quemAvisar, type FichaAvisada } from '../regras/ferrovia/aviso'
import { comAParteAVista, lugarDoTremNoMapa, lugarEscondido, lugarNoTunel, quemEstaEmCima, tremDoMapa, type CarroNaCena, type QuemVai, type TremNaCena } from '../regras/ferrovia/naCena'
import { alcanceDoOlhar, folgaDoCarro, longeDaLinha, quemEstaNaFrente, RASPA, type FichaNoCaminho } from '../regras/ferrovia/naFrente'
import { daquiDoPercurso, percursoDoTrem, type Percurso } from '../regras/ferrovia/percurso'
import { lugarNoMapa, lugarNoTrem } from '../regras/ferrovia/quemVai'
import { faltaAteAPonta, faltaAteOutroTrem, FREIO, JA_CHEGOU, passoDoTrem, tremParado, type EstadoDoTrem, type Marcha, type PorqueParado } from '../regras/ferrovia/trem'
import { carrierOf } from '../lib/carry'
import { disembarkSpot, GATHER_MAX_RING } from '../lib/gatherParty'
import { travaDaFichaDoJogador } from '../lib/moveValidation'
import { escondidosDosJogadores, fichasNaCamadaDoJogador } from '../lib/nevoa/escondidoDosJogadores'
import { pisoDe } from '../lib/pisoDaEntidade'
import { mapaDoPiso } from '../lib/pisos'
import { mesmoLugar } from '../lib/trensNosTrilhos'
import { comOQueOTremLeva, passoDeQuemVaiJunto, quemVaiCom } from '../lib/veiculo/levarJunto'
import { vehicleCarrying } from '../lib/vehicle'
import type { MapData, RegionPoint, Token, Trilho } from '../types/map'
import type { Trem } from '../types/mapa/trens'
import { subscribeToOpenings, useAdventureStore } from './adventureStore'
import { useBatalhaDBTStore } from './batalhaDBTStore'
import { useBatalhaStore } from './batalhaStore'
import { useMapStore } from './mapStore'
import { usePausaDosNpcsStore } from './pausaDosNpcsStore'
import { useToastStore } from './toastStore'
import { cenaAbertaDaVida, cenasDaVida, MAPA_SOLTO, mudarNaCena, useVidaStore } from './vidaStore'

export const TIQUE_DO_TREM_MS = 200
/** De quanto em quanto tempo quem vai em cima é gravado no mapa. Cada gravação refaz o recorte das jogadoras. */
export const PASSO_DE_QUEM_VAI_MS = 400
/** Sem ninguém em cima, o lugar do trem é só para o arquivo. */
const GUARDAR_O_LUGAR_MS = 5000
/** O trem que parou por alguém espera isto depois que a pessoa sai. */
const RETOMAR_MS = 2000
/** Janela escondida acorda menos: um tique anda no máximo isto. */
const MAIOR_PASSO_S = 1
/** Mais longe que isto (casas), quem passou pelo trem volta a contar. */
const JA_PASSOU = 1.2
/** Quem saiu do trilho e ficou fora dele este tempo é avisado de novo quando volta. */
const ESQUECE_O_AVISO_MS = 5000
/** Quem o mestre deixou passar e o trem não alcançou sai da lista a esta distância (casas). */
const FORA_DO_CAMINHO = 40

interface Passageiro extends QuemVai {
  /** O último lugar que o trem deu a ela: outro lugar no mapa = alguém a moveu. */
  x: number
  y: number
}

export interface TremVivo {
  sceneId: string
  trem: Trem
  percurso: Percurso
  /** As linhas de que o percurso saiu. */
  trilhos: readonly Trilho[]
  grid: number
  estado: EstadoDoTrem
  carros: readonly CarroNaCena[]
  /** Onde a frente estava no tique de antes, para o desenho ir de um ao outro, e a hora deste. */
  sDeAntes: number
  quando: number
  /** Quem vai em cima do trem que anda; parado, a conta é do mapa. */
  bordo: readonly Passageiro[]
  /** Quem ficou debaixo do trem que parou, e onde: enquanto estiver ali, não está a bordo. */
  naoVao: ReadonlyMap<string, RegionPoint>
  /** Parou por causa desta ficha. */
  bloqueio: { tokenId: string; nome: string } | null
  /** Tem marcha e não anda, sem ser por alguém no trilho. */
  porque: PorqueParado | null
  /** O lugar que está no mapa. */
  guardado: LugarDoTrem
}

/** O mapa acabou de ser gravado por um trem: em que cena, e as fichas que ele levou. */
export interface TremLevou {
  n: number
  sceneId: string
  aBordo: readonly string[]
}

export interface ApitoDoTrem {
  n: number
  sceneId: string
  tremId: string
  /** O que o mestre aperta é ouvido na cena toda; o automático, só por quem vê o trem. */
  doMestre: boolean
}

/** Quem está no trilho com o trem chegando. Sai a cada tique, enquanto dura: `vez` é a mesma na chegada inteira, e muda na seguinte. */
export interface AvisoDoTrem {
  sceneId: string
  tremId: string
  fichas: readonly (FichaAvisada & { vez: number })[]
}

interface TrensState {
  /** Pela chave `chaveDoTrem`. */
  trens: ReadonlyMap<string, TremVivo>
  /** As cenas que o mestre pausou (`doApp/vigiaDosTrens.tsx`), pela chave da cena. */
  pausadas: ReadonlySet<string>
  apito: ApitoDoTrem | null
  aviso: AvisoDoTrem | null
  levou: TremLevou | null
  /** O trem cujo console está aberto. */
  aberto: string | null
  abrir: (tremId: string | null) => void
  definirPausadas: (cenas: ReadonlySet<string>) => void
  /** Muda a marcha de um trem da cena aberta, uma para cima ou para baixo. */
  acelerar: (tremId: string) => void
  frear: (tremId: string) => void
  inverter: (tremId: string) => void
  apitar: (tremId: string) => void
  /** O trem segue por cima de quem o parou, só desta vez. */
  deixarPassar: (tremId: string) => void
  darPasso: () => void
  /** Todos param já, no lugar em que estão, e o mapa guarda esse lugar. O mestre os põe para andar de novo. */
  pararTodos: () => void
  /** O editor está na tela. Fora dele nenhum trem anda. */
  definirNoEditor: (noEditor: boolean) => void
  reset: () => void
}

export const chaveDoTrem = (sceneId: string, tremId: string): string => `${sceneId}|${tremId}`

let relogio: ReturnType<typeof setTimeout> | null = null
let ultimoTique: number | null = null
let noEditor = true
/** O que é só do relógio, por trem: não muda tela nenhuma. */
interface Miudezas {
  gravarEm: number
  retomarEm: number | null
  /** Quem o mestre deixou passar, e se o trem já está em cima. */
  deixados: Map<string, boolean>
  /** Fichas ocultas por cima de quem o trem está passando. */
  porCima: Set<string>
  /** Quem está sendo avisado, em que `vez`, e a última hora em que estava no caminho. */
  avisados: Map<string, { vez: number; visto: number }>
  /** A lista de fichas do tique de antes: quem caiu em cima do vagão mudou de lugar nela. */
  fichas: readonly Token[]
}
const miudezas = new Map<string, Miudezas>()
let vezDoAviso = 0
/** Os trens das cenas que ninguém olha, como estavam quando o relógio os largou. */
const emEspera = new Map<string, TremVivo>()
const NINGUEM: ReadonlyMap<string, RegionPoint> = new Map()

interface CenaComTrem {
  sceneId: string
  map: MapData
}

/** A cena aberta e as de fundo com ficha de jogador: na que ninguém olha, o trem espera. */
function cenasQueAndam(): CenaComTrem[] {
  const aberta = cenaAbertaDaVida()
  const { fichasDosJogadores } = useVidaStore.getState()
  return cenasDaVida().filter(({ sceneId, map }) => map.trens !== undefined && (sceneId === aberta || map.tokens.some((t) => fichasDosJogadores.has(t.id))))
}

/** A cena está pausada ou em batalha: nenhum trem dela anda. */
export function cenaParada(sceneId: string, map: Pick<MapData, 'id'>): boolean {
  const chave = sceneId === MAPA_SOLTO ? map.id : sceneId
  const { pausadas } = useTrensStore.getState()
  return (
    usePausaDosNpcsStore.getState().pausadaDesde !== null || pausadas.has(chave) || pausadas.has(map.id) || useBatalhaStore.getState().ligada(chave) || useBatalhaDBTStore.getState().ligada(chave)
  )
}

/** Dois passos de linha no mesmo tique levam o lugar em duas contas, e o relógio faz uma só: até aqui (em pontos da linha) é o mesmo. */
const FOLGA_DO_LUGAR = 0.25

/** O mestre pôs o trem noutro lugar? Só a linha ter mudado não conta: o lugar gravado mudou com ela, e a viagem segue. */
function mudouDeLugar(antes: TremVivo, trilhos: readonly Trilho[], trem: Trem): boolean {
  if (antes.trilhos === trilhos) return !mesmoLugar(antes.guardado, trem)
  const deveria = acompanharALinha(antes.trilhos, trilhos, antes.guardado, antes.grid)
  return deveria !== null && (deveria.trilho !== trem.trilho || deveria.sentido !== trem.sentido || Math.abs(deveria.pos - trem.pos) > FOLGA_DO_LUGAR)
}

/** Para fora da ponta do carro que encolheu, a ficha ficaria no trilho. Em casas. */
const DENTRO_DO_CARRO = 0.1

/** O mesmo lugar no carro, preso ao tamanho dele: a bitola menor encolhe o vagão. */
function noTamanhoDoCarro({ frente, lado }: { frente: number; lado: number }, { comprimento, largura }: CarroNaCena, grid: number): { frente: number; lado: number } {
  const [f, l] = [Math.max(0, comprimento / 2 / grid - DENTRO_DO_CARRO), Math.max(0, largura / 2 / grid - DENTRO_DO_CARRO)]
  return { frente: Math.min(f, Math.max(-f, frente)), lado: Math.min(l, Math.max(-l, lado)) }
}

/** O trem vivo desta ficha de trem: o de antes, acertado ao que mudou no mapa, ou um novo, parado. */
function acertado(cena: CenaComTrem, trem: Trem, antes: TremVivo | undefined, agora: number): TremVivo | null {
  const { sceneId, map } = cena
  const { trilhos, grid } = map
  if (trilhos === undefined) return null
  if (antes !== undefined && antes.trem === trem && antes.trilhos === trilhos && antes.grid === grid) return antes
  const mexido = antes === undefined || antes.grid !== grid || mudouDeLugar(antes, trilhos, trem)
  let onde = lugarDoTremNoMapa(map, trem)
  if (onde === null) return null
  if (antes !== undefined && !mexido) {
    // O mapa guarda um lugar de até 5 s atrás: quem manda é a viagem, passada para o caminho de agora.
    if (antes.trilhos === trilhos) onde = { percurso: onde.percurso, s: antes.estado.s, rumo: antes.estado.rumo }
    else {
      const daqui = daquiDoPercurso(antes.percurso, antes.trilhos, antes.estado.s, antes.estado.rumo, grid)
      const la = daqui === null ? null : acompanharALinha(antes.trilhos, trilhos, daqui, grid)
      if (la !== null) onde = lugarDoTremNoMapa(map, { ...trem, ...la }) ?? onde
    }
    if (cabeNaLinha(onde.percurso, trem.vagoes, grid)) onde = { ...onde, s: sDentroDaLinha(onde.percurso, trem.vagoes, onde.s, onde.rumo, grid) }
  }
  const { percurso, s, rumo } = onde
  const marchaDeAntes: Marcha = antes?.estado.marcha ?? 0
  const passouASozinho = trem.sozinho !== undefined && (antes === undefined || antes.trem.sozinho === undefined)
  const estado: EstadoDoTrem = mexido ? { ...tremParado(s, rumo), marcha: trem.sozinho === undefined ? 0 : 2 } : { ...antes.estado, s, rumo, marcha: passouASozinho && marchaDeAntes === 0 ? 2 : marchaDeAntes }
  const carros = comAParteAVista(percurso, posicionar(percurso, trem.vagoes, s, rumo, grid))
  // Quem ia num vagão que saiu, ou que trocou de lugar na fila, é achado pelo vagão. O trem que ficou oculto larga a jogadora ali.
  const ficam = new Map(map.tokens.flatMap((t) => (trem.secret === true && deJogadora(t) ? [] : [[t.id, t] as const])))
  const bordo = mexido
    ? []
    : antes.bordo.flatMap((p) => {
        const vagao = trem.vagoes.findIndex((v) => v.id === antes.trem.vagoes[p.vagao]?.id)
        const t = ficam.get(p.tokenId)
        if (vagao < 0 || t === undefined) return []
        // A ficha que andou no mesmo passo que a linha foi movida com ela: o lugar no vagão é o mesmo.
        return [{ ...p, vagao, ...noTamanhoDoCarro(p, carros[vagao], grid), ...(antes.trilhos === trilhos ? {} : { x: t.x, y: t.y }) }]
      })
  const { trilho, pos, sentido } = trem
  return {
    sceneId,
    trem,
    percurso,
    trilhos,
    grid,
    estado,
    carros,
    sDeAntes: s,
    quando: agora,
    bordo,
    naoVao: mexido ? NINGUEM : antes.naoVao,
    bloqueio: mexido ? null : antes.bloqueio,
    porque: mexido ? null : antes.porque,
    guardado: { trilho, pos, sentido },
  }
}

const comoCena = (vivo: TremVivo): TremNaCena => ({ trem: vivo.trem, piso: vivo.percurso.piso, andando: vivo.estado.v > 0, quando: vivo.quando, carros: vivo.carros, bordo: vivo.bordo })

const deJogadora = (t: Token): boolean => t.playerCharacter === true || useVidaStore.getState().fichasDosJogadores.has(t.id)

/** O NPC vai no trem que as jogadoras não veem, e some com ele. A ficha de jogadora, não: levada, ela saberia do trem. */
const podeIr = (t: Token, escondido: boolean): boolean => !escondido || !deJogadora(t)

/** Sem quem ficou debaixo do trem e ainda está no mesmo ponto. */
function semQuemNaoVai(lista: readonly QuemVai[], naoVao: TremVivo['naoVao'], tokens: readonly Token[]): readonly QuemVai[] {
  if (naoVao.size === 0) return lista
  const ali = new Set(tokens.flatMap(({ id, x, y }) => (naoVao.get(id)?.x === x && naoVao.get(id)?.y === y ? [id] : [])))
  return lista.filter((p) => !ali.has(p.tokenId))
}

/** Quem vai em cima agora: o trem que anda tem a lista dele; do parado, a conta é do mapa, menos quem ele pegou no trilho. */
export function quemVaiNoTrem(vivo: TremVivo, tokens: readonly Token[]): readonly QuemVai[] {
  return vivo.estado.v > 0 ? vivo.bordo : semQuemNaoVai(quemEstaEmCima(tokens, comoCena(vivo), vivo.grid, podeIr), vivo.naoVao, tokens)
}

/** Quanto o vagão parado tem de sair do lugar para levar quem está nele, em casas: menos é só a conta da linha nova. */
const SAIU_DO_LUGAR = 0.01

/**
 * O trem parado cuja linha mudou leva quem estava em cima dele; no que anda, quem vai já tem o lugar no vagão. `fichas`: as do tique de
 * antes. A que mudou de lugar e já está no vagão novo foi movida junto com a linha, ou voltou com ela no Ctrl+Z: levada, andaria em dobro.
 */
function levadosPelaLinha(antes: TremVivo, vivo: TremVivo, tokens: readonly Token[], fichas: readonly Token[]): Passageiro[] {
  const { grid, trem, carros } = vivo
  if (antes.trilhos === vivo.trilhos || antes.grid !== grid || antes.estado.v > 0) return []
  const porId = new Map(tokens.map((t) => [t.id, t]))
  const deAntes = new Map(fichas.map((t) => [t.id, t]))
  // O trem que acabou de ficar oculto já não leva a jogadora: vale a ficha dele de agora.
  const emCima = quemEstaEmCima(tokens, { ...comoCena(antes), trem: { ...antes.trem, secret: trem.secret } }, grid, podeIr)
  return semQuemNaoVai(emCima, antes.naoVao, tokens).flatMap((p): Passageiro[] => {
    const vagao = trem.vagoes.findIndex((v) => v.id === antes.trem.vagoes[p.vagao]?.id)
    const t = porId.get(p.tokenId)
    if (vagao < 0 || t === undefined) return []
    const estava = deAntes.get(t.id)
    const parada = estava !== undefined && estava.x === t.x && estava.y === t.y
    if (!parada && lugarNoTrem(carros, t, grid) !== null) return []
    const lugar = noTamanhoDoCarro(p, carros[vagao], grid)
    const { x, y } = lugarNoMapa(carros[vagao], lugar, grid)
    return Math.hypot(x - t.x, y - t.y) < SAIU_DO_LUGAR * grid ? [] : [{ tokenId: p.tokenId, vagao, ...lugar, x, y }]
  })
}

/** Foi um trem da cena aberta que pôs a ficha onde ela está agora? */
export function levadaPeloTrem({ id, x, y }: Pick<Token, 'id' | 'x' | 'y'>): boolean {
  const cena = cenaAbertaDaVida()
  for (const vivo of useTrensStore.getState().trens.values()) if (vivo.sceneId === cena && vivo.bordo.some((p) => p.tokenId === id && p.x === x && p.y === y)) return true
  return false
}

/** As fichas que os jogadores podem ver, por mapa: nem escondida, nem secreta, nem numa camada que eles não veem. */
const aVistaNoMapa = new WeakMap<MapData, ReadonlySet<string>>()

function fichasAVista(map: MapData): ReadonlySet<string> {
  let ids = aVistaNoMapa.get(map)
  if (ids === undefined) {
    ids = new Set(fichasNaCamadaDoJogador(map).flatMap((t) => (t.hidden === true || t.secret === true ? [] : [t.id])))
    aVistaNoMapa.set(map, ids)
  }
  return ids
}

/** O que um tique muda no mapa de uma cena. Tudo absoluto, menos `levadas`: a mesma mudança entra em cada passo do desfazer. */
export interface MudancaDaCena {
  fichas: Map<string, { x: number; y: number }>
  /** Quem a linha mudada levou, de onde e com que linhas. Só nos passos assim: no de antes da mudança a ficha já está no vagão da linha dele. */
  levadas: Map<string, { x: number; y: number; de: { x: number; y: number }; trilhos: readonly Trilho[] }>
  /** O trem do túnel em que a ficha está; `null` = saiu dele. */
  tunel: Map<string, string | null>
  /** O lugar de cada trem, e as linhas em que ele foi medido. */
  trens: Map<string, { lugar: LugarDoTrem; trilhos: readonly Trilho[] }>
}

export const semMudanca = (): MudancaDaCena => ({ fichas: new Map(), levadas: new Map(), tunel: new Map(), trens: new Map() })

/** Põe na mudança o lugar de agora do trem e de quem vai nele, e devolve o vivo de acordo com o que o mapa vai ter. */
function guardarOLugar(vivo: TremVivo, mudanca: MudancaDaCena): TremVivo {
  const { percurso, trilhos, estado, grid, carros, trem } = vivo
  const daqui = daquiDoPercurso(percurso, trilhos, estado.s, estado.rumo, grid)
  if (daqui === null) return vivo
  mudanca.trens.set(trem.id, { lugar: daqui, trilhos })
  const bordo = vivo.bordo.map((p) => ({ ...p, ...lugarNoMapa(carros[p.vagao], p, grid) }))
  for (const { tokenId, x, y } of bordo) mudanca.fichas.set(tokenId, { x, y })
  return { ...vivo, bordo, guardado: daqui, trem: { ...trem, ...daqui } }
}

export function comAMudanca(map: MapData, { fichas, levadas, tunel, trens }: MudancaDaCena): MapData {
  const levada = ({ id, x, y }: Token): { x: number; y: number } | undefined => {
    const la = levadas.get(id)
    return la !== undefined && la.trilhos === map.trilhos && la.de.x === x && la.de.y === y ? { x: la.x, y: la.y } : undefined
  }
  const tokens =
    fichas.size + levadas.size + tunel.size === 0
      ? map.tokens
      : map.tokens.map((t) => {
          const lugar = fichas.get(t.id) ?? levada(t)
          const marca = tunel.get(t.id)
          if (lugar === undefined && marca === undefined) return t
          const { noTunel, ...resto } = { ...t, ...lugar }
          const nova = marca === undefined ? noTunel : (marca ?? undefined)
          return nova === undefined ? resto : { ...resto, noTunel: nova }
        })
  // A tocha e o pino preso mudam de lugar com a ficha.
  const comAsFichas = tokens === map.tokens ? map : comOQueOTremLeva(map, { ...map, tokens })
  if (map.trens === undefined || trens.size === 0) return comAsFichas
  return {
    ...comAsFichas,
    trens: map.trens.map((t) => {
      const novo = trens.get(t.id)
      if (novo === undefined) return t
      // O passo do desfazer que tem outras linhas guarda o mesmo lugar do chão na lista de pontos dele.
      const lugar = novo.trilhos === map.trilhos ? novo.lugar : acompanharALinha(novo.trilhos, map.trilhos ?? [], novo.lugar, map.grid)
      return lugar === null ? t : { ...t, ...lugar }
    }),
  }
}

function miudezasDe(chave: string, tokens: readonly Token[]): Miudezas {
  const ja = miudezas.get(chave)
  if (ja !== undefined) return ja
  const novas: Miudezas = { gravarEm: 0, retomarEm: null, deixados: new Map(), porCima: new Set(), avisados: new Map(), fichas: tokens }
  miudezas.set(chave, novas)
  return novas
}

const menorFolga = (carros: readonly CarroNaCena[], ficha: FichaNoCaminho): number => carros.reduce((menor, c) => Math.min(menor, folgaDoCarro(c, ficha)), Infinity)

/** Um tique de um trem. `outros`: os que dividem o percurso com ele. */
function andar(vivo: TremVivo, map: MapData, outros: readonly TremVivo[], dt: number, agora: number, m: Miudezas): { vivo: TremVivo; apitou: boolean; passouPor: Token[] } {
  const { grid, percurso, trem } = vivo
  const antes = vivo.estado
  let { bordo, bloqueio, naoVao } = vivo
  let outroNaFrente = false
  if (antes.v > 0) bordo = quemMudouDeLugar(vivo, map.tokens, m)
  const aBordo = new Set((antes.v > 0 ? bordo : quemVaiNoTrem(vivo, map.tokens)).map((p) => p.tokenId))
  const aVista = fichasAVista(map)
  const lado = antes.rumo * antes.dir === 1 ? 1 : -1
  const daPiso = map.tokens.filter((t) => pisoDe(t) === percurso.piso && !aBordo.has(t.id))
  const comoObstaculo = (t: Token): FichaNoCaminho => ({ id: t.id, x: t.x, y: t.y, raio: (t.size * grid) / 2 })

  for (const [id, emCima] of [...m.deixados]) {
    const t = daPiso.find((f) => f.id === id)
    const folga = t === undefined ? Infinity : menorFolga(vivo.carros, comoObstaculo(t)) / grid
    if (folga <= 0) m.deixados.set(id, true)
    else if (folga > (emCima ? JA_PASSOU : FORA_DO_CAMINHO)) m.deixados.delete(id)
  }
  const querAndar = antes.marcha > 0 && !antes.invertendo && antes.espera === null
  const ponta = vivo.carros[antes.dir === 1 ? 0 : vivo.carros.length - 1]
  let falta: number | null = null
  let quem: Token | undefined
  if ((querAndar || antes.v > 0) && ponta !== undefined) {
    const alcance = alcanceDoOlhar(Math.max(antes.v, 1), FREIO)
    // Quem está no túnel, ou em cima dele, não está no caminho: por cima do trilho há o morro.
    const fichas = trem.passa === true ? [] : daPiso.filter((t) => aVista.has(t.id) && t.noTunel === undefined && !m.deixados.has(t.id)).map(comoObstaculo)
    const achou = quemEstaNaFrente(percurso, ponta, antes.rumo, lado, fichas.filter((f) => !noMorro(vivo, f)), alcance, grid)
    if (achou !== null) {
      falta = achou.falta
      quem = map.tokens.find((t) => t.id === achou.ficha.id)
    }
    const pontas = pontasNoPercurso(vivo.carros, antes.rumo)
    const deOutro = faltaAteOutroTrem(
      percurso,
      { ponta: antes.dir === 1 ? pontas.nariz : pontas.cauda, lado },
      outros.map((o) => {
        const { nariz, cauda } = pontasNoPercurso(o.carros, o.estado.rumo)
        return [nariz, cauda] as const
      }),
      alcance,
      grid,
    )
    if (deOutro !== null && (falta === null || deOutro < falta)) {
      falta = deOutro
      quem = undefined
      outroNaFrente = true
    }
  }
  // Quem saiu da frente ganha um respiro antes de o trem voltar a andar.
  if (bloqueio !== null && quem?.id !== bloqueio.tokenId) {
    m.retomarEm ??= m.deixados.has(bloqueio.tokenId) || trem.passa === true ? agora : agora + RETOMAR_MS
    if (agora >= m.retomarEm) {
      bloqueio = null
      m.retomarEm = null
    } else falta = 0
  } else if (bloqueio !== null) m.retomarEm = null

  const { estado, fatos } = passoDoTrem(antes, { vagoes: trem.vagoes, velocidade: trem.velocidade, ...(trem.sozinho === undefined ? {} : { esperaS: trem.sozinho.esperaS }) }, percurso, dt, falta, grid)
  if (fatos.includes('partiu')) {
    // Quem está em cima na partida vai junto.
    bordo = quemVaiNoTrem(vivo, map.tokens).flatMap((p): Passageiro[] => {
      const t = map.tokens.find((f) => f.id === p.tokenId)
      return t === undefined ? [] : [{ ...p, x: t.x, y: t.y }]
    })
    naoVao = NINGUEM
  }
  const parouPorAlguem = bloqueio === null && estado.v === 0 && estado.marcha > 0 && !estado.invertendo && quem !== undefined && falta !== null && falta < 0.5 * grid
  if (parouPorAlguem && quem !== undefined) bloqueio = { tokenId: quem.id, nome: quem.name }
  const carros = estado.s === antes.s ? vivo.carros : comAParteAVista(percurso, posicionar(percurso, trem.vagoes, estado.s, estado.rumo, grid))

  // Ficha oculta não para o trem: a parada contaria às jogadoras que há algo ali. Só o mestre lê.
  const passouPor: Token[] = []
  if (estado.v > 0) {
    for (const t of daPiso) {
      if (aVista.has(t.id)) continue
      const emCima = menorFolga(carros, comoObstaculo(t)) <= 0 && !noMorro(vivo, t)
      if (emCima && !m.porCima.has(t.id)) passouPor.push(t)
      if (emCima) m.porCima.add(t.id)
      else m.porCima.delete(t.id)
    }
  }
  const semMotivo = bloqueio !== null || estado.v > 0 || estado.marcha === 0 || estado.invertendo
  const naPonta = (): boolean => estado.espera !== null || faltaAteAPonta(percurso, carros, estado.rumo, estado.dir, grid) <= JA_CHEGOU * grid
  const porque: PorqueParado | null = semMotivo ? null : naPonta() ? 'fim' : outroNaFrente && estado.dir === antes.dir ? 'outro-trem' : null
  const nada = estado.s === antes.s && estado.v === antes.v && estado.espera === antes.espera && estado.dir === antes.dir && bordo === vivo.bordo && bloqueio === vivo.bloqueio && porque === vivo.porque && vivo.sDeAntes === estado.s
  if (nada) return { vivo, apitou: false, passouPor }
  return { vivo: { ...vivo, estado, carros, bordo, naoVao, bloqueio, porque, sDeAntes: antes.s, quando: agora }, apitou: fatos.includes('partiu') || parouPorAlguem, passouPor }
}

/** As fichas de jogadora que este trem está para alcançar. Só avisa: não para o trem e não fere ninguém. */
function quemEAvisado(vivo: TremVivo, map: MapData, agora: number, m: Miudezas): AvisoDoTrem['fichas'] {
  const { trem, percurso, carros, estado, grid, bordo } = vivo
  // O trem que parou já chegou: partindo de novo, avisa de novo.
  if (estado.v === 0) m.avisados.clear()
  if (trem.aviso === undefined || trem.secret === true || estado.v === 0) return []
  const [aVista, aBordo] = [fichasAVista(map), new Set(bordo.map((p) => p.tokenId))]
  const noChao = map.tokens.filter((t) => deJogadora(t) && aVista.has(t.id) && !aBordo.has(t.id) && t.noTunel === undefined && pisoDe(t) === percurso.piso && !noMorro(vivo, t))
  const fichas = quemAvisar(percurso, trem, carros, estado, noChao.map((t) => ({ id: t.id, x: t.x, y: t.y, raio: (t.size * grid) / 2 })), grid).map((f) => {
    const vez = m.avisados.get(f.tokenId)?.vez ?? (vezDoAviso += 1)
    m.avisados.set(f.tokenId, { vez, visto: agora })
    return { ...f, vez }
  })
  for (const [id, { visto }] of m.avisados) if (agora - visto > ESQUECE_O_AVISO_MS) m.avisados.delete(id)
  return fichas
}

/** A ficha em pé em cima do morro do túnel não está no trilho. */
function noMorro({ percurso, grid }: TremVivo, ficha: { x: number; y: number }): boolean {
  if (percurso.tunel.length === 0) return false
  const { xy, s } = percurso.linha
  let melhor = Infinity
  let aqui = 0
  for (let i = 0; i < s.length; i += 2) {
    const d = Math.hypot(xy[i * 2] - ficha.x, xy[i * 2 + 1] - ficha.y)
    if (d < melhor) [melhor, aqui] = [d, s[i]]
  }
  return melhor < 4 * grid && percurso.tunel.some(([a, b]) => aqui >= a && aqui <= b)
}

/**
 * O trem parou em cima de quem estava no trilho: a ficha vai para o lugar livre mais perto, ao lado da linha (na linha, o trem a pegaria
 * de novo). Fica onde está, sem ir junto, a que o mestre travou, a que não tem para onde sair e a que as jogadoras veem num trecho em que
 * não veem o trem: pular sozinha contaria que há algo ali.
 */
function tirarDeBaixo(vivo: TremVivo, map: MapData, outros: readonly TremVivo[], mudanca: MudancaDaCena): { vivo: TremVivo; sairam: Token[]; ficaram: Token[] } {
  const { carros, grid, percurso, trem, bordo } = vivo
  const vao = new Set(bordo.map((p) => p.tokenId))
  const [sairam, ficaram]: [Token[], Token[]] = [[], []]
  const naoVao = new Map<string, RegionPoint>()
  const aVista = fichasAVista(map)
  // Outro trem que parou neste mesmo tique já pode ter posto alguém ao lado.
  let andar = mapaDoPiso(mudanca.fichas.size === 0 ? map : { ...map, tokens: map.tokens.map((t) => ({ ...t, ...mudanca.fichas.get(t.id) })) }, percurso.piso)
  const debaixo = quemEstaEmCima(andar.tokens, comoCena(vivo), grid, podeIr).filter((p) => !vao.has(p.tokenId))
  const feitas = new Set<string>()
  for (const { tokenId } of debaixo) {
    if (feitas.has(tokenId)) continue
    const grupo = grupoDaFicha(andar, tokenId, new Set(debaixo.map((p) => p.tokenId)), vao)
    const [raiz] = grupo
    if (raiz === undefined) continue
    for (const { ficha } of grupo) feitas.add(ficha.id)
    const embaixo = debaixo.filter((p) => grupo.some(({ ficha }) => ficha.id === p.tokenId))
    const elasVeem = grupo.some(({ ficha }) => aVista.has(ficha.id))
    const presa = travaDaFichaDoJogador(raiz.ficha) !== null || (elasVeem && embaixo.some((p) => lugarEscondido(trem, carros[p.vagao], p.frente, grid)))
    const casa = presa ? null : lugarAoLado(vivo, andar, grupo, outros, elasVeem, new Set([...vao, ...(elasVeem ? andar.tokens.flatMap((f) => (aVista.has(f.id) ? [] : [f.id])) : [])]))
    if (casa === null) {
      for (const { ficha } of grupo) if (embaixo.some((p) => p.tokenId === ficha.id)) naoVao.set(ficha.id, { x: ficha.x, y: ficha.y })
      ficaram.push(raiz.ficha)
      continue
    }
    for (const { ficha } of grupo) mudanca.fichas.set(ficha.id, { x: ficha.x + casa.x - raiz.ficha.x, y: ficha.y + casa.y - raiz.ficha.y })
    andar = { ...andar, tokens: andar.tokens.map((f) => ({ ...f, ...mudanca.fichas.get(f.id) })) }
    sairam.push(raiz.ficha)
  }
  return { vivo: naoVao.size === 0 && vivo.naoVao.size === 0 ? vivo : { ...vivo, naoVao }, sairam, ficaram }
}

/** Uma ficha que sai de baixo do trem junto com outras, e quem a leva; a primeira do grupo é a que leva todas. */
interface FichaDoGrupo {
  ficha: Token
  quemLeva: Token | null
}

/**
 * Quem sai com esta ficha: o veículo leva quem vai nele, e quem leva alguém o leva. Separados, cada um pararia num canto. Quem vai no trem
 * (`vao`) não entra; e quem leva a ferida só é tirado do lugar se também está debaixo dele.
 */
function grupoDaFicha(andar: MapData, tokenId: string, debaixo: ReadonlySet<string>, vao: ReadonlySet<string>): FichaDoGrupo[] {
  const porId = new Map(andar.tokens.map((t) => [t.id, t]))
  const ela = porId.get(tokenId)
  if (ela === undefined) return []
  const levador = carrierOf(andar, ela)
  const quem = levador !== null && debaixo.has(levador.id) ? levador : ela
  const veiculo = vehicleCarrying(andar, quem.id)
  const raiz = veiculo !== null && !vao.has(veiculo.id) ? veiculo : quem
  const juntas = [...quemVaiCom(andar, new Set([raiz.id]))].flatMap(([id, deQuem]): FichaDoGrupo[] => {
    const ficha = porId.get(id)
    return ficha === undefined || vao.has(id) ? [] : [{ ficha, quemLeva: porId.get(deQuem) ?? raiz }]
  })
  return [{ ficha: raiz, quemLeva: null }, ...juntas]
}

/** Quem está debaixo do trem procura lugar até aqui, em casas. */
const PROCURA_MAXIMA = 12

/** Até que anel procurar: a borda do trem, a criatura e quem vai com ela, e duas casas de sobra. Com os três de sempre, a de 3 casas não sai. */
function aneisDoGrupo({ percurso, grid }: TremVivo, grupo: readonly FichaDoGrupo[]): number {
  const [{ ficha: raiz }] = grupo
  const dela = Math.max(...grupo.map(({ ficha }) => Math.hypot(ficha.x - raiz.x, ficha.y - raiz.y) / grid + ficha.size / 2))
  return Math.min(PROCURA_MAXIMA, Math.max(GATHER_MAX_RING, Math.ceil((MEDIDAS.diesel.largura * escalaDoTrem(percurso.bitola)) / 2 + RASPA + dela) + 2))
}

/**
 * A casa livre mais perto em que o grupo todo cabe: fora deste trem e da linha dele, fora dos outros trens e, se der, dos outros trilhos.
 * `elasVeem`: do trem e da linha que as jogadoras não veem ninguém desvia, porque o desvio contaria que há algo ali; o NPC que cairia em
 * cima de um trem assim fica onde está, ou sumiria com ele.
 */
function lugarAoLado(vivo: TremVivo, andar: MapData, grupo: readonly FichaDoGrupo[], outros: readonly TremVivo[], elasVeem: boolean, naoOcupam: ReadonlySet<string>): RegionPoint | null {
  const { carros, grid, percurso, trilhos } = vivo
  const [{ ficha: raiz }] = grupo
  const linhas = [...new Set(trilhos.flatMap((t) => percursoDoTrem(trilhos, t.id, grid) ?? []))].filter((l) => l !== percurso && l.piso === percurso.piso)
  const vagoes = [...carros, ...outros.flatMap((o) => o.carros.filter((c) => !elasVeem || (o.trem.secret !== true && c.parte !== null)))]
  const noLugar = (casa: RegionPoint): Token[] => grupo.map(({ ficha }) => ({ ...ficha, x: ficha.x + casa.x - raiz.x, y: ficha.y + casa.y - raiz.y }))
  const vaoJunto = (casa: RegionPoint): boolean =>
    grupo.every(({ ficha, quemLeva }) => {
      if (quemLeva === null) return true
      const la = passoDeQuemVaiJunto(andar, ficha, quemLeva, { dx: casa.x - raiz.x, dy: casa.y - raiz.y })
      return la.x !== ficha.x || la.y !== ficha.y
    })
  const cabem = (casa: RegionPoint): boolean =>
    noLugar(casa).every((t) => {
      const raio = (t.size * grid) / 2
      return vagoes.every((c) => folgaDoCarro(c, { x: t.x, y: t.y, raio }) >= RASPA * grid) && longeDaLinha(percurso, t, raio, grid)
    }) && vaoJunto(casa)
  const foraDosTrilhos = (casa: RegionPoint): boolean => noLugar(casa).every((t) => linhas.every((l) => longeDaLinha(l, t, (t.size * grid) / 2, grid, elasVeem ? l.escondido : l.tunel)))
  const semLugar = new Set([...naoOcupam, ...grupo.map(({ ficha }) => ficha.id)])
  const aneis = aneisDoGrupo(vivo, grupo)
  const procurar = (serve: (casa: RegionPoint) => boolean): RegionPoint | null => {
    const casa = disembarkSpot(andar, { ...raiz, id: `trem-${raiz.id}` }, raiz, semLugar, escondidosDosJogadores(andar), serve, aneis)
    return casa === null || !serve(casa) ? null : { x: casa.x, y: casa.y }
  }
  const casa = procurar((c) => cabem(c) && foraDosTrilhos(c)) ?? procurar(cabem)
  return casa === null || outros.some((o) => quemEstaEmCima(noLugar(casa), comoCena(o), grid, podeIr).length > 0) ? null : casa
}

/** O mestre pegou alguém do vagão, ou pôs alguém em cima dele, com o trem andando. */
function quemMudouDeLugar(vivo: TremVivo, tokens: readonly Token[], m: Miudezas): readonly Passageiro[] {
  if (tokens === m.fichas) return vivo.bordo
  const { carros, grid, percurso, trem } = vivo
  const porId = new Map(tokens.map((t) => [t.id, t]))
  const caiuEm = (t: Token): Passageiro | null => {
    const lugar = pisoDe(t) === percurso.piso ? lugarNoTrem(carros, t, grid) : null
    if (lugar === null) return null
    const carro = carros[lugar.vagao]
    if (lugarNoTunel(carro, lugar.frente, grid) || !podeIr(t, lugarEscondido(trem, carro, lugar.frente, grid))) return null
    return { tokenId: t.id, ...lugar, x: t.x, y: t.y }
  }
  let mudou = false
  const ficam = vivo.bordo.flatMap((p) => {
    const t = porId.get(p.tokenId)
    if (t !== undefined && t.x === p.x && t.y === p.y) return [p]
    mudou = true
    const novo = t === undefined ? null : caiuEm(t)
    return novo === null ? [] : [novo]
  })
  const jaVao = new Set(vivo.bordo.map((p) => p.tokenId))
  const deAntes = new Map(m.fichas.map((t) => [t.id, t]))
  for (const t of tokens) {
    const antes = deAntes.get(t.id)
    if (antes === t || jaVao.has(t.id) || (antes !== undefined && antes.x === t.x && antes.y === t.y)) continue
    // Quem já estava debaixo do trem que passa e deu um passo ali não subiu nele.
    if (antes !== undefined && lugarNoTrem(carros, antes, grid) !== null) continue
    const novo = caiuEm(t)
    if (novo !== null) {
      ficam.push(novo)
      mudou = true
    }
  }
  return mudou ? ficam : vivo.bordo
}

export const useTrensStore = create<TrensState>()((set, get) => {
  const naAberta = (tremId: string, mudar: (vivo: TremVivo) => TremVivo): void => {
    const chave = chaveDoTrem(cenaAbertaDaVida(), tremId)
    const vivo = get().trens.get(chave)
    if (vivo !== undefined) set((s) => ({ trens: new Map(s.trens).set(chave, mudar(vivo)) }))
  }
  const comMarcha = (tremId: string, passo: 1 | -1): void =>
    naAberta(tremId, (vivo) => {
      const marcha = Math.min(2, Math.max(0, vivo.estado.marcha + passo))
      return { ...vivo, estado: { ...vivo.estado, marcha: marcha === 0 ? 0 : marcha === 1 ? 1 : 2, espera: passo === 1 ? vivo.estado.espera : null } }
    })
  const tocarApito = (sceneId: string, tremId: string, doMestre: boolean): void => set((s) => ({ apito: { n: (s.apito?.n ?? 0) + 1, sceneId, tremId, doMestre } }))
  /** Um tique de todos os trens. `parar`: em vez de andar, eles param onde estão e o mapa guarda o lugar. */
  const tique = (parar: boolean): void => {
    const agora = Date.now()
    const dt = Math.min(MAIOR_PASSO_S, ultimoTique === null ? TIQUE_DO_TREM_MS / 1000 : Math.max(0, (agora - ultimoTique) / 1000))
    ultimoTique = agora
    const deAntes = get().trens
    const novos = new Map<string, TremVivo>()
    const mudancas: { sceneId: string; mudanca: MudancaDaCena }[] = []
    const apitos: { sceneId: string; tremId: string }[] = []
    const avisos: AvisoDoTrem[] = []
    for (const cena of cenasQueAndam()) {
      const { sceneId } = cena
      let { map } = cena
      const parada = parar || cenaParada(sceneId, map)
      const mudanca = semMudanca()
      const marcados = new Map<string, string>()
      const vivos = (map.trens ?? []).flatMap((trem) => {
        const chave = chaveDoTrem(sceneId, trem.id)
        const antes = deAntes.get(chave) ?? emEspera.get(chave)
        emEspera.delete(chave)
        const vivo = acertado(cena, trem, antes, agora)
        if (vivo === null) return []
        const bordo = antes === undefined ? [] : levadosPelaLinha(antes, vivo, cena.map.tokens, miudezas.get(chave)?.fichas ?? [])
        for (const { tokenId, x, y } of bordo) {
          const de = cena.map.tokens.find((t) => t.id === tokenId)
          if (de !== undefined) mudanca.levadas.set(tokenId, { x, y, de, trilhos: vivo.trilhos })
        }
        return [bordo.length === 0 ? vivo : { ...vivo, bordo }]
      })
      // Daqui em diante vale a ficha já no lugar novo: no de antes ela estaria fora do vagão, e perderia a marca do túnel.
      if (mudanca.levadas.size > 0) map = comAMudanca(map, { ...semMudanca(), levadas: mudanca.levadas })
      for (const comeco of vivos) {
        const { trem, grid } = comeco
        const chave = chaveDoTrem(sceneId, trem.id)
        const m = miudezasDe(chave, map.tokens)
        let vivo = comeco
        if (parada) {
          if (vivo.estado.v > 0) vivo = { ...vivo, estado: { ...vivo.estado, v: 0 }, sDeAntes: vivo.estado.s, quando: agora, bordo: quemMudouDeLugar(vivo, map.tokens, m) }
          if (parar) vivo = { ...vivo, estado: { ...vivo.estado, marcha: 0, invertendo: false, espera: null }, bloqueio: null, porque: null }
        } else {
          const outros = vivos.flatMap((o) => (o.trem.id !== trem.id && o.percurso === vivo.percurso ? [novos.get(chaveDoTrem(sceneId, o.trem.id)) ?? o] : []))
          const passo = andar(vivo, map, outros, dt, agora, m)
          vivo = passo.vivo
          if (passo.apitou) apitos.push({ sceneId, tremId: trem.id })
          const fichas = quemEAvisado(vivo, map, agora, m)
          if (fichas.length > 0) avisos.push({ sceneId, tremId: trem.id, fichas })
          for (const t of passo.passouPor) useToastStore.getState().push('info', `O trem passou por ${t.name}, que está oculto. Os jogadores não souberam.`)
        }
        const parou = comeco.estado.v > 0 && vivo.estado.v === 0
        if (parou) {
          const outros = vivos.flatMap((o) => (o.trem.id !== trem.id && o.percurso.piso === vivo.percurso.piso ? [novos.get(chaveDoTrem(sceneId, o.trem.id)) ?? o] : []))
          const embaixo = tirarDeBaixo(vivo, map, outros, mudanca)
          vivo = embaixo.vivo
          const avisar = useToastStore.getState().push
          for (const t of embaixo.sairam) avisar('info', `O trem parou em cima de ${t.name}, que foi para o lado.${fichasAVista(map).has(t.id) ? '' : ' Os jogadores não souberam.'}`)
          for (const t of embaixo.ficaram) avisar('info', `${t.name} está debaixo do trem e não vai junto.`)
        }
        const vai = vivo.estado.v > 0 || parou
        const levando = vai ? vivo.bordo : quemVaiNoTrem(vivo, map.tokens)
        const jaIa = new Set(map.tokens.flatMap((t) => (t.noTunel === trem.id ? [t.id] : [])))
        // O NPC posto num trem parado que as jogadoras não veem só some da vista delas quando parte: sumir antes contaria que há algo ali.
        const noTunel = new Set(levando.flatMap((p) => ((vai || jaIa.has(p.tokenId)) && lugarEscondido(trem, vivo.carros[p.vagao], p.frente, grid) ? [p.tokenId] : [])))
        for (const id of noTunel) marcados.set(id, trem.id)
        const mudouOTunel = levando.some((p) => noTunel.has(p.tokenId) !== jaIa.has(p.tokenId))
        const intervalo = vivo.bordo.length > 0 ? PASSO_DE_QUEM_VAI_MS : GUARDAR_O_LUGAR_MS
        if (vai && (parou || mudouOTunel || agora >= m.gravarEm)) {
          m.gravarEm = agora + intervalo - TIQUE_DO_TREM_MS / 2
          vivo = guardarOLugar(vivo, mudanca)
        }
        novos.set(chave, vivo)
        m.fichas = map.tokens
      }
      for (const t of map.tokens) if (t.noTunel !== marcados.get(t.id)) mudanca.tunel.set(t.id, marcados.get(t.id) ?? null)
      if (mudanca.fichas.size + mudanca.levadas.size + mudanca.tunel.size + mudanca.trens.size > 0) mudancas.push({ sceneId, mudanca })
    }
    // A viagem sai antes do mapa: quem assina o mapa lê os carros já no lugar em que as fichas entram.
    if (novos.size !== deAntes.size || [...novos].some(([chave, vivo]) => deAntes.get(chave) !== vivo)) set({ trens: novos })
    for (const { sceneId, mudanca } of mudancas) gravarNaCena(sceneId, mudanca)
    guardarJa([...deAntes].flatMap(([chave, vivo]) => (novos.has(chave) ? [] : [vivo])), noEditor)
    for (const chave of [...miudezas.keys()]) if (!novos.has(chave) && !emEspera.has(chave)) miudezas.delete(chave)
    for (const { sceneId, tremId } of apitos) tocarApito(sceneId, tremId, false)
    for (const aviso of avisos) set({ aviso })
  }
  return {
    trens: new Map(),
    pausadas: new Set(),
    apito: null,
    aviso: null,
    levou: null,
    aberto: null,
    abrir: (aberto) => set({ aberto }),
    definirPausadas: (pausadas) => set({ pausadas }),
    acelerar: (tremId) => comMarcha(tremId, 1),
    frear: (tremId) => comMarcha(tremId, -1),
    inverter: (tremId) =>
      naAberta(tremId, (vivo) => {
        const { v, dir, marcha } = vivo.estado
        // Parado, vira na hora; andando, freia até parar e só então vira.
        return { ...vivo, estado: v > 0 ? { ...vivo.estado, invertendo: true } : { ...vivo.estado, dir: dir === 1 ? -1 : 1, espera: null, marcha }, bloqueio: v > 0 ? vivo.bloqueio : null }
      }),
    apitar: (tremId) => tocarApito(cenaAbertaDaVida(), tremId, true),
    deixarPassar: (tremId) =>
      naAberta(tremId, (vivo) => {
        if (vivo.bloqueio !== null) miudezas.get(chaveDoTrem(vivo.sceneId, tremId))?.deixados.set(vivo.bloqueio.tokenId, false)
        return { ...vivo, bloqueio: null }
      }),
    darPasso: () => tique(false),
    pararTodos: () => tique(true),
    definirNoEditor: (agora) => {
      noEditor = agora
      // Quem sai para o menu para os trens, também os das cenas que esperavam.
      if (!agora) emEspera.clear()
      acertarRelogio()
    },
    // As cenas pausadas ficam: são da sala, que segue aberta, e quem as conta é `doApp/vigiaDosTrens.tsx`.
    reset: () => {
      miudezas.clear()
      emEspera.clear()
      ultimoTique = null
      set({ trens: new Map(), apito: null, aviso: null, levou: null, aberto: null })
      acertarRelogio()
    },
  }
})

/** O mapa que este tique acabou de gravar: o trem dele é o mesmo que o vivo, e as fichas dele não foram movidas por mais ninguém. */
function aceitarOMapa(sceneId: string, map: MapData, aBordo: readonly string[]): void {
  const { levou, trens: deAgora } = useTrensStore.getState()
  const trens = new Map(deAgora)
  for (const trem of map.trens ?? []) {
    const chave = chaveDoTrem(sceneId, trem.id)
    const vivo = trens.get(chave)
    const m = miudezas.get(chave)
    if (m !== undefined) m.fichas = map.tokens
    if (vivo !== undefined && mesmoLugar(vivo.guardado, trem)) trens.set(chave, { ...vivo, trem })
  }
  // Numa mudança só: quem ouve sabe que os trens são os mesmos de agora há pouco.
  useTrensStore.setState({ trens, levou: { n: (levou?.n ?? 0) + 1, sceneId, aBordo } })
}

function gravarNaCena(sceneId: string, mudanca: MudancaDaCena): void {
  mudarNaCena(sceneId, (map) => comAMudanca(map, mudanca))
  const map = cenasDaVida().find((c) => c.sceneId === sceneId)?.map
  if (map !== undefined) aceitarOMapa(sceneId, map, [...mudanca.fichas.keys()])
}

/**
 * O trem que anda fica no mapa onde está, e não onde foi gravado há até 5 s: os que o relógio largou (a cena ficou sem ninguém, o mestre
 * saiu) e os da linha que vai mudar. `esperam`: a viagem fica à espera de alguém voltar à cena.
 */
function guardarJa(vivos: readonly TremVivo[], esperam = false): void {
  for (const vivo of vivos) {
    const chave = chaveDoTrem(vivo.sceneId, vivo.trem.id)
    const map = cenasDaVida().find((c) => c.sceneId === vivo.sceneId)?.map
    const noMapa = map?.trens?.find((t) => t.id === vivo.trem.id)
    // Linha mudada, ou trem posto noutro lugar: o mapa sabe mais do que a viagem.
    if (map === undefined || noMapa === undefined || map.trilhos !== vivo.trilhos || !mesmoLugar(vivo.guardado, noMapa)) continue
    if (esperam) emEspera.set(chave, vivo)
    if (vivo.estado.v === 0) continue
    const mudanca = semMudanca()
    const bordo = vivo.bordo.filter((p) => map.tokens.some((t) => t.id === p.tokenId && t.x === p.x && t.y === p.y))
    const guardado = guardarOLugar({ ...vivo, bordo }, mudanca)
    if (esperam) emEspera.set(chave, guardado)
    const { trens } = useTrensStore.getState()
    if (trens.get(chave) === vivo) useTrensStore.setState({ trens: new Map(trens).set(chave, guardado) })
    gravarNaCena(vivo.sceneId, mudanca)
  }
}

/** Antes de mudar as linhas da cena aberta: assim cada passo do desfazer tem o trem onde ele estava, e o corte o acha na metade certa. */
export function guardarOsTrensDeAgora(): void {
  const aberta = cenaAbertaDaVida()
  guardarJa([...useTrensStore.getState().trens.values()].filter((vivo) => vivo.sceneId === aberta))
}

/** `podeParar`: falso no meio da troca de cena, quando o mapa na mesa ainda é o da outra. */
function acertarRelogio(podeParar = true): void {
  const correr = noEditor && cenasQueAndam().length > 0
  if (correr && relogio === null) {
    ultimoTique = null
    armar()
  }
  if (!correr && podeParar && relogio !== null) {
    clearTimeout(relogio)
    relogio = null
    const largados = [...useTrensStore.getState().trens.values()]
    if (largados.length > 0) useTrensStore.setState({ trens: new Map() })
    guardarJa(largados, noEditor)
  }
}

/** O próximo conta do fim deste: um tique atrasado não empilha outro atrás dele. */
function armar(): void {
  const este = setTimeout(() => {
    useTrensStore.getState().darPasso()
    if (relogio === este) armar()
  }, TIQUE_DO_TREM_MS)
  relogio = este
}

/** O mapa da cena aberta com cada trem onde ele está agora: o lugar gravado do que anda é de até 5 s atrás. */
export function mapaComOsTrensDeAgora(map: MapData): MapData {
  const mudanca = semMudanca()
  for (const { id } of map.trens ?? []) {
    const vivo = useTrensStore.getState().trens.get(chaveDoTrem(cenaAbertaDaVida(), id))
    if (vivo !== undefined && vivo.estado.v > 0) guardarOLugar({ ...vivo, bordo: [] }, mudanca)
  }
  return comAMudanca(map, mudanca)
}

/** Os trens de cada mapa que o relógio não anda, já no lugar: a cena é a mesma enquanto o mapa for o mesmo. */
const parados = new WeakMap<MapData, readonly TremNaCena[]>()

function trensDaCena(sceneId: string, map: MapData): readonly TremNaCena[] {
  const { trens } = useTrensStore.getState()
  const vivos = (map.trens ?? []).map((t) => trens.get(chaveDoTrem(sceneId, t.id)))
  if (vivos.every((v) => v === undefined)) {
    const ja = parados.get(map)
    if (ja !== undefined) return ja
    const novos = (map.trens ?? []).flatMap((t) => tremDoMapa(map, t) ?? [])
    parados.set(map, novos)
    return novos
  }
  return (map.trens ?? []).flatMap((trem, i) => {
    const vivo = vivos[i]
    return vivo === undefined ? (tremDoMapa(map, trem) ?? []) : [{ ...comoCena(vivo), trem, bordo: quemVaiNoTrem(vivo, map.tokens) }]
  })
}

/** O MUNDO DA SALA COM OS TRENS: cada cena servida leva os carros no lugar (`HostScene.trens`). Sem trem nenhum, o mesmo objeto. */
export function mundoComOsTrens(world: HostWorld): HostWorld {
  if (world.open.map.trens === undefined && world.background.every((c) => c.map.trens === undefined)) return world
  const comTrens = (cena: HostScene): HostScene => (cena.map.trens === undefined ? cena : { ...cena, trens: trensDaCena(cena.sceneId ?? MAPA_SOLTO, cena.map) })
  return { ...world, open: comTrens(world.open), background: world.background.map(comTrens) }
}

// Outro mapa, ou a mesma aventura de novo: a viagem era da sessão que saiu.
const pararAoAbrir = subscribeToOpenings(() => useTrensStore.getState().reset())
const seguirOMapa = useMapStore.subscribe((estado, antes) => {
  if (estado.map.trens !== antes.map.trens || estado.map.id !== antes.map.id) acertarRelogio()
})
const seguirAsCenas = useAdventureStore.subscribe((estado, antes) => {
  // No meio da troca o mapa na mesa ainda é o da outra cena, e a que abre pareceria sem trem. O dela entra logo depois, e o de cima confere.
  if (estado.cache !== antes.cache || estado.activeSceneId !== antes.activeSceneId) acertarRelogio(estado.activeSceneId === antes.activeSceneId)
})
const seguirAsFichas = useVidaStore.subscribe((estado, antes) => {
  if (estado.fichasDosJogadores !== antes.fichasDosJogadores) acertarRelogio()
})

// Em `npm run dev`, o módulo trocado para o relógio velho, como em `vidaStore`.
import.meta.hot?.accept(() => import.meta.hot?.invalidate())
import.meta.hot?.dispose(() => {
  pararAoAbrir()
  seguirOMapa()
  seguirAsCenas()
  seguirAsFichas()
  if (relogio !== null) clearTimeout(relogio)
})
