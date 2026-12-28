import { useEffect, useRef } from 'react'
import { agoraDosRitmos } from '../../lib/ritmoDaLuz'
import { movimentoReduzido } from '../../lib/movimento'
import { nivelDaMusicaAgora } from '../../lib/sons/nivelDaMusica'
import { corDoHex, quedaDaLuz } from '../../pixi/luz/partePura'
import { quadroDaAnimacao, type QuadroDaAnimacao } from '../../regras/luz/animacoes'
import { claroDoDesenho } from '../../regras/luz/desenhosDaLuz'
import type { RitmoDaLuz } from '../../types/mapa/luzes'

/** Pontos do lado da amostra; o CSS a mostra menor, e a luz não tem beira que serrilhe. */
const LADO = 56
/** O passo do claro no mapa. */
const PASSO_MS = 50
/** A pedra escura em que a luz bate. */
const PEDRA = [30, 28, 34] as const
const ACESA: QuadroDaAnimacao = { forca: 1, raio: 1, dx: 0, dy: 0, cor: null, desenho: 'nenhum', volta: 0, fundo: 1 }

function pintar(ctx: CanvasRenderingContext2D, folha: ImageData, quadro: QuadroDaAnimacao, corDaLuz: number): void {
  const cor = quadro.cor ?? corDaLuz
  const canais = [(cor >> 16) & 255, (cor >> 8) & 255, cor & 255]
  const meio = LADO / 2
  for (let y = 0; y < LADO; y += 1) {
    for (let x = 0; x < LADO; x += 1) {
      const px = (x + 0.5 - meio) / meio
      const py = (y + 0.5 - meio) / meio
      const porIgual = quadro.fundo * quedaDaLuz(Math.hypot(px - quadro.dx, py - quadro.dy) / quadro.raio)
      const desenho = quadro.desenho === 'nenhum' ? 0 : (1 - quadro.fundo) * claroDoDesenho(quadro.desenho, quadro.volta, Math.hypot(px, py), Math.atan2(py, px))
      const claro = quadro.forca * Math.min(1, porIgual + desenho)
      const i = (y * LADO + x) * 4
      for (let c = 0; c < 3; c += 1) folha.data[i + c] = PEDRA[c] + (canais[c] - PEDRA[c]) * claro
      folha.data[i + 3] = 255
    }
  }
  ctx.putImageData(folha, 0, 0)
}

export interface AmostraDaLuzProps {
  /** Ausente = luz parada. */
  ritmo: RitmoDaLuz | undefined
  /** `#rrggbb`: a da luz escolhida. */
  cor: string
}

/** A animação em miniatura, na mesma conta do mapa (`regras/luz/animacoes.ts`). Com menos movimento, fica no quadro parado. */
export function AmostraDaLuz({ ritmo, cor }: AmostraDaLuzProps) {
  const tela = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const ctx = tela.current?.getContext('2d')
    if (!ctx) return undefined
    const folha = ctx.createImageData(LADO, LADO)
    const corDaLuz = corDoHex(cor)
    if (ritmo === undefined) {
      pintar(ctx, folha, ACESA, corDaLuz)
      return undefined
    }
    if (movimentoReduzido()) {
      pintar(ctx, folha, quadroDaAnimacao(ritmo, 0, 'amostra', corDaLuz, true), corDaLuz)
      return undefined
    }
    let pedido = 0
    let pintado = -1
    const andar = (): void => {
      pedido = requestAnimationFrame(andar)
      const passo = Math.floor(agoraDosRitmos() / PASSO_MS)
      if (passo === pintado) return
      pintado = passo
      pintar(ctx, folha, quadroDaAnimacao(ritmo, passo * PASSO_MS, 'amostra', corDaLuz, false, ritmo.tipo === 'musica' ? nivelDaMusicaAgora() : null), corDaLuz)
    }
    andar()
    return () => cancelAnimationFrame(pedido)
  }, [ritmo, cor])
  return <canvas ref={tela} className="lb-animacao__amostra" width={LADO} height={LADO} aria-hidden="true" />
}
