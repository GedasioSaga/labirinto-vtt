/**
 * A LUZ: quanto cada lugar está aceso por tocha, lampião e cristal, com a sombra que a rocha faz. Puro.
 *
 * Cada luz lança raios pela malha de nível: a rocha para o raio, e a face dela ainda pega um quadrado e meio de luz.
 * O facho que cai de cima não esbarra em parede: quem o pinta é o pintor, e aqui ele só diz o que clareia.
 */
import { ROCHA, caixaDaLuz, nivelEm } from './caverna.js'
import { comprimento, entre, suave } from './contas.js'

const RAIOS = 128
const PASSO = 0.25
/** Quanto a luz ainda entra na rocha em que bateu, em quadrados. */
const NA_FACE = 1.7

const raiosGuardados = new WeakMap()

/** Até onde vai cada raio de uma luz. Guarda por luz e por malha: a mesma dupla volta a cada janela. */
function raiosDaLuz(estado, l) {
  const guardado = raiosGuardados.get(l)
  if (guardado && guardado.nivel === estado.nivel) return guardado.longe
  const longe = new Float32Array(RAIOS)
  for (let k = 0; k < RAIOS; k += 1) {
    const a = (k / RAIOS) * Math.PI * 2
    const [dx, dy] = [Math.cos(a), Math.sin(a)]
    let t = PASSO
    // A tocha de parede fica encostada na rocha: a primeira pedra colada nela não conta.
    while (t < l.raio && (t < 0.7 || nivelEm(estado, l.x + dx * t, l.y + dy * t) !== ROCHA)) t += PASSO
    longe[k] = t
  }
  raiosGuardados.set(l, { nivel: estado.nivel, longe })
  return longe
}

/** Quanto uma luz clareia um ponto, de 0 a `forca`. Só a rocha pega luz depois da beira: chão atrás de parede fina, não. */
function clarear(estado, longe, l, x, y) {
  const [dx, dy] = [x - l.x, y - l.y]
  const d = comprimento(dx, dy)
  if (d >= l.raio) return 0
  const a = (Math.atan2(dy, dx) / (Math.PI * 2)) * RAIOS + RAIOS
  const k = Math.floor(a)
  const ate = longe[k % RAIOS] + (longe[(k + 1) % RAIOS] - longe[k % RAIOS]) * (a - k)
  const cai = 1 - d / l.raio
  const passa = nivelEm(estado, x, y) === ROCHA ? suave(ate + NA_FACE, ate + 0.2, d) : suave(ate + 0.2, ate - 0.3, d)
  return cai * cai * l.forca * passa
}

/** Chama `f(i, j, quente, fria)` em cada amostra do retângulo que alguma luz alcança. */
export function iluminar(estado, [i0, j0, i1, j1], porQuadrado, f) {
  for (const l of estado.luzes) {
    if (l.tipo === 'facho') continue
    const [x0, y0, x1, y1] = caixaDaLuz(l)
    const [a0, b0] = [Math.max(i0, Math.floor(x0 * porQuadrado)), Math.max(j0, Math.floor(y0 * porQuadrado))]
    const [a1, b1] = [Math.min(i1, Math.ceil(x1 * porQuadrado)), Math.min(j1, Math.ceil(y1 * porQuadrado))]
    if (a0 >= a1 || b0 >= b1) continue
    const longe = raiosDaLuz(estado, l)
    const fria = l.cor === 'fria'
    for (let j = b0; j < b1; j += 1) {
      for (let i = a0; i < a1; i += 1) {
        const v = clarear(estado, longe, l, (i + 0.5) / porQuadrado, (j + 0.5) / porQuadrado)
        if (v) f(i, j, fria ? 0 : v, fria ? v : 0)
      }
    }
  }
  if (estado.lume) acenderPorCelula(estado, [i0, j0, i1, j1], porQuadrado, f)
}

/** Na tela da jogadora não há lista de luzes: cada célula vista traz quanto está acesa. */
function acenderPorCelula({ lume, largura, altura }, [i0, j0, i1, j1], porQuadrado, f) {
  const [L, A] = [largura * 2, altura * 2]
  const em = (m, i, j) => m[entre(j, 0, A - 1) * L + entre(i, 0, L - 1)] / 100
  for (let j = j0; j < j1; j += 1) {
    const v = ((j + 0.5) / porQuadrado) * 2 - 0.5
    const cj = Math.floor(v)
    for (let i = i0; i < i1; i += 1) {
      const u = ((i + 0.5) / porQuadrado) * 2 - 0.5
      const ci = Math.floor(u)
      const [quente, fria] = [lume.quente, lume.fria].map((m) => {
        const cima = em(m, ci, cj) + (em(m, ci + 1, cj) - em(m, ci, cj)) * (u - ci)
        const baixo = em(m, ci, cj + 1) + (em(m, ci + 1, cj + 1) - em(m, ci, cj + 1)) * (u - ci)
        return cima + (baixo - cima) * (v - cj)
      })
      if (quente || fria) f(i, j, quente, fria)
    }
  }
}

/** Quanto o facho clareia o chão num ponto: a mancha redonda onde ele bate. */
export function manchaDoFacho(l, x, y) {
  return l.forca * suave(l.raio * 1.25, l.raio * 0.35, comprimento(x - l.x, y - l.y))
}

/** As luzes que batem num ponto, em `[quente, fria]`: é o que faz a jogadora ver um lugar longe da tocha dela. */
export function luzNoPonto(estado, x, y) {
  let quente = 0
  let fria = 0
  for (const l of estado.luzes) {
    const caixa = caixaDaLuz(l)
    if (x < caixa[0] || y < caixa[1] || x > caixa[2] || y > caixa[3]) continue
    const v = l.tipo === 'facho' ? manchaDoFacho(l, x, y) : clarear(estado, raiosDaLuz(estado, l), l, x, y)
    if (l.cor === 'fria') fria += v
    else quente += v
  }
  return [quente, fria]
}
