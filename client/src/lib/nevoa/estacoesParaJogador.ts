/**
 * AS ESTAÇÕES PARA A JOGADORA (28/12/2026): os pedaços da plataforma que ela conhece e as placas que ela viu, numa lista só, por lugar.
 * Não diz de que estação é cada pedaço, nem quantas há na linha: o nome só vem com a placa à vista. Pura.
 *
 * O lugar da estação é medido na linha INTEIRA (`cena` é o mapa sem corte nenhum): na linha já cortada pela zona oculta ela cairia noutro
 * ponto do mapa.
 */
import type { MapData, RegionPoint } from '../../types/map'
import type { Estacao, EstacoesVistas, FatiaDaPlataforma, PlacaDaEstacao } from '../../types/mapa/estacoes'
import { juntarEstacoes, pecasDaEstacao, type PecasDaEstacao } from '../../regras/ferrovia/plataforma'

type Lugar = (p: RegionPoint) => boolean
type CenaComEstacoes = Pick<MapData, 'estacoes' | 'trilhos' | 'grid'>

/** A maior parte da plataforma está neste lugar; sem plataforma, vale a placa. */
function moraEm({ pedacos, placa }: PecasDaEstacao, lugar: Lugar): boolean {
  const pontos = pedacos.length === 0 ? [placa] : pedacos.map((p) => p.meio)
  return pontos.filter(lugar).length * 2 > pontos.length
}

/** O mesmo, para a sala secreta que o mestre apaga (`regras/salaSecretaApagada.ts`): a que morava lá vira secreta. */
export function estacaoMoraEm(estacao: Estacao, { trilhos, grid }: CenaComEstacoes, piso: number, lugar: Lugar): boolean {
  const pecas = pecasDaEstacao(estacao, trilhos, grid)
  return pecas !== null && pecas.piso === piso && moraEm(pecas, lugar)
}

export interface OlharDaEstacao {
  piso: number
  /** Ela conhece este ponto. */
  conhece: Lugar
  /** Zona oculta ou sala secreta: a estação que mora lá não sai inteira. */
  mora: Lugar
  /** Um ponto escondido dela, mesmo que a estação não more lá. */
  escondido: Lugar
}

/** `undefined` = ela não conhece nada de estação nenhuma. */
export function estacoesParaJogador({ estacoes = [], trilhos, grid }: CenaComEstacoes, { piso, conhece, mora, escondido }: OlharDaEstacao): EstacoesVistas | undefined {
  const fatias: FatiaDaPlataforma[] = []
  const placas: PlacaDaEstacao[] = []
  const ve: Lugar = (p) => !escondido(p) && conhece(p)
  for (const estacao of estacoes) {
    const pecas = estacao.secret === true ? null : pecasDaEstacao(estacao, trilhos, grid)
    if (pecas === null || pecas.piso !== piso || pecas.escondida || moraEm(pecas, mora)) continue
    for (const { forma, meio, escondido: semLinha } of pecas.pedacos) if (!semLinha && ve(meio)) fatias.push(forma)
    if (ve(pecas.placa)) placas.push(pecas.placa)
  }
  return fatias.length + placas.length === 0 ? undefined : juntarEstacoes(fatias, placas)
}
