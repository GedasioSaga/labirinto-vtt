/**
 * O FORMATO DA CIDADE e o que vem com ele: a água por dentro, os bairros e o que há em volta dos muros. Cada item é uma escolha
 * como as outras (`escolhas/escolhas.js`); `bloco` diz em que grupo do cartão ele fica. Com tudo de fábrica a cidade é a de
 * sempre, feita pelo gerador antigo dela.
 */
import { cruzamentoDosTrechos, entre } from '../contas.js'
import { BAIRROS_DE_FABRICA, caraEmTexto, lerCara } from './manchas.js'
import { COM_CASTELO, MAIS_BAIRROS, formatoDe, usaFormato } from './qualFormato.js'

export const FORMATOS = [
  ['centro', 'Um centro'], ['rio', 'Rio no meio'], ['volta', 'Na volta do rio'], ['circulos', 'Círculos'],
  ['degraus', 'Em degraus'], ['fortaleza', 'Ilha-fortaleza'], ['peninsula', 'Península'], ['separados', 'Entre canais'],
]
/** Onde cada formato cabe. */
export const FORMATOS_DO_TIPO = {
  murada: FORMATOS.map(([id]) => id),
  // Na ilha-fortaleza e nos pedaços entre canais o palácio não acha chão para ele.
  imperio: ['centro', 'rio', 'volta', 'circulos', 'degraus', 'peninsula'],
  // As de hoje não têm degrau nem fortaleza; e cada bairro numa ilha pediria uma ponte por rua.
  moderna: ['centro', 'rio', 'volta', 'circulos', 'peninsula'],
  scifi: ['centro', 'rio', 'volta', 'circulos', 'peninsula'],
}

const RIOS = { centro: [0, 3], rio: [1, 3], circulos: [1, 2], peninsula: [0, 2] }
const comFormato = (...quais) => ({ vale: ({ jeito }) => quais.includes(formatoDe(jeito)) })
const temRio = ({ jeito }) => ['volta', 'fortaleza'].includes(formatoDe(jeito)) || (RIOS[formatoDe(jeito)] ? (jeito?.rios ?? RIOS[formatoDe(jeito)][0]) > 0 : false)
/** Entre os círculos o rio só tem um caminho: quem o desenha são eles. */
const rioSolto = (estado) => temRio(estado) && formatoDe(estado.jeito) !== 'circulos'
/** Entre dois muros dos degraus não cabe lago, parque nem praça, e a beira do abismo é sempre a mesma. */
const semDegraus = ({ jeito }) => formatoDe(jeito) !== 'degraus'
/** A água que ele mesmo pintou numa cidade de sempre não obedece a estes controles. */
const temAgua = (estado) => Boolean(estado.agua) && usaFormato(estado.jeito)
const numero = (v) => v.toLocaleString('pt-BR')
const ouNenhum = (nenhum) => (v) => (v ? numero(v) : nenhum)

const medida = (id, nome, [min, max, passo], fabrica, resto = {}) => ({ id, nome, controle: 'medida', min, max, passo, dizer: numero, fabrica, quando: 'monta', ...resto })
const faixa = (id, nome, [menos, mais], fabrica, resto = {}) => ({ id, nome, controle: 'faixa', menos, mais, min: 0, max: 1, fabrica, quando: 'monta', ...resto })
const opcoes = (id, nome, itens, fabrica, resto = {}) => ({ id, nome, controle: 'opcoes', itens, fabrica, quando: 'monta', ...resto })
const liga = (id, nome, ajuda, fabrica, resto = {}) => ({ id, nome, controle: 'liga', ajuda, fabrica, quando: 'monta', ...resto })

/** As ruas das cidades de hoje que passam por cima do rio. */
function pontesDeHoje({ ruas, aguas }) {
  const cruza = ({ p }) => aguas.some((a) => !a.lago && a.p.some((d, i) => i > 0 && p.some((b, k) => k > 0 && cruzamentoDosTrechos(a.p[i - 1], d, p[k - 1], b))))
  return ruas.filter(cruza).length
}

const contas = new WeakMap()
/** Com quantas pontes a cidade nasceu. Quem a montou já contou: contar aqui, com a água inteira, prenderia a página. */
function pontesNoMapa(estado) {
  if (!estado.tema) return estado.travessias ?? 0
  if (!contas.has(estado.ruas)) contas.set(estado.ruas, pontesDeHoje(estado))
  return contas.get(estado.ruas)
}

const DO_FORMATO = [
  { id: 'formato', nome: 'Formato da cidade', controle: 'formato', itens: FORMATOS, fabrica: 'centro', quando: 'monta', aVista: true },
  medida('circulos', 'Quantos círculos', [2, 5, 1], 4, { ...comFormato('circulos'), aVista: true }),
  medida('degraus', 'Quantos degraus', [2, 6, 1], 4, { ...comFormato('degraus'), aVista: true }),
  medida('pedacos', 'Quantos bairros no canal', [3, 9, 1], 6, { ...comFormato('separados'), aVista: true }),
  faixa('alturaDegrau', 'Altura de cada degrau', ['Baixa', 'Alta'], 0.5, comFormato('degraus')),
  liga('divisas', 'Muros entre os terraços', 'Ligam uma muralha à outra', true, comFormato('degraus')),
  liga('abismo', 'Abismo', 'Morde a cidade, com a ponte comprida até a vila do outro lado', true, comFormato('degraus')),
  liga('castelo', 'Castelo', 'No meio da cidade, com muro e torres próprias', ({ jeito }) => COM_CASTELO.includes(formatoDe(jeito))),
]
const DA_AGUA = [
  medida('rios', 'Rios', [0, 3, 1], ({ jeito }) => (RIOS[formatoDe(jeito)] || [0])[0], { aVista: true, vale: ({ jeito }) => Boolean(RIOS[formatoDe(jeito)]), ler: ({ jeito }) => entre(jeito?.rios ?? 0, ...(RIOS[formatoDe(jeito)] || [0, 0])), maximo: ({ jeito }) => (RIOS[formatoDe(jeito)] || [0, 0])[1], dizer: ouNenhum('Nenhum') }),
  faixa('largRio', 'Largura do rio', ['Estreito', 'Largo'], 0.4, { aVista: true, vale: temRio }),
  faixa('serpente', 'Curvas da água', ['Reta', 'Sinuosa'], 0.5, { aVista: true, vale: (e) => rioSolto(e) || ['separados', 'peninsula'].includes(formatoDe(e.jeito)) }),
  opcoes('entra', 'De onde a água vem', [['sorteado', 'Sorteado'], ['lado', 'Dos lados'], ['cima', 'De cima'], ['diagonal', 'Em diagonal']], 'sorteado', { vale: (e) => rioSolto(e) || ['degraus', 'peninsula'].includes(formatoDe(e.jeito)) }),
  liga('afluente', 'Afluente', 'Um rio menor que chega no maior', false, { vale: (e) => temRio(e) && formatoDe(e.jeito) !== 'fortaleza' }),
  liga('anel', 'Canal em anel', 'De pedra, em volta do meio da cidade', ({ jeito }) => formatoDe(jeito) === 'circulos'),
  liga('lago', 'Lago', 'Num bairro, com casas em volta', false, { vale: semDegraus }),
  opcoes('margem', 'Margem', [['areia', 'Areia'], ['pedra', 'Pedra'], ['cais', 'Cais']], 'areia', { vale: (e) => temAgua(e) && semDegraus(e) }),
  medida('pontes', 'Pontes', [1, 9, 1], null, { contado: true, ...comFormato('rio', 'volta', 'fortaleza'), maximo: ({ jeito }) => (formatoDe(jeito) === 'fortaleza' ? 4 : 9), ler: (estado) => estado.jeito?.pontes ?? Math.min(9, Math.max(1, pontesNoMapa(estado))) }),
  opcoes('ponte', 'Tipo das pontes', [['mistas', 'Variadas'], ['pedra', 'Pedra'], ['madeira', 'Madeira'], ['casas', 'Com casas'], ['castelo', 'Com torres']], 'mistas', { vale: (e) => temAgua(e) && semDegraus(e) && (formatoDe(e.jeito) !== 'peninsula' || temRio(e)) }),
]
const DOS_BAIRROS = [
  medida('bairros', 'Quantos bairros', [1, MAIS_BAIRROS, 1], BAIRROS_DE_FABRICA, { aVista: true }),
  // Um por bairro, e o sorteio das caras: quem os mostra é o quadro dos bairros, não a lista de controles.
  { id: 'caras', nome: 'Sorteio das caras', controle: 'sorteio', min: 0, max: 999, passo: 1, fabrica: 0, quando: 'monta', noQuadro: true },
  ...Array.from({ length: MAIS_BAIRROS }, (_, k) => ({ id: `b${k + 1}`, nome: `Bairro ${k + 1}`, controle: 'cara', fabrica: undefined, quando: 'monta', noQuadro: true, valida: (texto) => caraEmTexto(lerCara(texto)) })),
  liga('parque', 'Parque grande', 'Gramado com trilhas e árvores, o mais perto do meio que couber', false, { vale: semDegraus }),
  faixa('parqueTam', 'Tamanho do parque', ['Pequeno', 'Grande'], 0.5, { vale: (e) => Boolean(e.jeito?.parque) && semDegraus(e) }),
  medida('pracas', 'Praças pequenas', [0, 12, 1], null, { contado: true, vale: semDegraus, dizer: ouNenhum('Nenhuma'), ler: (estado) => estado.jeito?.pracas ?? Math.min(12, Math.max(0, estado.pracas.length - 1)) }),
]
const EM_VOLTA = [
  medida('aldeias', 'Aldeias', [0, 10, 1], ({ jeito }) => (usaFormato(jeito) ? 3 : 0), { aVista: true, dizer: ouNenhum('Nenhuma') }),
  medida('favela', 'Favela fora dos muros', [0, 5, 1], 0, { aVista: true, vale: ({ jeito }) => formatoDe(jeito) !== 'peninsula', dizer: ouNenhum('Nenhuma') }),
]
const noBloco = (bloco, itens) => itens.map((i) => ({ ...i, bloco }))
const ITENS = [...noBloco('formato', DO_FORMATO), ...noBloco('agua', DA_AGUA), ...noBloco('bairros', DOS_BAIRROS), ...noBloco('volta', EM_VOLTA)]
/** Na capital o palácio já é o castelo. */
const SEM = { imperio: ['castelo'] }
/** As de hoje só dividem com as outras a forma e a água: bairro, parque e ponte elas têm do jeito delas. */
const SO = ['formato', 'circulos', 'rios', 'largRio', 'serpente', 'entra', 'afluente', 'pontes']
const DE_HOJE = ['moderna', 'scifi']
const foraDoCentro = (i) => ({ ...i, vale: (estado) => formatoDe(estado.jeito) !== 'centro' && (!i.vale || i.vale(estado)) })
/** Os itens deste tipo: só os formatos que cabem nele. */
export const itensDoFormato = (tipo) => ITENS.filter((i) => !(SEM[tipo] || []).includes(i.id) && (!DE_HOJE.includes(tipo) || SO.includes(i.id))).map((i) => (DE_HOJE.includes(tipo) && i.id !== 'formato' ? foraDoCentro(i) : i)).map((i) => (i.id === 'formato' ? { ...i, itens: FORMATOS.filter(([id]) => FORMATOS_DO_TIPO[tipo].includes(id)) } : i))

/** As escolhas do gerador antigo que só dizem algo num centro só. */
export const soNumCentro = ({ jeito }) => formatoDe(jeito) === 'centro'
/** As que só o gerador antigo obedece. */
export const soNaDeSempre = ({ jeito }) => !usaFormato(jeito)
/** Nestes dois a muralha é o próprio formato. */
export const SEMPRE_MURADOS = ['degraus', 'fortaleza']
export const escolheAMuralha = ({ jeito }) => !SEMPRE_MURADOS.includes(formatoDe(jeito))

/** Quantas casas a cidade pronta de cada formato tem: os degraus pedem mais chão que os outros. */
const CASAS_DA_PRONTA = { centro: 700, rio: 1200, volta: 1200, circulos: 1250, degraus: 1500, fortaleza: 1250, peninsula: 1150, separados: 1150 }
/** A capital já nasce grande: metade do que ela tem é palácio, avenida e monumento. */
const CASAS_DA_CAPITAL = 1700
export const casasDaPronta = (jeito, tipo) => Math.round((tipo === 'imperio' ? CASAS_DA_CAPITAL : CASAS_DA_PRONTA[formatoDe(jeito)]) * ((jeito.tamanho ?? 100) / 100) ** 2)
