/**
 * A FORNALHA (setor O, a oeste da casa das máquinas; T2 do plano 10, seções 3 e 6). Ferro, canos e luz laranja. Sem
 * história: só rótulo, placa, luz e peça à vista.
 *   Parte 1 (Esgoto Parado): a G5 no Depósito da Fornalha. Dois jeitos: o corredor do vapor (curto, com gás e vapor; o
 *   puzzle dos fusíveis na grade do depósito) ou a casa da caldeira (longo, sem gás; a porta de lock pick). O exaustor
 *   da caldeira (automação, sem depender do Esgoto) desliga o gás e tira o vapor do corredor. A metade 1 do código do
 *   cofre na sala da fornalha.
 *   Parte 2, a Linha Oeste em 3 elos: (1) o registro do resfriamento (atrás da grade do Esgoto) baixa o canal e a
 *   ponte aparece; (2) a válvula do vapor, do outro lado, abre a casa das bombas; (3) a válvula da linha solta a tranca
 *   O da comporta-mestra e acende a luz dela.
 * Entradas: `porta-o-1` (casa das máquinas), `porta-o-2` (sala do desvio); volta: `porta-o-3`, do túnel do carvão ao
 * vertedouro, só abre do lado do túnel.
 */
import type { Agua, MapData } from '../../src/types/map'
import { item, luz, mudarPorta, objeto, pino, porta, sala, vao } from './geometria'
import { comDesafioDePuzzle, efeitoNivel, efeitoPorta, itemDaEngrenagem } from './pecasDaT1b'
import { abreSoDoLado, efeitoGas, efeitoLuz, efeitoVapor, gasProprio, lugaresDeHistoria, nichoDeValvula, puzzleDeInterruptores, valvula, vaporNaSala } from './pecasDaT2'
import { COR_DA_ENGRENAGEM } from './t1b'

const COR_O = '#7a5a44'
const LARANJA = '#ff8a3d'
export const GAS_DA_FORNALHA = 'gas-da-fornalha'
export const CANAL_DO_RESFRIAMENTO = 'canal-do-resfriamento'

/** As salas da Fornalha (id, nome, retângulo em casas). */
const SALAS: ReadonlyArray<readonly [string, string, number, number, number, number]> = [
  ['o-caldeira', 'O: Casa da caldeira', 4, 24, 14, 33],
  ['o-fornalha', 'O: Sala da fornalha', 14, 24, 26, 36],
  ['o-corredor', 'O: Corredor do carvão', 26, 29, 34, 33],
  ['o-deposito', 'O: Depósito da Fornalha', 4, 33, 14, 40],
  ['o-vapor', 'O: Corredor do vapor', 14, 36, 26, 40],
  ['o-resfriamento', 'O: Canal do resfriamento', 14, 40, 34, 47],
  ['o-bombas', 'O: Casa das bombas', 4, 40, 14, 47],
  ['o-tunel', 'O: Túnel do carvão', 30, 47, 34, 68],
]

function salasEPassagens(mapa: MapData): MapData {
  let m = mapa
  for (const [id, nome, x0, y0, x1, y1] of SALAS) m = sala(m, id, nome, x0, y0, x1, y1, COR_O)
  // As 3 portas preparadas na T1 (paredes da casa das máquinas, do desvio e do vertedouro) e o vão do lado de cá.
  m = mudarPorta(m, 'porta-o-1', { locked: false })
  m = mudarPorta(m, 'porta-o-2', { locked: false })
  for (const [x, y] of [[34, 31], [34, 44], [34, 66], [26, 31], [14, 28], [32, 47]] as const) m = vao(m, x, y)
  m = abreSoDoLado(m, 'porta-o-3', 32, 64)
  m = porta(m, 'porta-o-vapor', 20, 36)
  // G5: a grade do depósito (puzzle dos fusíveis) e a porta da caldeira para o depósito (lock pick).
  m = porta(m, 'porta-do-deposito-o', 14, 38, 2, 'gate')
  m = mudarPorta(m, 'porta-do-deposito-o', { locked: true, open: false })
  m = porta(m, 'porta-caldeira-deposito', 9, 33)
  m = mudarPorta(m, 'porta-caldeira-deposito', { locked: true, open: false, fechadura: { tipo: 'lockpick', dificuldade: 'normal' } })
  // Linha Oeste, elo 2: a casa das bombas, fechada até a válvula do vapor.
  m = porta(m, 'porta-das-bombas-o', 14, 43.5)
  return mudarPorta(m, 'porta-das-bombas-o', { locked: true, open: false })
}

/** O canal do resfriamento: nasce no cano da parede norte, some no ralo da parede sul; Alto, cobre a ponte. */
function canalDoResfriamento(mapa: MapData): MapData {
  const canal: Agua = { id: CANAL_DO_RESFRIAMENTO, nome: 'Canal do resfriamento', tipo: 'rio', cor: '#3f5539', largura: 2, barra: true, beira: 'pedra', nivel: 'alta', pontos: [{ x: 24 * 64, y: 40.3 * 64 }, { x: 24 * 64, y: 46.7 * 64 }] }
  let m: MapData = { ...mapa, aguas: [...(mapa.aguas ?? []), canal] }
  m = objeto(m, 'cano-do-resfriamento', 'cano', 24, 40.5, 1.5, 1)
  m = objeto(m, 'ralo-do-resfriamento', 'bueiro', 24, 46.5, 1.5, 1)
  return objeto(m, 'ponte-do-resfriamento', 'ponte', 24, 43.5, 3, 1.5)
}

const engrenagem5 = { item: { ...item('Engrenagem do eixo 5', 'Peça 5 do eixo-mestre.', 'Peças', true).item, itemId: itemDaEngrenagem(5) } }

/** Parte 1: a G5, os dois jeitos, o exaustor, o gás, o vapor e a metade 1 do código. */
function parte1(mapa: MapData, codigo: string): MapData {
  let m = comDesafioDePuzzle(mapa, 'fusiveis-da-fornalha', puzzleDeInterruptores('Fusíveis da fornalha', 11), 15.5, 38, 'porta-do-deposito-o')
  m = pino(m, 'engrenagem-5', 8, 37, 'exclamacao', 'Engrenagem do eixo 5', '', engrenagem5)
  m = luz(m, 'luz-engrenagem-5', 8, 37, 2, COR_DA_ENGRENAGEM[4])
  m = pino(m, 'placa-eixo-5', 16.4, 37, 'interrogacao', 'Placa', 'EIXO 5')
  m = objeto(m, 'quadro-dos-fusiveis', 'quadroDeDisjuntores', 15, 36.6, 1, 0.6)
  // O gás e o vapor do corredor (e do depósito); o exaustor da caldeira desliga os dois, e volta.
  m = gasProprio(m, GAS_DA_FORNALHA, [[14, 36, 26, 40], [4, 33, 14, 40]])
  m = vaporNaSala(m, 'o-vapor')
  m = objeto(m, 'exaustor-da-caldeira', 'manivelaDeValvula', 12.5, 25, 1, 1, { automacao: { quem: 'sozinho', soDePerto: true, deNovo: 'volta', travaS: 2, efeitos: [efeitoGas(GAS_DA_FORNALHA, 'desligar'), efeitoVapor('o-vapor', 'tirar'), efeitoLuz('luz-do-exaustor', 'acender')] } })
  m = luz(m, 'luz-do-exaustor', 12.5, 25, 1.5, LARANJA, { apagada: true })
  m = pino(m, 'placa-do-exaustor', 11, 25, 'interrogacao', 'Placa', 'EXAUSTOR. Seta: corredor do vapor.')
  m = objeto(m, 'caldeira-velha', 'caldeiraAVapor', 7, 28, 3, 3)
  m = objeto(m, 'fornalha-apagada', 'fornalha', 20, 26, 3, 2)
  m = luz(m, 'luz-da-fornalha', 20, 27.5, 4, LARANJA)
  m = pino(m, 'placa-codigo-1', 23, 30, 'interrogacao', 'Placa do cofre', `${codigo.slice(0, 2).split('').join(' ')} _ _`)
  m = pino(m, 'placa-da-fornalha', 28, 30, 'interrogacao', 'Placa', 'FORNALHA. Seta: oeste.')
  m = pino(m, 'perigo-vapor-o', 22, 38, 'interrogacao', 'Perigo: vapor', 'Vê-se 2 casas. Gás no chão.')
  return m
}

/** Parte 2: a Linha Oeste em 3 elos. */
function linhaOeste(mapa: MapData): MapData {
  let m = nichoDeValvula(mapa, {
    id: 'o-nicho-resfriamento', nome: 'O: Nicho do resfriamento', caixa: [32, 40, 34, 42], grade: [33, 42],
    valvula: 'registro-do-resfriamento', rotulo: 'Registro do resfriamento', texto: 'Roda azul. Seta: CANAL.',
    efeitos: [efeitoNivel(CANAL_DO_RESFRIAMENTO, 'baixa'), efeitoLuz('luz-linha-oeste-1', 'acender')],
  })
  m = luz(m, 'luz-linha-oeste-1', 24, 43.5, 1.5, LARANJA, { apagada: true })
  m = pino(m, 'perigo-canal-o', 28, 45.5, 'interrogacao', 'Perigo: canal do resfriamento', 'Na Alta, a água cobre a ponte.')
  m = valvula(m, 'valvula-do-vapor', 17, 45, 'Válvula do vapor', 'Volante de ferro. Seta: BOMBAS.', [efeitoPorta('porta-das-bombas-o', 'abrir'), efeitoLuz('luz-linha-oeste-2', 'acender')])
  m = luz(m, 'luz-linha-oeste-2', 14.6, 43.5, 1.2, LARANJA, { apagada: true })
  m = valvula(m, 'valvula-da-linha-oeste', 8, 44, 'Válvula da linha Oeste', 'Volante grande. Seta: TRANCA O.', [efeitoPorta('tranca-o', 'abrir'), efeitoLuz('luz-tranca-o', 'acender')])
  return objeto(m, 'painel-das-bombas', 'painelDeValvulas', 6, 41, 2, 0.8)
}

export function montarFornalha(mapa: MapData, codigo: string): MapData {
  let m = salasEPassagens(mapa)
  m = canalDoResfriamento(m)
  m = parte1(m, codigo)
  m = linhaOeste(m)
  return lugaresDeHistoria(m, 'O', [[10, 30], [17, 33], [32, 56]])
}
