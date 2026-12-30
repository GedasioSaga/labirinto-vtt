/**
 * ÁGUA QUE BARRA E POÇO DA PLATAFORMA NO PASSO EM BATALHA (22/12/2026): o par, casa a casa, do que o passo fora da
 * batalha confere no trecho inteiro (`validateTokenMove`). Pura. Serve ao host, com o mapa do mestre, e à prévia da
 * jogadora, com o recorte dela (as águas cortadas e `plataformasVistas`).
 */
import type { TrechoBarrado } from '../../lib/batalha/movimentoEmBatalha'
import { trechoPertoDaAgua } from '../../lib/agua/porCasa'
import { provaDaAguaDoRecorte, provaDaAguaQueBarra } from '../../lib/agua/regra'
import { pisoDe } from '../../lib/pisos'
import type { Agua, MapData, Prop, RegionPoint } from '../../types/map'
import type { PlataformaVista } from '../../types/mapa/plataformas'
import { vaoQueBarra, vaoVistoQueBarra } from '../plataforma'
import { sobrePonteDoRelevo } from '../relevo/altura'
import type { MapaComAlturas } from '../relevo/dePe'
import { atravessaAAgua, atravessaOBuraco, type FichaQueAnda } from './jeito'

export interface AguaEVao {
  agua?: TrechoBarrado
  vao?: TrechoBarrado
}

type MapaComAguaEVao = Pick<MapData, 'aguas' | 'grid' | 'props' | 'plataformas' | 'plataformasVistas'> & Partial<Pick<MapData, 'floor'>> & MapaComAlturas

/** O que o recorte nunca entrega a este jogador (não barra: a recusa contaria que existe) e o que ele está vendo agora. */
export interface OQueOJogadorSabe {
  aguaEscondida: (agua: Agua, p: RegionPoint) => boolean
  ponteEscondida: (prop: Prop) => boolean
  /** Ausente = toda água do mapa está à vista. */
  aguaAVista?: (agua: Agua, p?: RegionPoint) => boolean
  /** Os poços da última tela dele. Ausente = os do próprio mapa. */
  vaosDoJogador?: readonly PlataformaVista[]
}

/** As duas contas: tudo o que barra (`noHost`) e só o que ele vê (`paraOJogador`). Nada que barre = objetos vazios. */
export function aguaEVaoDoPasso(map: MapaComAguaEVao, ficha: FichaQueAnda, sabe: OQueOJogadorSabe): { noHost: AguaEVao; paraOJogador: AguaEVao } {
  const piso = pisoDe(ficha)
  const { aguaAVista } = sabe
  const noHost: AguaEVao = {}
  const paraOJogador: AguaEVao = {}

  // No piso da ponte do relevo a água de baixo não alcança ninguém.
  const pisoDaPonte = sobrePonteDoRelevo(map, ficha)
  const naPonte = (p: RegionPoint): boolean => pisoDaPonte?.(p) === true
  const naoBarra = (agua: Agua, p: RegionPoint): boolean => naPonte(p) || sabe.aguaEscondida(agua, p)
  const toda = provaDaAguaQueBarra(map, piso, naoBarra, sabe.ponteEscondida) ?? provaDaAguaDoRecorte(map, piso, (agua) => atravessaAAgua(ficha, agua), (_agua, p) => naPonte(p))
  if (toda !== null) {
    const perto = trechoPertoDaAgua(map.aguas ?? [], map.grid)
    noHost.agua = (de, ate) => perto(de, ate) && toda(de, ate) !== null
    const vista = aguaAVista === undefined ? toda : provaDaAguaQueBarra({ ...map, aguas: map.aguas?.filter((agua) => aguaAVista(agua)) }, piso, (agua, p) => !aguaAVista(agua, p) || naoBarra(agua, p), sabe.ponteEscondida)
    if (vista !== null) paraOJogador.agua = vista === toda ? noHost.agua : (de, ate) => perto(de, ate) && vista(de, ate) !== null
  }

  if (atravessaOBuraco(ficha)) return { noHost, paraOJogador }
  const plataformas = map.plataformas ?? []
  const vistos = sabe.vaosDoJogador ?? map.plataformasVistas
  const doMapa: TrechoBarrado = (de, ate) => vaoQueBarra(plataformas, piso, de, ate, map.grid) !== null
  const daTela: TrechoBarrado = (de, ate) => vaoVistoQueBarra(vistos, de, ate, map.grid) !== null
  if (plataformas.length > 0) {
    noHost.vao = doMapa
    if (vistos === undefined) paraOJogador.vao = doMapa
    else if (vistos.length > 0) paraOJogador.vao = daTela
  } else if (vistos !== undefined && vistos.length > 0) {
    noHost.vao = daTela
    paraOJogador.vao = daTela
  }
  return { noHost, paraOJogador }
}

/** As duas contas numa só, ou `undefined` quando nenhuma existe (o passo nem pergunta). */
export function juntarAguaEVao({ agua, vao }: AguaEVao): TrechoBarrado | undefined {
  if (agua === undefined) return vao
  return vao === undefined ? agua : (de, ate) => agua(de, ate) || vao(de, ate)
}
