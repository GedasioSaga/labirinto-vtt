/**
 * RASTROS NO DESENHO (mecânica 1): as marcas no chão, um desenho só para o mestre e a jogadora. Cada marca é um par
 * de pegadas na direção do passo; o sangue é vermelho com uma gota, a molhada leva a cor do líquido da poça e o
 * arrasto é um risco duplo. A opacidade sai de `alfaDaMarca` (inteira no começo, some em linha reta até o fim da
 * duração). Um `Graphics` só, redesenhado a cada `REDESENHO_DOS_RASTROS_MS` enquanto houver marca: nada por quadro.
 *
 * Quem chama: `pixi/canvas/desenho/rastrosNoMapa.ts` (mestre, faixa `rastrosDoMapa`) e `player/vista/rastrosNaCena.ts`
 * (jogadora, faixa `rastrosDoMapa`, sob a névoa).
 */
import { Graphics, type Container } from 'pixi.js'
import { alfaDaMarca } from '../regras/rastros'
import { LIQUIDOS_DA_POCA } from '../regras/pocas'
import type { MarcaParaDesenho } from '../regras/rastrosNoFio'

/** O desbotar anda de segundo em segundo: com 20 min de duração, cada degrau é invisível. */
export const REDESENHO_DOS_RASTROS_MS = 1000

const COR_DA_PEGADA = 0x3a2c22
const COR_DO_SANGUE = 0x7a1e20
const COR_DO_ARRASTO = 0x46372b
/** A marca nova não é tinta: deixa ver o chão. */
const OPACIDADE_DA_MARCA = 0.62
const PONTOS_DO_PE = 8

// As medidas do pé em fração da casa.
const PE_MEIA_LARGURA = 0.065
const PE_MEIO_COMPRIMENTO = 0.11
const PE_AFASTADO = 0.085
const PE_ADIANTE = 0.07
const GOTA = 0.04
const ARRASTO_MEIO = 0.42
const ARRASTO_AFASTADO = 0.1
const ARRASTO_LARGURA = 0.045

export interface ContextoDosRastrosDoMapa {
  pai: Container
  /** O relógio da página (o teste passa o dele). */
  agora?: () => number
  /** A contagem desenhada, para o `data-rastros` do canvas. */
  aoDesenhar?: (quantas: number) => void
}

export interface RastrosDesenhados {
  mostrar(marcas: readonly MarcaParaDesenho[], duracaoMin: number, grid: number): void
  destruir(): void
}

function corDaMarca(marca: MarcaParaDesenho): number {
  if (marca.tipo === 'sangue') return COR_DO_SANGUE
  if (marca.tipo === 'arrasto') return COR_DO_ARRASTO
  if (marca.tipo === 'molhada' && marca.liquido !== undefined) return Number.parseInt(LIQUIDOS_DA_POCA[marca.liquido].cor.slice(1), 16)
  return COR_DA_PEGADA
}

/** O pé: uma elipse girada na direção do passo, como polígono (a elipse do Pixi não gira). */
function pe(g: Graphics, cx: number, cy: number, ang: number, casa: number, cor: number, alpha: number): void {
  const cos = Math.cos(ang)
  const sin = Math.sin(ang)
  const a = PE_MEIO_COMPRIMENTO * casa
  const b = PE_MEIA_LARGURA * casa
  const pontos: number[] = []
  for (let i = 0; i < PONTOS_DO_PE; i++) {
    const t = (i / PONTOS_DO_PE) * Math.PI * 2
    const ex = Math.cos(t) * a
    const ey = Math.sin(t) * b
    pontos.push(cx + ex * cos - ey * sin, cy + ex * sin + ey * cos)
  }
  g.poly(pontos).fill({ color: cor, alpha })
}

function desenharMarca(g: Graphics, marca: MarcaParaDesenho, casa: number, alpha: number): void {
  const cor = corDaMarca(marca)
  const fx = Math.cos(marca.ang)
  const fy = Math.sin(marca.ang)
  // A perpendicular ao passo: um pé de cada lado.
  const px = -fy
  const py = fx
  if (marca.tipo === 'arrasto') {
    for (const lado of [-1, 1]) {
      const ox = px * ARRASTO_AFASTADO * casa * lado
      const oy = py * ARRASTO_AFASTADO * casa * lado
      g.moveTo(marca.x - fx * ARRASTO_MEIO * casa + ox, marca.y - fy * ARRASTO_MEIO * casa + oy)
        .lineTo(marca.x + fx * ARRASTO_MEIO * casa + ox, marca.y + fy * ARRASTO_MEIO * casa + oy)
        .stroke({ width: ARRASTO_LARGURA * casa, color: cor, alpha, cap: 'round' })
    }
    return
  }
  const afastado = PE_AFASTADO * casa
  const adiante = PE_ADIANTE * casa
  pe(g, marca.x - px * afastado - fx * adiante, marca.y - py * afastado - fy * adiante, marca.ang, casa, cor, alpha)
  pe(g, marca.x + px * afastado + fx * adiante, marca.y + py * afastado + fy * adiante, marca.ang, casa, cor, alpha)
  if (marca.tipo === 'sangue') g.circle(marca.x + px * afastado * 2.2, marca.y + py * afastado * 2.2, GOTA * casa).fill({ color: cor, alpha })
}

export function criarRastrosDoMapa(ctx: ContextoDosRastrosDoMapa): RastrosDesenhados {
  const agora = ctx.agora ?? Date.now
  const g = new Graphics()
  g.eventMode = 'none'
  g.label = 'rastros'
  ctx.pai.addChild(g)
  let marcas: readonly MarcaParaDesenho[] = []
  let duracaoMin = 1
  let grid = 1
  let relogio: ReturnType<typeof setInterval> | null = null
  let desenhadas = -1

  const redesenhar = (): void => {
    g.clear()
    const instante = agora()
    let quantas = 0
    for (const marca of marcas) {
      const alpha = alfaDaMarca(instante - marca.nasceu, duracaoMin) * OPACIDADE_DA_MARCA
      if (alpha <= 0) continue
      desenharMarca(g, marca, grid, alpha)
      quantas++
    }
    if (quantas !== desenhadas) ctx.aoDesenhar?.(quantas)
    desenhadas = quantas
    // Tudo sumiu: o relógio para até chegar marca nova.
    if (quantas === 0 && relogio !== null) {
      clearInterval(relogio)
      relogio = null
    }
  }

  return {
    mostrar(novas, duracao, tamanhoDaCasa) {
      marcas = novas
      duracaoMin = duracao
      grid = tamanhoDaCasa > 0 ? tamanhoDaCasa : 1
      redesenhar()
      if (desenhadas > 0 && relogio === null) relogio = setInterval(redesenhar, REDESENHO_DOS_RASTROS_MS)
    },
    destruir() {
      if (relogio !== null) clearInterval(relogio)
      relogio = null
      g.destroy()
    },
  }
}
