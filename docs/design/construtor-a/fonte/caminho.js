/**
 * O CAMINHO DE TERRA da porta até a rua, para a casa que ele pôs longe dela. Reto quando dá; senão, contornando o que há.
 */
import { comprimento, curto, distanciaAoTrecho } from '../../cidades/fonte/contas.js'
import { aguaEm } from '../../cidades/fonte/agua.js'
import { distanciaDoRetangulo } from '../../cidades/fonte/contas.js'
import { cantosDaCasa, portaDaCasa } from './cidade.js'

/** Mais longe que o último, a casa fica sem rua e a ficha dela diz. */
const ALCANCES = [26, 70]
const VIZINHOS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.42], [1, -1, 1.42], [-1, 1, 1.42], [-1, -1, 1.42]]

/** `{ rua, linha }` ou `null`. */
export function caminhoAteARua(cidade, casa) {
  const porta = portaDaCasa(casa)
  const reto = oMaisReto(cidade, casa, porta)
  if (reto) return reto
  for (const alcance of ALCANCES) {
    if (!cidade.ruas.perto([porta[0] - alcance, porta[1] - alcance, porta[0] + alcance, porta[1] + alcance]).length) continue
    const achado = contornando(cidade, casa, porta, alcance)
    if (achado) return achado
  }
  return null
}

function oMaisReto(cidade, casa, [px, py]) {
  const perto = []
  for (const s of cidade.ruas.perto([px - 24, py - 24, px + 24, py + 24])) {
    const [dx, dy] = [s.b[0] - s.a[0], s.b[1] - s.a[1]]
    const t = Math.max(0, Math.min(1, ((px - s.a[0]) * dx + (py - s.a[1]) * dy) / (dx * dx + dy * dy || 1)))
    const p = [s.a[0] + dx * t, s.a[1] + dy * t]
    perto.push([comprimento(p[0] - px, p[1] - py), s.id, p])
  }
  perto.sort((a, b) => a[0] - b[0])
  for (const [, rua, p] of perto.slice(0, 12)) if (cidade.trechoLivre([px, py], p, casa.id)) return { rua, linha: [[px, py], p].map((v) => v.map(curto)) }
  return null
}

/** Busca de quadrado em quadrado, com o chão perguntado só onde ela passa. */
function contornando(cidade, casa, [px, py], alcance) {
  const [x0, y0] = [Math.floor(px) - alcance, Math.floor(py) - alcance]
  const L = alcance * 2 + 1
  const custo = new Float32Array(L * L).fill(Infinity)
  const veio = new Int32Array(L * L).fill(-1)
  const campo = cidade.campo()
  const meu = cantosDaCasa(casa)
  const livre = (x, y) => {
    if (x < 1 || y < 1 || x > cidade.mesa.largura - 1 || y > cidade.mesa.altura - 1 || aguaEm(campo, x, y) > -0.6) return false
    const caixa = [x - 1, y - 1, x + 1, y + 1]
    if (cidade.muros.perto(caixa).some((s) => distanciaAoTrecho(x, y, s.a[0], s.a[1], s.b[0], s.b[1]) < s.r + 1.1)) return false
    if (distanciaDoRetangulo(meu, [x, y], [x, y]) < 0.5) return false
    return cidade.casas.perto(caixa).every((o) => o.id === casa.id || distanciaDoRetangulo(o.P, [x, y], [x, y]) > 1.1)
  }
  const ruaEm = (x, y) => {
    for (const s of cidade.ruas.perto([x, y, x, y])) if (distanciaAoTrecho(x, y, s.a[0], s.a[1], s.b[0], s.b[1]) <= s.r) return s.id
    return 0
  }
  const comeco = alcance * L + alcance
  custo[comeco] = 0
  const baldes = [[comeco]]
  for (let b = 0; b < baldes.length; b += 1) {
    for (const q of baldes[b] || []) {
      if (custo[q] < b - 0.01 || custo[q] >= b + 1) continue
      const [i, j] = [q % L, Math.floor(q / L)]
      const [x, y] = [x0 + i + 0.5, y0 + j + 0.5]
      const rua = q === comeco ? 0 : ruaEm(x, y)
      if (rua) return fechar(q, rua)
      for (const [dx, dy, c] of VIZINHOS) {
        const [u, v] = [i + dx, j + dy]
        if (u < 0 || v < 0 || u >= L || v >= L) continue
        const k = v * L + u
        const novo = custo[q] + c
        if (novo >= custo[k] || !(ruaEm(x0 + u + 0.5, y0 + v + 0.5) || livre(x0 + u + 0.5, y0 + v + 0.5))) continue
        custo[k] = novo
        veio[k] = q
        const balde = Math.floor(novo)
        if (!baldes[balde]) baldes[balde] = []
        baldes[balde].push(k)
      }
    }
  }
  return null

  function fechar(q, rua) {
    const p = []
    for (let k = q; k !== comeco && k >= 0; k = veio[k]) p.push([x0 + (k % L) + 0.5, y0 + Math.floor(k / L) + 0.5])
    p.push([px, py])
    p.reverse()
    // Corta as quinas que a malha pôs: de cada ponto, vai direto ao mais longe que se alcança.
    const linha = [p[0]]
    for (let i = 0; i < p.length - 1;) {
      let j = p.length - 1
      while (j > i + 1 && !cidade.trechoLivre(p[i], p[j], casa.id)) j -= 1
      if (j === i + 1 && !cidade.trechoLivre(p[i], p[j], casa.id)) return null
      linha.push(p[j])
      i = j
    }
    return { rua, linha: linha.map((v) => v.map(curto)) }
  }
}
