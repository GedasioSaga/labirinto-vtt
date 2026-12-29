/**
 * O VÉU: o que se mexe por cima dos azulejos, na tela do mestre e na dela. Chama que respira, poeira no facho e brasa
 * que pulsa na lava. Só o que está à vista; com o movimento reduzido, fica parado.
 */
import { CELULAS, LAVA } from './caverna.js'
import { sorte } from './contas.js'

/** Quantas brasas por vez: além disso não se nota, e custa. */
const BRASAS = 90
const GRAOS = 26
/** Menor que isto na tela (pixels por quadrado), nada se mexe: não se veria. */
const PERTO = 7
const CHAMAS = { tocha: 1.5, lampiao: 1.1 }

export function criarVeu() {
  const semMovimento = matchMedia('(prefers-reduced-motion: reduce)')
  const brilhos = { fogo: fazerBrilho('255, 176, 84'), brasa: fazerBrilho('255, 140, 60'), sol: fazerBrilho('255, 240, 210'), luar: fazerBrilho('196, 218, 255') }
  let lavaDe = null
  let brasas = []

  return { desenhar }

  /** Uma mancha redonda pronta: desenhar imagem custa bem menos que abrir um degradê a cada quadro. */
  function fazerBrilho(rgb) {
    const ctx = document.createElement('canvas').getContext('2d')
    Object.assign(ctx.canvas, { width: 64, height: 64 })
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
    g.addColorStop(0, `rgba(${rgb}, 1)`)
    g.addColorStop(0.35, `rgba(${rgb}, 0.36)`)
    g.addColorStop(1, `rgba(${rgb}, 0)`)
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 64, 64)
    return ctx.canvas
  }

  /** Um ponto de brasa a cada tanto da lava, sempre nos mesmos lugares. */
  function acharBrasas(cena) {
    if (lavaDe === cena.liquido) return
    lavaDe = cena.liquido
    brasas = []
    const L = cena.largura * CELULAS
    for (let q = 0; q < cena.liquido.length; q += 1) {
      if (cena.liquido[q] !== LAVA) continue
      const [i, j] = [q % L, Math.floor(q / L)]
      if (sorte(i, j, 5) < 0.09) brasas.push({ x: (i + 0.5) / CELULAS, y: (j + 0.5) / CELULAS, fase: sorte(i, j, 6) * 6.28, r: 0.7 + sorte(i, j, 7) })
    }
  }

  /** Desenha e devolve se há algo mexendo à vista. */
  function desenhar(ctx, { x, y, escala }, cena, agora) {
    if (escala < PERTO) return false
    const t = semMovimento.matches ? 0 : agora / 1000
    const { width: L, height: A } = ctx.canvas
    const aVista = (px, py, r) => px > x - r && py > y - r && px < x + L / escala + r && py < y + A / escala + r
    let vivo = false
    const mancha = (img, px, py, r, forca) => {
      ctx.globalAlpha = forca
      ctx.drawImage(img, (px - r - x) * escala, (py - r - y) * escala, r * 2 * escala, r * 2 * escala)
      vivo = true
    }
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    for (const o of [...cena.luzes, ...cena.objetos]) {
      if (o.tipo === 'facho') {
        if (o.poeira && aVista(o.x, o.y, o.comprimento)) poeira(o, t, mancha, aVista)
      } else if (CHAMAS[o.tipo] && aVista(o.x, o.y, 2)) {
        const f = o.x * 7 + o.y * 3
        const treme = Math.sin(t * 7.3 + f) * 0.4 + Math.sin(t * 11.9 + f * 2) * 0.35 + Math.sin(t * 3.1 + f) * 0.25
        mancha(brilhos.fogo, o.x + treme * 0.02, o.y, CHAMAS[o.tipo] * (1 + treme * 0.07), 0.34 + treme * 0.07)
        mancha(brilhos.fogo, o.x, o.y, 0.34 + treme * 0.05, 0.85)
      }
    }
    acharBrasas(cena)
    let quantas = 0
    for (const b of brasas) {
      if (quantas > BRASAS) break
      if (!aVista(b.x, b.y, 2)) continue
      quantas += 1
      mancha(brilhos.brasa, b.x + Math.sin(t * 0.21 + b.fase) * 0.4, b.y + Math.cos(t * 0.17 + b.fase) * 0.4, b.r, 0.13 + Math.sin(t * 0.9 + b.fase) * 0.1)
    }
    ctx.restore()
    return vivo && !semMovimento.matches
  }

  /** Grãos que descem devagar por dentro do facho. */
  function poeira(l, t, mancha, aVista) {
    const [cx, cy] = [Math.cos(l.giro), Math.sin(l.giro)]
    const img = l.cor === 'fria' ? brilhos.luar : brilhos.sol
    for (let k = 0; k < GRAOS; k += 1) {
      const [a, b, c] = [sorte(k, 1), sorte(k, 2), sorte(k, 3)]
      const ao = 1 - ((a + t * (0.012 + b * 0.016)) % 1)
      const lado = (b - 0.5) * l.raio * 1.5 + Math.sin(t * 0.4 + k) * 0.25
      const [px, py] = [l.x + cx * ao * l.comprimento * 0.8 - cy * lado, l.y + cy * ao * l.comprimento * 0.8 + cx * lado]
      if (aVista(px, py, 0.3)) mancha(img, px, py, 0.05 + c * 0.07, Math.sin(ao * Math.PI) * (0.3 + 0.4 * c) * l.forca)
    }
  }
}
