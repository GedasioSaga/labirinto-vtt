/** OS DESAFIOS do cartão Experimente: marcam-se sozinhos quando o gesto dele cumpre a frase. */
import { comprimento, distanciaAoTrecho } from '../../cidades/fonte/contas.js'
import { linhaDaRua } from '../../cidades/fonte/ruas.js'
import { acharCoisa } from './modelo.js'

export const DESAFIOS = [
  ['rua', 'Faça uma rua curva com casas dos dois lados', 'Pincel Rua, à mão, no chão aberto.'],
  ['zona', 'Troque o que nasce num pedaço e veja a gente mudar', 'Clique no bairro, clique de novo no quarteirão e escolha outra coisa.'],
  ['casa', 'Pegue uma casa, mova e gire', 'Arraste a casa. Depois puxe a bolinha da frente dela.'],
  ['mar', 'Puxe o quebra-mar para outra forma', 'É a língua de pedra no mar, à esquerda. Clique e puxe um ponto.'],
  ['mato', 'Tire as árvores de um lugar e ponha em outro', 'Pincel Apagar na mata, depois pincel Árvore no limpo.'],
]
const CASAS_DE_CADA_LADO = 2
/** Quanto a linha se afasta da reta entre as pontas para contar como curva. */
const CURVA = 0.07

function curvaComCasas(estado, rua) {
  const linha = linhaDaRua(rua)
  const [a, b] = [linha[0], linha.at(-1)]
  const reta = comprimento(b[0] - a[0], b[1] - a[1])
  if (linha.reduce((m, [x, y]) => Math.max(m, distanciaAoTrecho(x, y, ...a, ...b)), 0) < Math.max(1.5, reta * CURVA)) return false
  const lados = [0, 0]
  for (const c of estado.casas) for (let i = 1; i < linha.length; i += 1) {
    const [p, q] = [linha[i - 1], linha[i]]
    if (distanciaAoTrecho(c.x, c.y, ...p, ...q) > rua.largura / 2 + c.d / 2 + 4) continue
    lados[(q[0] - p[0]) * (c.y - p[1]) - (q[1] - p[1]) * (c.x - p[0]) > 0 ? 1 : 0] += 1
    break
  }
  return lados.every((n) => n >= CASAS_DE_CADA_LADO)
}

/** Devolve `olhar(gesto, antes, depois, refs)`: verdadeiro se algum desafio novo se cumpriu. */
export function criarDesafios() {
  const feitos = new Set()
  const [minhas, movidas, giradas] = [new Set(), new Set(), new Set()]
  let tirou = false
  let pos = false
  function olhar(gesto, antes, depois, refs) {
    const eram = feitos.size
    const casas = refs.filter((r) => r.tipo === 'casa').map((r) => r.id)
    if (gesto === 'pincel rua' || (gesto === 'ponto' && refs[0]?.tipo === 'rua')) for (const r of refs) if (r.tipo === 'rua') minhas.add(r.id)
    for (const id of minhas) { const rua = acharCoisa(depois, { tipo: 'rua', id }); if (rua && !rua.feitio && !feitos.has('rua') && curvaComCasas(depois, rua)) feitos.add('rua') }
    if (gesto === 'uso' || (gesto === 'pincel bairro' && refs[0] && acharCoisa(depois, refs[0])?.pai !== null)) feitos.add('zona')
    if (gesto.startsWith('mover')) casas.forEach((id) => movidas.add(id))
    if (gesto.endsWith('girar')) casas.forEach((id) => giradas.add(id))
    if ([...movidas].some((id) => giradas.has(id))) feitos.add('casa')
    if (gesto === 'ponto' && refs[0]?.tipo === 'rua' && acharCoisa(depois, refs[0])?.feitio === 'quebramar') feitos.add('mar')
    const arrastouArvore = gesto === 'mover' && refs.some((r) => r.tipo === 'objeto')
    tirou ||= gesto === 'apagar verde' || arrastouArvore || (gesto === 'pincel apagar' && depois.objetos.length < antes.objetos.length)
    pos ||= gesto === 'pincel arvore' || arrastouArvore
    if (tirou && pos) feitos.add('mato')
    return feitos.size > eram
  }
  return { feitos, olhar }
}
