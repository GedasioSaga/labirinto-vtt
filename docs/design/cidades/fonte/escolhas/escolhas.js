/**
 * AS ESCOLHAS DE CADA CIDADE: o que ele pode mudar, com o valor que ela tem de fábrica. No estado só entra o que ele
 * mudou (`estado.jeito`): voltar ao de fábrica apaga a chave, e a cidade sai igual à de sempre. Quando é a semente que dá o
 * valor de fábrica, o que ele escolheu fica guardado mesmo igual ao sorteado: vale também para a próxima semente.
 *
 * `naCheia`: o de fábrica da cidade do botão de encher, quando é outro.
 * `quando`: `monta` faz a cidade de novo com a mesma semente; `naHora` só troca o desenho; `noLugar` mexe na cidade que
 * está na mesa sem refazê-la.
 */
import { MODELO, semMudar } from '../cidade.js'
import { pieresDaCheia, pieresDaCidade } from '../cidadeCosteira.js'
import { entre } from '../contas.js'
import { ladosDosAneis, maisPlataformas, plataformasDaCidade } from '../hoje/cidadeScifi.js'
import { escolheAMuralha, itensDoFormato, soNaDeSempre, soNumCentro } from '../formatos/escolhasDoFormato.js'
import { usaFormato } from '../formatos/qualFormato.js'
import { FORMAS } from '../ilhas/formas.js'
import { LIGACOES, mudarLigacao, qualLigacao } from '../ilhas/ligacao.js'
import { VENTO_DE_FABRICA, contarMoinhos, mudarMoinhos, mudarTamanhoDosMoinhos } from '../ilhas/moinhos.js'
import { FABRICA_DAS_ILHAS, planoDasIlhas } from '../ilhas/planoDasIlhas.js'
import { monumentosDaCheia } from '../imperio/capital.js'
import { AVENIDAS, CORES_DA_BANDEIRA, ESTILOS_DO_IMPERIO, FABRICA_DO_IMPERIO, MAIOR_TAMANHO, QUAIS_MONUMENTOS, imperioDe } from '../imperio/estilos.js'
import { NAVEGANDO_DE_FABRICA } from '../porto.js'

const quadrados = (v) => `${v.toLocaleString('pt-BR')} quadrados`
const numero = (v) => v.toLocaleString('pt-BR')
const porCento = (v) => `${Math.round(v * 100)}%`
/** Na cidade cheia a ilha cresce até caberem as casas pedidas: o que ele escolhe ali é a proporção. */
const daIlha = (fabrica) => (v, estado) => (estado?.cheia ? porCento(v / fabrica) : quadrados(v))
const medida = (id, nome, [min, max, passo], fabrica, resto = {}) => ({ id, nome, controle: 'medida', min, max, passo, dizer: numero, fabrica, quando: 'monta', ...resto })
const faixa = (id, nome, [menos, mais], fabrica, resto = {}) => ({ id, nome, controle: 'faixa', menos, mais, min: 0, max: 1, fabrica, quando: 'monta', ...resto })
const opcoes = (id, nome, itens, fabrica, resto = {}) => ({ id, nome, controle: 'opcoes', itens, fabrica, quando: 'monta', ...resto })
const liga = (id, nome, ajuda, fabrica, resto = {}) => ({ id, nome, controle: 'liga', ajuda, fabrica, quando: 'monta', ...resto })

const BEIRAS = [['mistura', 'Mistura'], ['praia', 'Praia'], ['falesia', 'Penhasco']]
/** `vale`: sem moinho, sem muralha ou com uma ilha só, estes controles não mudariam nada, e saem da tela. */
const temMoinho = { vale: (estado) => contarMoinhos(estado) > 0 }
const temMuralha = { vale: (estado) => estado.jeito?.muralhas !== 0 || !escolheAMuralha(estado) }
const temOutraIlha = { vale: (estado) => (estado.jeito?.quantas ?? FABRICA_DAS_ILHAS.quantas) > 1 }
/** Cheia, a cidade tem o tamanho das casas pedidas. */
const temTamanho = { vale: (estado) => !estado.cheia }
/** Na cheia de fábrica toda ilha tem casas. */
const temIlhaSemCasa = { vale: (estado) => !estado.cheia || estado.jeito?.semCasa > 0 }
/** O que as duas cidades de água dividem. */
const DO_MAR = [
  medida('moinhos', 'Moinhos', [0, 12, 1], 0, { quando: 'noLugar', ler: contarMoinhos, mudar: mudarMoinhos }),
  medida('moinhoTam', 'Tamanho dos moinhos', [0.4, 1.6, 0.1], 1, { ...temMoinho, quando: 'noLugar', mudar: mudarTamanhoDosMoinhos, dizer: porCento }),
  faixa('vento', 'Giro das pás', ['Paradas', 'Rápidas'], VENTO_DE_FABRICA, { ...temMoinho, quando: 'naHora' }),
  medida('barcos', 'Barcos no mar', [0, 30, 1], NAVEGANDO_DE_FABRICA, { quando: 'naHora' }),
  faixa('mata', 'Mata', ['Rala', 'Fechada'], 0.5, { quando: 'naHora' }),
  faixa('rochas', 'Rochas e recifes', ['Poucos', 'Muitos'], 0.5, { quando: 'naHora' }),
]
/** As alças que empurram o que cada bairro da moderna e da sci-fi sorteou. */
const DOS_BAIRROS = [
  faixa('altura', 'Altura dos prédios', ['Baixos', 'Altos'], 0.5, { aVista: true }),
  faixa('verde', 'Verde', ['Pouco', 'Muito'], 0.5),
  faixa('idade', 'Conservação', ['Nova', 'Gasta'], 0.5),
]
/** O modelo das casas compridas de atrás do cais. */
const PRIMEIRO_ARMAZEM = 12
export const contarArmazens = (estado) => estado.casas.filter((c) => c[MODELO] >= PRIMEIRO_ARMAZEM).length

/** O porto fica no canal da capital de sempre: nos formatos a muralha passa entre a rua e a água. */
const temPorto = (estado) => !usaFormato(estado.jeito) && imperioDe(estado).canal

export const ESCOLHAS = {
  murada: [
    ...itensDoFormato('murada'),
    medida('tamanho', 'Tamanho da cidade', [70, 150, 5], 100, { ...temTamanho, aVista: true, dizer: (v) => `${v}%` }),
    opcoes('tracado', 'Traçado', [['sorteado', 'Sorteado'], ['redondo', 'Redondo'], ['grade', 'Em grade'], ['torto', 'Torto']], 'sorteado', { aVista: true, vale: soNumCentro }),
    opcoes('muralhas', 'Muralhas', [[0, 'Nenhuma'], [1, 'Uma'], [2, 'Duas']], 1, { aVista: true, vale: escolheAMuralha }),
    medida('torres', 'Torre a cada', [10, 40, 1], 20, { ...temMuralha, dizer: quadrados }),
    medida('ruas', 'Ruas grandes', [2, 8, 1], 4, { vale: soNumCentro }),
    medida('praca', 'Tamanho da praça', [60, 180, 10], 100, { dizer: (v) => `${v}%` }),
    medida('campo', 'Campo em volta', [0, 60, 5], 0, { dizer: (v) => (v ? `mais ${v} quadrados` : 'O de sempre') }),
  ],
  costeira: [
    opcoes('costa', 'Forma da costa', [['baia', 'Baía'], ['reta', 'Reta'], ['cabo', 'Cabo'], ['foz', 'Foz de rio']], 'baia', { aVista: true }),
    opcoes('lado', 'O mar fica', [['sorteado', 'Sorteado'], [0, 'Embaixo'], [1, 'À direita'], [2, 'Em cima'], [3, 'À esquerda']], 'sorteado', { aVista: true }),
    liga('muralha', 'Muralha', 'Desce a encosta e acaba na água', true, { aVista: true }),
    opcoes('beira', 'Beira do mar', BEIRAS, 'mistura'),
    medida('pieres', 'Píeres', [0, 9, 1], (estado) => (estado.cheia ? pieresDaCheia(estado.cheia) : pieresDaCidade(estado.semente)), { maximo: (estado) => (estado.cheia ? 9 : 6) }),
    medida('armazens', 'Armazéns atrás do cais', [0, 8, 1], null, { ler: contarArmazens }),
    liga('pierL', 'Píer em L', 'Um píer comprido que dobra, com um farolete na ponta', false),
    liga('navio', 'Navio grande no cais', 'O maior deles fica sempre encostado', false, { quando: 'naHora' }),
    liga('quebramar', 'Quebra-mar', 'Fecha o porto, com um farol na ponta', true),
    liga('farol', 'Farol', 'Na ponta de pedra', true),
    ...DO_MAR,
  ],
  arquipelago: [
    opcoes('ligacao', 'De uma ilha à outra', LIGACOES, 'algumas', { aVista: true, quando: 'noLugar', pedeOMar: true, ler: qualLigacao, mudar: mudarLigacao }),
    medida('quantas', 'Quantas ilhas', [1, 24, 1], FABRICA_DAS_ILHAS.quantas, { aVista: true, naPlanta: true, naCheia: 8 }),
    opcoes('arruma', 'Arrumação', [['volta', 'Em volta'], ['fila', 'Em fila'], ['soltas', 'Espalhadas']], FABRICA_DAS_ILHAS.arruma, { aVista: true }),
    opcoes('forma', 'Forma das ilhas', [...FORMAS, ['sortidas', 'Sortidas']], FABRICA_DAS_ILHAS.forma, { aVista: true }),
    medida('principal', 'Tamanho da principal', [30, 110, 2], FABRICA_DAS_ILHAS.principal, { naPlanta: true, dizer: daIlha(FABRICA_DAS_ILHAS.principal) }),
    medida('outras', 'Tamanho das outras', [10, 50, 1], FABRICA_DAS_ILHAS.outras, { ...temOutraIlha, naPlanta: true, dizer: daIlha(FABRICA_DAS_ILHAS.outras) }),
    faixa('varia', 'Quanto variam', ['Todas iguais', 'Bem diferentes'], FABRICA_DAS_ILHAS.varia, { ...temOutraIlha, naPlanta: true }),
    medida('distancia', 'Mar entre elas', [4, 40, 1], FABRICA_DAS_ILHAS.distancia, { ...temOutraIlha, naPlanta: true, naCheia: 12, dizer: quadrados }),
    medida('semCasa', 'Ilhas sem casa', [0, 23, 1], (estado, jeito) => planoDasIlhas(estado.semente, { ...jeito, semCasa: undefined }).pequenas, { ...temOutraIlha, naPlanta: true, naCheia: 0, maximo: (estado, jeito) => (jeito.quantas ?? FABRICA_DAS_ILHAS.quantas) - 1 }),
    opcoes('beira', 'Beira das ilhas', BEIRAS, 'mistura'),
    liga('muralha', 'Muralha na principal', 'Fecha a cidade, com um portão em cada rua', true),
    liga('farol', 'Farol nas ilhas sem casa', 'Uma sim, outra não: a outra tem uma ruína', true, temIlhaSemCasa),
    ...DO_MAR,
  ],
  imperio: [
    ...itensDoFormato('imperio'),
    opcoes('estilo', 'Estilo', ESTILOS_DO_IMPERIO, FABRICA_DO_IMPERIO.estilo, { aVista: true }),
    opcoes('muralhas', 'Muralhas', [[0, 'Nenhuma'], [1, 'Uma'], [2, 'Duas'], [3, 'Três']], FABRICA_DO_IMPERIO.muralhas, { aVista: true, vale: soNaDeSempre }),
    opcoes('voltas', 'Muralhas', [[0, 'Nenhuma'], [1, 'Uma'], [2, 'Duas']], 1, { aVista: true, vale: (estado) => usaFormato(estado.jeito) && escolheAMuralha(estado) }),
    opcoes('avenida', 'Avenida', AVENIDAS, FABRICA_DO_IMPERIO.avenida, { aVista: true, vale: soNaDeSempre }),
    medida('monumentos', 'Quantos monumentos', [3, 40, 1], FABRICA_DO_IMPERIO.monumentos, { aVista: true, maximo: (estado) => (estado.cheia ? 40 : 16), naCheia: (estado) => monumentosDaCheia(estado.cheia) }),
    {
      id: 'quais', nome: 'Quais monumentos', controle: 'varios', itens: QUAIS_MONUMENTOS, fabrica: FABRICA_DO_IMPERIO.quais, quando: 'monta',
      // O botão que não mudaria nada fica apagado, com o motivo na frase de baixo.
      presos: (estado) => (temPorto(estado) ? [] : ['porto']),
      ajuda: (estado) => `O palácio está sempre na cidade.${temPorto(estado) ? '' : usaFormato(estado.jeito) ? ' O porto de rio só cabe na capital de um centro, com o Canal ligado.' : ' O porto de rio precisa do Canal ligado.'}`,
    },
    medida('tamanho', 'Tamanho da cidade', [70, MAIOR_TAMANHO, 5], FABRICA_DO_IMPERIO.tamanho, { ...temTamanho, dizer: (v) => `${v}%` }),
    liga('aqueduto', 'Aqueduto', 'Passa por cima das ruas e acaba nas termas', FABRICA_DO_IMPERIO.aqueduto, { vale: soNaDeSempre }),
    liga('canal', 'Canal', 'De pedra, com uma ponte em cada rua grande', FABRICA_DO_IMPERIO.canal, { vale: soNaDeSempre }),
    faixa('mata', 'Verde', ['Pouco', 'Muito'], FABRICA_DO_IMPERIO.mata, { quando: 'naHora' }),
    faixa('riqueza', 'Riqueza', ['Decadente', 'Reluzente'], FABRICA_DO_IMPERIO.riqueza, { quando: 'naHora' }),
    faixa('bandeiras', 'Bandeiras', ['Nenhuma', 'Muitas'], FABRICA_DO_IMPERIO.bandeiras, { quando: 'naHora' }),
    { id: 'bandeira', nome: 'Cor da bandeira', controle: 'cor', itens: CORES_DA_BANDEIRA, fabrica: FABRICA_DO_IMPERIO.bandeira, quando: 'naHora' },
  ],
  moderna: [
    ...itensDoFormato('moderna'),
    medida('tamanho', 'Tamanho da cidade', [70, 160, 10], 100, { ...temTamanho, aVista: true, dizer: (v) => `${v}%` }),
    opcoes('diagonais', 'Avenidas em diagonal', [['sorteado', 'Sorteado'], [0, 'Nenhuma'], [1, 'Uma'], [2, 'Duas']], 'sorteado', { aVista: true, vale: soNumCentro }),
    ...DOS_BAIRROS,
    liga('rio', 'Rio', 'Corta a cidade, com pontes nas ruas', true, { vale: soNumCentro }),
    liga('viaduto', 'Viaduto', 'Passa por cima das ruas de uma avenida', true, { vale: soNumCentro }),
    liga('trilho', 'Trem', 'Um trilho no alto, com estação', true),
  ],
  scifi: [
    ...itensDoFormato('scifi'),
    medida('tamanho', 'Tamanho da cidade', [70, 160, 10], 100, { ...temTamanho, aVista: true, dizer: (v) => `${v}%` }),
    opcoes('lados', 'Lados dos anéis', [['sorteado', 'Sorteado'], [6, 'Seis'], [7, 'Sete'], [8, 'Oito']], 'sorteado', { aVista: true, vale: soNumCentro }),
    medida('plataformas', 'Plataformas suspensas', [0, 8, 1], (estado, jeito) => plataformasDaCidade(ladosDosAneis(estado.semente, jeito)), { aVista: true, maximo: (estado, jeito) => maisPlataformas(ladosDosAneis(estado.semente, jeito)), dizer: (v) => (v ? numero(v) : 'Nenhuma') }),
    ...DOS_BAIRROS,
    liga('trilho', 'Trilho aéreo', 'Passa por cima de uma avenida grande', true),
    liga('escudo', 'Escudo de energia', 'Fecha a cidade, com um portão em cada rua', true),
  ],
  montanhosa: [], subterranea: [],
}

function fabricaDe(item, estado, jeito) {
  const v = estado.cheia && item.naCheia !== undefined ? item.naCheia : item.fabrica
  return typeof v === 'function' ? v(estado, jeito || {}) : v
}
/** O de fábrica dele muda de uma cidade para outra: apagar a escolha perderia o que ele pediu. */
const variaDeCidade = (item, { cheia }) => typeof item.fabrica === 'function' || Boolean(cheia && item.naCheia !== undefined)

/** O que o controle mostra: o que há no mapa, o que ele escolheu ou o de fábrica. */
export function valorDaEscolha(item, estado, guardado = estado.jeito) {
  if (item.ler) return item.ler(estado)
  return guardado?.[item.id] ?? fabricaDe(item, estado, guardado)
}
export const maximoDaEscolha = (item, estado) => (item.maximo ? item.maximo(estado, estado.jeito || {}) : item.max)

/** O que ele escolheu com `muda` por cima, sem o que voltou ao de fábrica; `null` se não sobra nada. */
export function comValor(itens, estado, guardado, muda) {
  const fica = Object.entries({ ...guardado, ...muda }).filter(([id, v]) => {
    const item = itens.find((i) => i.id === id)
    return item && v !== undefined && (!(id in muda) || variaDeCidade(item, estado) || v !== item.fabrica)
  })
  return fica.length ? Object.fromEntries(fica) : null
}

/** Um valor vindo de fora (receita colada) posto dentro do que o controle aceita; `undefined` se não serve. */
export function valorValido(item, texto) {
  if (item.controle === 'liga') return texto === 'sim' ? true : texto === 'nao' ? false : undefined
  if (item.controle === 'opcoes' || item.controle === 'formato') return item.itens.map(([v]) => v).find((v) => String(v) === texto)
  if (item.controle === 'cor') return /^#[0-9a-f]{6}$/i.test(texto) ? texto.toLowerCase() : item.itens.map(([v]) => v).find((v) => v === texto)
  if (item.controle === 'varios') {
    const pedidos = texto.split('+')
    const servem = item.itens.map(([v]) => v).filter((v) => pedidos.includes(v))
    return servem.length || texto === 'nenhum' ? servem.join('+') : undefined
  }
  if (item.valida) return item.valida(texto)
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
    // Quem se lê no próprio mapa só fica guardado se o mapa mudou.
    return r.estado === estado && quais.every((i) => i.ler) ? { ...semMudar(estado), avisos: r.avisos } : { ...r, estado: comJeito(r.estado) }
  }
  if (JSON.stringify(jeito) === JSON.stringify(estado.jeito || null)) return semMudar(estado)
  if (quais.every((i) => i.quando === 'naHora')) return { ...semMudar(estado), estado: comJeito(estado), nota: null }
  return montar(jeito)
}
