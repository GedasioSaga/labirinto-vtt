/** A VISTA POR CIMA DO MAPA: o véu escuro e as casas na cor dela. Um traço por tom, guardado: andar com a câmera não refaz conta nenhuma. */
import { contaPorCasa, pintarAVista, type TomDaVista, type VistaDaCidade } from '../../../regras/construtor/vistas'
import type { ContaDaGente } from '../../../regras/construtor/genteDoMapa'
import { cantosDaCasa } from '../../../regras/construtor/lugares'
import type { Olhar } from '../../../regras/construtor/olhar'
import { deOndeVem } from '../../../stores/construtor/genteDaTela'
import type { Caixa } from '../../../regras/cidade/contas'

const VEU = 'rgba(20, 15, 10, 0.5)'
const BEIRA = 'rgba(20, 14, 8, 0.75)'
/** Em quadrados da cidade. */
const GROSSURA_DA_BEIRA = 0.22

interface Pronta {
  readonly olhar: Olhar
  readonly conta: ContaDaGente
  readonly vista: VistaDaCidade
  readonly tons: readonly TomDaVista[]
  readonly tracos: readonly { readonly cor: string; readonly traco: Path2D }[]
}
let pronta: Pronta | null = null

function prepara(olhar: Olhar, conta: ContaDaGente, vista: VistaDaCidade): Pronta {
  if (pronta?.olhar === olhar && pronta.conta === conta && pronta.vista === vista) return pronta
  const tons = pintarAVista(vista, olhar, conta, deOndeVem())
  const tracos = tons.map(({ cor, casas }) => {
    const traco = new Path2D()
    for (const casa of casas) {
      cantosDaCasa(casa).forEach(([x, y], k) => (k === 0 ? traco.moveTo(x, y) : traco.lineTo(x, y)))
      traco.closePath()
    }
    return { cor, traco }
  })
  pronta = { olhar, conta, vista, tons, tracos }
  return pronta
}
/** Os tons que estão no mapa agora: é deles que a legenda fala. */
export const tonsDaVista = (olhar: Olhar, conta: ContaDaGente, vista: VistaDaCidade): readonly TomDaVista[] => prepara(olhar, conta, vista).tons

/** Enquanto o worker conta de novo (`conta` nula), fica a última: a cor não pisca a cada gesto. */
export function desenharVista(ctx: CanvasRenderingContext2D, [x0, y0, x1, y1]: Caixa, olhar: Olhar, conta: ContaDaGente | null, vista: VistaDaCidade): void {
  const desenho = conta === null ? (pronta?.vista === vista ? pronta : null) : prepara(olhar, conta, vista)
  ctx.fillStyle = VEU
  ctx.fillRect(x0, y0, x1 - x0, y1 - y0)
  if (desenho === null) return
  ctx.strokeStyle = BEIRA
  ctx.lineWidth = GROSSURA_DA_BEIRA
  for (const { cor, traco } of desenho.tracos) {
    ctx.fillStyle = cor
    ctx.fill(traco)
    ctx.stroke(traco)
  }
}

/** Casa menor que isto na tela não mostra o número: viraria borrão. Em pixels. */
const CABE_O_NUMERO = 22
/** Com a gaveta Gente aberta, quantos moram em cada casa à vista. */
export function desenharQuantos(ctx: CanvasRenderingContext2D, [x0, y0, x1, y1]: Caixa, px: number, olhar: Olhar, conta: ContaDaGente | null): void {
  if (conta === null) return
  const porCasa = contaPorCasa(conta)
  ctx.save()
  ctx.font = `700 ${12 * px}px 'Segoe UI Variable Text', 'Segoe UI', system-ui, sans-serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  for (const { id, x, y, w, d } of olhar.dados.tabelas.casas) {
    if (x < x0 || x > x1 || y < y0 || y > y1 || Math.min(w, d) / px < CABE_O_NUMERO) continue
    const quantos = porCasa.get(id)?.[1] ?? 0
    ctx.fillStyle = 'rgba(23, 19, 14, 0.86)'
    ctx.beginPath()
    ctx.arc(x, y, 9.5 * px, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = quantos === 0 ? '#9a8f7c' : '#fff3da'
    ctx.fillText(String(quantos), x, y + 0.5 * px)
  }
  ctx.restore()
}
