/**
 * AS ESCOLHAS DO TERRENO em volta da cidade. A grama não guarda nada (`estado.terreno` não existe) e o mapa sai igual ao de
 * sempre; o deserto e a areia de ferro guardam só o que ele mudou. O terreno é do chão para fora: nenhuma casa sai do lugar.
 */
import { sorte } from '../contas.js'
import { CAMPOS, ESCOLHAS_DOS_CAMPOS } from './campos.js'

export const TERRENOS = [['grama', 'Grama'], ['deserto', 'Deserto'], ['ferro', 'Areia de ferro'], ...CAMPOS]
/**
 * O deserto não acaba na moldura do mapa: quem olha a cidade de longe vê areia até aqui, em quadrados para cada lado. É só
 * paisagem. O mapa continua do mesmo tamanho, e a jogadora não a recebe.
 */
export const bordaDoTerreno = ({ largura, altura }) => Math.round(Math.max(largura, altura) * 0.55)
/** Debaixo da terra não há campo em volta. */
export const SEM_TERRENO = ['subterranea']
/** A montanha já tem a neve e a mata dela: ali só cabem os terrenos de areia. */
export const terrenosDoTipo = (tipo) => (tipo === 'montanhosa' ? TERRENOS.slice(0, 3) : TERRENOS)

const faixa = (id, nome, [menos, mais], fabrica, resto = {}) => ({ id, nome, controle: 'faixa', menos, mais, min: 0, max: 1, fabrica, quando: 'naHora', ...resto })
const opcoes = (id, nome, itens, fabrica, resto = {}) => ({ id, nome, controle: 'opcoes', itens, fabrica, quando: 'naHora', ...resto })
const liga = (id, nome, ajuda, fabrica, resto = {}) => ({ id, nome, controle: 'liga', ajuda, fabrica, quando: 'naHora', ...resto })

/** De onde o vento sopra. O número são oitavos de volta a partir do oeste, no sentido do relógio. */
const VENTOS = [[0, 'Oeste'], [1, 'Noroeste'], [2, 'Norte'], [3, 'Nordeste'], [4, 'Leste'], [5, 'Sudeste'], [6, 'Sul'], [7, 'Sudoeste']]

const dunas = faixa('dunas', 'Altura das dunas', ['Baixas', 'Altas'], 0.6, { aVista: true })
const invade = faixa('invade', 'Areia dentro da cidade', ['Nenhuma', 'Muita'], 0.45, { aVista: true })
const vento = opcoes('vento', 'O vento vem de', VENTOS, 1)
const comTempestade = { vale: (estado) => (estado.terreno || {}).tempestade === true }

const DAS_AREIAS = {
  deserto: [
    dunas, invade,
    faixa('oasis', 'Oásis', ['Nenhum', 'Muitos'], 0.5, { aVista: true }),
    vento,
    faixa('plantas', 'Palmeiras, acácias e cactos', ['Nenhum', 'Muitos'], 0.5),
    faixa('ossadas', 'Ossadas, ruínas e pedras', ['Nenhuma', 'Muitas'], 0.5),
    liga('caravana', 'Caravana na trilha', 'Camelos, tendas e a trilha marcada por estacas', true),
  ],
  ferro: [
    faixa('espinhos', 'Espinhos de ferro', ['Nenhum', 'Muitos'], 0.5, { aVista: true }),
    liga('tempestade', 'Tempestade de ferro', 'Uma cortina de areia negra que passa devagar', false, { aVista: true }),
    { ...dunas, aVista: undefined }, { ...invade, aVista: undefined },
    vento,
    faixa('brilho', 'Brilho do metal', ['Fosco', 'Polido'], 0.55),
    faixa('ferrugem', 'Ferrugem', ['Nenhuma', 'Muita'], 0.5),
    faixa('imas', 'Pedras magnéticas', ['Nenhuma', 'Muitas'], 0.5),
    faixa('oasis', 'Poças de ferrugem', ['Nenhuma', 'Muitas'], 0.5),
    faixa('plantas', 'Espinheiros e plantas de metal', ['Nenhum', 'Muitos'], 0.5),
    faixa('ossadas', 'Placas, crateras e destroços', ['Nenhum', 'Muitos'], 0.5),
    faixa('forca', 'Força da tempestade', ['Fraca', 'Forte'], 0.55, comTempestade),
    faixa('velocidade', 'Velocidade da tempestade', ['Lenta', 'Rápida'], 0.35, comTempestade),
    faixa('faiscas', 'Faíscas e raios', ['Nenhum', 'Muitos'], 0.5, comTempestade),
  ],
}
export const ESCOLHAS_DO_TERRENO = { ...DAS_AREIAS, ...ESCOLHAS_DOS_CAMPOS }
const DE_FABRICA = Object.fromEntries(Object.entries(DAS_AREIAS).map(([qual, itens]) => [qual, Object.fromEntries(itens.map((i) => [i.id, i.fabrica]))]))

/** O terreno de areia do estado com todos os valores, ou `null` na grama e nos campos (`campos.js`). */
export const terrenoDe = (estado) => (estado.terreno && DE_FABRICA[estado.terreno.qual] ? { ...DE_FABRICA[estado.terreno.qual], ...estado.terreno } : null)

/** Do terreno, só isto põe ou tira coisa do mapa; o resto é pintura. */
export const soltosDoTerreno = ({ qual, oasis, plantas, ossadas, caravana, espinhos, imas, mata, clareiras, blocos }) => [qual, oasis, plantas, ossadas, caravana, espinhos, imas, mata, clareiras, blocos]
/** Duas cenas têm o mesmo chão? A tempestade passa por cima e não repinta nada. */
export function mesmoTerreno(a, b) {
  const semTempestade = (t) => t && JSON.stringify({ ...t, tempestade: 0 })
  return semTempestade(a) === semTempestade(b)
}

/** Em quantos lugares diferentes o mar de dunas pode começar. São poucos de propósito: por eles não se acha a semente. */
const LUGARES = 64

/**
 * O que o pintor precisa saber do terreno. Vai igual para a jogadora: aqui não há semente, contagem nem lugar de nada.
 * `doce`: a água do mapa é rio ou canal, e a margem dela fica verde.
 */
export function terrenoDaCena(estado) {
  const t = terrenoDe(estado)
  if (!t) return null
  const { qual, dunas: altas, vento: rumo, invade: areia } = t
  return {
    qual, dunas: altas, vento: rumo, invade: areia,
    onde: Math.floor(sorte(estado.semente, 501) * LUGARES),
    ...(estado.agua && estado.agua.base === 'terra' ? { doce: true } : null),
    ...(qual === 'ferro' ? { brilho: t.brilho, ferrugem: t.ferrugem } : null),
    ...(qual === 'ferro' && t.tempestade ? { tempestade: { forca: t.forca, velocidade: t.velocidade, faiscas: t.faiscas } } : null),
  }
}
