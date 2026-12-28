/**
 * O CORPO NA TELA na câmera do jogador: o tremor do veneno e o balanço do bêbado mexem no `world` do Pixi, nunca no
 * canvas por CSS (conselho, PLANO.md §2). Os toques acham o mapa por `world.toLocal`, então o clique continua no
 * lugar com a vista balançando. Daqui sai só o deslocamento de agora (`deslocamentoDaCena`); quem põe o mundo é a
 * câmera (`posicionarMundo`, `vista/cameraDaCena.ts`), no `applyCamera` e no relógio daqui: nenhum caminho da câmera
 * (pinça, enquadrar, seguir) apaga o balanço no meio do quadro.
 *
 * O BALANÇO DA VIAGEM (27/12/2026, `regras/movimentoDoFundo.ts`) soma-se aqui: dentro do veículo que anda, a vista balança
 * de 1 a 3 pontos, com o mesmo arranque e a mesma freada do fundo.
 *
 * Esta é a camada que o impacto na tela (ideia 17, bloco C3) vai reaproveitar: um deslocamento por cena, somado aqui.
 */
import type { Application } from 'pixi.js'
import { SEM_EFEITOS_DO_CORPO, type EfeitosDoCorpo } from '../../regras/corpoNaTela'
import type { FamiliaDoFundo } from '../../regras/fundoDaCena'
import { andarRitmo, balancoDaViagem, FORCA_DO_RITMO, mudarRitmo, novoRitmo, type Ritmo } from '../../regras/movimentoDoFundo'
import type { ViagemDaCena } from '../../regras/veiculo/viagem'
import type { Scene } from '../vista/cena'
import { prefersReducedMotion } from '../vista/constantes'
import { aproximar, CAMERA_PARADA, deslocamentoDoCorpo, type DeslocamentoDaCamera } from './movimentoDoCorpo'

type CenaDaCamera = Pick<Scene, 'world' | 'camera' | 'app'>

/** A viagem que balança a tela: em que chão o veículo anda (o mar balança longo; o trilho, curto), o ritmo e a força. */
export interface ViagemQueBalanca extends Pick<ViagemDaCena, 'ritmo' | 'balanco'> {
  readonly familia: FamiliaDoFundo
}

interface CorpoDaCena {
  verde: number
  balanco: number
  /** O arranque e a freada do veículo, os mesmos do fundo. */
  ritmo: Ritmo
  /** A força da barra "Balanço" que a tela já alcançou: ligada, desligada ou mudada, chega aos poucos. */
  barra: number
  familia: FamiliaDoFundo
  ultimo: number
  deslocamento: DeslocamentoDaCamera
}

/** Entrada e saída do efeito: ~0,6 s até quase inteiro. */
const TAU_DA_ENTRADA_MS = 200
/** Quadro perdido (aba escondida) não vira salto: o passo do tempo vai a no máximo 0,1 s. */
const PASSO_MAX_MS = 100

const corpos = new WeakMap<CenaDaCamera, CorpoDaCena>()

/** O deslocamento de agora desta cena (parada sem o corpo na tela ligado). */
export function deslocamentoDaCena(scene: CenaDaCamera): DeslocamentoDaCamera {
  return corpos.get(scene)?.deslocamento ?? CAMERA_PARADA
}

/**
 * Liga o relógio do corpo na câmera desta cena. `ler` devolve os efeitos de agora (a prop `corpoNaTela` da tela), e
 * `lerViagem`, a viagem que balança a tela (`null` = nenhuma); `reposicionar` põe o mundo de novo quando o deslocamento muda
 * (`posicionarMundo`, da câmera). Sem efeito, cada quadro só compara números e sai. O relógio se solta sozinho quando o mundo
 * é destruído.
 */
export function ligarCorpoNaCamera(app: Application, scene: Scene, ler: () => EfeitosDoCorpo | undefined, lerViagem: () => ViagemQueBalanca | null, reposicionar: () => void): void {
  const corpo: CorpoDaCena = { verde: 0, balanco: 0, ritmo: novoRitmo(0), barra: 0, familia: 'terra', ultimo: performance.now(), deslocamento: CAMERA_PARADA }
  corpos.set(scene, corpo)
  const tick = () => {
    if (scene.world.destroyed) {
      app.ticker.remove(tick)
      return
    }
    const agora = performance.now()
    const passo = Math.min(agora - corpo.ultimo, PASSO_MAX_MS)
    corpo.ultimo = agora
    const reduzido = prefersReducedMotion()
    const alvo = reduzido ? SEM_EFEITOS_DO_CORPO : (ler() ?? SEM_EFEITOS_DO_CORPO)
    corpo.verde = aproximar(corpo.verde, alvo.verde, passo, TAU_DA_ENTRADA_MS)
    corpo.balanco = aproximar(corpo.balanco, alvo.balanco, passo, TAU_DA_ENTRADA_MS)
    const doCorpo = deslocamentoDoCorpo(corpo, agora, reduzido)
    const viagem = reduzido ? null : lerViagem()
    if (viagem !== null) {
      corpo.familia = viagem.familia
      corpo.barra = aproximar(corpo.barra, viagem.balanco, passo, TAU_DA_ENTRADA_MS)
    }
    if (reduzido) corpo.ritmo = novoRitmo(0)
    mudarRitmo(corpo.ritmo, viagem === null ? 0 : FORCA_DO_RITMO[viagem.ritmo])
    const { x, y } = balancoDaViagem(corpo.familia, agora / 1000, andarRitmo(corpo.ritmo, passo / 1000), corpo.barra)
    const deslocamento: DeslocamentoDaCamera = x === 0 && y === 0 ? doCorpo : { dx: doCorpo.dx + x, dy: doCorpo.dy + y, rot: doCorpo.rot, semEncaixe: true }
    const antes = corpo.deslocamento
    if (deslocamento.dx === antes.dx && deslocamento.dy === antes.dy && deslocamento.rot === antes.rot && deslocamento.semEncaixe === antes.semEncaixe) return
    corpo.deslocamento = deslocamento
    reposicionar()
    // Para a prova (o gráfico a cada 0,1 s) e para a jornada: o deslocamento de agora, como o `dataset.camera`.
    app.canvas.dataset.corpo = `${deslocamento.dx.toFixed(2)} ${deslocamento.dy.toFixed(2)} ${deslocamento.rot.toFixed(4)}`
  }
  app.ticker.add(tick)
}
