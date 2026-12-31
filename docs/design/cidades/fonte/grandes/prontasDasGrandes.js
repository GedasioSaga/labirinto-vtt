/** AS CIDADES PRONTAS COM OBRAS: as combinações mais bonitas de barragem, porto, cidadela, muralha e canais, por tipo de cidade. */
import { LUZ_DE_FABRICA } from '../hora.js'

const DE_TARDE = { hora: 'tarde', luz: LUZ_DE_FABRICA }

const PRONTAS = {
  murada: [
    { nome: 'Barragem na cidade', desenho: 'barragem', jeito: { formato: 'rio', largRio: 0.6, bairros: 6 }, grandes: { barragem: { comportas: 5, abertas: 3 } } },
    { nome: 'Cidade inundada', desenho: 'cheia', jeito: { formato: 'fortaleza', bairros: 6 }, grandes: { cidadela: {} }, nivel: 1 },
    { nome: 'O rio que secou', desenho: 'seca', jeito: { formato: 'volta', largRio: 0.7, bairros: 6 }, terreno: { qual: 'seca' }, nivel: -1 },
    { nome: 'Cidadela e avenida', desenho: 'cidadela', jeito: { formato: 'centro', tamanho: 120, castelo: false, bairros: 7, caras: 5 }, grandes: { cidadela: { raio: 34, degraus: 4 }, defesa: { feitio: 'dupla' } } },
    { nome: 'Forte em estrela', desenho: 'estrela', jeito: { formato: 'degraus', degraus: 3, bairros: 5, abismo: false }, grandes: { defesa: { feitio: 'estrela', vala: 'agua' } }, armas: { quantos: 40, tipo: 'comprido', onde: 'tudo' } },
    { nome: 'Muralha em dentes', desenho: 'dentes', jeito: { formato: 'circulos', circulos: 3, bairros: 6 }, terreno: { qual: 'seca' }, chao: { qual: 'areia' }, grandes: { defesa: { feitio: 'dentes', vala: 'seca' } }, armas: { quantos: 30, tipo: 'catapulta', onde: 'torres' } },
    { nome: 'Cidade dos canais', desenho: 'canais', jeito: { formato: 'fortaleza', bairros: 7 }, grandes: { canais: { quantos: 10, larga: 0.6 }, defesa: { feitio: 'dupla' }, mangue: {} } },
    { nome: 'Baía dentro do muro', desenho: 'bacia', jeito: { formato: 'rio', largRio: 0.8, bairros: 6 }, grandes: { bacia: { raio: 26 } } },
    { nome: 'Porto da península', desenho: 'porto', jeito: { formato: 'peninsula', bairros: 7 }, grandes: { porto: { docas: 6 }, vilas: {}, mangue: {} } },
  ],
  costeira: [
    { nome: 'Porto da corrente', desenho: 'porto', grandes: { porto: {} }, armas: { quantos: 24, tipo: 'comprido', onde: 'tudo' } },
    { nome: 'Porto no lajedo', desenho: 'porto', terreno: { qual: 'pedra' }, chao: { qual: 'laje' }, grandes: { porto: { feitio: 'reto', docas: 6, estatua: 'marmore' } } },
    { nome: 'Barragem perto da foz', desenho: 'barragem', jeito: { costa: 'foz' }, grandes: { barragem: {} } },
    { nome: 'Costa inundada', desenho: 'cheia', grandes: { porto: {} }, nivel: 1 },
  ],
  imperio: [
    { nome: 'Barragem do império', desenho: 'barragem', grandes: { barragem: { comportas: 5, abertas: 3 } } },
    { nome: 'Templo no morro', desenho: 'cidadela', grandes: { cidadela: { topo: 'templo', chao: 'laje', telha: 'ouro' } }, ...DE_TARDE },
    { nome: 'Império inundado', desenho: 'cheia', grandes: { cidadela: { topo: 'templo' } }, nivel: 1 },
    { nome: 'Muros do deserto', desenho: 'estrela', terreno: { qual: 'deserto' }, chao: { qual: 'laje' }, grandes: { defesa: { feitio: 'estrela', vala: 'nao', dique: false } }, armas: { quantos: 40, tipo: 'balista', onde: 'torres' } },
  ],
}

/** As que cabem neste tipo, cada uma já no gosto que a mesa monta. */
export const prontasComObras = (tipo) => (PRONTAS[tipo] || []).map(({ nome, desenho, ...gosto }) => ({ nome, desenho, gosto }))
