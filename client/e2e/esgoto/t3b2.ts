/**
 * A T3b, RODADA 2 (plano 10, seção 3 e seção 6, linha T3b, item 2): as cadeias novas do NORTE e do OESTE, com a
 * automação dos acionáveis em cada elo.
 * - Linha Norte, de 3 para 5 elos: o registro do fundo baixa o tanque baixo; do lado oeste dele, o registro do poço baixa
 *   o canal do poço fundo (sala nova a leste); do outro lado do canal, a alavanca da grade abre o nicho da linha, onde a
 *   válvula da linha solta a tranca N.
 * - Linha Oeste, de 3 para 5 elos, com a VENTILAÇÃO: a válvula do vapor abre também a porta da tiragem (as 3 câmaras de
 *   ar, com gás); na casa das bombas, o registro da tiragem acende a fornalha, desliga o gás das 3 câmaras e abre a grade
 *   de ar; no poço da caldeira, o registro da caldeira baixa o canal; do outro lado, a válvula da linha solta a tranca O.
 * - A cadeia da represa (Mercado e Montante): a descarga de emergência seca o anel e enche a galeria da Montante (a água
 *   sai do cano da parede norte e some no ralo da parede sul); o ralo da galeria a seca.
 * - Os painéis do norte e do oeste leem um estado (as 2 réguas e o painel das bombas); a chave-mestra abre cada porta de
 *   mão única pela lista da fechadura do lado de lá; os rótulos da Montante afastados e mais curtos.
 * Regra: só automação; sem criatura e sem texto de história (as frases são leituras de ponteiro).
 */
import { sideOfWall } from '../../src/lib/doorReach'
import { comNivelDaAgua } from '../../src/lib/lever'
import type { AutomacaoDoAcionavel, EfeitoDaAutomacao, MapData } from '../../src/types/map'
import { luz, mudarPorta, objeto, pino, porta, px, sala, vao } from './geometria'
import {
  AGUA_DA_GALERIA,
  ALAVANCA_DA_GRADE_N,
  CANAL_DA_CALDEIRA,
  CANAL_DO_POCO_FUNDO,
  ESTADO_TANQUE_ALTO,
  ESTADO_TANQUE_BAIXO,
  ESTADO_TIRAGEM,
  GAS_DAS_CAMARAS,
  GAS_DE_CADA_CAMARA,
  GRADE_DE_AR,
  GRADE_DO_NICHO_N,
  NOME_DA_CHAVE_MESTRA,
  PAINEIS_QUE_LEEM,
  PORTA_DA_TIRAGEM,
  PREFIXO_DA_CHAVE_MESTRA,
  RALO_DA_GALERIA,
  REGISTRO_DA_CALDEIRA,
  REGISTRO_DA_TIRAGEM,
  REGISTRO_DO_POCO,
} from './pecasDaT3b2'
import { efeitoEstado, efeitoNivel, efeitoPorta } from './pecasDaT1b'
import { efeitoGas, efeitoLuz, gasProprio, valvula } from './pecasDaT2'
import { automacaoComItem, canalComBocas, ponteDePedra } from './pecasDaT3'
import { VERDE } from './t1b'

const COR_N = '#4c5660'
const COR_O = '#7a5a44'
const LUZ_FRIA = '#9ec8ff'
const LARANJA = '#ff8a3d'
const BRANCO_DO_MOSTRADOR = '#e8f0ff'
/** A fechadura da chave-mestra fica a esta distância (casas) da porta, do lado que não abria. */
const LADO_DA_FECHADURA = 0.7

/** Os efeitos somados ao fim da lista de um pino (a lista tem de existir). */
function somarAoPino(mapa: MapData, id: string, efeitos: EfeitoDaAutomacao[]): MapData {
  if (!mapa.pins.some((p) => p.id === id && p.automacao)) throw new Error(`sem a lista do pino ${id}`)
  return { ...mapa, pins: mapa.pins.map((p) => (p.id === id && p.automacao ? { ...p, automacao: { ...p.automacao, efeitos: [...p.automacao.efeitos, ...efeitos] } } : p)) }
}

/** Pino (nome, texto, lugar em casas) trocado; o resto fica. */
function mudarPino(mapa: MapData, id: string, campos: { nome?: string; texto?: string; x?: number; y?: number }): MapData {
  if (!mapa.pins.some((p) => p.id === id)) throw new Error(`sem o pino ${id}`)
  return { ...mapa, pins: mapa.pins.map((p) => (p.id === id ? { ...p, nome: campos.nome ?? p.nome, description: campos.texto ?? p.description, x: campos.x === undefined ? p.x : px(campos.x), y: campos.y === undefined ? p.y : px(campos.y) } : p)) }
}

/** O ponto (casas) do lugar de um desafio trocado. */
function moverDesafio(mapa: MapData, id: string, x: number, y: number): MapData {
  if (!(mapa.desafios ?? []).some((d) => d.id === id && d.lugar.tipo === 'ponto')) throw new Error(`sem o desafio ${id}`)
  return { ...mapa, desafios: (mapa.desafios ?? []).map((d) => (d.id === id && d.lugar.tipo === 'ponto' ? { ...d, lugar: { ...d.lugar, x: px(x), y: px(y) } } : d)) }
}

/** A Linha Norte de 5 elos: o poço fundo e o nicho da linha, a leste do tanque baixo. */
function linhaNorte(mapa: MapData): MapData {
  let m = sala(mapa, 'n-poco-fundo', 'N: Poço fundo', 126, 2, 136, 12, COR_N)
  m = sala(m, 'n-nicho-da-linha', 'N: Nicho da linha', 132, 12, 136, 15, COR_N)
  m = vao(m, 126, 10) // tanque baixo (lado leste) | poço fundo (lado oeste)
  m = porta(m, GRADE_DO_NICHO_N, 134, 12, 2, 'gate')
  m = mudarPorta(m, GRADE_DO_NICHO_N, { locked: true, open: false })
  // O canal do poço fundo: cai do cano da parede norte e some no ralo da parede sul; na Alta cobre a ponte.
  m = canalComBocas(m, CANAL_DO_POCO_FUNDO, 'Canal do poço fundo', [131, 2.3], [131, 11.7])
  m = ponteDePedra(m, 'ponte-do-poco-fundo', 131, 7, 3, false)
  m = luz(m, 'luz-linha-norte-3', 131, 7, 1.5, LUZ_FRIA, { apagada: true })
  m = luz(m, 'luz-linha-norte-4', 134, 12.6, 1.2, LUZ_FRIA, { apagada: true })
  // Elo 3: do lado oeste do tanque baixo (onde ficava a válvula da linha), o registro do poço baixa o canal.
  m = valvula(m, REGISTRO_DO_POCO, 118.3, 13.2, 'Registro do poço', 'Roda azul. Seta: POÇO FUNDO.', [efeitoNivel(CANAL_DO_POCO_FUNDO, 'baixa'), efeitoLuz('luz-linha-norte-3', 'acender')])
  // Elo 4: do outro lado do canal, a alavanca da grade abre o nicho da linha.
  m = valvula(m, ALAVANCA_DA_GRADE_N, 133, 4, 'Alavanca da grade', 'Abre a grade do nicho.', [efeitoPorta(GRADE_DO_NICHO_N, 'abrir'), efeitoLuz('luz-linha-norte-4', 'acender')])
  // Elo 5: a válvula da linha (a mesma lista: solta a tranca N) vai para o nicho.
  m = mudarPino(m, 'valvula-da-linha-norte', { x: 132.5, y: 12.6 })
  m = mudarPino(m, 'placa-do-tanque-baixo', { texto: 'TANQUE BAIXO. Seta: POÇO FUNDO.' })
  // Os estados que as réguas leem: os elos 1 e 2 baixam os tanques.
  m = somarAoPino(m, 'registro-da-descarga', [efeitoEstado(ESTADO_TANQUE_ALTO, 'Baixo')])
  return somarAoPino(m, 'registro-do-fundo', [efeitoEstado(ESTADO_TANQUE_BAIXO, 'Baixo')])
}

/** A Linha Oeste de 5 elos, com a ventilação: as 3 câmaras de ar e o poço da caldeira, ao sul da casa das bombas. */
function linhaOeste(mapa: MapData): MapData {
  let m = mapa
  for (let i = 0; i < 3; i += 1) m = sala(m, `o-camara-de-ar-${i + 1}`, `O: Câmara de ar ${i + 1}`, 5, 47 + 5 * i, 11, 52 + 5 * i, COR_O)
  m = sala(m, 'o-poco-da-caldeira', 'O: Poço da caldeira', 11, 55, 27, 64, COR_O)
  m = porta(m, PORTA_DA_TIRAGEM, 8, 47)
  m = mudarPorta(m, PORTA_DA_TIRAGEM, { locked: true, open: false })
  m = vao(m, 8, 52)
  m = vao(m, 8, 57)
  m = porta(m, GRADE_DE_AR, 11, 59.5, 2, 'gate')
  m = mudarPorta(m, GRADE_DE_AR, { locked: true, open: false })
  // O gás das 3 câmaras: um bolsão no miolo de cada uma (a tiragem o desliga; antes dela, dano).
  m = gasProprio(m, GAS_DAS_CAMARAS, GAS_DE_CADA_CAMARA)
  m = pino(m, 'perigo-gas-das-camaras', 6, 48.5, 'interrogacao', 'Perigo: gás', 'Três câmaras.')
  m = pino(m, 'placa-da-camara-2', 6, 53.5, 'interrogacao', 'Placa', 'CÂMARA 2. Seta: GRADE.')
  m = pino(m, 'placa-da-grade-de-ar', 6, 61.3, 'interrogacao', 'Placa', 'GRADE DE AR. Seta: CALDEIRA.')
  // O canal do poço da caldeira: cai do cano da parede norte e some no ralo da parede sul.
  m = canalComBocas(m, CANAL_DA_CALDEIRA, 'Canal da caldeira', [19, 55.3], [19, 63.7])
  m = ponteDePedra(m, 'ponte-da-caldeira', 19, 59.5, 3, false)
  m = luz(m, 'luz-linha-oeste-3', 10.4, 59.5, 1.2, LARANJA, { apagada: true })
  m = luz(m, 'luz-linha-oeste-4', 19, 59.5, 1.5, LARANJA, { apagada: true })
  m = luz(m, 'luz-da-tiragem', 20, 26, 3, LARANJA, { apagada: true })
  // Elo 2: a válvula do vapor abre também a porta da tiragem (o plano: "abre 2 portas").
  m = somarAoPino(m, 'valvula-do-vapor', [efeitoPorta(PORTA_DA_TIRAGEM, 'abrir')])
  // Elo 3, a ventilação: no lugar da válvula da linha, o registro da tiragem acende a fornalha (a luz dela, longe), tira o
  // gás das 3 câmaras e abre a grade de ar.
  m = valvula(m, REGISTRO_DA_TIRAGEM, 4.8, 46.3, 'Registro da tiragem', 'Puxa o ar. Seta: CÂMARAS.', [efeitoGas(GAS_DAS_CAMARAS, 'desligar'), efeitoPorta(GRADE_DE_AR, 'abrir'), efeitoLuz('luz-da-tiragem', 'acender'), efeitoLuz('luz-linha-oeste-3', 'acender'), efeitoEstado(ESTADO_TIRAGEM, 'Puxando')])
  // Elo 4: do lado oeste do canal, o registro da caldeira o baixa.
  m = valvula(m, REGISTRO_DA_CALDEIRA, 13, 57.3, 'Registro da caldeira', 'Roda azul. Seta: CANAL.', [efeitoNivel(CANAL_DA_CALDEIRA, 'baixa'), efeitoLuz('luz-linha-oeste-4', 'acender')])
  // Elo 5: a válvula da linha (a mesma lista: solta a tranca O) vai para o outro lado do canal.
  return mudarPino(m, 'valvula-da-linha-oeste', { x: 21, y: 61.5 })
}

/** A cadeia da represa: a descarga de emergência enche a galeria da Montante; o ralo da galeria a seca. */
function cadeiaDaRepresa(mapa: MapData): MapData {
  let m = canalComBocas(mapa, AGUA_DA_GALERIA, 'Água da represa na galeria', [64, 3.3], [64, 5.7])
  // Nasce Baixa (o campo ausente), pela regra do app. A água que barra só deixa passar pela ponte, e só na Baixa: a
  // ponte é baixa (1 casa) para caber entre o cano e o ralo da galeria de 3 casas.
  m = comNivelDaAgua(m, AGUA_DA_GALERIA, 'baixa')
  m = objeto(m, 'ponte-da-galeria', 'ponte', 64, 4.5, 3, 1)
  m = somarAoPino(m, 'descarga-de-emergencia', [efeitoNivel(AGUA_DA_GALERIA, 'alta')])
  m = luz(m, 'luz-do-ralo', 66.5, 5.4, 1, LUZ_FRIA, { apagada: true })
  return valvula(m, RALO_DA_GALERIA, 66.5, 5.4, 'Ralo da galeria', 'Roda azul. Seta: GALERIA.', [efeitoNivel(AGUA_DA_GALERIA, 'baixa'), efeitoLuz('luz-do-ralo', 'acender')])
}

/** Os painéis do norte e do oeste: tocado, o mostrador acende e diz o ponteiro; a lâmpada verde segue o estado. */
function paineisQueLeem(mapa: MapData): MapData {
  let m = mapa
  for (const p of PAINEIS_QUE_LEEM) {
    const corpo = m.props.find((o) => o.id === p.objeto)
    if (!corpo) throw new Error(`sem o painel ${p.objeto}`)
    const mostrador = `luz-do-mostrador-${p.objeto}`
    const [partida, depois] = Object.keys(p.frases)
    const avisos: EfeitoDaAutomacao[] = Object.entries(p.frases).map(([valor, frase]) => ({ tipo: 'avisar', ligado: true, alvo: '', valor: 'quemTocou', frase, soSe: { estadoId: p.estado, valor } }))
    const leitura: AutomacaoDoAcionavel = { quem: 'sozinho', soDePerto: true, deNovo: 'volta', travaS: 2, efeitos: [{ tipo: 'luz', ligado: true, alvo: mostrador, valor: 'acender' }, ...avisos] }
    m = { ...m, props: m.props.map((o) => (o.id === p.objeto ? { ...o, automacao: leitura } : o)) }
    const [x, y] = [corpo.x / px(1), corpo.y / px(1)]
    m = luz(m, mostrador, x, y - 0.4, 0.75, BRANCO_DO_MOSTRADOR, { apagada: true })
    m = luz(m, `luz-do-ponteiro-${p.objeto}`, x + 0.75, y - 0.4, 1, VERDE, { porEstado: { estadoId: p.estado, efeitos: [{ valor: partida, efeito: 'apagada' }, { valor: depois, efeito: 'acesa' }] } })
  }
  m = mudarPino(m, 'placa-do-painel-das-bombas', { texto: 'Toque para ler.' })
  m = mudarPino(m, 'placa-da-regua-oeste', { nome: 'Régua oeste', texto: 'Toque para ler.' })
  return mudarPino(m, 'placa-da-regua-leste', { nome: 'Régua leste', texto: 'Toque para ler.' })
}

/**
 * As fechaduras que, no lugar da conta (0,7 casa do meio da porta), atropelavam um rótulo vizinho (medido com o modelo
 * da foto da rodada 1): o ponto em casas, ainda do lado de lá e perto da porta. A porta de ferro do norte é a da fatia
 * (o id é o UUID dela).
 */
const FECHADURA_NO_LUGAR: Readonly<Record<string, readonly [x: number, y: number]>> = {
  '3ec564f4-2116-4c99-94ea-00b9b2c33398': [73, 32.45],
  'porta-n-8': [64.2, 28.1],
  'porta-r-4': [112, 62.6],
}

/** A chave-mestra: em cada porta de mão única, a fechadura do lado que não abria (o prêmio da coleção, opcional). */
function chaveMestra(mapa: MapData): MapData {
  let m = mapa
  for (const w of mapa.walls.filter((x) => x.door?.opensFrom !== undefined)) {
    const [mx, my] = [(w.x1 + w.x2) / 2, (w.y1 + w.y2) / 2]
    const tamanho = Math.hypot(w.x2 - w.x1, w.y2 - w.y1)
    const [nx, ny] = [-(w.y2 - w.y1) / tamanho, (w.x2 - w.x1) / tamanho]
    const noLugar = FECHADURA_NO_LUGAR[w.id]
    const lados = noLugar ? [{ x: px(noLugar[0]), y: px(noLugar[1]) }] : [1, -1].map((s) => ({ x: mx + s * nx * px(LADO_DA_FECHADURA), y: my + s * ny * px(LADO_DA_FECHADURA) }))
    const deLa = lados.find((p) => {
      const lado = sideOfWall(p, w)
      return lado !== null && lado !== w.door?.opensFrom
    })
    if (!deLa) throw new Error(`a fechadura da porta ${w.id} não fica do lado de lá`)
    const automacao = automacaoComItem(NOME_DA_CHAVE_MESTRA, 'Falta a chave-mestra.', [efeitoPorta(w.id, 'abrir')])
    m = pino(m, `${PREFIXO_DA_CHAVE_MESTRA}${w.id}`, deLa.x / px(1), deLa.y / px(1), 'alavanca', 'Fechadura mestra', '', { automacao })
  }
  // Os vizinhos que davam lugar: a placa da porta de ferro sobe 0,2 casa (ainda do lado sul, a 2,2 casas da alavanca da
  // comporta) e a chave do beco desce 0,35 casa (ainda no bueiro de A).
  m = mudarPino(m, 'porta-de-ferro', { y: 31.4 })
  return mudarPino(m, 'chave-do-beco', { y: 29.35 })
}

/** Os rótulos da Montante que se atropelavam nas fotos da rodada 1: afastados e mais curtos. */
function rotulosDaMontante(mapa: MapData): MapData {
  let m = mudarPino(mapa, 'mecanismo-do-portao', { x: 106.2, y: 8.2 })
  m = mudarPino(m, 'pino-portao-castelo', { nome: 'Ao Castelo', x: 114.2, y: 11.4 })
  m = mudarPino(m, 'placa-das-reguas', { x: 94.8, y: 14.3 })
  return moverDesafio(m, 't3c-fusiveis-das-reguas', 94.6, 10.5)
}

export function montarT3b2(mapa: MapData): MapData {
  let m = linhaNorte(mapa)
  m = linhaOeste(m)
  m = cadeiaDaRepresa(m)
  m = paineisQueLeem(m)
  m = chaveMestra(m)
  return rotulosDaMontante(m)
}
