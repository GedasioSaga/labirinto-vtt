/**
 * O FORMATO DA CIDADE e o que vem com ele: a água por dentro, os bairros e o que há em volta dos muros. Cada item é uma escolha
 * como as outras (`escolhas/escolhas.js`); `bloco` diz em que grupo do cartão ele fica. Com tudo de fábrica a cidade é a de
 * sempre, feita pelo gerador antigo dela.
 */
import { entre } from '../contas.js'
import { partesDaRua } from '../ruas.js'
import { BAIRROS_DE_FABRICA, MAIS_BAIRROS, caraEmTexto, lerCara } from './manchas.js'
import { COM_CASTELO } from './planos.js'

export const FORMATOS = [
  ['centro', 'Um centro'], ['rio', 'Rio no meio'], ['volta', 'Na volta do rio'], ['circulos', 'Círculos'],
  ['degraus', 'Em degraus'], ['fortaleza', 'Ilha-fortaleza'], ['peninsula', 'Península'], ['separados', 'Entre canais'],
]
/** Onde cada formato cabe. */
export const FORMATOS_DO_TIPO = {
  murada: FORMATOS.map(([id]) => id),
}

export const formatoDe = (jeito) => jeito?.formato || 'centro'
const NOVAS = ['formato', 'castelo', 'rios', 'anel', 'lago', 'bairros', 'caras', 'parque', 'pracas', 'favela', 'aldeias', ...Array.from({ length: MAIS_BAIRROS }, (_, k) => `b${k + 1}`)]
/** Ele pediu algo que só o gerador novo faz? */
export const usaFormato = (jeito) => Boolean(jeito) && NOVAS.some((k) => jeito[k] !== undefined && jeito[k] !== false && !(k === 'formato' && jeito[k] === 'centro') && !(jeito[k] === 0 && k !== 'pracas'))

const RIOS = { centro: [0, 3], rio: [1, 3], circulos: [1, 2], peninsula: [0, 2] }
const comFormato = (...quais) => ({ vale: ({ jeito }) => quais.includes(formatoDe(jeito)) })
const temRio = ({ jeito }) => ['volta', 'fortaleza'].includes(formatoDe(jeito)) || (RIOS[formatoDe(jeito)] ? (jeito?.rios ?? RIOS[formatoDe(jeito)][0]) > 0 : false)
const temAgua = (estado) => Boolean(estado.agua)
const numero = (v) => v.toLocaleString('pt-BR')
const ouNenhum = (nenhum) => (v) => (v ? numero(v) : nenhum)

const medida = (id, nome, [min, max, passo], fabrica, resto = {}) => ({ id, nome, controle: 'medida', min, max, passo, dizer: numero, fabrica, quando: 'monta', ...resto })
const faixa = (id, nome, [menos, mais], fabrica, resto = {}) => ({ id, nome, controle: 'faixa', menos, mais, min: 0, max: 1, fabrica, quando: 'monta', ...resto })
const opcoes = (id, nome, itens, fabrica, resto = {}) => ({ id, nome, controle: 'opcoes', itens, fabrica, quando: 'monta', ...resto })
const liga = (id, nome, ajuda, fabrica, resto = {}) => ({ id, nome, controle: 'liga', ajuda, fabrica, quando: 'monta', ...resto })

const contas = new WeakMap()
/** Quantas pontes há de verdade no mapa: a conta olha a água inteira, e só se refaz quando as ruas mudam. */
function pontesNoMapa(estado) {
  if (!estado.agua) return 0
  if (!contas.has(estado.ruas)) contas.set(estado.ruas, estado.ruas.reduce((n, r) => n + (r.feitio ? 0 : partesDaRua(estado, r).travessias.length), 0))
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
  faixa('serpente', 'Curvas da água', ['Reta', 'Sinuosa'], 0.5, { aVista: true, vale: (e) => temRio(e) || ['separados', 'peninsula'].includes(formatoDe(e.jeito)) }),
  opcoes('entra', 'De onde a água vem', [['sorteado', 'Sorteado'], ['lado', 'Dos lados'], ['cima', 'De cima'], ['diagonal', 'Em diagonal']], 'sorteado', { vale: (e) => temRio(e) || ['degraus', 'peninsula'].includes(formatoDe(e.jeito)) }),
  liga('afluente', 'Afluente', 'Um rio menor que chega no maior', false, { vale: temRio }),
  liga('anel', 'Canal em anel', 'De pedra, em volta do meio da cidade', ({ jeito }) => formatoDe(jeito) === 'circulos'),
  liga('lago', 'Lago', 'Num bairro, com casas em volta', false),
  opcoes('margem', 'Margem', [['areia', 'Areia'], ['pedra', 'Pedra'], ['cais', 'Cais']], 'areia', { vale: temAgua }),
  medida('pontes', 'Pontes', [1, 9, 1], null, { ...comFormato('rio', 'volta', 'fortaleza'), maximo: ({ jeito }) => (formatoDe(jeito) === 'fortaleza' ? 4 : 9), ler: (estado) => estado.jeito?.pontes ?? Math.min(9, Math.max(1, pontesNoMapa(estado))) }),
  opcoes('ponte', 'Tipo das pontes', [['mistas', 'Variadas'], ['pedra', 'Pedra'], ['madeira', 'Madeira'], ['casas', 'Com casas'], ['castelo', 'Com torres']], 'mistas', { vale: temAgua }),
]
const DOS_BAIRROS = [
  medida('bairros', 'Quantos bairros', [1, MAIS_BAIRROS, 1], BAIRROS_DE_FABRICA, { aVista: true }),
  // Um por bairro, e o sorteio das caras: quem os mostra é o quadro dos bairros, não a lista de controles.
  { id: 'caras', nome: 'Sorteio das caras', controle: 'sorteio', min: 0, max: 999, fabrica: 0, quando: 'monta', noQuadro: true },
  ...Array.from({ length: MAIS_BAIRROS }, (_, k) => ({ id: `b${k + 1}`, nome: `Bairro ${k + 1}`, controle: 'cara', fabrica: undefined, quando: 'monta', noQuadro: true, valida: (texto) => caraEmTexto(lerCara(texto)) })),
  liga('parque', 'Parque grande', 'Gramado com trilhas e árvores, o mais perto do meio que couber', false),
  faixa('parqueTam', 'Tamanho do parque', ['Pequeno', 'Grande'], 0.5, { vale: ({ jeito }) => Boolean(jeito?.parque) }),
  medida('pracas', 'Praças pequenas', [0, 12, 1], null, { dizer: ouNenhum('Nenhuma'), ler: (estado) => estado.jeito?.pracas ?? Math.min(12, Math.max(0, estado.pracas.length - 1)) }),
]
const EM_VOLTA = [
  medida('aldeias', 'Aldeias', [0, 10, 1], ({ jeito }) => (usaFormato(jeito) ? 3 : 0), { aVista: true, dizer: ouNenhum('Nenhuma') }),
  medida('favela', 'Favela fora dos muros', [0, 5, 1], 0, { aVista: true, dizer: ouNenhum('Nenhuma') }),
]
const noBloco = (bloco, itens) => itens.map((i) => ({ ...i, bloco }))
export const ITENS_DO_FORMATO = [...noBloco('formato', DO_FORMATO), ...noBloco('agua', DA_AGUA), ...noBloco('bairros', DOS_BAIRROS), ...noBloco('volta', EM_VOLTA)]

/** As escolhas do gerador antigo que só dizem algo num centro só. */
export const soNumCentro = ({ jeito }) => formatoDe(jeito) === 'centro'
/** Nestes dois a muralha é o próprio formato. */
export const SEMPRE_MURADOS = ['degraus', 'fortaleza']
export const escolheAMuralha = ({ jeito }) => !SEMPRE_MURADOS.includes(formatoDe(jeito))

/** Quantas casas a cidade pronta de cada formato tem: os degraus pedem mais chão que os outros. */
const CASAS_DA_PRONTA = { centro: 700, rio: 1200, volta: 1200, circulos: 1250, degraus: 1500, fortaleza: 1250, peninsula: 1150, separados: 1150 }
export const casasDaPronta = (jeito) => Math.round(CASAS_DA_PRONTA[formatoDe(jeito)] * ((jeito.tamanho ?? 100) / 100) ** 2)
