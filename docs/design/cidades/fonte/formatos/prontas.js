/** AS CIDADES PRONTAS de cada formato: cada uma é um conjunto das mesmas escolhas que estão nos controles. */
import { LUZ_DE_FABRICA } from '../hora.js'
import { FORMATOS_DO_TIPO } from './escolhasDoFormato.js'

const DE_NOITE = { hora: 'noite', luz: LUZ_DE_FABRICA }
const DE_TARDE = { hora: 'tarde', luz: LUZ_DE_FABRICA }

const PRONTAS = [
  { nome: 'Parque no meio', jeito: { formato: 'centro', rios: 1, largRio: 0.55, parque: true, parqueTam: 0.7, bairros: 8, caras: 11, tamanho: 120, castelo: false } },
  { nome: 'Duas margens', jeito: { formato: 'rio', largRio: 0.6, ponte: 'mistas', afluente: true, bairros: 6 } },
  { nome: 'Cidade velha na curva', jeito: { formato: 'volta', largRio: 0.5, bairros: 7, aldeias: 6, castelo: true }, terreno: { qual: 'neve' }, ...DE_NOITE },
  { nome: 'Cinco círculos', jeito: { formato: 'circulos', circulos: 5, rios: 2, anel: true, bairros: 7 }, terreno: { qual: 'seca' } },
  { nome: 'Cidade dos degraus', jeito: { formato: 'degraus', degraus: 5, favela: 2, bairros: 4 }, terreno: { qual: 'seca' }, ...DE_TARDE },
  { nome: 'Fortaleza do lago', jeito: { formato: 'fortaleza', ponte: 'castelo', favela: 2, parque: true, bairros: 6 } },
  { nome: 'Cidade da baía', jeito: { formato: 'peninsula', rios: 1, largRio: 0.8, parque: true, bairros: 7 } },
  { nome: 'Bairros entre canais', jeito: { formato: 'separados', pedacos: 7, margem: 'cais', lago: true, bairros: 8, caras: 5 } },
]

/** As que cabem neste tipo, cada uma já no gosto que a mesa monta. */
export const prontasDoTipo = (tipo) => PRONTAS.filter(({ jeito }) => (FORMATOS_DO_TIPO[tipo] || []).includes(jeito.formato)).map(({ nome, jeito, ...gosto }) => ({ nome, formato: jeito.formato, gosto: { ...gosto, jeito } }))
