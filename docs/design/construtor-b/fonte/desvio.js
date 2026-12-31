/** A casa trancada não anda: rua e muro passam rente a ela, e a água deixa uma ilhota em volta. */
import { aguaEm, campoDoEstado } from '../../cidades/fonte/agua.js'
import { amostrar, caixaDosPontos, comprimento, curto, distanciaAoTrecho, distanciaDoRetangulo, entre, enxugar } from '../../cidades/fonte/contas.js'
import { linhaDaRua } from '../../cidades/fonte/ruas.js'
import { aprontarCampo } from './aguaDaMesa.js'
import { alargar, cantosDe, tocam } from './geometria.js'
import { caixaDaLinha, ehNaAgua } from './obra.js'

const FOLGA = { rua: 0.4, muro: 1.2 }
/** Só desvia quem passa mesmo por cima: trancar uma casa rente à rua não entorta a rua. */
const ENCOSTA = { rua: 0.02, muro: 0.5 }
/** Trecho reto mais comprido que isto ganha um ponto perto de cada ponta: sem eles a curva abre barriga em cima dos vizinhos. */
const [RETO_COMPRIDO, JUNTO_DA_PONTA] = [7, 2]
const ILHOTA = 3.4
const linhaDe = (tipo, c) => (tipo === 'rua' ? linhaDaRua(c) : c.fechada ? [...c.p, c.p[0]] : c.p)
const bate = (linha, casa, meia) => linha.some((b, i) => i > 0 && distanciaAoTrecho(casa.x, casa.y, linha[i - 1][0], linha[i - 1][1], b[0], b[1]) < comprimento(casa.w, casa.d) / 2 + meia && distanciaDoRetangulo(cantosDe(casa), linha[i - 1], b) < meia)

export function desviarDasTrancadas(estado, caixa) {
  const presas = estado.casas.filter((c) => c.tranca && c.x > caixa[0] - 12 && c.x < caixa[2] + 12 && c.y > caixa[1] - 12 && c.y < caixa[3] + 12)
  if (!presas.length) return estado
  let { proximo } = estado
  const passar = (tipo, lista) => {
    let mexeu = false
    const nova = lista.flatMap((c) => {
      if (tipo === 'rua' && (ehNaAgua(c) || c.dona !== undefined)) return [c]
      const linha = linhaDe(tipo, c)
      const meia = c.largura / 2 + FOLGA[tipo]
      if (!tocam(alargar(caixaDaLinha(linha), 12), caixaDosPontos(presas.map((p) => [p.x, p.y]), 12)) || !presas.some((p) => bate(linha, p, c.largura / 2 + ENCOSTA[tipo]))) return [c]
      mexeu = true
      const p = contornar(linha, presas, meia)
      const torta = { ...c, p: segurar(enxugar(p, 0.25)), ...(tipo === 'rua' ? { reta: undefined } : { fechada: false }) }
      const pronta = linhaDe(tipo, torta)
      if (!presas.some((v) => bate(pronta, v, meia - 0.3))) return [torta]
      // Entre duas casas trancadas coladas não há por onde passar: a linha para de um lado e recomeça do outro.
      return cortar(pronta, presas, meia).map((v, k) => ({ ...torta, id: k ? proximo++ : c.id, p: segurar(v) }))
    })
    return mexeu ? nova : lista
  }
  const ruas = passar('rua', estado.ruas)
  const muros = passar('muro', estado.muros)
  return ruas === estado.ruas && muros === estado.muros ? estado : { ...estado, proximo, ruas, muros }
}
function segurar(p) {
  const o = [p[0]]
  for (let i = 1; i < p.length; i += 1) {
    const [a, b] = [p[i - 1], p[i]]
    const l = comprimento(b[0] - a[0], b[1] - a[1])
    if (l > RETO_COMPRIDO) for (const t of [JUNTO_DA_PONTA / l, 1 - JUNTO_DA_PONTA / l]) o.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t])
    o.push(b)
  }
  return o.map(([x, y]) => [curto(x), curto(y)])
}

function contornar(inicial, presas, meia) {
  let linha = amostrar(inicial, 1)
  for (const c of presas) {
    if (!bate(linha, c, meia)) continue
    const R = comprimento(c.w, c.d) / 2 + meia + 0.25
    const perto = linha.filter(([x, y]) => comprimento(x - c.x, y - c.y) < R)
    if (!perto.length) continue
    const [a, b] = [perto[0], perto[perto.length - 1]]
    const l = comprimento(b[0] - a[0], b[1] - a[1])
    const [ux, uy] = l > 0.5 ? [(b[0] - a[0]) / l, (b[1] - a[1]) / l] : [1, 0]
    const media = perto.reduce((s, [x, y]) => s + (x - c.x) * -uy + (y - c.y) * ux, 0)
    const lado = media >= 0 ? 1 : -1
    linha = linha.map(([x, y]) => {
      if (comprimento(x - c.x, y - c.y) >= R) return [x, y]
      const t = entre((x - c.x) * ux + (y - c.y) * uy, -R, R)
      const n = lado * Math.sqrt(Math.max(0, R * R - t * t))
      return [c.x + ux * t - uy * n, c.y + uy * t + ux * n]
    })
    linha = amostrar(linha, 1)
  }
  return linha
}

function cortar(linha, presas, meia) {
  const o = []
  let atual = []
  const fechar = () => { if (atual.length > 3) o.push(enxugar(atual, 0.2)); atual = [] }
  for (const p of amostrar(linha, 0.8)) {
    if (presas.some((c) => comprimento(p[0] - c.x, p[1] - c.y) < comprimento(c.w, c.d) / 2 + meia + 0.8)) fechar()
    else atual.push(p)
  }
  fechar()
  return o
}

/** A água não leva a casa trancada. */
export function secarTrancadas(estado, caixa) {
  const campo = campoDoEstado(estado)
  const molhadas = campo ? estado.casas.filter((c) => c.tranca && c.x > caixa[0] - 8 && c.x < caixa[2] + 8 && c.y > caixa[1] - 8 && c.y < caixa[3] + 8 && aguaEm(campo, c.x, c.y) > -comprimento(c.w, c.d) / 2 - 1) : []
  if (!molhadas.length) return estado
  let { proximo } = estado
  const ilhotas = molhadas.map((c) => ({ id: proximo++, faz: 'terra', p: [[c.x, c.y], [curto(c.x + 0.2), c.y]], raio: curto(comprimento(c.w, c.d) / 2 + ILHOTA), beira: 'falesia', nome: 'Ilhota' }))
  const novo = { ...estado, proximo, agua: { ...estado.agua, formas: [...estado.agua.formas, ...ilhotas] } }
  aprontarCampo(estado, novo)
  return novo
}
