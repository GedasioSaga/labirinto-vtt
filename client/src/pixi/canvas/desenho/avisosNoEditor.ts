/**
 * O AVISO DE QUE DÁ PARA USAR no editor (23/12/2026): o mestre vê o mesmo contorno e a mesma seta que os jogadores
 * (`pixi/avisoDeUso/`), do piso em edição. O que só aparece de perto fica apagado enquanto nenhuma ficha de jogador está
 * perto; a peça secreta ou escondida não avisa ninguém, então aqui também não mostra.
 */
import { ehFichaDeJogador } from '../../../components/vida/soltarJeito'
import { tokenRadiusOf } from '../../../lib/doorReach'
import { visiblePins, visibleProps } from '../../../lib/layers'
import { mapaDoPiso } from '../../../lib/pisos'
import { avisoDaPeca, temFichaPerto, type PecaComAviso } from '../../../regras/avisoDeUso'
import type { MapData } from '../../../types/map'
import { criarAvisosNoMapa, type AvisoNoMapa, type AvisosNoMapa, type ContextoDosAvisos } from '../../avisoDeUso/avisosNoMapa'
import { prefersReducedMotion } from '../apoioDoCanvas'

export interface AvisosNoEditor extends Omit<AvisosNoMapa, 'mostrar'> {
  /** A cada quadro: só refaz a lista quando o mapa ou o piso muda. */
  quadro(map: MapData, piso: number): void
}

function avisosDoMestre(map: MapData): AvisoNoMapa[] {
  const alvos: PecaComAviso[] = [
    ...visibleProps(map.props, map).map((peca) => ({ tipo: 'objeto', peca }) as const),
    ...visiblePins(map.pins, map).map((peca) => ({ tipo: 'pino', peca }) as const),
  ]
  const comAviso = alvos.flatMap((alvo) => {
    const aviso = avisoDaPeca(alvo, map.avisosDeUso)
    return aviso === null ? [] : [{ alvo, aviso }]
  })
  if (!comAviso.some(({ aviso }) => aviso.perto !== undefined)) return comAviso
  const fichas = map.tokens.filter(ehFichaDeJogador).map((t) => ({ x: t.x, y: t.y, raio: tokenRadiusOf(t, map.grid) }))
  return comAviso.map(({ alvo, aviso }) => ({ alvo, aviso, apagado: aviso.perto !== undefined && !temFichaPerto(alvo, aviso.perto, map.grid, fichas) }))
}

export function criarAvisosNoEditor(contexto: Omit<ContextoDosAvisos, 'reducedMotion'>): AvisosNoEditor {
  const camada = criarAvisosNoMapa({ ...contexto, reducedMotion: prefersReducedMotion })
  let lido: { map: MapData; piso: number } | null = null
  return {
    ...camada,
    quadro(map, piso) {
      if (lido?.map === map && lido.piso === piso) return
      lido = { map, piso }
      camada.mostrar(avisosDoMestre(mapaDoPiso(map, piso)), map.grid)
    },
  }
}
