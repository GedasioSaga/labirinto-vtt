/**
 * O RIO DE BAIXO E A OBRA VELHA (setor R, ao sul da fatia; T3 do plano 10, seções 3 e 6). Caverna, cogumelos de luz e
 * pedra antiga. Sem história: só rótulo, placa, luz e peça à vista.
 *   Entradas, as três para a margem norte: `porta-r-2` (vertedouro), `porta-r-1` (caverna de fungos) e `porta-r-3`
 *   (galeria do lodo). Volta: `porta-r-4`, da escada leste ao pátio da eclusa sul, só abre do lado da escada.
 *   Linha Sul em 3 elos (Parte 2, com o Esgoto Funcionando): (1) o registro do rio (nicho com a grade do Esgoto) baixa o
 *   rio e as 2 pontes de pedra aparecem; (2) do outro lado, a comporta do dreno (pela gruta dos esporos, curta e com
 *   gás, ou pela galeria dos cogumelos, longa e sem gás) baixa o leito do dreno e a laje aparece; (3) passado o pórtico
 *   (3 rodas de símbolos, vistos nas placas da Fornalha, das Eclusas e da Montante), o Dreno Velho solta a tranca S e
 *   acende a luz dela.
 */
import type { SimboloDaRoda } from '../../src/puzzles/doTipos/combinacao'
import type { MapData } from '../../src/types/map'
import { luz, mudarPorta, objeto, pino, porta, sala, vao } from './geometria'
import { comDesafioDePuzzle, efeitoNivel, efeitoPorta } from './pecasDaT1b'
import { abreSoDoLado, efeitoLuz, gasProprio, lugaresDeHistoria, nichoDeValvula, valvula } from './pecasDaT2'
import { canalComBocas, ponteDePedra, puzzleDeSimbolos } from './pecasDaT3'

const COR_R = '#4f5a4a'
const VERDE_CLARO = '#8dffc0'
const PEDRA_ACESA = '#ffe2a8'
export const GAS_DOS_ESPOROS = 'gas-dos-esporos'
export const RIO_DE_BAIXO = 'rio-de-baixo'
export const LEITO_DO_DRENO = 'leito-do-dreno'
/** A resposta do pórtico: um símbolo por placa (Fornalha, Eclusas, Montante, nesta ordem). */
export const SIMBOLOS_DO_PORTICO: readonly SimboloDaRoda[] = ['olho', 'coroa', 'peixe']

/** As salas do Rio de Baixo e da Obra Velha (id, nome, retângulo em casas, escura). */
const SALAS: ReadonlyArray<readonly [string, string, number, number, number, number, boolean]> = [
  ['r-descida', 'R: Descida do vertedouro', 36, 71, 40, 76, false],
  ['r-escada', 'R: Escada dos fungos', 58, 73, 62, 76, false],
  ['r-rampa', 'R: Rampa do lodo', 88, 69, 92, 76, false],
  ['r-margem', 'R: Margem norte', 34, 76, 96, 81, false],
  ['r-rio', 'R: Rio de Baixo', 34, 81, 96, 85, false],
  ['r-gruta', 'R: Gruta dos esporos', 36, 85, 56, 93, true],
  ['r-casa-do-dreno', 'R: Casa da comporta do dreno', 56, 85, 68, 93, false],
  ['r-cogumelos', 'R: Galeria dos cogumelos', 68, 85, 96, 89, false],
  ['r-leito', 'R: Leito do dreno', 96, 76, 104, 93, false],
  ['r-patio', 'R: Pátio da obra velha', 104, 76, 118, 93, false],
  ['r-dreno-velho', 'R: Câmara do Dreno Velho', 118, 80, 128, 90, true],
  ['r-escada-leste', 'R: Escada das eclusas', 110, 63, 114, 76, false],
]

function salasEPassagens(mapa: MapData): MapData {
  let m = mapa
  for (const [id, nome, x0, y0, x1, y1, escura] of SALAS) m = sala(m, id, nome, x0, y0, x1, y1, COR_R, escura)
  // As 3 portas preparadas na T1 (vertedouro, fungos, lodo) e o vão do lado de cá; os vãos de dentro do setor.
  for (const id of ['porta-r-1', 'porta-r-2', 'porta-r-3']) m = mudarPorta(m, id, { locked: false })
  const VAOS: ReadonlyArray<readonly [number, number]> = [
    [38, 71], [60, 73], [90, 69], // as 3 portas da T1, do lado de cá
    [38, 76], [60, 76], [90, 76], // as 3 descidas | margem norte
    [46, 81], [86, 81], // margem | rio (as cabeceiras das 2 pontes)
    [46, 85], [86, 85], // rio | gruta e rio | galeria dos cogumelos
    [68, 87], [96, 87], // casa do dreno | galeria | leito
    [104, 84], [112, 76], // leito | pátio | escada leste
  ]
  for (const [x, y] of VAOS) m = vao(m, x, y)
  // Gruta | casa do dreno: porta (a T3c põe nela o puzzle dos espelhos, do lado da gruta).
  m = porta(m, 'porta-da-casa-do-dreno', 56, 89)
  // A volta ao pátio da eclusa sul: abre só do lado da escada.
  m = porta(m, 'porta-r-4', 112, 63)
  m = abreSoDoLado(m, 'porta-r-4', 112, 65)
  // O pórtico da Obra Velha: a grade que só abre com as 3 rodas de símbolos.
  m = porta(m, 'porta-do-portico', 118, 85, 2, 'gate')
  return mudarPorta(m, 'porta-do-portico', { locked: true, open: false })
}

/** O rio (oeste para leste, cano na parede oeste, ralo na leste) e o leito do dreno (norte para sul), com as pontes. */
function aguas(mapa: MapData): MapData {
  let m = canalComBocas(mapa, RIO_DE_BAIXO, 'Rio de Baixo', [34.3, 83], [95.7, 83])
  m = ponteDePedra(m, 'ponte-de-pedra-oeste', 46, 83, 3.5, true)
  m = ponteDePedra(m, 'ponte-de-pedra-leste', 86, 83, 3.5, true)
  m = canalComBocas(m, LEITO_DO_DRENO, 'Leito do dreno', [100, 76.3], [100, 92.7])
  return ponteDePedra(m, 'laje-do-leito', 100, 87, 3.5, false)
}

/** O que se vê e se lê: placas, perigos, luzes de cogumelo e a pedra antiga (sem história). */
function conteudo(mapa: MapData): MapData {
  let m = mapa
  m = pino(m, 'placa-do-rio', 38, 73.5, 'interrogacao', 'Placa', 'RIO DE BAIXO. Seta: sul.')
  m = pino(m, 'placa-do-registro-do-rio', 51.5, 77.5, 'interrogacao', 'Placa', 'REGISTRO DO RIO. Grade verde.')
  m = pino(m, 'perigo-rio-r', 60, 81.5, 'interrogacao', 'Perigo: rio cheio', 'Na Alta, a água cobre as pontes.')
  m = pino(m, 'perigo-esporos', 46, 89, 'interrogacao', 'Perigo: esporos', 'Gás no chão. Caminho curto.')
  m = pino(m, 'placa-dos-cogumelos', 78, 87, 'interrogacao', 'Placa', 'COMPORTA DO DRENO. Seta: oeste.')
  m = pino(m, 'perigo-leito', 97.5, 79, 'interrogacao', 'Perigo: leito do dreno', 'Na Alta, a água cobre a laje.')
  m = pino(m, 'placa-do-portico', 114.5, 84, 'interrogacao', 'Pórtico', 'Três rodas de símbolos.')
  m = pino(m, 'placa-da-escada-leste', 112, 70, 'interrogacao', 'Placa', 'ECLUSAS. Só abre deste lado.')
  // (d) sala nova com mais de 100 casas pede 2 pontos: uma pista de caminho em cada uma das 5 grandes.
  m = pino(m, 'placa-da-margem', 80, 78, 'interrogacao', 'Placa', 'PONTE LESTE. Seta: sul.')
  m = pino(m, 'marca-de-cheia', 70, 81.5, 'interrogacao', 'Marca de cheia', 'Risco na parede: ALTA.')
  m = pino(m, 'placa-da-gruta', 40, 91.5, 'interrogacao', 'Placa', 'CASA DA COMPORTA. Seta: leste.')
  m = pino(m, 'placa-da-galeria', 92, 87.5, 'interrogacao', 'Placa', 'MARGEM. Seta: norte.')
  m = pino(m, 'placa-do-leito', 102.5, 91, 'interrogacao', 'Placa', 'OBRA VELHA. Seta: leste.')
  m = gasProprio(m, GAS_DOS_ESPOROS, [[36, 85, 56, 93]])
  for (const [id, x, y, r] of [['luz-da-gruta', 41, 90, 2.5], ['luz-cogumelos-1', 74, 87, 3], ['luz-cogumelos-2', 90, 87, 3], ['luz-da-margem', 70, 78, 3]] as const) m = luz(m, id, x, y, r, VERDE_CLARO)
  m = luz(m, 'luz-do-portico', 116, 85, 2.5, PEDRA_ACESA)
  m = luz(m, 'luz-do-dreno-velho', 123, 85, 2, PEDRA_ACESA)
  for (const [id, x, y] of [['coluna-quebrada-1', 107, 79], ['coluna-quebrada-2', 115.5, 91]] as const) m = objeto(m, id, 'colunaQuebrada', x, y, 1.5, 1.5)
  for (const [id, y] of [['coluna-do-portico-1', 82.5], ['coluna-do-portico-2', 87.5]] as const) m = objeto(m, id, 'colunaComGlifos', 117, y, 1.2, 1.2)
  m = objeto(m, 'escombros-da-obra', 'escombrosDePedra', 108.5, 90, 2, 2)
  m = objeto(m, 'escombros-da-margem', 'escombrosDePedra', 82, 78.5, 2, 1.5)
  return objeto(m, 'painel-do-dreno', 'painelDeValvulas', 61, 85.6, 2, 0.8)
}

/** A Linha Sul em 3 elos e o pórtico. */
function linhaSul(mapa: MapData): MapData {
  let m = nichoDeValvula(mapa, {
    id: 'r-nicho-do-rio', nome: 'R: Nicho do registro do rio', caixa: [48, 74, 50, 76], grade: [49, 76],
    valvula: 'registro-do-rio', rotulo: 'Registro do rio', texto: 'Roda azul. Seta: RIO.',
    efeitos: [efeitoNivel(RIO_DE_BAIXO, 'baixa'), efeitoLuz('luz-linha-sul-1', 'acender')],
  })
  m = luz(m, 'luz-linha-sul-1', 46, 83, 1.5, VERDE_CLARO, { apagada: true })
  m = valvula(m, 'comporta-do-dreno', 65, 91.5, 'Comporta do dreno', 'Volante de pedra. Seta: LEITO.', [efeitoNivel(LEITO_DO_DRENO, 'baixa'), efeitoLuz('luz-linha-sul-2', 'acender')])
  m = luz(m, 'luz-linha-sul-2', 100, 87, 1.5, VERDE_CLARO, { apagada: true })
  m = comDesafioDePuzzle(m, 'portico-dos-simbolos', puzzleDeSimbolos('Pórtico', SIMBOLOS_DO_PORTICO), 116.6, 85, 'porta-do-portico')
  return valvula(m, 'dreno-velho', 123, 85, 'Dreno Velho', 'Volante grande. Seta: TRANCA S.', [efeitoPorta('tranca-s', 'abrir'), efeitoLuz('luz-tranca-s', 'acender')])
}

export function montarRioDeBaixo(mapa: MapData): MapData {
  let m = salasEPassagens(mapa)
  m = aguas(m)
  m = conteudo(m)
  m = linhaSul(m)
  return lugaresDeHistoria(m, 'R', [[60, 74.5], [90, 72.5], [106.5, 91]])
}
