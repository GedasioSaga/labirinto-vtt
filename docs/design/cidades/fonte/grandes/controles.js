/** Os controles das obras grandes, no molde que o painel das escolhas já sabe desenhar, e o que elas têm de respeitar. */
import { comprimento, dentroDoContorno, distanciaAoTrecho } from '../contas.js'
import { linhaDaRua } from '../ruas.js'

export const faixa = (id, nome, [menos, mais], fabrica, resto = {}) => ({ id, nome, controle: 'faixa', menos, mais, min: 0, max: 1, fabrica, quando: 'naHora', ...resto })
export const medida = (id, nome, [min, max, passo], fabrica, resto = {}) => ({ id, nome, controle: 'medida', min, max, passo, dizer: (v) => v.toLocaleString('pt-BR'), fabrica, quando: 'naHora', ...resto })
export const liga = (id, nome, ajuda, fabrica, resto = {}) => ({ id, nome, controle: 'liga', ajuda, fabrica, quando: 'naHora', ...resto })
export const opcoes = (id, nome, itens, fabrica, resto = {}) => ({ id, nome, controle: 'opcoes', itens, fabrica, quando: 'naHora', ...resto })
export const quadrados = (v) => `${v.toLocaleString('pt-BR')} quadrados`
export const deFabrica = (itens) => Object.fromEntries(itens.map((i) => [i.id, i.fabrica]))

/** O que obra nenhuma pode cobrir: monumento, castelo, farol e praça, cada um como `[x, y, raio]`. */
export function intocaveis(estado) {
  return [
    ...(estado.monumentos || []).map((m) => [m.x, m.y, comprimento(m.w, m.d) / 2 + 1.5]),
    ...(estado.marcos || []).map((m) => [m.x, m.y, m.tipo === 'castelo' ? 20 * (m.tam || 1) : 5]),
    ...estado.pracas.map(({ p }) => {
      const [x, y] = [p.reduce((s, v) => s + v[0], 0) / p.length, p.reduce((s, v) => s + v[1], 0) / p.length]
      return [x, y, Math.max(...p.map((v) => comprimento(v[0] - x, v[1] - y)))]
    }),
  ]
}
/** Quantas ruas de verdade passam a menos de `r` do ponto; o beco se desvia. */
export const ruasPerto = (estado, x, y, r) => estado.ruas.reduce((n, rua) => n + (!rua.beco && passaPerto(linhaDaRua(rua), x, y, r + rua.largura / 2) ? 1 : 0), 0)
function passaPerto(linha, x, y, r) {
  for (let i = 1; i < linha.length; i += 1) if (distanciaAoTrecho(x, y, ...linha[i - 1], ...linha[i]) < r) return true
  return false
}
/** O meio das casas: é para ele que a obra olha quando precisa saber onde fica a cidade. */
export function meioDasCasas(estado, anel = null) {
  const casas = anel ? estado.casas.filter((c) => dentroDoContorno(anel.p, c[1], c[2])) : estado.casas
  if (!casas.length) return [estado.largura / 2, estado.altura / 2]
  return [1, 2].map((k) => casas.reduce((s, c) => s + c[k], 0) / casas.length)
}
