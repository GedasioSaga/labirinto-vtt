/**
 * SETOR M, MERCADO (T1 do 08-plano-da-expansao.md, abandonado por ordem do dono). Represa seca com
 * barracas, luz quente; a ilha central (casa, escritório, cofre com a roda) dentro de um anel de canal.
 * Pinos só com rótulo funcional: a história é do mestre. Coordenadas em casas do mapa de 140 x 96.
 */
import type { Agua, MapData } from '../../src/types/map'
import { CENTRO_DO_COFRE } from './base'
import { item, luz, mudarPorta, objeto, pino, porta, px, sala, vao } from './geometria'
import { prefixoDosIds } from './ids'

const COR_M = '#5f5546'
const LUZ_QUENTE = '#ffb866'
export const ESTADO_REPRESA = 'estado-represa'
export const ESTADO_BOMBAS = 'estado-bombas'
/** As duas metades da palavra do cofre (a da Fornalha e a das Eclusas entram na T2). É de jogo, não credencial. */
export const METADES_DO_COFRE = ['DORME', 'AFOGADA'] as const

/** As salas do Mercado (id, nome, retângulo em casas). A casa, o escritório e o cofre ficam dentro do anel. */
export const SALAS_DO_MERCADO: ReadonlyArray<readonly [string, string, number, number, number, number]> = [
  ['m-poco', 'M: Poço de visita do mercado (saída)', 6, 2, 12, 8],
  ['m-taverna', 'M: Taverna da Represa', 6, 8, 14, 15],
  ['m-ferreiro', 'M: Barraca do ferreiro', 14, 2, 20, 6],
  ['m-boticaria', 'M: Barraca da boticária', 20, 2, 26, 6],
  ['m-cambista', 'M: Barraca do cambista', 26, 2, 32, 6],
  ['m-praca', 'M: Praça da represa seca', 14, 6, 32, 15],
  ['m-tribuna', 'M: Tribuna da assembleia', 19, 15, 30, 21],
  ['m-enfermaria', 'M: Enfermaria', 30, 15, 39, 27],
  ['m-anel', 'M: Anel do capataz (canal em volta da casa)', 32, 2, 48, 15],
  ['m-casa', 'M: Casa do capataz', 35, 4, 45, 12],
  ['m-escritorio', 'M: Escritório do Boro', 39, 4, 45, 8],
  ['m-cofre', 'M: Cofre do Boro', 37, 4, 39, 6],
  ['m-portao', 'M: Portão da represa', 48, 2, 58, 15],
  ['m-escadaria', 'M: Escadaria da represa', 48, 15, 56, 22],
]

function salasDoMercado(mapa: MapData): MapData {
  let novo = mapa
  for (const [id, nome, x0, y0, x1, y1] of SALAS_DO_MERCADO) novo = sala(novo, id, nome, x0, y0, x1, y1, COR_M)
  return novo
}

function portasDoMercado(mapa: MapData): MapData {
  let m = mapa
  m = porta(m, 'porta-m-1', 9, 8) // poço de visita | taverna
  m = porta(m, 'porta-m-2', 14, 11.5) // taverna | praça
  for (const [x, y] of [[20, 4], [26, 4], [17, 6], [23, 6], [29, 6]] as const) m = vao(m, x, y) // barracas coladas, abertas para a praça
  m = vao(m, 24, 15) // praça | tribuna
  m = porta(m, 'porta-m-3', 31, 15) // praça | enfermaria
  m = vao(m, 30, 18) // tribuna | enfermaria
  m = porta(m, 'porta-m-4', 37, 27) // enfermaria | casa das máquinas (C)
  // A porta da enfermaria segura a água parada: só destranca com as bombas girando (a água passa e some).
  m = mudarPorta(m, 'porta-m-4', { porEstado: { estadoId: ESTADO_BOMBAS, efeitos: [{ valor: 'Paradas', efeito: 'trancada' }, { valor: 'Trabalhando', efeito: 'fechada' }] } })
  m = porta(m, 'porta-m-5', 32, 10.5) // praça | anel do capataz
  m = porta(m, 'porta-m-6', 48, 9) // anel | portão da represa
  m = porta(m, 'porta-m-7', 35, 10.5, 1) // casa, porta oeste
  m = porta(m, 'porta-m-8', 45, 9, 1) // casa, porta leste
  m = porta(m, 'porta-m-9', 42, 8, 1) // casa | escritório
  m = porta(m, 'porta-m-10', 39, 5, 1) // escritório | cofre
  const palavra = METADES_DO_COFRE.join('')
  m = mudarPorta(m, 'porta-m-10', { locked: true, fechadura: { tipo: 'senha', dificuldade: 'dificil', senha: palavra, dica: 'Duas palavras juntas, sem espaço.' } })
  m = porta(m, 'porta-m-11', 52, 15) // portão da represa | escadaria
  m = mudarPorta(m, 'porta-m-11', { porEstado: { estadoId: ESTADO_REPRESA, efeitos: [{ valor: 'Fechada', efeito: 'fechada' }, { valor: 'Aberta', efeito: 'trancada' }] } })
  m = vao(m, 51, 22) // escadaria | antecâmara de C
  m = porta(m, 'porta-m-12', 22, 21) // tribuna | túnel do carvão (Fornalha, vem na T2)
  m = mudarPorta(m, 'porta-m-12', { locked: true })
  return m
}

/** O anel de canal em volta da casa do capataz, com duas pontes (oeste e leste). */
function anelDoCapataz(mapa: MapData): MapData {
  // O rio do app é sempre uma curva pelos pontos: com só os 4 cantos ela estufa para fora (o lado leste ia parar
  // 2 casas além da ponte, dentro do portão). Um ponto por casa em cada lado prende a curva no retângulo.
  const cantos: [number, number][] = [[33.5, 2.5], [46.5, 2.5], [46.5, 13.5], [33.5, 13.5], [33.5, 2.5]]
  const pontos: { x: number; y: number }[] = []
  for (let i = 0; i + 1 < cantos.length; i += 1) {
    const [x1, y1] = cantos[i]
    const [x2, y2] = cantos[i + 1]
    const passos = Math.round(Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1)))
    for (let k = 0; k < passos; k += 1) pontos.push({ x: px(x1 + ((x2 - x1) * k) / passos), y: px(y1 + ((y2 - y1) * k) / passos) })
  }
  pontos.push({ x: px(33.5), y: px(2.5) }) // fecha o anel (o último repete o primeiro)
  const anel = { id: 'anel-do-capataz', nome: 'Anel de canal da casa do capataz', tipo: 'rio', cor: '#3f5539', largura: 1, barra: true, beira: 'pedra', anel: true, nivel: 'alta', pontos } as Agua
  let m: MapData = { ...mapa, aguas: [...(mapa.aguas ?? []), anel] }
  m = objeto(m, 'ponte-do-anel-oeste', 'ponte', 33.5, 10.5, 3, 1.5)
  m = objeto(m, 'ponte-do-anel-leste', 'ponte', 46.5, 9, 3, 1.5)
  return m
}


function lojasEPraca(mapa: MapData): MapData {
  let m = mapa
  m = pino(m, 'pino-poco-mercado', 9, 4, 'viagem', 'Poço de visita (saída)', '', { destino: null })
  m = objeto(m, 'escada-do-poco-mercado', 'escadaDeMarinheiro', 7, 3)
  m = pino(m, 'boatos-da-taverna', 12.5, 9.5, 'interrogacao', 'Taverna', '')
  m = objeto(m, 'balcao-da-taverna', 'balcaoDeTaverna', 7.5, 10, 1, 3)
  m = objeto(m, 'mesa-da-taverna', 'mesaRedonda', 11, 13.5)
  m = pino(m, 'corda-do-ferreiro', 17, 3, 'exclamacao', 'Corda com gancho', '', item('Corda com gancho', 'Atravessa um vão, ou o anel a nado (teste).', 'Ferramenta', true))
  m = objeto(m, 'bigorna-do-ferreiro', 'bigorna', 15.5, 3)
  m = pino(m, 'mascara-da-boticaria', 23, 3, 'exclamacao', 'Máscara de fuga', '', item('Máscara de fuga', 'Protege do gás.', 'Ferramenta', true))
  m = objeto(m, 'potes-da-boticaria', 'estanteDePocoes', 24.5, 2.8, 2, 1)
  m = pino(m, 'tocha-do-cambista', 29, 3, 'exclamacao', 'Tocha de piche', '', item('Tocha de piche', 'Ilumina.', 'Ferramenta', true))
  m = objeto(m, 'balanca-do-cambista', 'balancaDeMercador', 30.5, 3)
  m = pino(m, 'boatos-da-praca', 26, 12, 'interrogacao', 'Praça', '')
  for (const [i, x, y] of [[1, 17, 9], [2, 22.5, 13], [3, 28, 8.5]] as const) m = objeto(m, `ilhota-${i}`, 'pedrasERochas', x, y, 2, 1.5)
  m = pino(m, 'perigo-praca', 17, 12, 'interrogacao', 'Perigo: piso fraco', '1d4 em quem passar sem cuidado.')
  m = pino(m, 'escadaria', 53, 18, 'interrogacao', 'Escadaria', 'Tranca enquanto a Represa estiver Aberta.')
  m = objeto(m, 'barraca-de-especiarias', 'barracaDeEspeciarias', 29.5, 13, 2, 1.5)
  m = objeto(m, 'tribuna-arquibancada', 'arquibancadaDePedra', 24, 19.8, 6, 1.5)
  m = objeto(m, 'tribuna-mastro', 'mastroComBandeira', 20.5, 16.5)
  m = pino(m, 'tribuna', 24, 17, 'interrogacao', 'Tribuna', '')
  m = pino(m, 'registro-da-enfermaria', 33, 24, 'exclamacao', 'Kit de remendo', '', item('Kit de remendo', 'Fecha o cano rachado da enfermaria: o gás para (gesto do mestre).', 'Ferramenta', true))
  m = objeto(m, 'leito-1', 'leitoHospitalar', 38, 17, 1, 2)
  m = objeto(m, 'leito-2', 'leitoHospitalar', 38, 21, 1, 2)
  return m
}

function capatazEPortao(mapa: MapData): MapData {
  let m = mapa
  m = pino(m, 'canal-do-capataz', 40, 14.5, 'interrogacao', 'Perigo: anel inundado', 'Na Alta a água cobre as 2 pontes. A Descarga de emergência baixa o anel.')
  m = objeto(m, 'mesa-do-boro', 'mesaDeJogo', 41, 10.5, 2, 1)
  m = pino(m, 'diario-do-boro', 37, 10, 'exclamacao', 'Senha do cofre: metade 1', `${METADES_DO_COFRE[0]}`, item('Senha do cofre, metade 1', `${METADES_DO_COFRE[0]}`, 'Pista', true))
  m = pino(m, 'livro-de-contas', 43.5, 5, 'exclamacao', 'Pé de cabra', '', item('Pé de cabra', 'Arromba o cofre: teste difícil, +1 no relógio por tentativa.', 'Ferramenta', true))
  m = objeto(m, 'cofre-do-boro', 'cofre', 37.5, 4.5)
  m = objeto(m, 'comporta-da-represa', 'comporta', 53, 2.6, 3, 1)
  m = pino(m, 'descarga-de-emergencia', 55, 4, 'alavanca', 'Descarga de emergência', 'Alavanca: baixa o anel (as pontes aparecem) e tranca a porta da escadaria. Puxar de novo volta.', {
    aguaLigada: 'anel-do-capataz',
    mudaOMundo: { estadoId: ESTADO_REPRESA, valor: 'Aberta', perguntar: true, deNovo: 'volta' },
  })
  m = objeto(m, 'bombas-do-mercado', 'manivelaDeValvula', 50, 12, 1, 1, { mudaOMundo: { estadoId: ESTADO_BOMBAS, valor: 'Trabalhando', perguntar: true, deNovo: 'volta' } })
  m = pino(m, 'bombas-manuais', 51, 11, 'interrogacao', 'Bombas', 'Manivela: destranca a porta da enfermaria para a casa das máquinas. Girar de novo volta.')
  m = objeto(m, 'degraus-da-escadaria', 'degrausParaOCanal', 49.5, 20, 2, 2)
  for (const [id, x, y] of [['luz-m-taverna', 10, 11], ['luz-m-praca', 23, 10], ['luz-m-enfermaria', 35, 21], ['luz-m-casa', 40, 9], ['luz-m-portao', 53, 8]] as const) m = luz(m, id, x, y, 4, LUZ_QUENTE)
  m = luz(m, 'luz-alarme-represa', 53, 5, 3, '#ff5040', { porEstado: { estadoId: ESTADO_REPRESA, efeitos: [{ valor: 'Fechada', efeito: 'apagada' }, { valor: 'Aberta', efeito: 'acesa' }] } })
  m = luz(m, 'luz-das-bombas', 50, 12, 2, '#ffd27a', { porEstado: { estadoId: ESTADO_BOMBAS, efeitos: [{ valor: 'Paradas', efeito: 'apagada' }, { valor: 'Trabalhando', efeito: 'acesa' }] } })
  return m
}

export function montarMercado(mapa: MapData): MapData {
  prefixoDosIds('m')
  if (CENTRO_DO_COFRE.x < 37 || CENTRO_DO_COFRE.x > 39) throw new Error('o cofre mudou de lugar: ajuste o CENTRO_DO_COFRE')
  let m = salasDoMercado(mapa)
  m = portasDoMercado(m)
  m = anelDoCapataz(m)
  m = lojasEPraca(m)
  return capatazEPortao(m)
}
