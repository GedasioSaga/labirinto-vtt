/**
 * AS ECLUSAS (setor E, a leste do relógio de pressão e do ninho; T2 do plano 10, seções 3 e 6). Tijolo, teias e
 * escuro. Sem história: só rótulo, placa, luz e peça à vista.
 *   Parte 1 (Esgoto Parado): a G6 na Casa de manobra. Dois jeitos: a câmara do gás (curta; a porta de lock pick ou a
 *   chave da manobra, que fica no pátio sul) ou as câmaras secas (longas, sem gás; o puzzle dos fios na grade sul). A
 *   alavanca do ventilador (automação, sem depender do Esgoto) desliga o gás da câmara. A metade 2 do código do cofre
 *   nas câmaras secas.
 *   Parte 2, a Linha Leste em 3 elos: (1) a eclusa 1 (atrás da grade do Esgoto) baixa a câmara 1 e a ponte aparece;
 *   (2) a eclusa 2, do outro lado, baixa a câmara 2 e abre a grade entre as duas; (3) a válvula da linha solta a
 *   tranca E da comporta-mestra e acende a luz dela.
 * Entradas: `porta-e-1` (relógio de pressão), `porta-e-2` (ninho); volta: `porta-e-3`, da escada ao portão do
 * Castelo, só abre do lado da escada.
 */
import type { Agua, MapData } from '../../src/types/map'
import { item, luz, mudarPorta, objeto, pino, porta, sala, vao } from './geometria'
import { comDesafioDePuzzle, efeitoNivel, efeitoPorta, itemDaEngrenagem } from './pecasDaT1b'
import { abreSoDoLado, efeitoGas, efeitoLuz, gasProprio, lugaresDeHistoria, nichoDeValvula, puzzleDeFios, valvula } from './pecasDaT2'
import { COR_DA_ENGRENAGEM } from './t1b'

const COR_E = '#6b4a3a'
const AZUL = '#7fb2ff'
export const GAS_DAS_ECLUSAS = 'gas-das-eclusas'
export const CAMARAS = ['canal-da-camara-1', 'canal-da-camara-2'] as const

const SALAS: ReadonlyArray<readonly [string, string, number, number, number, number, boolean]> = [
  ['e-escada', 'E: Escada do portão', 108, 14, 112, 18, false],
  ['e-galeria', 'E: Galeria das eclusas', 108, 18, 112, 57, true],
  ['e-patio', 'E: Pátio da eclusa sul', 106, 57, 116, 63, false],
  ['e-camara-1', 'E: Câmara 1', 112, 22, 124, 30, false],
  ['e-camara-2', 'E: Câmara 2', 124, 22, 136, 30, false],
  ['e-gas', 'E: Câmara do gás', 112, 36, 124, 46, true],
  ['e-manobra', 'E: Casa de manobra', 124, 36, 134, 46, true],
  ['e-secas', 'E: Câmaras secas', 112, 46, 134, 57, false],
]

function salasEPassagens(mapa: MapData): MapData {
  let m = mapa
  for (const [id, nome, x0, y0, x1, y1, escura] of SALAS) m = sala(m, id, nome, x0, y0, x1, y1, COR_E, escura)
  m = mudarPorta(m, 'porta-e-1', { locked: false })
  m = mudarPorta(m, 'porta-e-2', { locked: false })
  for (const [x, y] of [[108, 35], [106, 60], [110, 18], [110, 57], [112, 26], [112, 41], [112, 51]] as const) m = vao(m, x, y)
  // A volta ao portão do Castelo (Montante): abre só do lado da escada.
  m = porta(m, 'porta-e-3', 110, 14)
  m = abreSoDoLado(m, 'porta-e-3', 110, 16)
  // Linha Leste, elo 2: a grade entre as câmaras.
  m = porta(m, 'grade-da-camara-2', 124, 26, 2, 'gate')
  m = mudarPorta(m, 'grade-da-camara-2', { locked: true, open: false })
  // G6: a porta da câmara do gás (lock pick ou a chave) e a grade das câmaras secas (puzzle dos fios).
  m = porta(m, 'porta-da-manobra', 124, 41)
  m = mudarPorta(m, 'porta-da-manobra', { locked: true, open: false, abreCom: 'Chave da manobra', fechadura: { tipo: 'lockpick', dificuldade: 'normal' } })
  m = porta(m, 'porta-da-manobra-sul', 129, 46, 2, 'gate')
  return mudarPorta(m, 'porta-da-manobra-sul', { locked: true, open: false })
}

/** Cada câmara: um canal que nasce no cano da parede norte e some no ralo da parede sul; Alto, cobre a ponte. */
function canais(mapa: MapData): MapData {
  let m = mapa
  for (const [i, x] of [[1, 118], [2, 130]] as const) {
    const id = CAMARAS[i - 1]
    const canal: Agua = { id, nome: `Canal da câmara ${i}`, tipo: 'rio', cor: '#3f5539', largura: 2, barra: true, beira: 'pedra', nivel: 'alta', pontos: [{ x: x * 64, y: 22.3 * 64 }, { x: x * 64, y: 29.7 * 64 }] }
    m = { ...m, aguas: [...(m.aguas ?? []), canal] }
    m = objeto(m, `cano-da-camara-${i}`, 'cano', x, 22.5, 1.5, 1)
    m = objeto(m, `ralo-da-camara-${i}`, 'bueiro', x, 29.5, 1.5, 1)
    m = objeto(m, `ponte-da-camara-${i}`, 'ponte', x, 26, 3, 1.5)
  }
  return m
}

const engrenagem6 = { item: { ...item('Engrenagem do eixo 6', 'Peça 6 do eixo-mestre.', 'Peças', true).item, itemId: itemDaEngrenagem(6) } }

/** Parte 1: a G6, os dois jeitos, o ventilador, o gás e a metade 2 do código. */
function parte1(mapa: MapData, codigo: string): MapData {
  let m = comDesafioDePuzzle(mapa, 'fios-da-manobra', puzzleDeFios('Fios da manobra', 5), 129, 47.4, 'porta-da-manobra-sul')
  m = pino(m, 'engrenagem-6', 129, 41, 'exclamacao', 'Engrenagem do eixo 6', '', engrenagem6)
  m = luz(m, 'luz-engrenagem-6', 129, 41, 2, COR_DA_ENGRENAGEM[5])
  m = pino(m, 'placa-eixo-6', 122.6, 40, 'interrogacao', 'Placa', 'EIXO 6')
  m = pino(m, 'chave-da-manobra', 114, 61.5, 'exclamacao', 'Chave da manobra', '', item('Chave da manobra', 'Abre a casa de manobra.', 'Chaves', true))
  m = gasProprio(m, GAS_DAS_ECLUSAS, [[112, 36, 124, 46]])
  m = pino(m, 'perigo-gas-e', 118, 44, 'interrogacao', 'Perigo: gás', 'Câmara cheia de gás. O ventilador fica nas câmaras secas.')
  m = objeto(m, 'ventilador-das-eclusas', 'alavancaDeChao', 114, 48, 1, 1, { automacao: { quem: 'sozinho', soDePerto: true, deNovo: 'volta', travaS: 2, efeitos: [efeitoGas(GAS_DAS_ECLUSAS, 'desligar'), efeitoLuz('luz-do-ventilador', 'acender')] } })
  m = luz(m, 'luz-do-ventilador', 114, 48, 1.5, AZUL, { apagada: true })
  m = pino(m, 'placa-do-ventilador', 115.6, 48, 'interrogacao', 'Placa', 'VENTILADOR. Seta: câmara do gás.')
  m = pino(m, 'placa-codigo-2', 126, 53, 'interrogacao', 'Placa do cofre', `_ _ ${codigo.slice(2).split('').join(' ')}`)
  m = pino(m, 'placa-das-eclusas', 110, 24, 'interrogacao', 'Placa', 'ECLUSAS 1 e 2. Seta: leste.')
  for (const [id, x, y] of [['teia-da-galeria', 109, 45], ['teia-da-manobra', 132.5, 37.5], ['teia-das-secas', 132, 55]] as const) m = objeto(m, id, 'teiaDeAranha', x, y, 1.5, 1.5)
  return m
}

/** Parte 2: a Linha Leste em 3 elos. */
function linhaLeste(mapa: MapData): MapData {
  let m = nichoDeValvula(mapa, {
    id: 'e-nicho-eclusa-1', nome: 'E: Nicho da eclusa 1', caixa: [112, 28, 114, 30], grade: [113, 28],
    valvula: 'eclusa-1', rotulo: 'Eclusa 1', texto: 'Roda verde. Seta: CÂMARA 1.',
    efeitos: [efeitoNivel(CAMARAS[0], 'baixa'), efeitoLuz('luz-linha-leste-1', 'acender')],
  })
  m = luz(m, 'luz-linha-leste-1', 118, 26, 1.5, AZUL, { apagada: true })
  m = pino(m, 'perigo-camara-e', 115, 23.5, 'interrogacao', 'Perigo: câmara cheia', 'Na Alta, a água cobre a ponte.')
  m = valvula(m, 'eclusa-2', 122, 23.5, 'Eclusa 2', 'Roda verde. Setas: CÂMARA 2, GRADE.', [efeitoNivel(CAMARAS[1], 'baixa'), efeitoPorta('grade-da-camara-2', 'abrir'), efeitoLuz('luz-linha-leste-2', 'acender')])
  m = luz(m, 'luz-linha-leste-2', 130, 26, 1.5, AZUL, { apagada: true })
  return valvula(m, 'valvula-da-linha-leste', 134, 28, 'Válvula da linha Leste', 'Volante grande. Seta: TRANCA E.', [efeitoPorta('tranca-e', 'abrir'), efeitoLuz('luz-tranca-e', 'acender')])
}

export function montarEclusas(mapa: MapData, codigo: string): MapData {
  let m = salasEPassagens(mapa)
  m = canais(m)
  m = parte1(m, codigo)
  m = linhaLeste(m)
  return lugaresDeHistoria(m, 'E', [[110, 16], [110, 30], [109, 61]])
}
