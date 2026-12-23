/**
 * A FORMA DO AVISO DE USO (23/12/2026): a linha de luz em volta do desenho da peça e a seta que aponta para ela. O contorno
 * do objeto sai da silhueta do próprio desenho (`pixi/sombra/pecasDaSombra.ts`), a do pino, da cabeça e da haste. Sem preto:
 * a linha é um claro da cor escolhida, com um brilho largo e fraco por baixo; a beira da seta é um tom fechado da mesma cor.
 */
import { Graphics, Sprite, type Container } from 'pixi.js'
import { fatorDoPino, PIN_HEAD_OFFSET, PIN_HEAD_RADIUS, pinSizeFloor, pinSizeScale } from '../../lib/pins'
import { COR_DO_AVISO, type PecaComAviso } from '../../regras/avisoDeUso'
import type { Pin, RegionPoint } from '../../types/map'
import { contornosDoObjeto } from '../sombra/pecasDaSombra'
import type { Contornos } from '../sombra/pinturaDoBloco'
import { spriteDoBrilho, texturaDaBola } from './brilho'

/** Quanto o meio da linha fica para fora do desenho, em casas: rente, para não dobrar nos vãos estreitos. */
const FOLGA_EM_CASAS = 0.02
const LINHA_EM_CASAS = 0.045
/** De longe a linha não some: o mínimo na tela. */
const LINHA_MINIMA_PX = 1.75
/** O anel se refaz em passos iguais e se amacia: é uma linha de luz, não o recorte de cada parafuso. */
const PASSO_DO_ANEL_EM_CASAS = 0.07
const PONTOS_DO_ANEL = { minimo: 16, maximo: 180 } as const
const VOLTAS_DO_AMACIAR = 2
const ALFA_DA_LINHA = 0.96
/** A linha é a cor com este tanto de branco. */
const CLARO_DA_LINHA = 0.45
/** Lados do círculo da cabeça do pino. */
const LADOS_DA_CABECA = 28
/** Meia abertura embaixo da cabeça, por onde a haste sai, em radianos. */
const MEIA_BOCA = 0.34
const MEIA_HASTE = 3.5

/** A seta: largura e altura em casas, e o mínimo na tela. */
const SETA_LARGURA = 0.32
const SETA_ALTURA = 0.3
const SETA_MINIMA_PX = 15
/** A bolinha de luz atrás dela, em casas de ponta a ponta. */
const SETA_BOLA = 0.86
/** O recorte de cima da seta, em fração da altura (0 = triângulo cheio). */
const SETA_ENTALHE = 0.3
/** Do topo do desenho à ponta da seta, em casas. */
const SETA_FOLGA = 0.13
const MARROM = 0x4a2c0c

export interface FormaDoAviso {
  aneis: readonly (readonly RegionPoint[])[]
  /** Onde a ponta da seta pousa: o meio do alto do desenho. */
  topo: RegionPoint
  caixa: { x0: number; y0: number; x1: number; y1: number }
  /** O desenho do móvel ainda não chegou: refazer quando chegar. */
  provisoria: boolean
}

function misturar(a: number, b: number, quanto: number): number {
  const canal = (d: number): number => Math.round(((a >> d) & 255) * (1 - quanto) + ((b >> d) & 255) * quanto) << d
  return canal(16) | canal(8) | canal(0)
}

export const corDoAviso = (cor: string | undefined): number => Number.parseInt((cor ?? COR_DO_AVISO).slice(1), 16)

function areaDe(anel: readonly RegionPoint[]): number {
  let soma = 0
  for (let i = 0; i < anel.length; i += 1) {
    const a = anel[i]
    const b = anel[(i + 1) % anel.length]
    soma += a.x * b.y - b.x * a.y
  }
  return soma / 2
}

function dentro(p: RegionPoint, anel: readonly RegionPoint[]): boolean {
  let sim = false
  for (let i = 0, j = anel.length - 1; i < anel.length; j = i, i += 1) {
    const a = anel[i]
    const b = anel[j]
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) sim = !sim
  }
  return sim
}

/** Só os de fora: o vão entre os raios da roda não ganha linha. Um anel pequeno demais também não. */
function soOsDeFora(contornos: Contornos): RegionPoint[][] {
  const maior = Math.max(...contornos.map((anel) => Math.abs(areaDe(anel))))
  return contornos.filter((anel, i) => anel.length > 2 && Math.abs(areaDe(anel)) >= maior * 0.02 && !contornos.some((outro, j) => j !== i && dentro(anel[0], outro))).map((anel) => [...anel])
}

/** O anel `d` px para fora, cada ponto pela normal dos dois vizinhos. */
function paraFora(anel: readonly RegionPoint[], d: number): RegionPoint[] {
  const lado = areaDe(anel) > 0 ? d : -d
  return anel.map((p, i) => {
    const a = anel[(i + anel.length - 1) % anel.length]
    const b = anel[(i + 1) % anel.length]
    const comprimento = Math.hypot(b.x - a.x, b.y - a.y) || 1
    return { x: p.x + ((b.y - a.y) / comprimento) * lado, y: p.y - ((b.x - a.x) / comprimento) * lado }
  })
}

/** Pontos em passos iguais ao longo do anel, e cada um puxado para o meio dos vizinhos. */
function amaciar(anel: readonly RegionPoint[], grid: number): RegionPoint[] {
  const lados = anel.map((p, i) => Math.hypot(anel[(i + 1) % anel.length].x - p.x, anel[(i + 1) % anel.length].y - p.y))
  const volta = lados.reduce((soma, lado) => soma + lado, 0)
  const n = Math.min(PONTOS_DO_ANEL.maximo, Math.max(PONTOS_DO_ANEL.minimo, Math.round(volta / (PASSO_DO_ANEL_EM_CASAS * grid))))
  let [i, andado] = [0, 0]
  let pontos = Array.from({ length: n }, (_, k) => {
    const alvo = (volta * k) / n
    while (i < anel.length - 1 && andado + lados[i] < alvo) {
      andado += lados[i]
      i += 1
    }
    const [a, b] = [anel[i], anel[(i + 1) % anel.length]]
    const t = lados[i] === 0 ? 0 : Math.min(1, (alvo - andado) / lados[i])
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }
  })
  for (let v = 0; v < VOLTAS_DO_AMACIAR; v += 1) {
    pontos = pontos.map((p, k) => {
      const [a, b] = [pontos[(k + n - 1) % n], pontos[(k + 1) % n]]
      return { x: (a.x + p.x * 2 + b.x) / 4, y: (a.y + p.y * 2 + b.y) / 4 }
    })
  }
  return pontos
}

function aneisDoPino(pin: Pin, escala: number): RegionPoint[][] {
  const f = fatorDoPino(pin, pinSizeScale(escala), pinSizeFloor(escala))
  const [cx, cy, raio] = [pin.x, pin.y - PIN_HEAD_OFFSET * f, PIN_HEAD_RADIUS * f]
  const boca = pin.semHaste === true ? 0 : MEIA_BOCA
  const anel = Array.from({ length: LADOS_DA_CABECA + 1 }, (_, i) => {
    const a = Math.PI / 2 + boca + ((Math.PI * 2 - boca * 2) * i) / LADOS_DA_CABECA
    return { x: cx + Math.cos(a) * raio, y: cy + Math.sin(a) * raio }
  })
  if (boca === 0) return [anel.slice(0, -1)]
  return [[...anel, { x: cx + MEIA_HASTE * f, y: pin.y }, { x: cx - MEIA_HASTE * f, y: pin.y }]]
}

export function formaDoAviso(alvo: PecaComAviso, grid: number, escala: number): FormaDoAviso {
  const { contornos, provisoria } = alvo.tipo === 'pino' ? { contornos: aneisDoPino(alvo.peca, escala), provisoria: false } : contornosDoObjeto(alvo.peca)
  const aneis = soOsDeFora(contornos).map((anel) => paraFora(amaciar(anel, grid), FOLGA_EM_CASAS * grid))
  const caixa = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity }
  for (const { x, y } of aneis.flat()) {
    caixa.x0 = Math.min(caixa.x0, x)
    caixa.y0 = Math.min(caixa.y0, y)
    caixa.x1 = Math.max(caixa.x1, x)
    caixa.y1 = Math.max(caixa.y1, y)
  }
  return { aneis, topo: { x: (caixa.x0 + caixa.x1) / 2, y: caixa.y0 - SETA_FOLGA * grid }, caixa, provisoria }
}

/** A espessura da linha em px de mundo, no zoom de agora. */
export const espessuraDoAviso = (grid: number, escala: number): number => Math.max(LINHA_EM_CASAS * grid, LINHA_MINIMA_PX / escala)

/** Solta o desenho de um contorno, com a imagem do brilho, que é só dele. */
export function apagarContorno(no: Container): void {
  for (const filho of no.removeChildren()) filho.destroy({ texture: true, textureSource: true })
}

/** O brilho embaixo e a linha em cima, no lugar do que havia. */
export function desenharContorno(no: Container, forma: FormaDoAviso, cor: number, espessura: number, grid: number): void {
  apagarContorno(no)
  const brilho = spriteDoBrilho(forma.aneis, forma.caixa, grid, espessura)
  if (brilho !== null) {
    brilho.tint = cor
    no.addChild(brilho)
  }
  const linha = new Graphics()
  for (const anel of forma.aneis) linha.poly([...anel], true).stroke({ width: espessura, color: misturar(cor, 0xffffff, CLARO_DA_LINHA), alpha: ALFA_DA_LINHA, join: 'round' })
  no.addChild(linha)
}

/** Quanto a seta cresce no mundo para não sumir de longe. */
export const escalaDaSeta = (grid: number, escala: number): number => Math.max(1, SETA_MINIMA_PX / (SETA_ALTURA * grid * escala))

/** A seta com a ponta em (0, 0), em px de mundo: a luz vem de cima à esquerda, como no resto do mapa. */
export function desenharSeta(no: Container, cor: number, grid: number): void {
  for (const filho of no.removeChildren()) filho.destroy()
  const g = new Graphics()
  const [meia, alta] = [(SETA_LARGURA * grid) / 2, SETA_ALTURA * grid]
  const vale = -alta * (1 - SETA_ENTALHE)
  const beira = 0.035 * grid
  const inteira = [0, 0, meia, -alta, 0, vale, -meia, -alta]
  const bola = new Sprite({ texture: texturaDaBola(), anchor: 0.5, tint: cor, y: -alta * 0.55 })
  bola.width = SETA_BOLA * grid
  bola.height = SETA_BOLA * grid
  no.addChild(bola, g)
  g.poly(inteira, true).stroke({ width: beira * 2, color: misturar(cor, MARROM, 0.62), alpha: 0.9, join: 'round' })
  g.poly(inteira, true).fill(cor).stroke({ width: beira * 0.7, color: cor, join: 'round' })
  g.poly([0, 0, 0, vale, -meia, -alta], true).fill({ color: misturar(cor, 0xffffff, 0.5), alpha: 0.95 })
  g.poly([0, 0, meia, -alta, 0, vale], true).fill({ color: misturar(cor, MARROM, 0.16), alpha: 0.9 })
}
