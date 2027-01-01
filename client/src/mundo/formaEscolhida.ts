/**
 * O QUE ESTÁ ESCOLHIDO, em cima do mapa: o contorno, os pontos que se puxam e como ficaria enquanto a mão não solta. Só desenho e gesto: a
 * conta é de `regras/mundo/naMao.ts`, e quem grava é o palco. O mundo inteiro se refaz só quando a mão solta.
 */
import { aoTraco, contornos, entre } from '../regras/mundo/base'
import { COMPRIDO_DO_LAGO, type Forma, type Mudanca, alcasDaForma, caixaDaForma, formaMudada } from '../regras/mundo/naMao'
import type { Vista } from './vista'

/** Esquerda, cima, direita e baixo, em px da tela. */
export type CaixaNaTela = readonly [number, number, number, number]
export interface OpcoesDaForma {
  vista: Vista
  /** O mesmo objeto enquanto nada muda. */
  agora: () => Forma | null
  /** O lugar escolhido já tem a marca dele no chão: o círculo só aparece quando anda. */
  temMarca: () => boolean
  gravar: (m: Mudanca) => void
}
export type FormaNoMapa = ReturnType<typeof criarFormaNoMapa>

/** Em px da tela: o que a mão alcança e o que se vê. */
const PEGA_A_ALCA = 13, PEGA_A_LINHA = 8, ALCA = 6
const OURO = '#f3ba66', FUNDO = 'rgba(20, 14, 8, 0.75)'

const linhaDe = (pts: ArrayLike<number>): Path2D => { const p = new Path2D(); p.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) p.lineTo(pts[i], pts[i + 1]); return p }
/** A beira de um traço largo: a linha onde a distância até ele é o raio. A malha é grossa, e a conta cabe no quadro. */
function beiraDaFaixa(f: Forma): Path2D {
  const passo = entre(f.raio / 6, 3, 24), [x0, y0, x1, y1] = caixaDaForma(f), a = x0 - passo * 2, b = y0 - passo * 2, w = Math.ceil((x1 - a) / passo) + 2, h = Math.ceil((y1 - b) / passo) + 2, campo = new Float32Array(w * h), p = new Path2D()
  for (let j = 0; j < h; j += 1) for (let i = 0; i < w; i += 1) campo[j * w + i] = f.raio - aoTraco(f.pts, a + (i + 0.5) * passo, b + (j + 0.5) * passo)[0]
  for (const anel of contornos(campo, w, h, 0, passo)) { const l = linhaDe(anel.map((v, i) => v + (i % 2 ? b : a))); l.closePath(); p.addPath(l) }
  return p
}
function contornoDe(f: Forma): Path2D {
  if (f.feitio === 'linha') return linhaDe(f.pts)
  if (f.feitio === 'faixa') return beiraDaFaixa(f)
  const p = new Path2D()
  p.ellipse(f.pts[0], f.pts[1], f.angulo === undefined ? f.raio : f.raio * COMPRIDO_DO_LAGO, f.raio, f.angulo ?? 0, 0, Math.PI * 2)
  return p
}

export function criarFormaNoMapa({ vista, agora, temMarca, gravar }: OpcoesDaForma) {
  let ensaio: Mudanca | null = null, puxando: number | null | undefined
  /** A estrada e a fronteira só chegam com o mundo refeito: até lá, fica à vista o que ele fez. */
  let prometida: Forma | null = null
  let desenhada: { forma: Forma; contorno: Path2D } | null = null
  const ouvintes = new Set<(caixa: CaixaNaTela | null) => void>()
  const parada = (): Forma | null => prometida ?? agora()

  /** Onde a barrinha se apoia. Girando ou puxando um ponto, a caixa muda a cada pixel e ela fica onde estava. */
  function caixa(): CaixaNaTela | null {
    const f = parada()
    if (!f || puxando !== undefined) return null
    const [x0, y0, x1, y1] = caixaDaForma(ensaio?.tipo === 'andou' ? formaMudada(f, ensaio) : f)
    return [...vista.paraTela(x0, y0), ...vista.paraTela(x1, y1)]
  }
  vista.camadas.push((g, { um }) => {
    const f = parada(), mostra = f && ensaio ? formaMudada(f, ensaio) : f
    for (const ouvir of ouvintes) ouvir(caixa())
    if (!mostra || (temMarca() && !ensaio)) return false
    if (desenhada?.forma !== mostra) desenhada = { forma: mostra, contorno: contornoDe(mostra) }
    const { contorno } = desenhada
    g.lineCap = 'round'; g.lineJoin = 'round'
    if (ensaio && mostra.feitio !== 'linha') { g.fillStyle = 'rgba(243, 186, 102, 0.22)'; g.fill(contorno) }
    g.strokeStyle = FUNDO; g.lineWidth = 5 * um; g.stroke(contorno)
    g.strokeStyle = OURO; g.lineWidth = 2.2 * um; g.stroke(contorno)
    for (const [i, { x, y }] of alcasDaForma(mostra).entries()) {
      const naMao = puxando === mostra.alcas[i]
      g.beginPath(); g.arc(x, y, (naMao ? ALCA + 2 : ALCA) * um, 0, Math.PI * 2)
      g.fillStyle = naMao ? '#fff3d0' : OURO; g.fill(); g.strokeStyle = FUNDO; g.lineWidth = 2 * um; g.stroke()
    }
    return false
  })

  const mudancaDe = (alca: number | null, dx: number, dy: number): Mudanca => (alca === null ? { tipo: 'andou', dx, dy } : { tipo: 'puxou', alca, dx, dy })
  function ensaiar(m: Mudanca | null): void { ensaio = m; vista.pedirQuadro() }
  function largar(): void { puxando = undefined; ensaiar(null) }
  return {
    /** O ponto debaixo do mouse, pela posição no traço. */
    alcaEm(x: number, y: number): number | null {
      const f = parada()
      if (!f?.alcas.length) return null
      let m: number | null = null, d = PEGA_A_ALCA / vista.ver().z
      alcasDaForma(f).forEach((p, i) => { const q = Math.hypot(p.x - x, p.y - y); if (q < d) { d = q; m = f.alcas[i] } })
      return m
    },
    noCorpo(x: number, y: number): boolean {
      const f = parada()
      return Boolean(f?.pode.mover && !f.soPeloBotao && aoTraco(f.pts, x, y)[0] < Math.max(f.raio, PEGA_A_LINHA / vista.ver().z))
    },
    levar(alca: number | null, dx: number, dy: number): void { puxando = alca; ensaiar(mudancaDe(alca, dx, dy)) },
    soltar(alca: number | null, dx: number, dy: number): void { largar(); gravar(mudancaDe(alca, dx, dy)) },
    largar, ensaiar,
    /** O que ele acabou de fazer fica à vista até o mundo novo chegar. */
    prometer(era: Forma, m: Mudanca): void { prometida = formaMudada(era, m); vista.pedirQuadro() },
    cumprir(): void { prometida = null; vista.pedirQuadro() },
    seguir(f: (caixa: CaixaNaTela | null) => void): () => void { ouvintes.add(f); vista.pedirQuadro(); return () => { ouvintes.delete(f) } },
  }
}
