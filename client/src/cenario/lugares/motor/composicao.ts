// ONDE CADA COISA FICA NO FIM: a imagem do mestre inteira, sem corte, e o letreiro fora dela. Serve para foto quadrada, retrato alto, faixa larga e
// palco de celular. Sem imagem, o letreiro toma o meio.
import { prende } from './curvas'
import type { Ret } from './tipos'

export interface Composicao {
  imagem: Ret
  letreiro: Ret | null
  /** O nome ficou ao lado da imagem, e não embaixo. */
  deLado: boolean
  semImagem: boolean
}

/**
 * `proporcao` = largura / altura da imagem, ou null. Devolve retângulos [x, y, w, h] em pontos do palco.
 * `folga`: pontos a mais no alto, para a animação que põe alguma coisa em cima da imagem (a luminária do quadro).
 */
export function compor(W: number, Htodo: number, proporcao: number | null, temNome: boolean, temLinha: boolean, folga = 0): Composicao {
  if (folga > 0 && proporcao !== null && (temNome || Math.abs(W / Htodo / proporcao - 1) >= 0.02)) {
    const c = compor(W, Htodo - folga, proporcao, temNome, temLinha)
    const desce = (r: Ret): Ret => [r[0], r[1] + folga, r[2], r[3]]
    return { ...c, imagem: desce(c.imagem), letreiro: c.letreiro && desce(c.letreiro) }
  }
  const H = Htodo
  const menor = Math.min(W, H)
  if (proporcao === null) {
    const [w, h] = [Math.min(W * 0.78, H * 1.5), prende(H * 0.3, 60, W * 0.34)]
    return { imagem: [0, 0, W, H], letreiro: temNome ? [(W - w) / 2, (H - h) / 2, w, h] : null, deLado: false, semImagem: true }
  }
  // Sem nome e com o palco no formato da imagem (é assim que o programa chama hoje), ela toma tudo.
  if (!temNome && Math.abs(W / H / proporcao - 1) < 0.02) return { imagem: [0, 0, W, H], letreiro: null, deLado: false, semImagem: false }
  const m = Math.round(menor * 0.052)
  const vao = Math.round(menor * 0.026)
  if (!temNome) return { imagem: caber(proporcao, m, m, W - 2 * m, H - 2 * m), letreiro: null, deLado: false, semImagem: false }
  if (proporcao < 0.95 && W / H > 1.25) {
    const h = H - 2 * m
    const w = h * proporcao
    const wl = prende(W - w - 3 * m - vao, W * 0.26, W * 0.42)
    const x0 = (W - w - vao * 2 - wl) / 2
    const hl = prende(wl * 0.36, H * 0.14, H * 0.34)
    return { imagem: [x0, m, w, h], letreiro: [x0 + w + vao * 2, H * 0.5 - hl / 2, wl, hl], deLado: true, semImagem: false }
  }
  const hl = Math.min(H * (temLinha ? 0.165 : 0.13), W * 0.22)
  const cabe = caber(proporcao, m, 0, W - 2 * m, H - 2 * m - vao - hl)
  const y0 = (H - cabe[3] - vao - hl) / 2
  const wl = Math.min(W - 2 * m, Math.max(cabe[2] * 0.62, hl * 5.2))
  return { imagem: [cabe[0], y0, cabe[2], cabe[3]], letreiro: [(W - wl) / 2, y0 + cabe[3] + vao, wl, hl], deLado: false, semImagem: false }
}
function caber(p: number, x: number, y: number, w: number, h: number): Ret { const lw = Math.min(w, h * p); const lh = lw / p; return [x + (w - lw) / 2, y + (h - lh) / 2, lw, lh] }

/** O quadro cheio: a imagem cobrindo o palco inteiro, `zoom` vezes mais perto, com o ponto (fx, fy) dela no meio. */
export function cobrir(W: number, H: number, proporcao: number, zoom = 1, fx = 0.5, fy = 0.5): Ret {
  const w = Math.max(W, H * proporcao) * zoom
  const h = w / proporcao
  return [prende(W / 2 - fx * w, W - w, 0), prende(H / 2 - fy * h, H - h, 0), w, h]
}
export const entreRetangulos = (a: Ret, b: Ret, u: number): Ret => {
  // O tamanho anda em razão, não em soma: a aproximação fica com a mesma pressa do começo ao fim.
  const w = a[2] * (b[2] / a[2]) ** u
  const h = a[3] * (b[3] / a[3]) ** u
  const k = Math.abs(b[2] - a[2]) < 1 ? u : (w - a[2]) / (b[2] - a[2])
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, w, h]
}

/** A faixa do palco que é só do texto do pino: à direita, ou embaixo quando o palco está em pé. `parte` = quanto do lado ela toma. */
export interface FaixaDoTexto {
  onde: 'direita' | 'baixo'
  parte: number
}
export const faixaDoTexto = (W: number, H: number): FaixaDoTexto => (W / H > 1.05 ? { onde: 'direita', parte: 0.32 } : { onde: 'baixo', parte: 0.36 })

/** A composição de sempre no que sobra do palco. Sem faixa é a mesma conta; sem imagem, só o letreiro sai do lugar (a luz continua cobrindo tudo). */
export function comporComReserva(W: number, H: number, proporcao: number | null, temNome: boolean, temLinha: boolean, folga: number, faixa: FaixaDoTexto | null): Composicao {
  if (faixa === null) return compor(W, H, proporcao, temNome, temLinha, folga)
  const [w, h] = faixa.onde === 'direita' ? [W * (1 - faixa.parte), H] : [W, H * (1 - faixa.parte)]
  const c = compor(w, h, proporcao, temNome, temLinha, folga)
  return c.semImagem ? { ...c, imagem: [0, 0, W, H] } : c
}
