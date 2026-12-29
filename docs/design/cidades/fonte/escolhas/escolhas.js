/**
 * AS ESCOLHAS DE CADA CIDADE: o que ele pode mudar, com o valor que ela tem de fábrica. No estado só entra o que ele
 * mudou (`estado.jeito`): voltar ao de fábrica apaga a chave, e a cidade sai igual à de sempre.
 *
 * `quando`: `monta` faz a cidade de novo com a mesma semente; `naHora` só troca o desenho; `noLugar` mexe na cidade que
 * está na mesa sem refazê-la.
 */
import { MODELO, semMudar } from '../cidade.js'
import { entre, sorte } from '../contas.js'
import { FORMAS } from '../ilhas/formas.js'
import { LIGACOES, mudarLigacao, qualLigacao } from '../ilhas/ligacao.js'
import { VENTO_DE_FABRICA, contarMoinhos, mudarMoinhos } from '../ilhas/moinhos.js'
import { FABRICA_DAS_ILHAS, planoDasIlhas } from '../ilhas/planoDasIlhas.js'
import { NAVEGANDO_DE_FABRICA } from '../porto.js'

const quadrados = (v) => `${v.toLocaleString('pt-BR')} quadrados`
const numero = (v) => v.toLocaleString('pt-BR')
const medida = (id, nome, [min, max, passo], fabrica, resto = {}) => ({ id, nome, controle: 'medida', min, max, passo, dizer: numero, fabrica, quando: 'monta', ...resto })
const faixa = (id, nome, [menos, mais], fabrica, resto = {}) => ({ id, nome, controle: 'faixa', menos, mais, min: 0, max: 1, fabrica, quando: 'monta', ...resto })
const opcoes = (id, nome, itens, fabrica, resto = {}) => ({ id, nome, controle: 'opcoes', itens, fabrica, quando: 'monta', ...resto })
const liga = (id, nome, ajuda, fabrica, resto = {}) => ({ id, nome, controle: 'liga', ajuda, fabrica, quando: 'monta', ...resto })

const BEIRAS = [['mistura', 'Mistura'], ['praia', 'Praia'], ['falesia', 'Penhasco']]
/** `vale`: sem moinho, sem muralha ou com uma ilha só, estes controles não mudariam nada, e saem da tela. */
const temMoinho = { vale: (estado) => contarMoinhos(estado) > 0 }
const temMuralha = { vale: (estado) => estado.jeito?.muralhas !== 0 }
const temOutraIlha = { vale: (estado) => (estado.jeito?.quantas ?? FABRICA_DAS_ILHAS.quantas) > 1 }
/** O que as duas cidades de água dividem. */
const DO_MAR = [
  medida('moinhos', 'Moinhos', [0, 12, 1], 0, { quando: 'noLugar', ler: contarMoinhos, mudar: mudarMoinhos }),
  medida('moinhoTam', 'Tamanho dos moinhos', [0.6, 1.2, 0.1], 1, { ...temMoinho, quando: 'naHora', dizer: (v) => `${Math.round(v * 100)}%` }),
  faixa('vento', 'Giro das pás', ['Paradas', 'Rápidas'], VENTO_DE_FABRICA, { ...temMoinho, quando: 'naHora' }),
  medida('barcos', 'Barcos no mar', [0, 30, 1], NAVEGANDO_DE_FABRICA, { quando: 'naHora' }),
  faixa('mata', 'Mata', ['Rala', 'Fechada'], 0.5, { quando: 'naHora' }),
  faixa('rochas', 'Rochas e recifes', ['Poucos', 'Muitos'], 0.5, { quando: 'naHora' }),
]
/** O modelo das casas compridas de atrás do cais. */
const PRIMEIRO_ARMAZEM = 12
const contarArmazens = (estado) => estado.casas.filter((c) => c[MODELO] >= PRIMEIRO_ARMAZEM).length

export const ESCOLHAS = {
  murada: [
    medida('tamanho', 'Tamanho da cidade', [70, 150, 5], 100, { aVista: true, dizer: (v) => `${v}%` }),
    opcoes('tracado', 'Traçado', [['redondo', 'Redondo'], ['grade', 'Em grade'], ['torto', 'Torto']], (estado) => ['redondo', 'grade', 'torto'][Math.floor(sorte(estado.semente, 1) * 3)], { aVista: true }),
    opcoes('muralhas', 'Muralhas', [[0, 'Nenhuma'], [1, 'Uma'], [2, 'Duas']], 1, { aVista: true }),
    medida('torres', 'Torre a cada', [10, 40, 1], 20, { ...temMuralha, dizer: quadrados }),
    medida('ruas', 'Ruas grandes', [2, 8, 1], 4),
    medida('praca', 'Tamanho da praça', [60, 180, 10], 100, { dizer: (v) => `${v}%` }),
    medida('campo', 'Campo em volta', [0, 60, 5], 0, { dizer: (v) => (v ? `mais ${v} quadrados` : 'O de sempre') }),
  ],
  costeira: [
    opcoes('costa', 'Forma da costa', [['baia', 'Baía'], ['reta', 'Reta'], ['cabo', 'Cabo'], ['foz', 'Foz de rio']], 'baia', { aVista: true }),
    opcoes('lado', 'O mar fica', [[0, 'Embaixo'], [1, 'À direita'], [2, 'Em cima'], [3, 'À esquerda']], (estado) => Math.floor(sorte(estado.semente, 22) * 4), { aVista: true }),
    liga('muralha', 'Muralha', 'Desce a encosta e acaba na água', true, { aVista: true }),
    opcoes('beira', 'Beira do mar', BEIRAS, 'mistura'),
    medida('pieres', 'Píeres', [0, 6, 1], (estado) => (sorte(estado.semente, 25) < 0.3 ? 2 : 3)),
    medida('armazens', 'Armazéns atrás do cais', [0, 10, 1], null, { ler: contarArmazens }),
    liga('pierL', 'Píer em L', 'Um píer comprido que dobra, com um farolete na ponta', false),
    liga('navio', 'Navio grande no cais', 'O maior deles fica sempre encostado', false, { quando: 'naHora' }),
    liga('quebramar', 'Quebra-mar', 'Fecha o porto, com um farol na ponta', true),
    liga('farol', 'Farol', 'Na ponta de pedra', true),
    ...DO_MAR,
  ],
  arquipelago: [
    opcoes('ligacao', 'De uma ilha à outra', LIGACOES, 'algumas', { aVista: true, quando: 'noLugar', ler: qualLigacao, mudar: mudarLigacao }),
    medida('quantas', 'Quantas ilhas', [1, 24, 1], FABRICA_DAS_ILHAS.quantas, { aVista: true, naPlanta: true }),
    opcoes('arruma', 'Arrumação', [['volta', 'Em volta'], ['fila', 'Em fila'], ['soltas', 'Espalhadas']], FABRICA_DAS_ILHAS.arruma, { aVista: true }),
    opcoes('forma', 'Forma das ilhas', [...FORMAS, ['sortidas', 'Sortidas']], FABRICA_DAS_ILHAS.forma, { aVista: true }),
    medida('principal', 'Tamanho da principal', [30, 110, 2], FABRICA_DAS_ILHAS.principal, { naPlanta: true, dizer: quadrados }),
    medida('outras', 'Tamanho das outras', [10, 50, 1], FABRICA_DAS_ILHAS.outras, { ...temOutraIlha, naPlanta: true, dizer: quadrados }),
    faixa('varia', 'Quanto variam', ['Todas iguais', 'Bem diferentes'], FABRICA_DAS_ILHAS.varia, { ...temOutraIlha, naPlanta: true }),
    medida('distancia', 'Mar entre elas', [4, 40, 1], FABRICA_DAS_ILHAS.distancia, { ...temOutraIlha, naPlanta: true, dizer: quadrados }),
    medida('semCasa', 'Ilhas sem casa', [0, 23, 1], (estado, jeito) => planoDasIlhas(estado.semente, { ...jeito, semCasa: undefined }).pequenas, { ...temOutraIlha, naPlanta: true, maximo: (estado, jeito) => (jeito.quantas ?? FABRICA_DAS_ILHAS.quantas) - 1 }),
    opcoes('beira', 'Beira das ilhas', BEIRAS, 'mistura'),
    liga('muralha', 'Muralha na principal', 'Fecha a cidade, com um portão em cada rua', true),
    liga('farol', 'Farol nas ilhas sem casa', 'Uma sim, outra não: a outra tem uma ruína', true),
    ...DO_MAR,
  ],
  moderna: [], scifi: [], montanhosa: [], subterranea: [],
}

const fabricaDe = (item, estado, jeito) => (typeof item.fabrica === 'function' ? item.fabrica(estado, jeito || {}) : item.fabrica)

/** O que o controle mostra: o que há no mapa, o que ele escolheu ou o de fábrica. */
export function valorDaEscolha(item, estado, guardado = estado.jeito) {
  if (item.ler) return item.ler(estado)
  return guardado?.[item.id] ?? fabricaDe(item, estado, guardado)
}
export const maximoDaEscolha = (item, estado) => (item.maximo ? item.maximo(estado, estado.jeito || {}) : item.max)

/** O que ele escolheu com `muda` por cima, sem o que é igual ao de fábrica; `null` se não sobra nada. */
export function comValor(itens, estado, guardado, muda) {
  const junto = { ...guardado, ...muda }
  const fica = Object.entries(junto).filter(([id, v]) => {
    const item = itens.find((i) => i.id === id)
    return item && v !== undefined && v !== fabricaDe(item, estado, junto)
  })
  return fica.length ? Object.fromEntries(fica) : null
}

/** Um valor vindo de fora (receita colada) posto dentro do que o controle aceita; `undefined` se não serve. */
export function valorValido(item, texto) {
  if (item.controle === 'liga') return texto === 'sim' ? true : texto === 'nao' ? false : undefined
  if (item.controle === 'opcoes') return item.itens.map(([v]) => v).find((v) => String(v) === texto)
  if (item.controle === 'cor') return /^#[0-9a-f]{6}$/i.test(texto) ? texto.toLowerCase() : item.itens.map(([v]) => v).find((v) => v === texto)
  const v = Number(texto)
  return Number.isFinite(v) && texto !== '' ? entre(v, item.min, item.max) : undefined
}

/**
 * Muda as escolhas da cidade inteira. `montar` é quem faz a cidade de novo, com a semente dela e o jeito novo.
 */
export function mudarJeito(estado, itens, muda, montar) {
  const quais = Object.keys(muda).map((id) => itens.find((i) => i.id === id))
  if (quais.some((i) => !i)) return semMudar(estado)
  const jeito = comValor(itens, estado, estado.jeito, muda)
  const comJeito = (e) => {
    const { jeito: _antes, ...resto } = e
    return jeito ? { ...resto, jeito } : resto
  }
  if (quais.every((i) => i.quando === 'noLugar')) {
    const r = quais.reduce((v, item) => {
      const passo = item.mudar(v.estado, muda[item.id])
      return { ...passo, saiu: [...v.saiu, ...passo.saiu], avisos: [...v.avisos, ...passo.avisos] }
    }, { estado, saiu: [], avisos: [] })
    return r.estado === estado ? { ...semMudar(estado), avisos: r.avisos } : { ...r, estado: comJeito(r.estado) }
  }
  if (JSON.stringify(jeito) === JSON.stringify(estado.jeito || null)) return semMudar(estado)
  if (quais.every((i) => i.quando === 'naHora')) return { ...semMudar(estado), estado: comJeito(estado), nota: null }
  return montar(jeito)
}
