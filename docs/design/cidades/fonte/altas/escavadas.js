/**
 * AS CASAS ESCAVADAS NA ROCHA. São casas da lista como as outras (abrem, apagam e entram no sorteio); o que muda é o
 * lugar: o corpo fica inteiro dentro da parede ou do pilar, e a porta dá para o pé da face. De fora só se vê a fachada.
 */
import { Blocos, caixaDosPontos, cantosDoRetangulo, comprimento, curto, distanciaDoRetangulo, entre, mistura, pontoMaisPerto, retangulosSeTocam, sorte } from '../contas.js'
import { tracosDaMuralha } from '../muralha.js'
import { linhaDaRua } from '../ruas.js'
import { ROCHA, andarNoPonto, andaresDoEstado, larguraDaFace, lerAndar, proibeCasa, quedaEntre, rumoDaParede, sePisa } from './andares.js'

/** O degrau da porta, que sai do pé da rocha. */
export const SOLEIRA = 0.3
/** A frente talhada é um pouco mais estreita que a casa atrás dela. */
export const LARGURA_DA_FACHADA = 0.86
/** Quanto chão pode haver entre a porta e a rua. */
export const PASSEIO_DA_PORTA = 4.2
/** Cada tantos quadrados de parede, uma porta: menos que isso vira pombal, mais que isso some na rocha. */
const [VAO_MENOR, VAO_MAIOR] = [6.4, 13]
/** Os modelos que cabem numa parede, do maior ao menor (números de `MODELOS`). */
const CABEM = [[3, 5, 6], [2, 5, 5], [0, 4, 5]]

/** O meio da frente e o rumo para onde ela olha. */
function frente([, x, y, giro], [, d]) {
  const [nx, ny] = [-Math.sin(giro), Math.cos(giro)]
  return { x: x + (nx * d) / 2, y: y + (ny * d) / 2, nx, ny }
}

/** Onde se pisa ao sair da casa: depois da face da rocha. */
export function portaDaEscavada(estado, casa, tamanho) {
  const f = frente(casa, tamanho)
  const campo = andaresDoEstado(estado)
  // Fora da caverna (o mestre pode trocar o chão em volta de uma casa aberta) a porta é a frente mesmo.
  if (!campo) return { ...f, face: 0 }
  for (let t = 0; t < 7; t += 0.25) {
    const { nivel, sobe, acima } = lerAndar(campo, f.x + f.nx * t, f.y + f.ny * t)
    if (nivel !== ROCHA && nivel > 0 && sobe >= larguraDaFace(quedaEntre(campo, acima > ROCHA ? nivel : acima, nivel))) return { ...f, x: f.x + f.nx * t, y: f.y + f.ny * t, face: t }
  }
  return { ...f, face: 3 }
}

const faces = new WeakMap()
/**
 * Da frente da casa até o degrau da porta, em quadrados. A página pergunta isto a cada passo do mouse e não tem o campo dos
 * andares: aqui a face se mede pela conta direta dos traços.
 */
function ateOPeDaPorta({ relevo }, casa, { x, y, nx, ny }) {
  const guardada = faces.get(casa)
  if (guardada && guardada.formas === relevo.formas) return guardada.sai
  let t = 0
  let andar = ROCHA
  for (; t < 7; t += 0.25) if ((andar = andarNoPonto(relevo, x + nx * t, y + ny * t)) !== ROCHA) break
  // Já fora da rocha na frente: o mestre cavou em volta da casa aberta, e parede para uma fachada não há.
  const sai = t ? SOLEIRA + (sePisa(andar) ? t + larguraDaFace(relevo.alturas[ROCHA] - relevo.alturas[andar]) : 3) : 0
  faces.set(casa, { formas: relevo.formas, sai })
  return sai
}

export const temFachada = (estado, casa, tamanho) => ateOPeDaPorta(estado, casa, frente(casa, tamanho)) > 0

/** A frente talhada na parede: da casa escavada fechada, é só o que se vê. */
export function cantosDaFachada(estado, casa, tamanho) {
  const f = frente(casa, tamanho)
  const pe = ateOPeDaPorta(estado, casa, f)
  // Na parede de viés a face é um pouco mais comprida que a conta: a folga deixa o pé da porta dentro.
  const sai = pe && pe + SOLEIRA
  return cantosDoRetangulo(f.x + (f.nx * sai) / 2, f.y + (f.ny * sai) / 2, casa[3], tamanho[0] * LARGURA_DA_FACHADA, sai)
}
/** A casa inteira com a frente dela: do fundo, dentro da rocha, até o degrau da porta. */
export function cantosComAFachada(estado, casa, tamanho, folga = 0) {
  const f = frente(casa, tamanho)
  const sai = ateOPeDaPorta(estado, casa, f)
  return cantosDoRetangulo(casa[1] + (f.nx * sai) / 2, casa[2] + (f.ny * sai) / 2, casa[3], tamanho[0], tamanho[1] + sai, folga)
}

/**
 * Os lugares de fachada de um bairro, já em ordem de sorteio: `{ x, y, giro, modelo, P, porta }`. `T` é o terreno do
 * bairro com as ruas e as casas que já existem.
 */
export function lugaresNaRocha(estado, T, bairro, zona) {
  const campo = andaresDoEstado(estado)
  const { M } = T
  const achados = []
  for (let j = 0; j < M.A; j += 1) {
    for (let i = 0; i < M.L; i += 1) {
      const [x, y] = [M.x0 + (i + 0.5) / 2, M.y0 + (j + 0.5) / 2]
      if (zona && !zona.perto(x, y)) continue
      const { nivel, sobe, acima } = lerAndar(campo, x, y)
      if (nivel !== bairro.andar || acima !== ROCHA) continue
      const face = larguraDaFace(quedaEntre(campo, ROCHA, nivel))
      if (Math.abs(sobe - face - 0.15) > 0.26) continue
      const rua = ruaPerto(T, x, y)
      if (rua) achados.push({ x, y, face, rua, vez: sorte(bairro.semente, 151, Math.round(x * 2), Math.round(y * 2)) })
    }
  }
  achados.sort((a, b) => a.vez - b.vez)
  const muros = estado.muralhas.flatMap((m) => tracosDaMuralha(estado, m).map((linha) => ({ linha, longe: m.largura / 2 + 4.6 })))
  // Rua tapada pela rocha continua lá, à espera de alguém cavar: a casa não nasce em cima dela.
  const tapadas = new Blocos(16)
  for (const rua of estado.ruas) {
    const linha = linhaDaRua(rua)
    for (let i = 1; i < linha.length; i += 1) tapadas.por(caixaDosPontos([linha[i - 1], linha[i]], rua.largura / 2 + 0.3), { a: linha[i - 1], b: linha[i], r: rua.largura / 2 + 0.3 })
  }
  const [postas, lugares] = [[], []]
  for (const porta of achados) {
    const vao = mistura(VAO_MAIOR, VAO_MENOR, bairro.escolhas.aperto) * mistura(0.85, 1.3, sorte(bairro.semente, 152, Math.round(porta.x * 2), Math.round(porta.y * 2)))
    if (postas.some((p) => comprimento(p.x - porta.x, p.y - porta.y) < vao)) continue
    const n = rumoDaParede(campo, porta.x, porta.y)
    const lugar = n && caberNaRocha(estado, T, porta, n, { lugares, muros, tapadas })
    if (!lugar) continue
    postas.push(porta)
    lugares.push(lugar)
  }
  return lugares
}

/** O ponto de rua mais perto da porta, com o caminho livre até ele. */
function ruaPerto(T, x, y) {
  let melhor = null
  const alcance = PASSEIO_DA_PORTA
  for (const s of T.segs.perto([x - alcance, y - alcance, x + alcance, y + alcance])) {
    const [dx, dy] = [s.b[0] - s.a[0], s.b[1] - s.a[1]]
    const t = entre(((x - s.a[0]) * dx + (y - s.a[1]) * dy) / (dx * dx + dy * dy || 1), 0, 1)
    const [px, py] = [s.a[0] + dx * t, s.a[1] + dy * t]
    const d = comprimento(px - x, py - y) - s.r
    if (d <= alcance - 0.4 && (!melhor || d < melhor.d)) melhor = { x: px, y: py, d }
  }
  return melhor
}

function caberNaRocha(estado, T, porta, [nx, ny], { lugares, muros, tapadas }) {
  const campo = andaresDoEstado(estado)
  const giro = Math.round(Math.atan2(-nx, ny) * 1000) / 1000
  for (const [modelo, w, d] of CABEM) {
    for (const recuo of [0.3, 0.8, 1.4]) {
      const longe = porta.face + 0.15 + recuo + d / 2
      const [x, y] = [curto(porta.x - nx * longe), curto(porta.y - ny * longe)]
      const P = cantosDoRetangulo(x, y, giro, w, d)
      if (!inteiraNaRocha(P, (px, py) => lerAndar(campo, px, py).nivel === ROCHA && andarNoPonto(estado.relevo, px, py) === ROCHA)) continue
      if (muros.some((m) => pontoMaisPerto(m.linha, x, y).d < m.longe) || lugares.some((o) => retangulosSeTocam(P, o.P, 0.5))) continue
      const caixa = caixaDosPontos(P, 0.6)
      if (T.casas.perto(caixa).some((o) => retangulosSeTocam(P, o.P, 0.5)) || tapadas.perto(caixa).some((s) => distanciaDoRetangulo(P, s.a, s.b) < s.r + 0.3)) continue
      const passeio = cantosDoRetangulo((porta.x + porta.rua.x) / 2, (porta.y + porta.rua.y) / 2, Math.atan2(porta.rua.y - porta.y, porta.rua.x - porta.x), comprimento(porta.rua.x - porta.x, porta.rua.y - porta.y) + 0.1, 1.2)
      if (T.casas.perto(caixaDosPontos(passeio)).some((o) => retangulosSeTocam(passeio, o.P))) continue
      if (![0.35, 0.7].every((t) => andavel(campo, mistura(porta.x, porta.rua.x, t), mistura(porta.y, porta.rua.y, t)))) continue
      return { x, y, giro, modelo, P, porta: { x: porta.x, y: porta.y } }
    }
  }
  return null
}

const andavel = (campo, x, y) => !proibeCasa(campo, x, y, lerAndar(campo, x, y).nivel) || lerAndar(campo, x, y).sobe > 2.4

/** `naRocha(x, y)` responde na beira toda da casa, a cada meio quadrado, e no meio dela. */
export function inteiraNaRocha(P, naRocha) {
  for (let e = 0; e < 4; e += 1) {
    const [a, b] = [P[e], P[(e + 1) % 4]]
    const n = Math.ceil(comprimento(b[0] - a[0], b[1] - a[1]) * 2)
    for (let k = 0; k < n; k += 1) if (!naRocha(mistura(a[0], b[0], k / n), mistura(a[1], b[1], k / n))) return false
  }
  return naRocha((P[0][0] + P[2][0]) / 2, (P[0][1] + P[2][1]) / 2)
}
