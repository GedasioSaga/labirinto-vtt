// O PALCO: uma tela, um relógio. Monta a animação, toca, pula, e avisa a cada quadro quem escreve o texto junto.
import type { IdDoLugar, OpcoesDaCena } from '../dados'
import { estiloDe } from '../estilos/indice'
import { criarLugar, type FotoDoLugar, type LugarNaTela } from '../motor/criar'
import { motorDe } from '../motor/motor'
import { prepararSom } from '../som/tocar'

/** Pontos de verdade por ponto da tela: acima disto o olho não nota e a placa sofre. */
const NITIDEZ_MAX = 1.5
const LARGURA_MAXIMA = 1920
/** Quanto a animação espera pelo som dela antes de começar. */
const ESPERA_DO_SOM_MS = 400

export type FaseDoPalco = 'vazio' | 'montando' | 'tocando' | 'repouso' | 'falhou'
export interface PedidoAoPalco {
  lugar: IdDoLugar
  imagem: FotoDoLugar | null
  opcoes: OpcoesDaCena
  /** `false` = só o fim, parado. */
  tocar?: boolean
}
export interface Palco {
  readonly fase: FaseDoPalco
  readonly t: number
  readonly duracaoS: number
  /** Monta a cena e começa. A imagem anterior fica até a nova estar pronta. */
  mostrar(pedido: PedidoAoPalco): Promise<void>
  /** Direto para o fim, em qualquer instante, até no meio da montagem. */
  pular(): void
  /** O palco mudou de tamanho: refaz a cena no mesmo instante. */
  ajustar(): Promise<void>
  volume(v: number): void
  /** Solta a cena e a placa: não sobra textura nem desenho na memória. */
  fechar(): void
}

export function criarPalco(canvas: HTMLCanvasElement, { aoQuadro, aoMudar }: { aoQuadro?: (t: number) => void; aoMudar?: (fase: FaseDoPalco) => void }): Palco {
  motorDe(canvas)?.segura()
  let fase: FaseDoPalco = 'vazio'
  let t = 0
  let duracaoS = 1
  let lugar: LugarNaTela | null = null
  let vez = 0
  let quadro = 0
  let inicio = 0
  let pulou = false
  let fechado = false

  const mudar = (nova: FaseDoPalco): void => {
    fase = nova
    aoMudar?.(nova)
  }
  function tamanho(): [number, number] {
    const w = Math.min(LARGURA_MAXIMA, Math.round(canvas.clientWidth * Math.min(NITIDEZ_MAX, window.devicePixelRatio || 1)))
    return [Math.max(2, w), Math.max(2, Math.round((w * canvas.clientHeight) / Math.max(1, canvas.clientWidth)))]
  }
  function pintar(): void {
    lugar?.atualizar(t)
    aoQuadro?.(t)
  }
  function andar(agora: number): void {
    // O relógio nasce no primeiro quadro: o tempo de montar a cena não come o começo dela.
    if (inicio === 0) inicio = agora - t * 1000
    t = Math.min(duracaoS, (agora - inicio) / 1000)
    pintar()
    if (t >= duracaoS) mudar('repouso')
    else quadro = requestAnimationFrame(andar)
  }
  function irAoFim(): void {
    cancelAnimationFrame(quadro)
    t = duracaoS
    pintar()
    mudar('repouso')
  }

  return {
    get fase() { return fase },
    get t() { return t },
    get duracaoS() { return duracaoS },
    async mostrar({ lugar: id, imagem, opcoes, tocar = true }) {
      const minha = ++vez
      const vale = (): boolean => minha === vez && !fechado
      cancelAnimationFrame(quadro)
      lugar?.descartar()
      pulou = !tocar
      const [w, h] = tamanho()
      canvas.width = w
      canvas.height = h
      const estilo = estiloDe(id)
      const novo = criarLugar(estilo, canvas, imagem, opcoes)
      lugar = novo
      duracaoS = novo.duracaoS
      mudar('montando')
      const som = tocar ? prepararSom(estilo, { ...opcoes, duracaoS }) : null
      try {
        // Se o palco mudar de tamanho no meio da montagem, a cena recomeça: espera a última.
        let pronta: Promise<void>
        do {
          pronta = novo.pronto
          await pronta
        } while (vale() && pronta !== novo.pronto)
      } catch {
        // A placa recusou um desenho: quem mostra segue para o cartão, sem prender ninguém numa tela preta.
        if (vale()) mudar('falhou')
        return
      }
      if (som !== null && vale() && !pulou) await Promise.race([som, new Promise((segue) => setTimeout(segue, ESPERA_DO_SOM_MS))])
      if (!vale()) return
      if (pulou) return irAoFim()
      t = 0
      inicio = 0
      mudar('tocando')
      quadro = requestAnimationFrame(andar)
    },
    pular() {
      if (fase === 'montando') pulou = true
      else if (fase === 'tocando') irAoFim()
    },
    async ajustar() {
      const [w, h] = tamanho()
      if (lugar === null || (canvas.width === w && canvas.height === h)) return
      if (fase === 'montando') {
        void lugar.ajustarTela(w, h).catch(() => undefined)
        return
      }
      const minha = ++vez
      cancelAnimationFrame(quadro)
      try {
        await lugar.ajustarTela(w, h)
      } catch {
        if (minha === vez) mudar('falhou')
        return
      }
      if (minha !== vez || fechado) return
      if (fase === 'tocando') {
        inicio = 0
        quadro = requestAnimationFrame(andar)
      } else pintar()
    },
    volume(v) { lugar?.volume(v) },
    fechar() {
      if (fechado) return
      fechado = true
      vez++
      cancelAnimationFrame(quadro)
      lugar?.descartar()
      lugar = null
      motorDe(canvas)?.solta()
      mudar('vazio')
    },
  }
}
