/**
 * SETOR M, MERCADO DA REPRESA (T1 do 08-plano-da-expansao.md). Represa seca com ilhotas, barracas
 * pequenas coladas, luz quente; a casa do capataz Boro dentro de um anel de canal, com o cofre onde
 * está a roda da Grande Comporta. Coordenadas em casas do mapa de 140 x 96.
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
  const pontos = [
    [33.5, 2.5],
    [46.5, 2.5],
    [46.5, 13.5],
    [33.5, 13.5],
    [33.5, 2.5], // fecha o anel (sem o ponto repetido o lado oeste não aparece)
  ].map(([x, y]) => ({ x: px(x), y: px(y) }))
  const anel = { id: 'anel-do-capataz', nome: 'Anel de canal da casa do capataz', tipo: 'rio', cor: '#3f5539', largura: 1, barra: true, beira: 'pedra', anel: true, nivel: 'alta', pontos } as Agua
  let m: MapData = { ...mapa, aguas: [...(mapa.aguas ?? []), anel] }
  m = objeto(m, 'ponte-do-anel-oeste', 'ponte', 33.5, 10.5, 3, 1.5)
  m = objeto(m, 'ponte-do-anel-leste', 'ponte', 46.5, 9, 3, 1.5)
  return m
}


function lojasEPraca(mapa: MapData): MapData {
  let m = mapa
  m = pino(m, 'pino-poco-mercado', 9, 4, 'viagem', 'Poço de visita do mercado', 'Uma escada de marinheiro sobe para a rua, atrás do mercado de peixe.', { destino: null })
  m = objeto(m, 'escada-do-poco-mercado', 'escadaDeMarinheiro', 7, 3)
  m = pino(m, 'boatos-da-taverna', 12.5, 9.5, 'interrogacao', 'Aviso na taverna', 'Um aviso pregado no balcão: "MERCADO FECHADO POR ORDEM DO CAPATAZ. A represa não segura outra cheia." Embaixo, a giz: "as bombas da enfermaria ainda giram".')
  m = objeto(m, 'balcao-da-taverna', 'balcaoDeTaverna', 7.5, 10, 1, 3)
  m = objeto(m, 'mesa-da-taverna', 'mesaRedonda', 11, 13.5)
  m = pino(m, 'corda-do-ferreiro', 17, 3, 'exclamacao', 'Corda com gancho', 'Uma corda com gancho esquecida no gancho da barraca.', item('Corda com gancho', 'Vence um vão ou um poço (o mestre move a ficha).', 'Ferramenta', true))
  m = objeto(m, 'bigorna-do-ferreiro', 'bigorna', 15.5, 3)
  m = pino(m, 'mascara-da-boticaria', 23, 3, 'exclamacao', 'Máscara de fuga (2ª)', 'Atrás da estante quebrada, uma máscara ainda inteira.', item('Máscara de fuga', 'Protege do gás (o da casa das máquinas e o da enfermaria).', 'Ferramenta', true))
  m = objeto(m, 'potes-da-boticaria', 'estanteDePocoes', 24.5, 2.8, 2, 1)
  m = pino(m, 'tocha-do-cambista', 29, 3, 'exclamacao', 'Tocha de piche', 'Uma caixa de tochas largada debaixo da balança.', item('Tocha de piche', 'Luz e fogo, para os cantos escuros.', 'Ferramenta', true))
  m = objeto(m, 'balanca-do-cambista', 'balancaDeMercador', 30.5, 3)
  m = pino(m, 'boatos-da-praca', 26, 12, 'interrogacao', 'Quadro de turnos', 'O quadro das bombas, preso num poste. A última linha, com a letra do capataz: "Engrenagens da casa das máquinas: tiradas e guardadas. Sem elas nada gira. Mercado fechado."')
  for (const [i, x, y] of [[1, 17, 9], [2, 22.5, 13], [3, 28, 8.5]] as const) m = objeto(m, `ilhota-${i}`, 'pedrasERochas', x, y, 2, 1.5)
  m = objeto(m, 'barraca-de-especiarias', 'barracaDeEspeciarias', 29.5, 13, 2, 1.5)
  m = objeto(m, 'tribuna-arquibancada', 'arquibancadaDePedra', 24, 19.8, 6, 1.5)
  m = objeto(m, 'tribuna-mastro', 'mastroComBandeira', 20.5, 16.5)
  m = pino(m, 'tribuna', 24, 17, 'interrogacao', 'Tribuna vazia', 'Bancos virados e um cartaz: "Assembleia suspensa". Riscado na pedra, a giz: "metade da senha dorme com o capataz".')
  m = pino(m, 'registro-da-enfermaria', 33, 24, 'exclamacao', 'Registro da enfermaria', 'Um caderno com os nomes de quem caiu na cisterna.', item('Registro da enfermaria', 'Três afogados "voltaram respirando depois de uma hora debaixo da água". Ao lado, um sinal: três ondas num círculo.', 'Pista', true))
  m = objeto(m, 'leito-1', 'leitoHospitalar', 38, 17, 1, 2)
  m = objeto(m, 'leito-2', 'leitoHospitalar', 38, 21, 1, 2)
  return m
}

function capatazEPortao(mapa: MapData): MapData {
  let m = mapa
  m = pino(m, 'canal-do-capataz', 40, 14.5, 'interrogacao', 'Canal do capataz', 'A casa do capataz fica numa ilha de pedra, com água em volta. Na cheia, a água cobre as duas pontes. A descarga de emergência, no portão, esvazia o anel escadaria abaixo.')
  m = objeto(m, 'mesa-do-boro', 'mesaDeJogo', 41, 10.5, 2, 1)
  m = pino(m, 'diario-do-boro', 37, 10, 'exclamacao', 'Diário do capataz', 'Um caderno largado na cama, aberto na última página.', item('Diário do capataz Boro', `"Fechamos o mercado. Tirei a roda da Grande Comporta e tranquei no cofre; as engrenagens da casa das máquinas também sumiram com a cheia, sem elas nenhuma válvula gira. A senha do cofre: a primeira metade é ${METADES_DO_COFRE[0]}; a segunda ficou escrita nas réguas da Montante, onde a água marca."`, 'Pista', true))
  m = pino(m, 'livro-de-contas', 43.5, 5, 'exclamacao', 'Livro de contas', 'Um livro de capa preta na mesa do escritório.', item('Livro de contas do Boro', 'As contas do mercado até a noite da cheia. Última linha: "roda da Grande Comporta guardada no cofre do escritório".', 'Pista', true))
  m = objeto(m, 'cofre-do-boro', 'cofre', 37.5, 4.5)
  m = objeto(m, 'comporta-da-represa', 'comporta', 53, 2.6, 3, 1)
  m = pino(m, 'descarga-de-emergencia', 55, 4, 'alavanca', 'Descarga de emergência', 'Uma roda grande: abre a represa, esvazia o anel do capataz e manda a água escadaria abaixo (a porta da escadaria fica trancada enquanto a represa estiver aberta).', {
    aguaLigada: 'anel-do-capataz',
    mudaOMundo: { estadoId: ESTADO_REPRESA, valor: 'Aberta', perguntar: true, deNovo: 'volta' },
  })
  m = objeto(m, 'bombas-do-mercado', 'manivelaDeValvula', 50, 12, 1, 1, { mudaOMundo: { estadoId: ESTADO_BOMBAS, valor: 'Trabalhando', perguntar: true, deNovo: 'volta' } })
  m = pino(m, 'bombas-manuais', 51, 11, 'interrogacao', 'Bombas manuais', 'Bombas de manivela, paradas. Giradas, esvaziam a enfermaria alagada e destrancam a porta dela para a casa das máquinas.')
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
