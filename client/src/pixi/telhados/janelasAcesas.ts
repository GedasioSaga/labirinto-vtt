/**
 * AS JANELAS ACESAS à noite: a da água-furtada, a claraboia e o vidro dos dentes de serra. São duas coisas: o vidro amarelo,
 * filho do `topo` do telhado (ele fica embaixo da tinta da noite, como tudo no mapa), e uma luzinha no mapa de luz, que
 * devolve a cor a ele e aquece a telha em volta. Elas acendem pela HORA, nunca por ter gente: a janela não conta quem está
 * em casa.
 */
import { Graphics } from 'pixi.js'
import { frenteDaLucarna } from '../../texturas/formasDoTelhado/enfeites'
import type { EnfeitesNoTelhado, FaixaDeVidro, PecaNoTelhado, PontoDoEnfeite } from '../../regras/telhado/enfeites'
import type { Light, Periodo } from '../../types/map'

const COR_DO_VIDRO = 0xffd27a
const COR_DO_CLARAO = 0xffb45a
const COR_DA_LUZ = '#ffc978'
/** O alcance do claro na telha, em casas. */
const ALCANCE_EM_CASAS = 1.15
const FORCA_DA_LUZ = 0.75
const FORCA_DO_VIDRO = 0.92
const FORCA_DA_FAIXA = 0.55
/** A faixa de vidro da serra acende um ponto a cada tantas casas. */
const PASSO_DO_VIDRO_EM_CASAS = 1
/** O clarão passa isto do vidro, em px: nunca sai do telhado. */
const CLARAO_PX = 2.2

/** Quanto as janelas acendem em cada hora: de dia nada, à tarde meia força. Sem período é dia. */
export const nivelDasJanelas = (periodo: Periodo | undefined): number => (periodo === 'noite' ? 1 : periodo === 'tarde' ? 0.45 : 0)

/** Um retângulo no eixo da peça, `c` px para o lado de que a água desce. */
function cantos(e: PecaNoTelhado, c: number, meiaLargura: number, meioComprimento: number): PontoDoEnfeite[] {
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([l, d]) => {
    const [a, b] = [l * meiaLargura, c + d * meioComprimento]
    return { x: e.x - e.dy * a + e.dx * b, y: e.y + e.dx * a + e.dy * b }
  })
}

const centro = (pontos: readonly PontoDoEnfeite[]): PontoDoEnfeite => ({ x: pontos.reduce((s, p) => s + p.x, 0) / pontos.length, y: pontos.reduce((s, p) => s + p.y, 0) / pontos.length })

interface VidroAceso {
  readonly pontos: readonly PontoDoEnfeite[]
  readonly luzes: readonly PontoDoEnfeite[]
  /** A faixa comprida da serra acende mais fraca, e o caixilho da pintura continua à vista. */
  readonly forca: number
}

function vidrosAcesos({ pecas }: EnfeitesNoTelhado, serra: readonly FaixaDeVidro[], lucarnasApagadas: boolean, grade: number): VidroAceso[] {
  const saida: VidroAceso[] = []
  for (const e of pecas) {
    // As medidas da janela são as do desenho dela (`texturas/formasDoTelhado/enfeites.ts`); a do fundo acende só o beiral.
    const frente = frenteDaLucarna(e.dy)
    const pontos = e.tipo === 'lucarna' && !lucarnasApagadas ? cantos(e, e.comp / 2 - frente / 2 - 0.2, e.larg / 2 - 3.4, Math.max(0.7, frente / 2 - 1)) : e.tipo === 'claraboia' ? cantos(e, 0, e.larg / 2 - 2, e.comp / 2 - 2) : null
    if (pontos !== null) saida.push({ pontos, luzes: [centro(pontos)], forca: FORCA_DO_VIDRO })
  }
  for (const faixa of serra) {
    const [a, b, c, d] = faixa
    const quantas = Math.max(1, Math.round(Math.hypot(d.x - a.x, d.y - a.y) / (PASSO_DO_VIDRO_EM_CASAS * grade)))
    const luzes = Array.from({ length: quantas }, (_, i) => {
      const f = (i + 0.5) / quantas
      return { x: (a.x + b.x) / 2 + ((d.x + c.x - a.x - b.x) / 2) * f, y: (a.y + b.y) / 2 + ((d.y + c.y - a.y - b.y) / 2) * f }
    })
    saida.push({ pontos: faixa, luzes, forca: FORCA_DA_FAIXA })
  }
  return saida
}

export interface JanelasDeUm {
  readonly no: Graphics
  /** Na força cheia; a hora as enfraquece. */
  readonly luzes: readonly Light[]
}

/** O vidro aceso e as luzes deste telhado, na força cheia; `null` = nenhuma janela. */
export function janelasDoTelhado(id: string, enfeites: EnfeitesNoTelhado, serra: readonly FaixaDeVidro[], lucarnasApagadas: boolean, grade: number): JanelasDeUm | null {
  const vidros = vidrosAcesos(enfeites, serra, lucarnasApagadas, grade)
  if (vidros.length === 0) return null
  const no = new Graphics()
  no.label = 'janelasAcesas'
  no.eventMode = 'none'
  for (const { pontos, forca } of vidros) {
    const m = centro(pontos)
    // Um clarão um pouco maior que o vidro, e o vidro por cima.
    const maior = (d: number) => d + Math.sign(d) * CLARAO_PX
    no.poly(pontos.map((p) => ({ x: m.x + maior(p.x - m.x), y: m.y + maior(p.y - m.y) }))).fill({ color: COR_DO_CLARAO, alpha: 0.35 })
    no.poly(pontos.map(({ x, y }) => ({ x, y }))).fill({ color: COR_DO_VIDRO, alpha: forca })
  }
  const luzes = vidros.flatMap((v) => v.luzes.map((p) => ({ ...p, intensity: FORCA_DA_LUZ * v.forca }))).map((p, i): Light => ({ id: `janela:${id}:${i}`, ...p, radius: ALCANCE_EM_CASAS * grade, color: COR_DA_LUZ }))
  return { no, luzes }
}
