/**
 * A LUZ: quanto cada lugar está aceso por tocha, lampião e cristal, com a sombra que a rocha faz. Puro.
 *
 * Cada luz lança raios pela malha de nível: a rocha para o raio, e a face dela ainda pega um quadrado e meio de luz.
 * O facho que cai de cima não esbarra em parede: quem o pinta é o pintor, e aqui ele só diz o que clareia.
 * A lava também é luz: o clarão dela anda pelo vão aberto e a rocha o segura (`claraoDaLava`).
 */
import { CELULAS, LAVA, ROCHA, caixaDaLuz, nivelEm } from './caverna.js'
import { comprimento, entre, suave } from './contas.js'

const RAIOS = 128
const PASSO = 0.25
/** Quanto a luz ainda entra na rocha em que bateu, em quadrados. */
const NA_FACE = 1.7

/** Até onde vai o clarão da lava, em células, e quanto ele é forte na beira dela. */
const CLARAO = 5 * CELULAS
const FORCA_DA_LAVA = 0.8
/** Quanto do clarão ainda pega em cada camada de rocha que ele encosta. */
const CLARAO_NA_ROCHA = [0.85, 0.5, 0.2]
/** De quantas células de folga uma janela precisa para dar o mesmo clarão que o mapa inteiro. */
const FOLGA_DO_CLARAO = CLARAO + CLARAO_NA_ROCHA.length + 1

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

/**
 * O clarão da lava em cada célula do retângulo (em células, preso ao mapa), ou `null` se ali não há lava. Ele cai com o
 * caminho andado pelo vão aberto, não com a distância reta: atrás de parede fina nada acende.
 */
export function claraoDaLava({ nivel, liquido, largura }, [i0, j0, i1, j1]) {
  const L = largura * CELULAS
  const [w, h] = [i1 - i0, j1 - j0]
  const em = (q) => (j0 + Math.floor(q / w)) * L + i0 + (q % w)
  // Passo reto custa 5 e na diagonal 7: contas inteiras, e a roda sai quase redonda.
  const limite = CLARAO * 5
  const baldes = Array.from({ length: limite + 1 }, () => [])
  for (let q = 0; q < w * h; q += 1) if (liquido[em(q)] === LAVA && nivel[em(q)] !== ROCHA) baldes[0].push(q)
  if (!baldes[0].length) return null
  const andou = new Uint8Array(w * h).fill(255)
  for (const q of baldes[0]) andou[q] = 0
  const valor = new Float32Array(w * h)
  let beira = []
  const aberta = (i, j) => i >= 0 && j >= 0 && i < w && j < h && nivel[(j0 + j) * L + i0 + i] !== ROCHA
  for (let custo = 0; custo <= limite; custo += 1) {
    for (const q of baldes[custo]) {
      if (andou[q] !== custo) continue
      valor[q] = FORCA_DA_LAVA * (1 - custo / limite) ** 2
      const [i, j] = [q % w, Math.floor(q / w)]
      for (let v = -1; v <= 1; v += 1) for (let u = -1; u <= 1; u += 1) {
        const p = q + v * w + u
        if (!aberta(i + u, j + v)) {
          if (i + u >= 0 && j + v >= 0 && i + u < w && j + v < h) beira.push([p, valor[q]])
          continue
        }
        const ate = custo + (u && v ? 7 : 5)
        if (ate >= andou[p] || ate > limite || (u && v && !(aberta(i + u, j) && aberta(i, j + v)))) continue
        andou[p] = ate
        baldes[ate].push(p)
      }
    }
  }
  for (const quanto of CLARAO_NA_ROCHA) {
    const adiante = []
    const camada = new Map()
    for (const [p, v] of beira) if (!valor[p] && v > (camada.get(p) || 0)) camada.set(p, v)
    for (const [p, v] of camada) valor[p] = v * quanto
    for (const [p, v] of camada) {
      const [i, j] = [p % w, Math.floor(p / w)]
      for (const [u, k] of [[i - 1, j], [i + 1, j], [i, j - 1], [i, j + 1]]) if (u >= 0 && k >= 0 && u < w && k < h && !aberta(u, k)) adiante.push([k * w + u, v])
    }
    beira = adiante
  }
  return valor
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
  const [L, A] = [estado.largura * CELULAS, estado.altura * CELULAS]
  if (estado.lume) {
    // Na tela da jogadora não há lista de luzes nem clarão calculado: cada célula vista traz quanto está acesa.
    const { quente, fria } = estado.lume
    porCelula([i0, j0, i1, j1], porQuadrado, [quente, fria], [0, 0, L, A], (i, j, q, v) => f(i, j, q / 100, v / 100))
    return
  }
  const noMapa = (v, soma, limite) => entre(Math.floor((v / porQuadrado) * CELULAS) + soma, 0, limite)
  const janela = [noMapa(i0, -FOLGA_DO_CLARAO, L), noMapa(j0, -FOLGA_DO_CLARAO, A), noMapa(i1, FOLGA_DO_CLARAO + 1, L), noMapa(j1, FOLGA_DO_CLARAO + 1, A)]
  const clarao = claraoDaLava(estado, janela)
  if (clarao) porCelula([i0, j0, i1, j1], porQuadrado, [clarao, clarao], janela, (i, j, quente) => f(i, j, quente, 0))
}

/** Lê duas malhas de células, lisas entre uma célula e outra, em cada amostra do retângulo onde há algo. */
function porCelula([i0, j0, i1, j1], porQuadrado, malhas, [c0, l0, c1, l1], f) {
  const w = c1 - c0
  const em = (m, i, j) => m[(entre(j, l0, l1 - 1) - l0) * w + entre(i, c0, c1 - 1) - c0]
  for (let j = j0; j < j1; j += 1) {
    const v = ((j + 0.5) / porQuadrado) * CELULAS - 0.5
    const cj = Math.floor(v)
    for (let i = i0; i < i1; i += 1) {
      const u = ((i + 0.5) / porQuadrado) * CELULAS - 0.5
      const ci = Math.floor(u)
      const [a, b] = malhas.map((m) => {
        const cima = em(m, ci, cj) + (em(m, ci + 1, cj) - em(m, ci, cj)) * (u - ci)
        const baixo = em(m, ci, cj + 1) + (em(m, ci + 1, cj + 1) - em(m, ci, cj + 1)) * (u - ci)
        return cima + (baixo - cima) * (v - cj)
      })
      if (a || b) f(i, j, a, b)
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
