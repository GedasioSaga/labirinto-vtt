/**
 * O AVISO DE QUE DÁ PARA USAR no editor (23/12/2026): o mestre vê o mesmo contorno e a mesma seta que os jogadores
 * (`pixi/avisoDeUso/`), do piso em edição. O que só aparece de perto fica apagado enquanto nenhuma ficha de jogador está
 * perto; a peça secreta ou escondida não avisa ninguém, então aqui também não mostra.
 *
 * Na mesma camada, só para o mestre, a MESA COM PARTIDA fica acesa (27/12/2026): ele vê no mapa onde estão jogando.
 */
import { ehFichaDeJogador } from '../../../components/vida/soltarJeito'
import { tokenRadiusOf } from '../../../lib/doorReach'
import { visiblePins, visibleProps } from '../../../lib/layers'
import { mapaDoPiso } from '../../../lib/pisos'
import { avisoDaPeca, temFichaPerto, type PecaComAviso } from '../../../regras/avisoDeUso'
import { useJogoDeMesaDoMestreStore } from '../../../stores/jogoDeMesaDoMestreStore'
import type { MapData } from '../../../types/map'
import type { AvisoNaTela } from '../../../types/mapa/avisoDeUso'
import { criarAvisosNoMapa, type AvisoNoMapa, type AvisosNoMapa, type ContextoDosAvisos } from '../../avisoDeUso/avisosNoMapa'
import { prefersReducedMotion } from '../apoioDoCanvas'

export interface AvisosNoEditor extends Omit<AvisosNoMapa, 'mostrar'> {
  /** A cada quadro: só refaz a lista quando o mapa, o piso ou as mesas com partida mudam. */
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

/** O verde do feltro, sem respirar: não se confunde com o "dá para usar", que pulsa. */
const LUZ_DA_PARTIDA: AvisoNaTela = { jeito: 'contorno', cor: '#8fd694' }

/** As mesas com partida em andamento; o que já avisava nelas dá lugar à luz da partida. */
function comMesasAcesas(avisos: AvisoNoMapa[], map: MapData, acesas: ReadonlySet<string>): AvisoNoMapa[] {
  const mesas = visibleProps(map.props, map).filter((peca) => acesas.has(peca.id))
  if (mesas.length === 0) return avisos
  return [...avisos.filter(({ alvo }) => !acesas.has(alvo.peca.id)), ...mesas.map((peca): AvisoNoMapa => ({ alvo: { tipo: 'objeto', peca }, aviso: LUZ_DA_PARTIDA, quieto: true }))]
}

/** Lê a tela dos jogos do mestre: a cada lance ela troca inteira, e as mesas quase nunca mudam. */
function criarLeituraDasMesas(): () => ReadonlySet<string> {
  let lidas: unknown = null
  let acesas: ReadonlySet<string> = new Set()
  return () => {
    const { partidas } = useJogoDeMesaDoMestreStore.getState().jogos
    if (partidas === lidas) return acesas
    lidas = partidas
    const agora = new Set(partidas.flatMap((p) => (p.acabou ? [] : [p.propId])))
    if (agora.size !== acesas.size || [...agora].some((id) => !acesas.has(id))) acesas = agora
    return acesas
  }
}

export function criarAvisosNoEditor(contexto: Omit<ContextoDosAvisos, 'reducedMotion'>): AvisosNoEditor {
  const camada = criarAvisosNoMapa({ ...contexto, reducedMotion: prefersReducedMotion })
  const mesasComPartida = criarLeituraDasMesas()
  let lido: { map: MapData; piso: number; acesas: ReadonlySet<string> } | null = null
  return {
    ...camada,
    quadro(map, piso) {
      const acesas = mesasComPartida()
      if (lido?.map === map && lido.piso === piso && lido.acesas === acesas) return
      lido = { map, piso, acesas }
      const doPiso = mapaDoPiso(map, piso)
      camada.mostrar(comMesasAcesas(avisosDoMestre(doPiso), doPiso, acesas), map.grid)
    },
  }
}
