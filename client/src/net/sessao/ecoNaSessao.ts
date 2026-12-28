import { pisoDoJogador } from '../../lib/fogFilter'
import { noiseDirection } from '../../lib/noise'
import { DOOR_VISION_PROBE, doorSamples, propSamplePoints } from '../../lib/nevoa/amostras'
import { escondidoDela } from '../../lib/nevoa/escondidoDela'
import { comPassagensPorAchar, type OQueElaConhece, passagensPorAchar } from '../../lib/nevoa/passagemPorAchar'
import { fichasQueOuviram, ondaDoRuidoDoMestre } from '../../lib/vida/ruidoDoMestre'
import { ALCANCE_DO_ECO, COISAS_NO_ECO, type CoisaPesada, O_QUE_PADRAO, oQuePesaMudou } from '../../regras/ecoDoMecanismo'
import type { MapData, RegionPoint } from '../../types/map'
import type { EcoDoMecanismo } from '../../types/mapa/eco'
import type { PlayerMemory } from '../memoriaNoHost'
import type { HostMessage } from '../protocol'
import { allScenes, type HostMapSource, type HostScene, type HostWorld, toWorld } from './mundoDaSessao'
import type { HostResult } from './resultadoDaSessao'
import type { Outbound, PlayerStatus } from './tiposDosPedidos'
import { inAnyRing } from './utilidadesDaSessao'

/**
 * O ECO DO MECANISMO (27/12/2026, `regras/ecoDoMecanismo.ts`): quem percebe a porta, a comporta, a grade, a jaula ou o portão
 * que a alavanca moveu. Quem tem a coisa na luz recebe o lugar (`eco.lugar`); quem não viu nenhuma pode ouvir UMA, pela mesma
 * onda do Ruído, e recebe só a direção e a frase do mestre. O que o recorte não entrega a ela não faz eco nenhum, nem de longe.
 */
export interface SessaoDoEco {
  /** Chamar ANTES de difundir: a luz de antes é a da última vista mandada. `depois` é o mundo com a cena já mexida. */
  ecoDoMecanismo(mapaDeAntes: MapData, depois: HostMapSource, eco: EcoDoMecanismo): RecadosDoEco
}

/** As mensagens e quem percebeu, por jogadora. */
export interface RecadosDoEco extends HostResult {
  viram: string[]
  ouviram: string[]
}

export interface ContextoDoEco {
  byClient: ReadonlyMap<string, string>
  statusOf: (playerId: string) => PlayerStatus
  sceneFor: (playerId: string, world: HostWorld) => HostScene | null
  inPausedScene: (scene: HostScene | null) => boolean
  existingMemory: (playerId: string, map: MapData) => PlayerMemory | undefined
  ownership: Record<string, string[]>
  randomId: () => string
  /** "Revelar para…": por zona, a quem o mestre a abriu. Ausente = escondida de todos. */
  secretReveals: ReadonlyMap<string, ReadonlySet<string>>
}

type Ficha = MapData['tokens'][number]

const distancia = (a: RegionPoint, b: RegionPoint): number => Math.hypot(a.x - b.x, a.y - b.y)

function maisPerto(fichas: readonly Ficha[], ponto: RegionPoint): Ficha | undefined {
  return fichas.reduce<Ficha | undefined>((perto, ficha) => (perto === undefined || distancia(ficha, ponto) < distancia(perto, ponto) ? ficha : perto), undefined)
}

/** O que ela pode saber das coisas daquele mapa: a mesma resposta do recorte. */
interface OQueElaSabe {
  fichas: Ficha[]
  /** Já estava no mapa dela antes de se mexer. */
  conhecia: (coisa: CoisaPesada) => boolean
  /** O recorte de agora entrega a coisa a ela. */
  aparece: (coisa: CoisaPesada) => boolean
  naLuz: (coisa: CoisaPesada) => boolean
}

export function criarEcoNaSessao(ctx: ContextoDoEco) {
  const { byClient, statusOf, sceneFor, inPausedScene, existingMemory, ownership, randomId, secretReveals } = ctx

  const oQueElaSabe = (playerId: string, antes: MapData, agora: MapData, piso: number, moveram: readonly CoisaPesada[]): OQueElaSabe => {
    const memoria = existingMemory(playerId, antes)
    const fichas = agora.tokens.filter((t) => (ownership[playerId] ?? []).includes(t.id) && (t.piso ?? 0) === piso)
    const abriu = { salasDescobertas: memoria?.secretRooms, reveladoAEla: (id: string) => secretReveals.get(id)?.has(playerId) === true }
    /** Uma parede ou um objeto do mapa que o recorte guardou dela. */
    const naoVai = (map: MapData): ((coisa: CoisaPesada) => boolean) => {
      const escondido = escondidoDela(map, piso, abriu)
      return ({ tipo, id }) => {
        if (tipo === 'porta') return !map.walls.some((w) => w.id === id && !escondido.porta(w))
        return !map.props.some((p) => p.id === id && !escondido.objeto(p))
      }
    }
    const amostras = ({ tipo, id }: CoisaPesada): RegionPoint[] => {
      if (tipo === 'porta') return agora.walls.filter((w) => w.id === id).flatMap((w) => doorSamples(w, DOOR_VISION_PROBE))
      return agora.props.filter((p) => p.id === id).flatMap(propSamplePoints)
    }
    const naLuz = (coisa: CoisaPesada): boolean => memoria !== undefined && amostras(coisa).some((p) => inAnyRing(memoria.vision, p) && !inAnyRing(memoria.covered, p))
    /**
     * O mapa como o recorte o entrega a ela: a passagem que já se abriu e ela ainda não achou segue parede, e a sala que ela liga
     * segue oculta com tudo o que tem dentro. A que se abre agora na luz dela está achada.
     */
    const comoElaConhece = (map: MapData, aVistaAgora: readonly string[]): MapData => {
      const conhece: OQueElaConhece = {
        lembranca: memoria?.plan,
        portasVistas: memoria?.doors,
        aVistaAgora,
        quemOlha: [{ tokenIds: fichas.map((t) => t.id), visionRadius: 0 }],
        piso,
        explorado: undefined,
        recorte: { walls: [], regions: [] },
      }
      const porAchar = passagensPorAchar(map, conhece)
      return porAchar.length === 0 ? map : comPassagensPorAchar(map, porAchar, conhece)
    }
    const portasNaLuz = moveram.filter((coisa) => coisa.tipo === 'porta' && naLuz(coisa)).map(({ id }) => id)
    const naoIaAntes = naoVai(comoElaConhece(antes, []))
    const naoVaiAgora = naoVai(comoElaConhece(agora, portasNaLuz))
    return { fichas, conhecia: (coisa) => !naoIaAntes(coisa), aparece: (coisa) => !naoVaiAgora(coisa), naLuz }
  }

  const metodosDoEco: SessaoDoEco = {
    ecoDoMecanismo(mapaDeAntes, depois, eco) {
      const mundo = toWorld(depois)
      const agora = allScenes(mundo).find(({ map }) => map.id === mapaDeAntes.id)?.map
      const moveram = agora === undefined ? [] : oQuePesaMudou(mapaDeAntes, agora)
      if (agora === undefined || moveram.length === 0) return { outbound: [], viram: [], ouviram: [] }

      const { frase: _dela, alcance = ALCANCE_DO_ECO.padrao, oQue = O_QUE_PADRAO, poeira, tremor, som } = eco
      // O som sai pelo vão aberto: na porta que se fecha, o de antes.
      const ondas = new Map<string, ReturnType<typeof ondaDoRuidoDoMestre>>()
      const ondaDe = (coisa: CoisaPesada) => {
        const chave = `${coisa.tipo}|${coisa.id}`
        const onda = ondas.get(chave) ?? ondaDoRuidoDoMestre(coisa.abriu ? agora : mapaDeAntes, coisa.ponto, alcance, { piso: coisa.piso })
        ondas.set(chave, onda)
        return onda
      }

      const paraEla = (playerId: string): HostMessage | null => {
        const cena = sceneFor(playerId, mundo)
        if (cena === null || cena.map.id !== agora.id || inPausedScene(cena)) return null
        const piso = pisoDoJogador(agora, playerId, ownership)
        const { fichas, conhecia, aparece, naLuz } = oQueElaSabe(playerId, mapaDeAntes, agora, piso, moveram)
        const perto = (coisa: CoisaPesada): number => {
          const ficha = maisPerto(fichas, coisa.ponto)
          return ficha === undefined ? Infinity : distancia(ficha, coisa.ponto)
        }
        const noMapaDela = moveram.filter((coisa) => coisa.piso === piso && aparece(coisa)).sort((a, b) => perto(a) - perto(b))
        const vistas = noMapaDela.filter(naLuz)
        if (vistas.length > 0) {
          if (eco.semLugar === true) return null
          return {
            type: 'eco.lugar',
            id: randomId(),
            vaos: vistas.slice(0, COISAS_NO_ECO).map(({ vao }) => vao),
            ...(poeira === undefined ? {} : { poeira }),
            ...(tremor === undefined ? {} : { tremor }),
            ...(som === undefined ? {} : { som }),
          }
        }
        if (eco.semPerto === true) return null
        const donas = new Set(fichas.map((t) => t.id))
        for (const coisa of noMapaDela.filter(conhecia)) {
          const quemOuviu = maisPerto(fichasQueOuviram(agora, donas, ondaDe(coisa), piso), coisa.ponto)
          if (quemOuviu === undefined) continue
          return { type: 'noise', id: randomId(), dir: noiseDirection(quemOuviu, coisa.ponto, agora.grid), oQue, ...(som === undefined ? {} : { som }) }
        }
        return null
      }

      const mensagens = new Map<string, HostMessage | null>()
      const outbound: Outbound[] = []
      for (const [clientId, playerId] of byClient) {
        if (statusOf(playerId) !== 'playing') continue
        const jaFeita = mensagens.get(playerId)
        const msg = jaFeita === undefined ? paraEla(playerId) : jaFeita
        mensagens.set(playerId, msg)
        if (msg !== null) outbound.push({ clientId, msg })
      }
      const deTipo = (tipo: HostMessage['type']) => [...mensagens].flatMap(([playerId, msg]) => (msg?.type === tipo ? [playerId] : []))
      return { outbound, viram: deTipo('eco.lugar'), ouviram: deTipo('noise') }
    },
  }
  return { metodosDoEco }
}
