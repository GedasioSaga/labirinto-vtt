/**
 * O CHÃO DA CIDADE, separado do terreno em volta: qualquer um dos dez de dentro com qualquer um dos de fora. Igual ao de
 * fora não guarda nada (`estado.chao` não existe) e o mapa sai como sempre. Um bairro pode ter o chão dele (`bairro.chao`).
 */
import { sorte } from '../contas.js'

/** A ordem é o número que o mapa guarda em cada quadrado; o zero é o chão de fora. */
export const CHAOS = [['igual', 'Igual ao de fora'], ['grama', 'Grama'], ['terra', 'Terra batida'], ['areia', 'Areia'], ['ferro', 'Areia de ferro'], ['pedra', 'Pedra'], ['laje', 'Laje'], ['metal', 'Metal'], ['neve', 'Neve'], ['cinza', 'Cinza']]
export const numeroDoChao = (qual) => Math.max(0, CHAOS.findIndex(([v]) => v === qual))
/** Na montanha e na caverna o chão é a rocha de cada andar. */
export const SEM_CHAO = ['montanhosa', 'subterranea']

const faixa = (id, nome, [menos, mais], fabrica, resto = {}) => ({ id, nome, controle: 'faixa', menos, mais, min: 0, max: 1, fabrica, quando: 'naHora', ...resto })
const liga = (id, nome, ajuda, fabrica, resto = {}) => ({ id, nome, controle: 'liga', ajuda, fabrica, quando: 'naHora', ...resto })

/** O que cada chão tem de seu. A pedra e o metal são os mesmos controles do lado de fora (`terreno/campos.js`). */
export const DA_PEDRA = [
  faixa('rachado', 'Rachaduras', ['Poucas', 'Muitas'], 0.5, { aVista: true }),
  faixa('musgo', 'Musgo', ['Nenhum', 'Muito'], 0.35, { aVista: true }),
  faixa('seixos', 'Seixos e cascalho', ['Nenhum', 'Muitos'], 0.45),
]
export const DO_METAL = [
  faixa('ferrugem', 'Ferrugem', ['Nenhuma', 'Muita'], 0.4, { aVista: true }),
  faixa('brilho', 'Brilho do metal', ['Fosco', 'Polido'], 0.55, { aVista: true }),
  faixa('grades', 'Grades no chão', ['Nenhuma', 'Muitas'], 0.4),
  faixa('tubos', 'Tubos no chão', ['Nenhum', 'Muitos'], 0.4),
]
const PROPRIAS = {
  pedra: DA_PEDRA,
  metal: DO_METAL,
  laje: [faixa('mato', 'Mato nas juntas', ['Nenhum', 'Muito'], 0.3, { aVista: true })],
  neve: [faixa('camada', 'Neve no chão', ['Falhada', 'Funda'], 0.7, { aVista: true })],
  cinza: [faixa('brasas', 'Brasas nas rachaduras', ['Apagadas', 'Vivas'], 0.45, { aVista: true })],
  areia: [faixa('ondas', 'Ondas do vento', ['Lisa', 'Marcada'], 0.5, { aVista: true })],
  ferro: [faixa('brilho', 'Brilho do metal', ['Fosco', 'Polido'], 0.55, { aVista: true })],
}
const DE_TODOS = [
  faixa('passagem', 'Passagem de um chão para o outro', ['Seca', 'Suave'], 0.35, { aVista: true }),
  faixa('alem', 'Além das casas, sem muralha', ['Rente', 'Longe'], 0.35),
  faixa('verde', 'Plantas nos quintais', ['Nenhuma', 'Todas'], 0.7),
  liga('ruas', 'Ruas e praças combinam', 'O calçamento pega a cor e a poeira do chão', true),
]
export const ESCOLHAS_DO_CHAO = Object.fromEntries(CHAOS.slice(1).map(([qual]) => [qual, [...(PROPRIAS[qual] || []), ...DE_TODOS]]))
const valores = (itens) => Object.fromEntries(itens.map((i) => [i.id, i.fabrica]))

const temNosBairros = (estado) => estado.bairros.some((b) => b.chao)
/** O chão de dentro com todos os valores, ou `null` quando ninguém pediu outro. Só num bairro, vale o de fábrica do resto. */
export function chaoDe(estado) {
  if (SEM_CHAO.includes(estado.tipo) || (!estado.chao && !temNosBairros(estado))) return null
  const { qual = 'igual' } = estado.chao || {}
  return { qual, ...valores(DE_TODOS), ...(estado.chao || {}) }
}

/** O que o pintor precisa saber de cada chão que aparece no mapa: `{ [número]: valores }`. Nada aqui diz onde. */
export function materiaisDoChao(estado) {
  const chao = chaoDe(estado)
  const quais = new Set([chao.qual, ...estado.bairros.map((b) => b.chao)].filter((v) => v && v !== 'igual'))
  // O bairro com o chão da cidade usa os controles dela; com outro, os de fábrica.
  return Object.fromEntries([...quais].map((qual) => [numeroDoChao(qual), { ...valores(PROPRIAS[qual] || []), ...(qual === chao.qual ? estado.chao : null), qual }]))
}
/** Em quantos lugares diferentes o desenho do chão pode começar. São poucos de propósito: por eles não se acha a semente. */
export const ondeComeca = (semente) => Math.floor(sorte(semente, 501) * 64)
