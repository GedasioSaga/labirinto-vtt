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
 * Quem chama: `net/vistaDoPredioNoHost.ts` (o fio dela) e `components/vista/ContornoDaAberturaNoMapa.tsx` (a miniatura
 * do mestre, que mostra o que qualquer jogador veria: sem zona revelada só a um nem sala descoberta).
 */
import type { MapData, Region, Wall } from '../../types/map'
import { porReferencia } from '../cacheDoRecorte'
import { contextoDeCamadas } from '../camadas/consulta'
import { comParedesDaImagem } from '../importarMapa/paredesDaImagem'
import { paredesComVaoDasPortas } from '../../regras/vaoDaPorta'
import { mapaDoPiso } from '../pisos'
import { type OQueAbriuParaEla, salasFechadasPara } from './escondidoDela'
import { comCamadaApagadaOcultaDoJogador } from './escondidoDosJogadores'
import { faseDasZonasOcultas } from './faseDasZonasOcultas'
import { mapaAteABorda } from './mapaAteABorda'
import { paredesComoElaConhece } from './paredesDaPortaSecreta'
import { mapaSemOQueMoraNaZona } from './zonaComoChao'

const NENHUMA: ReadonlySet<string> = new Set()

export interface QuemOlhaDeCima extends OQueAbriuParaEla {
  /** As fichas de jogador: seguem à vista dentro da zona oculta, como no recorte (0.6.39). */
  fichasDeJogador?: ReadonlySet<string>
}

/** As paredes já disfarçadas, pelas listas de paredes e de Salas do andar (imutáveis) e pelas secretas abertas a ela. */
const paredesGuardadas = new WeakMap<Wall[], WeakMap<Region[], Map<string, Wall[]>>>()

/** As paredes como ela as conhece: porta secreta e borda da sala secreta viram parede lisa; o que é de dentro some. */
function paredesDisfarcadas(map: MapData, salas: ReturnType<typeof salasFechadasPara>): Wall[] {
  const porSalas = porReferencia(paredesGuardadas, map.walls, () => new WeakMap<Region[], Map<string, Wall[]>>())
  const porAbertas = porReferencia(porSalas, map.regions, () => new Map<string, Wall[]>())
  const abertas = JSON.stringify([...salas.openSecretIds])
  const guardadas = porAbertas.get(abertas)
  if (guardadas !== undefined) return guardadas
  // A porta na divisa de duas salas abre também a parede da vizinha, menos a da sala secreta (como no recorte).
  const comVao = paredesComVaoDasPortas(map.walls, { portaAbre: (porta) => !salas.daSalaSecreta(porta), paredeCede: (w) => !salas.daSalaSecreta(w) })
  const conhecidas = paredesComoElaConhece(comVao, salas.secretRoomIds, salas.playerRegions).filter((w) => !salas.daSalaSecreta(w))
  porAbertas.set(abertas, conhecidas)
  return conhecidas
}

export function andarVistoDeCima(andar: MapData, quem: QuemOlhaDeCima = {}): Pick<MapData, 'regions' | 'walls' | 'tokens'> {
  const comAZona = comCamadaApagadaOcultaDoJogador(mapaDoPiso(comParedesDaImagem(mapaAteABorda(andar)), 0))
  const zonas = faseDasZonasOcultas({ map: comAZona, revealedToPlayer: quem.reveladoAEla ?? (() => false) })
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
