import type { EstadoDoGesto } from '../estadoDoGesto'
import { isFreeMoveModifier } from '../../../lib/alignmentGuides'
import { casasDaMuralha } from '../../../lib/batalha/zona'
import { tokenRadiusOf } from '../../../lib/doorReach'
import { selectionOfItem } from '../../../lib/selectionModel'
import { rotuloDoArrastoDaFicha } from '../../../lib/tokenDragDistance'
import { tokenSizeInSquares } from '../../../lib/tokenSize'
import { medirRota, rotuloDaRota } from '../../../regras/movimento/rota'
import { TERRENO_NEUTRO, terrenoDaCena } from '../../../regras/movimento/terreno'
import { comAtmosferaDaCampanha } from '../../../stores/atmosferaDaCampanha'
import { temCorpo } from '../../../regras/veiculo/corpo'
import { puxarACorda } from '../../../regras/veiculo/passoDoCorpo'
import { useAdventureStore } from '../../../stores/adventureStore'
import { useBatalhaStore } from '../../../stores/batalhaStore'
import { useMapStore } from '../../../stores/mapStore'
import type { MapData } from '../../../types/map'
import type { createMeasurementIndicatorRenderer } from '../../drawMeasurementIndicator'
import type { createMarqueeHintRenderer } from '../../drawSelectionMarquee'
import type { SnapTargetKind } from '../../grid'
import type { createTokensRenderer } from '../../tokensRenderer'
import type { Point } from '../../world'
import type { GuideKeys } from '../tiposDoGesto'
import { segurarNoArrasto } from './arrastoDaFicha'
import type { Container, Graphics } from 'pixi.js'

/**
 * O PASSO DO ARRASTO DA FICHA no editor (`PixiCanvas.tsx`, Fase 3 da
 * arrumação): cada passo da ficha arrastada (guia, encaixe, número de quadrados
 * andados ao lado dela), o passo refeito quando o Ctrl muda sem o mouse andar
 * (o atravessar liga ou desliga na hora) e o aperto com Ctrl que, passada a
 * folga, vira o arrasto da ficha. Saiu do `useEffect`
 * gigante sem mudar o comportamento: as funções são as de antes, criadas uma vez
 * por `criarPassoDaFicha`, e o estado do arrasto mora no `gesto` (`estadoDoGesto.ts`),
 * que o `ContextoDoPassoDaFicha` leva. Teste: `PixiCanvas.movimento.test.tsx`
 * e `PixiCanvas.teclado.test.tsx`.
 */

// Respiro (px de mundo) entre a borda do disco e o número de quadrados do
// arrasto. Medido na tela: com menos que isso o texto encosta no anel de
// seleção e deixa de ser legível; com muito mais ele desgruda da ficha e a
// pessoa precisa procurar o número em vez de ler de canto de olho.
const FOLGA_DO_ROTULO_DE_QUADRADOS = 12
/** Com alguma coisa em cima da ficha (a cabeça que sai da moldura, a condição, "▲ 2", o balão), o número pousa rente a ela. */
const FOLGA_EM_CIMA_DELAS = 4

/** O que o grupo usa do `useEffect` do canvas. Campo sem `readonly` = o grupo escreve nele. */
export interface ContextoDoPassoDaFicha {
  readonly angleIndicatorContainer: Container
  readonly applySnap: (point: Point, gridSize: number, target: SnapTargetKind, altKey: boolean, tokenCells?: number) => Point
  /** O estado vivo do gesto (`canvas/estadoDoGesto.ts`): o canvas e os módulos leem e trocam o mesmo objeto. */
  readonly gesto: EstadoDoGesto
  readonly areaMarqueeGraphics: Graphics
  readonly laserPointer: Point | null
  readonly marqueeHint: ReturnType<typeof createMarqueeHintRenderer>
  readonly pinosDaCena: (map: MapData) => ReadonlyMap<string, string>
  readonly pointWithGuides: (point: Point, gridTarget: SnapTargetKind, event: GuideKeys) => Point
  readonly startTokenGuides: (tokenId: string) => void
  readonly syncTextResolution: () => void
  readonly tokenDragDistanceRenderer: ReturnType<typeof createMeasurementIndicatorRenderer>
  readonly tokensRenderer: ReturnType<typeof createTokensRenderer>
  readonly updateCursor: () => void
}

/** A corda atrás do veículo com corpo, depois de um passo do arrasto. */
function esticarACorda(gesto: EstadoDoGesto, tokenId: string): void {
  const { map } = useMapStore.getState()
  const veiculo = map.tokens.find((t) => t.id === tokenId)
  const origem = gesto.tokenDragOrigin
  if (origem === null || veiculo === undefined || !temCorpo(veiculo)) return
  const ponta = gesto.tokenDragCorda?.origem === origem ? gesto.tokenDragCorda.ponta : origem
  gesto.tokenDragCorda = { origem, ponta: puxarACorda(ponta, veiculo, map.grid) }
}

/** O mestre soltou a ficha: o veículo com corpo acaba a curva, no mesmo Ctrl+Z do arrasto. Chame antes do `commitDragHistory`. */
export function acabarACurva({ draggingTokenId, tokenDragOrigin, tokenDragCorda }: EstadoDoGesto): void {
  if (draggingTokenId !== null && tokenDragCorda !== null && tokenDragCorda.origem === tokenDragOrigin) useMapStore.getState().virarNoFimDoArrasto(draggingTokenId, tokenDragCorda.ponta)
}

export function criarPassoDaFicha(ctx: ContextoDoPassoDaFicha) {
  /**
   * Um passo do arrasto da ficha até `worldPoint` (o ponteiro). Vem do
   * pointermove e também do teclado: apertar ou soltar o Ctrl com o
   * ponteiro parado refaz o passo na hora, com as teclas novas.
   *
   * ATRAVESSAR (pedido do mestre de 10/11/2026: "passar ele por parede ao
   * apertar Ctrl"): o Ctrl já era a tecla do movimento LIVRE de todo
   * arrasto — solta a guia de alinhamento (`isFreeMoveModifier`). Na ficha
   * ele também solta a parede, a porta e o barranco (`moveTokenLive`), e a
   * grade continua sendo do Alt. Vale com o Ctrl apertado no meio do
   * arrasto e também antes de pegar a ficha: em cima de ficha NÃO
   * selecionada o aperto abre o laço, e passada a folga o gesto vira o
   * arrasto dela (`pegarFichaDoApertoComCtrl`); no vazio e em cima de
   * outra peça o laço segue. Este canvas é só do mestre: o jogador anda
   * pela tela dele e o host confere o pedido.
   */
  const passoDoArrastoDaFicha = (tokenId: string, worldPoint: Point, teclas: GuideKeys): void => {
    const { map } = useMapStore.getState()
    // O tamanho da ficha arrastada decide ONDE ela assenta: a de lado
    // par gruda na linha da grade, a de lado ímpar no centro da célula.
    const arrastada = map.tokens.find((token) => token.id === tokenId)
    const cells = tokenSizeInSquares(arrastada)
    // Ficha alinha pelo CENTRO com o centro das outras fichas (pedido 3, fatia 2).
    const pegado = { x: worldPoint.x + ctx.gesto.tokenDragPegada.x, y: worldPoint.y + ctx.gesto.tokenDragPegada.y }
    const destino = ctx.pointWithGuides(ctx.applySnap(pegado, map.grid, 'token', teclas.altKey, cells), 'token', teclas)
    const atravessando = isFreeMoveModifier(teclas)
    // L7 (MUR): na batalha, a Muralha de pé da cena aberta segura a ficha como a parede (só na grade quadrada,
    // onde ela é desenhada: `zonasNoMapa` abaixo); o Ctrl passa por cima, como em toda parede.
    const muralha = map.gridShape === 'hex' ? undefined : casasDaMuralha(useBatalhaStore.getState().cenas[useAdventureStore.getState().activeSceneId ?? map.id]?.turnos.zonas)
    useMapStore.getState().moveTokenLive(tokenId, destino.x, destino.y, atravessando, muralha)
    esticarACorda(ctx.gesto, tokenId)
    // A ficha andou de fato (saiu da célula de origem): sai da mesa. Depois
    // do moveTokenLive, que já desenhou o wrapper — o clone do Alt+arrastar
    // inclusive — no lugar novo.
    if (!ctx.gesto.tokenDragLifted && ctx.gesto.tokenDragOrigin && (destino.x !== ctx.gesto.tokenDragOrigin.x || destino.y !== ctx.gesto.tokenDragOrigin.y)) {
      ctx.gesto.tokenDragLifted = true
      ctx.tokensRenderer.levantar(tokenId)
    }
    // Quantos quadrados a ficha já andou, enquanto o botão está apertado.
    // A conta é a da ferramenta Medir (`measureCells`, via
    // `medirRota`) e o desenho é o desenhista dela, com o modo de medição
    // da própria mesa — duas réguas divergentes seriam pior que nenhuma.
    // Com "Terreno custa mais" (22/12/2026, item 22), "6 casas · custo 9".
    // `tokenDragOrigin` é a posição de ANTES do gesto.
    // Com o Ctrl, o mesmo rótulo diz "atravessando" (`rotuloDoArrastoDaFicha`).
    if (ctx.gesto.tokenDragOrigin) {
      const rotulo = rotuloDoArrastoDaFicha(
        rotuloDaRota(medirRota(map, arrastada === undefined ? TERRENO_NEUTRO : terrenoDaCena(comAtmosferaDaCampanha(map), arrastada), [ctx.gesto.tokenDragOrigin, destino])),
        atravessando,
      )
      // Sem mexer em Graphics/Text quando nada mudou: entre dois centros
      // de célula cabem dezenas de pointermove idênticos, e este é o
      // gesto mais usado do app.
      const assinatura = rotulo === null ? null : `${rotulo}@${destino.x},${destino.y}`
      if (assinatura !== ctx.gesto.tokenDragLastShown) {
        if (rotulo === null) {
          ctx.tokenDragDistanceRenderer.hide()
        } else {
          // Logo acima do disco, nunca por dentro dele: o raio sai de
          // `tokenRadiusOf` (lib/doorReach.ts), a mesma conta que o
          // desenho e o hit-test usam, então ficha grande não engole o
          // número. O nome da peça é desenhado ABAIXO do disco. O que a
          // ficha tem em cima dela, o desenho da própria ficha diz
          // (`altoDe`, pixi/fichas/altoDaFicha.ts).
          const raio = arrastada ? tokenRadiusOf(arrastada, map.grid) : map.grid / 2
          const alto = ctx.tokensRenderer.altoDe?.(tokenId) ?? null
          const deCima = alto === null || alto >= -raio ? 0 : alto - FOLGA_EM_CIMA_DELAS
          const nasceu = ctx.tokenDragDistanceRenderer.show(ctx.angleIndicatorContainer, ctx.gesto.tokenDragOrigin, destino, rotulo, {
            x: destino.x,
            y: destino.y + Math.min(-raio - FOLGA_DO_ROTULO_DE_QUADRADOS, deCima),
          })
          // O rótulo é de mundo e nasce na resolução do renderer: ajusta
          // ao zoom uma vez (o zoom seguinte o mantém, ele fica guardado).
          if (nasceu) ctx.syncTextResolution()
        }
        ctx.gesto.tokenDragLastShown = assinatura
      }
    }
  }

  /**
   * O Ctrl (ou o Cmd) mudou no meio do arrasto da ficha, sem o ponteiro
   * andar: refaz o passo onde o ponteiro está, para o atravessar ligar ou
   * desligar na hora. Fora do arrasto, ou com a cópia do Alt ainda armada
   * (a ficha nem começou a andar), não faz nada.
   */
  const refazerPassoDaFichaPeloTeclado = (event: KeyboardEvent): void => {
    if (event.key !== 'Control' && event.key !== 'Meta') return
    if (ctx.gesto.mode !== 'dragging-token' || ctx.gesto.draggingTokenId === null || ctx.gesto.pendingAltClone !== null || ctx.laserPointer === null) return
    passoDoArrastoDaFicha(ctx.gesto.draggingTokenId, ctx.laserPointer, event)
  }

  /**
   * O aperto com Ctrl em cima da ficha passou da folga: o laço aberto sai
   * de cena e o gesto vira o arrasto da ficha, como o do clique comum —
   * ela fica selecionada sozinha, o snapshot de antes fecha o arrasto num
   * Ctrl+Z só. Sem cópia do Alt aqui: com o Ctrl o gesto é de passar, não
   * de duplicar. `false` se a ficha sumiu no meio (o laço segue).
   */
  const pegarFichaDoApertoComCtrl = (aperto: { tokenId: string; pegouEm: Point }): boolean => {
    const { map, setSelection } = useMapStore.getState()
    const token = map.tokens.find((t) => t.id === aperto.tokenId)
    if (token === undefined) return false
    ctx.gesto.areaMarqueeStart = null
    ctx.gesto.areaMarqueeClickItem = null
    ctx.areaMarqueeGraphics.clear()
    ctx.marqueeHint.hide()
    setSelection(selectionOfItem({ kind: 'token', id: token.id }))
    ctx.gesto.mode = 'dragging-token'
    ctx.gesto.tokenDragSnapshot = map
    ctx.gesto.tokenDragOrigin = { x: token.x, y: token.y }
    ctx.gesto.tokenDragParadas = []
    ctx.gesto.tokenDragPegada = ctx.pinosDaCena(map).has(token.id) ? { x: token.x - aperto.pegouEm.x, y: token.y - aperto.pegouEm.y } : { x: 0, y: 0 }
    ctx.gesto.tokenDragLastShown = null
    ctx.gesto.tokenDragLifted = false
    ctx.gesto.draggingTokenId = token.id
    segurarNoArrasto([{ kind: 'token', id: token.id }])
    ctx.startTokenGuides(token.id)
    ctx.updateCursor()
    return true
  }

  return { passoDoArrastoDaFicha, refazerPassoDaFichaPeloTeclado, pegarFichaDoApertoComCtrl }
}
