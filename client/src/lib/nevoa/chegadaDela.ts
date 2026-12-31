/**
 * ONDE ELA CHEGA (27/12/2026): o chão em que o mestre procura a casa de quem atravessa um pino, é levada por ele ou sai do veículo. A
 * parede que a tela dela não mostra não desvia ninguém: a casa pulada contaria que há algo ali. Mas ninguém chega do outro lado da de
 * uma sala secreta fechada, nem dentro dela, que abriria, nem no espaço fechado de uma zona oculta (`espacoFechado.ts`), que a prenderia
 * no dia em que a zona abre. É a peça única das chegadas e das ações do mestre. Quem chama:
 * `chegadasNaSessao.ts`, `passagensDoMestreNaSessao.ts`, `fichaNaSessao.ts`, `movimentoNaSessao.ts` e `veiculosNaSessao.ts`, em
 * `net/sessao/` (e as mãos dela: `trocasNaSessao.ts`, `colheitaNaSessao.ts`, `passagemNaSessao.ts`, `canhaoNaSessao.ts` e
 * `volanteNaSessao.ts`), `lib/caravan.ts`, `lib/gatherParty.ts`, `lib/vehicleHop.ts`, `lib/enviarParaPerto.ts`,
 * `lib/veiculo/descerDoVeiculo.ts` e `lib/travessiaDaFicha.ts`.
 */
import type { MapData, RegionPoint, Token } from '../../types/map'
import { moveCrossesWall } from '../collision'
import { comParedesDaImagem } from '../importarMapa/paredesDaImagem'
import { mapaDoPiso, pisoDe } from '../pisos'
import { paredesComASecretaFechada, salasFechadasPara } from './escondidoDela'
import type { ParedesQueElaConhece } from './soltaNaSecreta'
import { comAsSecretasAbertas, semAParedeSobEla, semParedesDaCamadaEscondida, semParedesDaZonaPara } from './escondidoDosJogadores'
import { espacosFechados } from './espacoFechado'
import { faseDasZonasOcultas } from './faseDasZonasOcultas'
import { activeConcealZones, isUsablePolygon, semAsZonasAbertasA, strictlyInside } from './salaSecreta'

export interface ChaoDaChegada {
  /** O mapa em que se procura a casa: só com as paredes do andar em que ela chega, sem as que ela não vê. */
  mapa: MapData
  /** De `de` até `casa` há uma parede que o `mapa` não tem, ou a casa cai na sala secreta fechada ou a prende: ali ela não chega. */
  cortada: (de: RegionPoint, casa: RegionPoint) => boolean
  /** A casa cai numa sala secreta fechada para ela: chegar ali a abriria. */
  naSecreta: (casa: RegionPoint) => boolean
  /**
   * A casa cai, dentro de uma zona oculta, num espaço fechado sem saída (a coluna, o miolo de parede): a tela dela mostra chão, e ela
   * ficaria presa ali. A parede solta e o cômodo com porta, pino de viagem ou escada não prendem ninguém. Quem já está lá dentro (`de`)
   * segue lá.
   */
  presa: (casa: RegionPoint, de?: RegionPoint) => boolean
}

export interface QuemChega {
  playerId: string
  secretReveals: ReadonlyMap<string, ReadonlySet<string>>
  salasDescobertas: ReadonlySet<string> | undefined
  paredesEsbarradas: ReadonlySet<string> | undefined
  portasVistas: ParedesQueElaConhece['portasVistas']
  /** Os ids das fichas dela: as que já estão no mapa também mantêm aberto o túnel em que pisam. */
  fichasDela: readonly string[]
}

const NUNCA = (): boolean => false

/**
 * Sem ponto de partida (o "Mandar para" sem pino), só o espaço até este tamanho prende: a coluna, o miolo de parede. O maior é a casa em
 * que o mestre quis pôr a ficha, e tirá-la de lá a deixaria do lado de fora.
 */
const CASAS_DE_UMA_COLUNA = 16

/** O chão sem nada escondido: vale o mapa que veio. */
export const chaoInteiro = (mapa: MapData): ChaoDaChegada => ({ mapa, cortada: NUNCA, naSecreta: NUNCA, presa: NUNCA })

/** O que a zona oculta ainda fechada para ela prenderia no `piso`. Sem zona, nada; a conta só é montada se uma casa cair numa. */
function oQuePrende(map: MapData, piso: number, playerId: string, secretReveals: QuemChega['secretReveals']): ChaoDaChegada['presa'] {
  const dela = semAsZonasAbertasA(map, playerId, secretReveals)
  if (activeConcealZones(dela).length === 0) return NUNCA
  const doPiso = mapaDoPiso(semParedesDaCamadaEscondida(comParedesDaImagem(dela)), piso)
  const { inConcealZone } = faseDasZonasOcultas({ map: doPiso, revealedToPlayer: NUNCA })
  let espacos: ReturnType<typeof espacosFechados> | undefined
  return (casa, de) => {
    if (!inConcealZone(casa)) return false
    espacos ??= espacosFechados(doPiso)
    const espaco = espacos.em(casa)
    if (espaco === null) return false
    return de === undefined ? espaco.size <= CASAS_DE_UMA_COLUNA : !espacos.tem(espaco, de)
  }
}

/**
 * `ficha`: a dela, já no pino ou na casa de chegada. A sala secreta em que ela já chega dentro está aberta para ela, e segura. `null` =
 * o mestre ainda não disse onde (a cena sem pino): o térreo, só com o que ela já descobriu.
 */
export function chaoDaChegada(map: MapData, ficha: Token | null, { playerId, secretReveals, salasDescobertas, paredesEsbarradas, portasVistas, fichasDela }: QuemChega): ChaoDaChegada {
  const piso = ficha === null ? 0 : pisoDe(ficha)
  const quemChega = ficha === null ? [] : [ficha]
  const asOutras = map.tokens.filter((t) => t.id !== ficha?.id && fichasDela.includes(t.id))
  const dela = comAsSecretasAbertas(semParedesDaZonaPara(map, piso, playerId, secretReveals, [...quemChega, ...asOutras]), piso, { olhos: quemChega, descobertas: salasDescobertas })
  const andar = mapaDoPiso(dela, piso)
  const presa = oQuePrende(map, piso, playerId, secretReveals)
  // As que abriram já perderam a marca: as que sobram estão fechadas.
  const { secretRooms, daSalaSecreta } = salasFechadasPara(andar, undefined)
  if (secretRooms.length === 0) return { mapa: andar.walls === dela.walls ? dela : { ...dela, walls: andar.walls }, cortada: (de, casa) => presa(casa, de), naSecreta: NUNCA, presa }
  const salas = secretRooms.filter((r) => isUsablePolygon(r.points))
  const tiradas = andar.walls.filter(daSalaSecreta)
  const naSecreta = (casa: RegionPoint): boolean => salas.some((r) => strictlyInside(r.points, casa))
  return {
    mapa: { ...dela, walls: paredesComASecretaFechada(andar, { salasDescobertas: undefined, paredesEsbarradas, portasVistas }) },
    naSecreta,
    presa,
    // O pino pode estar bem em cima da linha da parede: essa não corta, senão nenhuma casa servia.
    cortada: (de, casa) => naSecreta(casa) || presa(casa, de) || semAParedeSobEla(tiradas, de).some((w) => moveCrossesWall(de, casa, w)),
  }
}

/**
 * As casas de quem fica junto de uma ficha em `de`. `procura` recebe o que cada casa tem de passar: a cortada é pulada, e a ficha senta
 * na livre seguinte, porque empilhada com chão livre em volta ela contaria que há algo ali. Se o corte tira todas, a própria casa de
 * quem a leva; `null` = não cabe nem sem ele.
 */
export function casasJuntoDe({ cortada }: Pick<ChaoDaChegada, 'cortada'>, de: RegionPoint, procura: (serve?: (casa: RegionPoint) => boolean) => readonly (RegionPoint | null)[]): (RegionPoint | null)[] {
  const casas = procura((casa) => !cortada(de, casa))
  const semCorte = casas.includes(null) ? procura() : casas
  return casas.map((casa, i) => casa ?? ((semCorte[i] ?? null) === null ? null : { x: de.x, y: de.y }))
}
