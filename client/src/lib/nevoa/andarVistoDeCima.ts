/**
 * O ANDAR VISTO DE CIMA (a abertura "Olhar para baixo", `regras/olharParaBaixo.ts`): a planta e as fichas do andar de
 * baixo sem o que o recorte de sempre esconde. A abertura lia o mapa cru, e o NPC da sala secreta, da zona oculta ou de
 * outro piso aparecia nela (bug de 22/12/2026).
 *
 * As peças do corte são as do `recorteDoGrupo` (`lib/fogFilter.ts`): o térreo (como todo andar em que ninguém dela
 * está), a camada que os jogadores não veem, a zona oculta como chão e a sala secreta fechada, com a porta secreta e a
 * borda disfarçadas de parede. A parede que a imagem de um mapa pronto já desenha conta como parede comum: na abertura não há
 * imagem, e sem ela a porta secreta disfarçada ficava sozinha, um risco no lugar da passagem (23/12/2026). O teto de construção não entra: a abertura é o furo nele. A névoa também não: ver um
 * andar que ela não conhece é para isso que a abertura serve.
 *
 * CUSTO: roda a cada tela de cada jogadora que alcança a abertura, e o disfarce das paredes é quase todo ele (de 20 ms
 * num andar de 1.000 paredes). As paredes ficam guardadas; a ficha que anda lá embaixo não as refaz.
 *
 * O QUE ELA LEMBRA DALI (`lembrancaDoAndarDeCima`) passa pelo mesmo corte a cada tela: guarda-se o que ela viu, nunca o que pode ir.
 *
 * Quem chama: `net/vistaDoPredioNoHost.ts` (o fio dela) e `components/vista/ContornoDaAberturaNoMapa.tsx` (a miniatura
 * do mestre, que mostra o que qualquer jogador veria: sem zona revelada só a um nem sala descoberta).
 */
import type { MapData, Region, Wall } from '../../types/map'
import { cacheDoRecorte, porReferencia } from '../cacheDoRecorte'
import { contextoDeCamadas } from '../camadas/consulta'
import { comParedesDaImagem } from '../importarMapa/paredesDaImagem'
import { paredesComVaoDasPortas } from '../../regras/vaoDaPorta'
import { mapaDoPiso } from '../pisos'
import { paredesSemPortoes, semPortoesSecretos } from './cidadeEscondida'
import { type OQueAbriuParaEla, salasFechadasPara } from './escondidoDela'
import { comCamadaApagadaOcultaDoJogador } from './escondidoDosJogadores'
import { faseDasZonasOcultas } from './faseDasZonasOcultas'
import { lembrancaAteABorda, mapaAteABorda } from './mapaAteABorda'
import { reguaDasParedes } from './paredesForaDaZona'
import { paredesComoElaConhece } from './paredesDaPortaSecreta'
import { comAsAparadas } from './soltaNaSecreta'
import { reguaDasSalas } from './salasForaDaZona'
import type { PlanMemory } from './tiposDaVista'
import { mapaSemOQueMoraNaZona } from './zonaComoChao'

const NENHUMA: ReadonlySet<string> = new Set()

type PlantaDoAndar = Pick<MapData, 'regions' | 'walls'>

export interface QuemOlhaDeCima extends OQueAbriuParaEla {
  /** As fichas de jogador: seguem à vista dentro da zona oculta, como no recorte (0.6.39). */
  fichasDeJogador?: ReadonlySet<string>
}

/** As paredes já disfarçadas, pelas listas de paredes e de Salas do andar (imutáveis) e pelas secretas abertas a ela. */
const paredesGuardadas = new WeakMap<Wall[], WeakMap<Region[], Map<string, Wall[]>>>()

/** As paredes como ela as conhece: porta secreta e borda da sala secreta viram parede lisa; o que é de dentro some. */
function paredesDisfarcadas(map: Pick<MapData, 'walls' | 'regions'>, salas: ReturnType<typeof salasFechadasPara>): Wall[] {
  const porSalas = porReferencia(paredesGuardadas, map.walls, () => new WeakMap<Region[], Map<string, Wall[]>>())
  const porAbertas = porReferencia(porSalas, map.regions, () => new Map<string, Wall[]>())
  const abertas = JSON.stringify([...salas.openSecretIds])
  const guardadas = porAbertas.get(abertas)
  if (guardadas !== undefined) return guardadas
  // A porta na divisa de duas salas abre também a parede da vizinha, menos a da sala secreta (como no recorte).
  const comVao = paredesComVaoDasPortas(map.walls, { portaAbre: (porta) => !salas.daSalaSecreta(porta), paredeCede: (w) => !salas.daSalaSecreta(w) })
  const conhecidas = comAsAparadas(paredesComoElaConhece(comVao, salas.secretRoomIds, salas.playerRegions).filter((w) => !salas.daSalaSecreta(w)), salas.soltas)
  porAbertas.set(abertas, conhecidas)
  return conhecidas
}

/**
 * O térreo do andar, e as zonas ocultas que valem para ela. O portão da muralha segue a mesma conta do recorte: o secreto sai antes de
 * tudo, e a camada dos telhados o leva junto.
 */
function terreoParaEla(andar: MapData, quem: QuemOlhaDeCima) {
  const terreo = comCamadaApagadaOcultaDoJogador(mapaDoPiso(comParedesDaImagem(mapaAteABorda(semPortoesSecretos(andar))), 0))
  const walls = contextoDeCamadas(terreo).jogadorVe('telhados') ? terreo.walls : paredesSemPortoes(terreo.walls, terreo.cidade)
  const comAZona = walls === terreo.walls ? terreo : { ...terreo, walls }
  return { comAZona, zonas: faseDasZonasOcultas({ map: comAZona, revealedToPlayer: quem.reveladoAEla ?? (() => false) }) }
}

export function andarVistoDeCima(andar: MapData, quem: QuemOlhaDeCima = {}): Pick<MapData, 'regions' | 'walls' | 'tokens'> {
  const { comAZona, zonas } = terreoParaEla(andar, quem)
  const map =
    zonas.zones.length === 0
      ? comAZona
      : mapaSemOQueMoraNaZona({ map: comAZona, mapaInteiro: comAZona, remembered: undefined, zonas, fichasQueFicam: quem.fichasDeJogador ?? NENHUMA, delaMesma: quem.fichasDela ?? NENHUMA }).map
  const salas = salasFechadasPara(map, quem.salasDescobertas)
  const camadas = contextoDeCamadas(map)

  return {
    regions: map.regions.filter((r) => !salas.secretRoomIds.has(r.id) && !salas.dentroDaSecreta(r) && camadas.jogadorVeItem('regiao', r)),
    walls: paredesDisfarcadas(map, salas).filter((w) => w.hidden !== true && camadas.jogadorVeItem('parede', w)),
    tokens: map.tokens.filter((t) => t.hidden !== true && t.secret !== true && camadas.jogadorVeItem('ficha', t) && !salas.inSecretRoom({ x: t.x, y: t.y })),
  }
}

/**
 * A PLANTA QUE ELA LEMBRA DE TER VISTO DALI, sem o que está escondido dela agora. A conta é a da memória do piso em que ela anda
 * (`mapaAteABorda.ts`, `zonaComoChao.ts`, `memoriaDaPlanta.ts`): cada peça fica como ela viu, e sai se a de agora, ou o lugar dela,
 * está escondido. Nada do que mudou lá entra, e o que volta a ficar à mostra reaparece.
 */
function corteDaLembranca(andar: MapData, quem: QuemOlhaDeCima): (planta: PlanMemory) => PlantaDoAndar {
  const { comAZona: map, zonas } = terreoParaEla(andar, quem)
  const reguas = zonas.zones.length === 0 ? null : { salas: reguaDasSalas(zonas), paredes: reguaDasParedes(map, zonas) }
  const salas = salasFechadasPara(map, quem.salasDescobertas)
  const camadas = contextoDeCamadas(map)
  const salasDeAgora = new Map(map.regions.map((r) => [r.id, r]))
  const paredesDeAgora = new Map(map.walls.map((w) => [w.id, w]))
  /** Os portões da muralha que estão no andar e que ela não recebe agora. O que o mestre apagou fica como ela viu. */
  const portoes = (andar.cidade?.muralhas ?? []).flatMap((m) => m.portoes.map(([id]) => id))
  const portoesEscondidos = new Set(portoes.filter((id) => !paredesDeAgora.has(id) && andar.walls.some((w) => w.id === id)))
  const salaEscondida = (r: Region): boolean => r.hidden === true || r.secret === true || salas.secretRoomIds.has(r.id) || !camadas.jogadorVeItem('regiao', r)
  const paredeEscondida = (w: Wall): boolean => w.hidden === true || portoesEscondidos.has(w.id) || !camadas.jogadorVeItem('parede', w)
  /** A porta que virou secreta depois do olhar é parede lisa na lembrança também. */
  const comAPortaDeAgora = (w: Wall): Wall => {
    const door = paredesDeAgora.get(w.id)?.door
    return door?.secret === true ? { ...w, door } : w
  }
  return (planta) => {
    const dentro = lembrancaAteABorda(planta, andar)
    const regions = [...dentro.regions.values()]
    const walls = [...dentro.walls.values()].map(comAPortaDeAgora)
    const conhecidas = paredesDisfarcadas({ regions: map.regions, walls: reguas === null ? walls : reguas.paredes.cortar(walls) }, salas)
    return {
      regions: (reguas === null ? regions : reguas.salas.cortar(regions)).filter((r) => !salaEscondida(salasDeAgora.get(r.id) ?? r) && !salas.dentroDaSecreta(r)),
      walls: conhecidas.filter((w) => !paredeEscondida(paredesDeAgora.get(w.id) ?? w)),
    }
  }
}

/** O andar sem o que anda por ele: a planta lembrada não depende de quem está lá, nem da luz e do pino que vão junto. */
const semOQueAnda = ({ tokens: _fichas, lights: _luzes, pins: _pinos, ...resto }: MapData): ReadonlyMap<string, unknown> => new Map(Object.entries(resto))

function mesmoAndar(a: MapData, b: MapData): boolean {
  if (a === b) return true
  const [antes, agora] = [semOQueAnda(a), semOQueAnda(b)]
  return antes.size === agora.size && [...antes].every(([campo, valor]) => agora.has(campo) && agora.get(campo) === valor)
}

const lembrancasCortadas = new WeakMap<PlanMemory, { andar: MapData; aberto: string; saida: PlantaDoAndar }>()

/**
 * `corteDaLembranca`, guardado pela própria lembrança: roda a cada tela de quem já olhou dali, e só se refaz quando o andar ou o que
 * está aberto a ela muda. Devolve a pergunta, para o andar com várias aberturas montar o corte uma vez.
 */
export function lembrancaDoAndarDeCima(andar: MapData, quem: QuemOlhaDeCima = {}): (planta: PlanMemory) => PlantaDoAndar {
  const zonasAbertas = (andar.concealZones ?? []).filter((zona) => quem.reveladoAEla?.(zona.id) === true).map((zona) => zona.id)
  const aberto = JSON.stringify([zonasAbertas, [...(quem.salasDescobertas ?? [])]])
  let corte: ReturnType<typeof corteDaLembranca> | null = null
  return (planta) => {
    const guardada = lembrancasCortadas.get(planta)
    if (cacheDoRecorte.ligado && guardada?.aberto === aberto && mesmoAndar(guardada.andar, andar)) return guardada.saida
    corte ??= corteDaLembranca(andar, quem)
    const saida = corte(planta)
    lembrancasCortadas.set(planta, { andar, aberto, saida })
    return saida
  }
}
