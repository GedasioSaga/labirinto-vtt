import { useLayoutEffect, useRef, type JSX } from 'react'
import type { MesaDoBingo } from '../../../player/estadoDoBingo'
import { letraDo, NUMEROS } from '../../../regras/cassino/bingo/cartela'
import { andar, assentar, sossegou } from '../globo/fisica'
import { criarFolha, pintarBola, pintarOGlobo, porBola, type FolhaDeBolas } from '../globo/folhaDeBolas'
import { ALTURA, LARGURA } from '../tela/corpos'
import { acertarAsBolas, CALHA, criarGlobo, GLOBO, jeitoDaBola, lugarDoVoo, RITMO, type Globo } from './encenacao'

/**
 * O GLOBO DO BINGO NA TELA: um canvas do tamanho da peça com as bolas, a manivela e a bola a caminho. A que já chegou é texto
 * de verdade, por cima (`BolaDaVez`). Nada se cria a cada quadro; parado, não gasta nada.
 */

interface GloboDoBingoProps {
  mesa?: Pick<MesaDoBingo, 'rodada' | 'sairam' | 'bolaEm'>
  /** Quanto a bola da vez leva do globo até ficar grande. */
  vooMs: number
  girando: 'parado' | 'esperando' | 'cantando'
  /** Movimento reduzido: nada gira nem voa. */
  calmo: boolean
}

/** Mais que isto custa quadro e não se vê numa bola em movimento. */
const DPR_MAX = 1.5
/** Semente do desenho, e não do jogo: diz só como as bolas começam arrumadas. */
const ARRUMACAO = 0x62696e67
const NENHUMA: readonly number[] = []
const MANIVELA = { x: GLOBO.x + GLOBO.r + 19, y: GLOBO.y, alcance: 34 }

interface Cena {
  globo: Globo
  folha: FolhaDeBolas | null
  k: number
}

/** O braço da manivela, visto de lado: sobe e desce com o giro. */
function pintarAManivela(c: CanvasRenderingContext2D, k: number, angulo: number): void {
  const y = MANIVELA.y + Math.sin(angulo) * MANIVELA.alcance
  c.setTransform(k, 0, 0, k, 0, 0)
  c.lineCap = 'round'
  for (const [cor, largura] of [['#3f474b', 12], ['#a9b1b4', 7]] as const) {
    c.strokeStyle = cor
    c.lineWidth = largura
    c.beginPath()
    c.moveTo(MANIVELA.x, MANIVELA.y)
    c.lineTo(MANIVELA.x, y)
    c.stroke()
  }
  c.strokeStyle = '#4a2a18'
  c.lineWidth = 20
  c.beginPath()
  c.moveTo(MANIVELA.x, y)
  c.lineTo(MANIVELA.x + 20, y)
  c.stroke()
  c.strokeStyle = '#a0663c'
  c.lineWidth = 13
  c.stroke()
}

export function GloboDoBingo({ mesa, vooMs, girando, calmo }: GloboDoBingoProps): JSX.Element {
  const no = useRef<HTMLCanvasElement>(null)
  const cena = useRef<Cena | null>(null)
  const { rodada = null, sairam = NENHUMA, bolaEm = 0 } = mesa ?? {}

  useLayoutEffect(() => {
    const c = no.current?.getContext('2d') ?? null
    if (c === null) return undefined
    const agora = (cena.current ??= { globo: criarGlobo(ARRUMACAO), folha: null, k: 0 })
    const { globo } = agora
    acertarAsBolas(globo, rodada, sairam)
    if (calmo) assentar(globo)

    const larguraCerta = (): number => Math.round(c.canvas.clientWidth * Math.min(DPR_MAX, window.devicePixelRatio || 1))
    const medir = (): boolean => {
      const largura = larguraCerta()
      if (largura === 0) return false
      if (largura === c.canvas.width && agora.folha !== null) return true
      c.canvas.width = largura
      c.canvas.height = Math.round((largura * ALTURA) / LARGURA)
      agora.k = largura / LARGURA
      agora.folha = criarFolha(CALHA.raio * agora.k, NUMEROS, jeitoDaBola)
      return true
    }

    /** `s` = a bola a caminho, de 0 a 1. */
    const pintar = (s: number): void => {
      if (!medir() || agora.folha === null) return
      const { k, folha } = agora
      pintarOGlobo(c, folha, k, globo, GLOBO)
      pintarAManivela(c, k, globo.angulo)
      const saida = globo.saidas.at(-1)
      if (saida === undefined || s >= 1 || calmo) return
      const { x, y, raio, vira } = lugarDoVoo(saida, s)
      const numero = globo.numero[saida.bola]
      if (raio <= CALHA.raio) {
        porBola(c, folha, k, { x, y, raio, vira, numero })
        return
      }
      // Crescendo, ela se desenha no tamanho de agora: copiada da folha, chegaria borrada.
      const [cos, sin] = [Math.cos(vira) * k, Math.sin(vira) * k]
      c.setTransform(cos, sin, -sin, cos, x * k, y * k)
      pintarBola(c, 0, 0, raio, numero, jeitoDaBola(numero), letraDo(numero))
    }

    let quadro = 0
    let antes = 0
    const passo = (relogio: number): void => {
      const s = sairam.length === 0 ? 1 : (performance.now() - bolaEm) / vooMs
      globo.alvo = calmo ? RITMO.parado : RITMO[girando]
      if (!calmo && antes !== 0) andar(globo, relogio - antes)
      antes = relogio
      pintar(s)
      if (!calmo && (s < 1 || !sossegou(globo))) quadro = requestAnimationFrame(passo)
    }
    quadro = requestAnimationFrame(passo)
    const medida = new ResizeObserver(() => {
      if (agora.folha !== null && larguraCerta() === c.canvas.width) return
      cancelAnimationFrame(quadro)
      antes = 0
      quadro = requestAnimationFrame(passo)
    })
    medida.observe(c.canvas)
    return () => {
      medida.disconnect()
      cancelAnimationFrame(quadro)
    }
  }, [bolaEm, calmo, girando, rodada, sairam, vooMs])

  return <canvas className="bg-bolas" ref={no} aria-hidden="true" />
}
