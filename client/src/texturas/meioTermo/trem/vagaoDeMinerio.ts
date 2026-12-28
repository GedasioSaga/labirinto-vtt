/** O VAGÃO DE MINÉRIO visto de cima: a caçamba aberta com as travessas, e dentro dela o monte de carvão, ferro ou areia, ou o fundo vazio. */
import type { CargaDoMinerio } from '../../../types/mapa/trens'
import { caixa, comAlfa, disco, encher, gastar, mistura, pePor, type Pincel, porBaixo, risco, sorteio, tons } from './comum'

const MONTES: Readonly<Record<Exclude<CargaDoMinerio, 'vazio'>, { pedras: readonly string[]; grao: number; brilho: number }>> = {
  carvao: { pedras: ['#3f3a40', '#4d474d', '#35313a', '#5b545a', '#46414a'], grao: 0.13, brilho: 0.22 },
  ferro: { pedras: ['#8a4b37', '#9c5a41', '#74402f', '#ab6a4d', '#825040'], grao: 0.12, brilho: 0.12 },
  areia: { pedras: ['#cfb27e', '#d9bf8d', '#c2a470', '#e2cc9f', '#b99a68'], grao: 0.07, brilho: 0.1 },
}

/** O monte: baixo nas beiras e alto em três cristas, onde a boca do carregador parou. */
function monte(g: Pincel, l: number, a: number, carga: Exclude<CargaDoMinerio, 'vazio'>): void {
  const { pedras, grao, brilho } = MONTES[carga]
  const r = sorteio(4301)
  const [base] = pedras
  g.fillStyle = mistura(base, '#2b1d26', 0.35)
  g.fillRect(-l / 2, -a / 2, l, a)
  const alto = (x: number, y: number): number => Math.max(...[-0.3, 0, 0.3].map((k) => 1 - Math.hypot((x - k * l) / (l * 0.24), y / (a * 0.52))))
  for (let i = 0; i < (l * a * 1.5) / (grao * grao * 9); i += 1) {
    const [x, y] = [(r() - 0.5) * l, (r() - 0.5) * a]
    const q = grao * (0.6 + r() * 0.8)
    const h = Math.max(0, alto(x, y))
    const cor = pedras[Math.floor(r() * pedras.length)]
    g.fillStyle = mistura(mistura(cor, '#2b1d26', 0.34 * (1 - h)), '#fff0d2', h * 0.16)
    g.beginPath()
    const giro = r() * 6.3
    for (let k = 0; k < 5; k += 1) g.lineTo(x + Math.cos(giro + k * 1.26) * q * (0.75 + r() * 0.4), y + Math.sin(giro + k * 1.26) * q * (0.75 + r() * 0.4))
    g.fill()
    if (r() < brilho * h) {
      disco(g, x - q * 0.2, y - q * 0.2, q * 0.28)
      g.fillStyle = 'rgba(255,246,226,.4)'
      g.fill()
    }
  }
}

/** A caçamba vazia: as chapas inclinadas dos dois lados e as três bocas do fundo. */
function fundoVazio(g: Pincel, l: number, a: number, cor: string): void {
  const t = tons(cor)
  g.fillStyle = t.sombra
  g.fillRect(-l / 2, -a / 2, l, a)
  for (const k of [-1, 0, 1]) {
    const x = (k * l) / 3
    const d = g.createLinearGradient(x - l / 6, 0, x + l / 6, 0)
    for (const [onde, tom] of [[0, t.cor], [0.42, t.fundo], [0.58, t.fundo], [1, t.cor]] as const) d.addColorStop(onde, tom)
    g.fillStyle = d
    g.fillRect(x - l / 6, -a / 2, l / 3, a)
    caixa(g, x - 0.22, -a * 0.33, 0.44, a * 0.66, 0.06)
    encher(g, mistura(t.fundo, '#1f161c', 0.35), t.sombra, 0.05)
  }
}

export function pintarMinerio(g: Pincel, l: number, a: number, cor: string, carga: CargaDoMinerio): void {
  const t = tons(cor)
  const [meio, m] = [l / 2, a / 2]
  porBaixo(g, l, a)
  pePor(g, () => {
    caixa(g, -meio, -m, l, a, 0.1)
    encher(g, t.cor, t.fundo, 0.07)
  })
  const beira = 0.24
  g.save()
  caixa(g, -meio + beira, -m + beira, l - 2 * beira, a - 2 * beira, 0.06)
  g.clip()
  if (carga === 'vazio') fundoVazio(g, l - 2 * beira, a - 2 * beira, cor)
  else monte(g, l - 2 * beira, a - 2 * beira, carga)
  g.restore()
  // A parede por dentro faz sombra na carga, nos quatro lados.
  g.save()
  caixa(g, -meio + beira, -m + beira, l - 2 * beira, a - 2 * beira, 0.06)
  g.clip()
  pePor(g, () => {
    caixa(g, -meio + beira - 0.05, -m + beira - 0.05, l - 2 * beira + 0.1, a - 2 * beira + 0.1, 0.06)
    g.strokeStyle = t.fundo
    g.lineWidth = 0.1
    g.stroke()
  }, 0.75, 0.28)
  g.restore()
  // A aba de cima da caçamba e as travessas que a seguram.
  caixa(g, -meio + 0.1, -m + 0.1, l - 0.2, a - 0.2, 0.08)
  g.strokeStyle = comAlfa(t.luz, 0.75)
  g.lineWidth = 0.07
  g.stroke()
  for (const x of [-l / 6, l / 6]) {
    risco(g, x, -m + 0.08, x, m - 0.08, t.fundo, 0.2)
    risco(g, x, -m + 0.1, x, m - 0.1, t.luz, 0.09)
  }
  // Os reforços de fora, a cada passo.
  for (let x = -meio + 0.45; x < meio - 0.2; x += 0.8) {
    for (const lado of [-1, 1]) {
      caixa(g, x - 0.06, lado < 0 ? -m - 0.05 : m - 0.12, 0.12, 0.17, 0.03)
      encher(g, t.sombra, t.fundo, 0.03)
    }
  }
  gastar(g, l, a, 4302, carga === 'vazio' ? 1 : 0.5)
}
