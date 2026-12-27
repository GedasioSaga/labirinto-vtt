/** O TÚNEL CONGELADO: o esqueleto do túnel (`tunel.ts`) com a pedra fria, rachas compridas no gelo, neve no chão, a capa de gelo que escorre da parede e os cachos de cristal. */
import { alfa, bola, forma, linha, mancha, mistura, noTom, poligono, sorteio, suave, torta, type Ctx, type Ponto } from '../pincel'
import { PERTO } from './mato'
import { fbm, naCaixa, ruido, sorte, type PlanoPintado } from './plano'
import { criarTunelCom, lampioes, VAO, type Trecho } from './tunel'

const { PI, abs, ceil, cos, floor, max, sin } = Math

/** Uma lasca de gelo em facetas, clara do lado da luz. */
function cristal(x: Ctx, a: number, b: number, comp: number, larg: number, vira: number, cor: string): void {
  const p = (d: number, l: number): Ponto => [a + cos(vira) * d - sin(vira) * l, b + sin(vira) * d + cos(vira) * l]
  poligono(x, [p(0.12, -larg * 0.9), p(comp + 0.1, 0.12), p(0.12, larg * 1.2)])
  x.fillStyle = 'rgba(22,36,62,.28)'
  x.fill()
  const quina = [p(0, -larg), p(comp * 0.62, -larg * 0.72), p(comp, 0), p(comp * 0.6, larg * 0.75), p(0, larg)]
  poligono(x, quina)
  x.fillStyle = noTom(cor, 0.02)
  x.fill()
  poligono(x, [p(0, -larg), p(comp * 0.62, -larg * 0.72), p(comp, 0), p(0, -larg * 0.08)])
  x.fillStyle = mistura(noTom(cor, 0.14), '#ffffff', 0.35)
  x.fill()
  poligono(x, [p(0, larg * 0.35), p(comp, 0), p(comp * 0.6, larg * 0.75), p(0, larg)])
  x.fillStyle = noTom(cor, -0.14, 0.04)
  x.fill()
  poligono(x, quina)
  x.strokeStyle = alfa(noTom(cor, -0.28, 0.06), 0.75)
  x.lineWidth = 0.04
  x.lineJoin = 'round'
  x.stroke()
  linha(x, [p(0.05, -larg * 0.5), p(comp * 0.6, -larg * 0.4)], 'rgba(255,255,255,.85)', 0.045)
}

/** Um cacho: de três a seis lascas que se abrem do mesmo pé, a maior no meio. */
function cacho(x: Ctx, a: number, b: number, vira: number, tamanho: number, semente: number, cor: string): void {
  const n = 3 + floor(sorte(semente, 1, 600) * 3.99)
  const lascas = Array.from({ length: n }, (_, k) => {
    const o = k - (n - 1) / 2
    return { o, comp: tamanho * (0.75 + sorte(semente, k, 601) * 0.6) * (1 - abs(o) * 0.14), larg: tamanho * (0.15 + sorte(k, semente, 602) * 0.08), gira: o * 0.36 + (sorte(semente + k, 3, 603) - 0.5) * 0.24 }
  })
  for (const l of lascas.sort((p, q) => q.comp - p.comp)) cristal(x, a - sin(vira) * l.o * tamanho * 0.32, b + cos(vira) * l.o * tamanho * 0.32, max(0.3, l.comp), l.larg, vira + l.gira, cor)
}

export async function criarTunelCongelado(lado: number, cor: string, tamanho: number): Promise<PlanoPintado> {
  const fria = mistura('#8d97a8', cor, 0.3)
  const branco = mistura(cor, '#ffffff', 0.55)

  /** Neve soprada no chão e entre os dormentes, e placas lisas de gelo. */
  function noChao({ x, res, z, c, de, ate }: Trecho): void {
    for (let i = floor(de * 1.3); i < ate * 1.3; i += 1) {
      const s = (i + sorte(i, 1, 610)) / 1.3
      const d = (sorte(i, 2, 611) - 0.5) * 2 * (VAO - 0.8)
      const [a, b] = c.aoLado(s, d)
      const w = 0.7 + sorte(i, 3, 612) * 1.9
      if (!naCaixa(a, b, w, z) || sorte(i, 4, 613) < 0.25) continue
      x.save()
      x.translate(a, b)
      x.rotate(c.em(s).rumo)
      mancha(x, 0, 0, w, 0.18 + w * 0.17, '#f1f8fd', 0.45 + sorte(i, 5, 614) * 0.4, 0.55)
      x.restore()
    }
    for (let i = floor(de / 8); i <= ate / 8; i += 1) {
      const s = (i + sorte(i, 1, 615)) * 8
      const [a, b] = c.aoLado(s, (sorte(i, 2, 616) > 0.5 ? 1 : -1) * 2.75)
      const w = 1.2 + sorte(i, 3, 617) * 1.2
      if (sorte(i, 4, 618) < 0.3 || !naCaixa(a, b, 3, z)) continue
      const r = sorteio(6190 + i)
      x.save()
      x.translate(a, b)
      x.rotate(c.em(s).rumo)
      forma(x, torta(0, 0, w, 0.52, r, 0.42, 13))
      x.fillStyle = alfa(noTom(cor, -0.04), 0.94)
      x.fill()
      x.strokeStyle = 'rgba(248,253,255,.85)'
      x.lineWidth = 0.06
      x.stroke()
      mancha(x, -w * 0.25, -0.12, w * 0.5, 0.18, '#ffffff', 0.7)
      if (res > PERTO) for (let k = 0; k < 3; k += 1) {
        const [p, q] = [(r() - 0.5) * w, (r() - 0.5) * 0.35]
        linha(x, [[p, q], [p + 0.2 + r() * 0.4, q + (r() - 0.5) * 0.4], [p + 0.6 + r() * 0.5, q + (r() - 0.5) * 0.4]], 'rgba(255,255,255,.7)', 0.035)
      }
      x.restore()
    }
  }

  /** O gelo que cobre a parede e escorre para dentro, com a crista clara; e os cachos que brotam dela. */
  function naParede({ x, res, z, c, de, ate }: Trecho): void {
    const passo = res > 20 ? 0.2 : 0.5
    for (const l of [-1, 1]) {
      const borda = (s: number): number => l * (VAO - 0.12 - 0.95 * ruido(s / 1.5, l * 3 + 9, 620) ** 1.6 - 0.55 * ruido(s / 7, l * 5 + 20, 621))
      const topo = (s: number): number => l * (VAO + 0.5 + 0.95 * ruido(s / 4.4, l * 7 + 31, 622))
      const capa = [...c.paralela(de, ate, borda, passo), ...c.paralela(ate, de, topo, passo * 2)]
      poligono(x, capa.map(([a, b]): Ponto => [a + 0.08, b + 0.16]))
      x.fillStyle = 'rgba(24,38,64,.3)'
      x.fill()
      poligono(x, capa)
      x.fillStyle = alfa(noTom(cor, -0.02), 0.94)
      x.fill()
      x.save()
      x.clip()
      for (let i = floor(de * 1.6); i < ate * 1.6; i += 1) {
        if (res < PERTO && i % 2 === 0) continue
        const s = (i + sorte(i, l, 623)) / 1.6
        const [a, b] = c.aoLado(s, l * (VAO + (sorte(i, l, 624) - 0.4) * 1.3))
        if (naCaixa(a, b, 1.5, z)) mancha(x, a, b, 0.4 + sorte(i, l, 625), 0.3 + sorte(i, l, 626) * 0.5, sorte(i, l, 627) > 0.45 ? '#ffffff' : noTom(cor, -0.14, 0.05), 0.5)
        if (res < PERTO) continue
        for (let k = 0; k < 2; k += 1) {
          const q = s + k * 0.3
          linha(x, [c.aoLado(q, topo(q)), c.aoLado(q + 0.05, topo(q) + (borda(q) - topo(q)) * (0.45 + sorte(i, k, 628) * 0.55))], sorte(i, k + 9, 629) > 0.45 ? 'rgba(255,255,255,.5)' : alfa(noTom(cor, -0.22, 0.05), 0.35), 0.045)
        }
      }
      x.restore()
      linha(x, c.paralela(de, ate, borda, passo), alfa(noTom(cor, -0.24, 0.06), 0.6), 0.07, 'butt')
      linha(x, c.paralela(de, ate, (s) => borda(s) + l * 0.08, passo), 'rgba(255,255,255,.85)', 0.07, 'butt')
      for (let i = floor(de / 2.3); i <= ate / 2.3; i += 1) {
        const s = (i + sorte(i, l, 630) * 0.8) * 2.3
        if (sorte(i, l, 631) < 0.4 || lampioes(s - 1.7, s + 1.7).length > 0) continue
        const [a, b] = c.aoLado(s, l * (VAO + 0.35))
        if (naCaixa(a, b, 3, z)) cacho(x, a, b, c.em(s).rumo - (l * PI) / 2, 0.9 + sorte(i, l, 632) * 0.9, i * 2 + (l > 0 ? 1 : 0), cor)
      }
    }
  }

  return criarTunelCom(lado, tamanho, {
    rocha: mistura(fria, noTom(cor, -0.12), 0.45), obra: fria, leito: '#a3b1c4', brita: ['#8794a8', '#a4b2c4', '#c3d0de', '#6f7d92'], veio: alfa(branco, 0.75), fundo: noTom(cor, -0.2, 0.05),
    escuro: 'rgba(18,24,50,.32)', claro: '#4f8fb8', bico: '#f0fcff', noChao, naParede,
    naRocha(x, _res, z, livre) {
      // Cachos soltos na rocha, em trechos: onde a fenda abriu o cristal cresceu.
      for (let j = floor(z.y / 4) - 1; j <= (z.y + z.h) / 4 + 1; j += 1) for (let i = floor(z.x / 4) - 1; i <= (z.x + z.w) / 4 + 1; i += 1) {
        const [a, b] = [(i + sorte(i, j, 640)) * 4, (j + sorte(i, j, 641)) * 4]
        if (sorte(i, j, 642) > 0.5 * suave(0.56, 0.72, fbm(a / 19 + 3, b / 19, 3, 643)) || !naCaixa(a, b, 4, z) || !livre(a, b)) continue
        mancha(x, a, b, 2.6, 2.1, cor, 0.3)
        cacho(x, a, b, -PI / 2 + (sorte(i, j, 644) - 0.5) * 2.4, 0.8 + sorte(i, j, 645) ** 2 * 1.6, i * 71 + j, cor)
      }
    },
    porCima({ x, res, z, c, de, ate }) {
      if (res < PERTO) return
      for (let i = ceil(de * 7); i < ate * 7; i += 1) {
        const [a, b] = c.aoLado((i + sorte(i, 1, 650)) / 7, (sorte(i, 2, 651) - 0.5) * 2 * VAO)
        if (!naCaixa(a, b, 0.1, z)) continue
        x.fillStyle = `rgba(255,255,255,${0.35 + sorte(i, 3, 652) * 0.5})`
        bola(x, a, b, 0.015 + sorte(i, 4, 653) * 0.03)
        x.fill()
      }
    },
  })
}
