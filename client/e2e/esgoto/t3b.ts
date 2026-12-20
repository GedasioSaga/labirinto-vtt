/**
 * A T3b, RODADA 1 (plano 10, seção 6, linha T3b, item 1): RELIGAR O QUE ERA À MÃO com a lista de efeitos de cada
 * válvula, alavanca e painel (a automação dos acionáveis, `regras/automacao/`). O que a cola mandava o mestre fazer
 * passa a rodar no toque da jogadora:
 * - o relógio da cheia (a tabela da cola, `TABELA_DO_RELOGIO`), que congela com a Grande Comporta fechada;
 * - a onda da descarga (a esteira da galeria anda sozinha) e o sifão com a Válvula de B;
 * - o final: a alavanca da Grande Comporta põe o estado novo em Fechada e para o bolsão; a comporta-mestra fica
 *   emperrada com ela aberta e, girada, esvazia a cisterna e o bolsão e abre a grade nova entre a Galeria do fundo e o
 *   bolsão (o Tri pede o caminho do plano);
 * - o kit de remendo no cano rachado da enfermaria (o gás dela vira um gás próprio, que a lista desliga);
 * - a câmara que enche de novo sozinha (2 rodadas, PALPITE);
 * - os 3 manômetros da junção leem o ponteiro (estados Coletor B e Cisterna) e a válvula vermelha das Eclusas (o plano).
 * E os retoques de texto: nomes distintos, a porta de ferro inequívoca, rótulos afastados e mais curtos.
 * Regra: só automação; sem criatura e sem texto de história (as frases são leituras de ponteiro).
 */
import { addWall } from '../../src/lib/fabricaDoMapa/paredes'
import type { AutomacaoDoAcionavel, EfeitoDaAutomacao, MapData } from '../../src/types/map'
import type { AcionavelNoMapa } from '../../src/regras/automacao/toque'
import { luz, pino, px } from './geometria'
import {
  AGUA_DO_BOLSAO,
  ALAVANCA_DA_GRANDE_COMPORTA,
  CANO_DA_ENFERMARIA,
  COMPORTA_ABERTA,
  COMPORTA_FECHADA,
  COMPORTA_MESTRA,
  ESTADO_CISTERNA,
  ESTADO_COLETOR_B,
  ESTADO_GRANDE_COMPORTA,
  GRADE_DO_BOLSAO,
  KIT_DE_REMENDO,
  LUZ_DO_MANOMETRO_B,
  LUZ_DO_MANOMETRO_C,
  MANOMETROS,
  ONDA,
  RELOGIO_DA_CHEIA,
  SEGUNDOS_POR_MARCA,
  TABELA_DO_RELOGIO,
  VALVULA_VERMELHA,
} from './pecasDaT3b'
import { ESGOTO_FUNCIONANDO, ESGOTO_PARADO, ESTADO_ESGOTO, efeitoEstado, efeitoNivel, efeitoPorta, automacaoDaValvula } from './pecasDaT1b'
import { efeitoGas } from './pecasDaT2'
import { automacaoComItem } from './pecasDaT3'
import { AGUA_DA_CAMARA, PREFIXO_DO_AVISO_DO_DESAFIO } from './pecasDaT3d'
import { VERDE } from './t1b'

/** Os segundos que uma rodada de mesa dura (a régua da esteira, `CADA_S_DA_ESTEIRA`). PALPITE: 6 s. */
const RODADA_S = 6
/** A câmara que enche de novo 2 rodadas depois do registro (cola, T3d). PALPITE do construtor da T3d. */
const CAMARA_ENCHE_EM_S = 2 * RODADA_S
/** O gás da enfermaria: as casas do gás da fatia na caixa da enfermaria [x1, y1, x2, y2). */
const CAIXA_DA_ENFERMARIA = [30, 15, 39, 27] as const
const GAS_DO_ESGOTO = 'gas-do-esgoto'
const GAS_DA_ENFERMARIA = 'gas-da-enfermaria'
const CASA_PX = px(1)
const BRANCO_DO_MOSTRADOR = '#e8f0ff'

const soSe = (estadoId: string, valor: string) => (e: EfeitoDaAutomacao): EfeitoDaAutomacao => ({ ...e, soSe: { estadoId, valor } })
const efeitoRelogio = (marcas: number): EfeitoDaAutomacao => ({ tipo: 'relogio', ligado: true, alvo: RELOGIO_DA_CHEIA, valor: 'somar', segundos: -marcas * SEGUNDOS_POR_MARCA, soSe: { estadoId: ESTADO_GRANDE_COMPORTA, valor: COMPORTA_ABERTA } })
const avisar = (frase: string, quando?: { estadoId: string; valor: string }): EfeitoDaAutomacao => ({ tipo: 'avisar', ligado: true, alvo: '', valor: 'quemTocou', frase, ...(quando ? { soSe: quando } : {}) })

/** O mapa com a lista do acionável trocada por `mudar(lista)`; sem a lista, para (a peça mudou de nome). */
function mudarLista(mapa: MapData, a: AcionavelNoMapa, mudar: (lista: AutomacaoDoAcionavel) => AutomacaoDoAcionavel): MapData {
  if (a.tipo === 'pino') {
    if (!mapa.pins.some((p) => p.id === a.id && p.automacao)) throw new Error(`sem a lista do pino ${a.id}`)
    return { ...mapa, pins: mapa.pins.map((p) => (p.id === a.id && p.automacao ? { ...p, automacao: mudar(p.automacao) } : p)) }
  }
  if (!mapa.props.some((o) => o.id === a.id && o.automacao)) throw new Error(`sem a lista do objeto ${a.id}`)
  return { ...mapa, props: mapa.props.map((o) => (o.id === a.id && o.automacao ? { ...o, automacao: mudar(o.automacao) } : o)) }
}
const somar = (mapa: MapData, a: AcionavelNoMapa, efeitos: EfeitoDaAutomacao[]): MapData => mudarLista(mapa, a, (l) => ({ ...l, efeitos: [...l.efeitos, ...efeitos] }))
const doPino = (id: string): AcionavelNoMapa => ({ tipo: 'pino', id })

/** Pino (nome, texto, lugar) trocado; o resto fica. */
function mudarPino(mapa: MapData, id: string, campos: { nome?: string; texto?: string; x?: number; y?: number; item?: string }): MapData {
  if (!mapa.pins.some((p) => p.id === id)) throw new Error(`sem o pino ${id}`)
  return {
    ...mapa,
    pins: mapa.pins.map((p) => {
      if (p.id !== id) return p
      const item = p.item && campos.item !== undefined ? { ...p.item, nome: campos.item } : p.item
      return { ...p, nome: campos.nome ?? p.nome, description: campos.texto ?? p.description, x: campos.x === undefined ? p.x : px(campos.x), y: campos.y === undefined ? p.y : px(campos.y), ...(item ? { item } : {}) }
    }),
  }
}

/** O relógio da cola e a onda: cada linha da tabela soma as marcas dela; o registro da descarga anda a esteira. */
function relogioEOnda(mapa: MapData): MapData {
  let m = TABELA_DO_RELOGIO.filter((t) => t.acionavel.id !== VALVULA_VERMELHA).reduce((acc, t) => somar(acc, t.acionavel, [efeitoRelogio(t.marcas)]), mapa)
  m = somar(m, doPino(ONDA.acionavel), [{ tipo: 'esteira', ligado: true, alvo: ONDA.sala, valor: 'avancar', rodadas: ONDA.rodadas, cadaS: ONDA.cadaS }])
  // O sifão em Baixa com a Válvula de B (era à mão na busca) e o ponteiro do manômetro B.
  return somar(m, doPino('valvula-de-b'), [efeitoNivel('sifao', 'baixa'), efeitoEstado(ESTADO_COLETOR_B, 'Baixo')])
}

/**
 * O final: a Grande Comporta (estado, bolsão parado; só com o esgoto funcionando) trava a comporta-mestra, e a grade
 * nova entre a Galeria do fundo (B) e o bolsão só abre com a comporta-mestra (antes, a chave do acampamento bastava).
 */
function oFinal(mapa: MapData): MapData {
  // O bolsão parado grava o nível dele (o mesmo `de`, que é o que a ausência quer dizer): pausar e esvaziar gravam o
  // nível de agora, e a volta da lista devolve o arquivo igual, sem o campo aparecer do nada.
  const comNivel: MapData = { ...mapa, aguas: (mapa.aguas ?? []).map((a) => (a.id === AGUA_DO_BOLSAO && a.enchente ? { ...a, enchente: { ...a.enchente, nivelGuardado: a.enchente.nivelGuardado ?? a.enchente.de } } : a)) }
  // A luz amarela da Grande Comporta passa a seguir o estado (a lista não a acende mais, senão seriam 2 donos).
  let m: MapData = { ...comNivel, lights: comNivel.lights.map((l) => (l.id === 'luz-da-grande-comporta' ? { ...l, porEstado: { estadoId: ESTADO_GRANDE_COMPORTA, efeitos: [{ valor: COMPORTA_ABERTA, efeito: 'apagada' }, { valor: COMPORTA_FECHADA, efeito: 'acesa' }] } } : l)) }
  m = mudarLista(m, doPino(ALAVANCA_DA_GRANDE_COMPORTA), (l) => ({
    ...l,
    efeitos: [
      ...[...l.efeitos.filter((e) => e.tipo !== 'luz'), efeitoEstado(ESTADO_GRANDE_COMPORTA, COMPORTA_FECHADA), { tipo: 'enchente', ligado: true, alvo: AGUA_DO_BOLSAO, valor: 'pausar' } satisfies EfeitoDaAutomacao].map(soSe(ESTADO_ESGOTO, ESGOTO_FUNCIONANDO)),
      // Na Parte 1 a roda gira em falso: o aviso diz por quê (a emperrada da lista já é a falta da roda).
      avisar('Não gira. O eixo-mestre está parado.', { estadoId: ESTADO_ESGOTO, valor: ESGOTO_PARADO }),
    ],
  }))
  m = addWall(m, { id: GRADE_DO_BOLSAO, x1: px(89), y1: px(48), x2: px(91), y2: px(48), blocksLight: true, blocksMove: true, door: { open: false, locked: true, kind: 'gate' }, regionId: 'd-bolsao' })
  m = mudarLista(m, doPino(COMPORTA_MESTRA), (l) => ({
    ...l,
    emperrada: { ligada: true, quando: { tipo: 'estado', estadoId: ESTADO_GRANDE_COMPORTA, valor: COMPORTA_ABERTA }, frase: 'Emperrada. A Grande Comporta está aberta.', fraseAoJogador: true },
    efeitos: [...l.efeitos, { tipo: 'enchente', ligado: true, alvo: AGUA_DO_BOLSAO, valor: 'esvaziar' } satisfies EfeitoDaAutomacao, efeitoPorta(GRADE_DO_BOLSAO, 'abrir'), efeitoEstado(ESTADO_CISTERNA, 'Vazia')].map(soSe(ESTADO_GRANDE_COMPORTA, COMPORTA_FECHADA)),
  }))
  return m
}

/**
 * Os 3 manômetros: tocado, o mostrador acende e diz o ponteiro (tocado de novo, apaga: a lista volta); o B e o da
 * cisterna têm ainda a lâmpada verde que acende quando a água deles baixa (o retorno da válvula, à vista).
 */
function manometros(mapa: MapData): MapData {
  const [a, b, c] = MANOMETROS
  const mostrador = (letra: string): string => `luz-do-mostrador-${letra}`
  const leitura = (letra: string, avisos: EfeitoDaAutomacao[]): AutomacaoDoAcionavel => ({ quem: 'sozinho', soDePerto: true, deNovo: 'volta', travaS: 2, efeitos: [{ tipo: 'luz', ligado: true, alvo: mostrador(letra), valor: 'acender' }, ...avisos] })
  const listas: Record<string, AutomacaoDoAcionavel> = {
    [a.objeto]: leitura('a', [avisar('Manômetro A: ponteiro no zero.')]),
    [b.objeto]: leitura('b', [avisar('Manômetro B: ponteiro no alto.', { estadoId: ESTADO_COLETOR_B, valor: 'Alto' }), avisar('Manômetro B: ponteiro no zero.', { estadoId: ESTADO_COLETOR_B, valor: 'Baixo' })]),
    [c.objeto]: leitura('c', [avisar('Cisterna: ponteiro no vermelho.', { estadoId: ESTADO_CISTERNA, valor: 'Cheia' }), avisar('Cisterna: ponteiro no zero.', { estadoId: ESTADO_CISTERNA, valor: 'Vazia' })]),
  }
  let m: MapData = { ...mapa, props: mapa.props.map((o) => (listas[o.id] ? { ...o, automacao: listas[o.id] } : o)) }
  for (const [letra, objeto] of [['a', a.objeto], ['b', b.objeto], ['c', c.objeto]] as const) {
    const corpo = m.props.find((o) => o.id === objeto)
    if (!corpo) throw new Error(`sem o manômetro ${objeto}`)
    m = luz(m, mostrador(letra), corpo.x / CASA_PX, corpo.y / CASA_PX - 0.4, 0.75, BRANCO_DO_MOSTRADOR, { apagada: true })
  }
  // As placas ao lado: nomes distintos (eram 3 "Manômetro ... da junção" com o mesmo texto).
  for (const g of MANOMETROS) m = mudarPino(m, g.placa, { nome: g.nome, texto: 'Toque para ler.' })
  m = mudarPino(m, 'manometros', { texto: 'Três mostradores: A, B e cisterna.' })
  const lampada = (estadoId: string, baixo: string, alto: string) => ({ porEstado: { estadoId, efeitos: [{ valor: alto, efeito: 'apagada' as const }, { valor: baixo, efeito: 'acesa' as const }] } })
  m = luz(m, LUZ_DO_MANOMETRO_B, 71.3 + 0.75, 39.87 - 0.4, 1, VERDE, lampada(ESTADO_COLETOR_B, 'Baixo', 'Alto'))
  return luz(m, LUZ_DO_MANOMETRO_C, 77.28 + 0.75, 39.28 - 0.4, 1, VERDE, lampada(ESTADO_CISTERNA, 'Vazia', 'Cheia'))
}

/** O gás da enfermaria vira um gás próprio (as mesmas casas), e o cano rachado o desliga com o kit de remendo. */
function canoDaEnfermaria(mapa: MapData): MapData {
  const cena = mapa.gas
  const doEsgoto = cena?.gases.find((g) => g.id === GAS_DO_ESGOTO)
  if (!cena || !doEsgoto) throw new Error('sem o gás do esgoto')
  const bits = Uint8Array.from(atob(doEsgoto.casas[0]?.bits ?? ''), (ch) => ch.charCodeAt(0))
  const daEnfermaria = new Uint8Array(bits.length)
  const [x1, y1, x2, y2] = CAIXA_DA_ENFERMARIA
  for (let y = y1; y < y2; y += 1) {
    for (let x = x1; x < x2; x += 1) {
      const i = y * cena.colunas + x
      if ((bits[i >> 3] ?? 0) & (1 << (i & 7))) {
        daEnfermaria[i >> 3] |= 1 << (i & 7)
        bits[i >> 3] &= ~(1 << (i & 7))
      }
    }
  }
  const emTexto = (b: Uint8Array): string => btoa(String.fromCharCode(...b))
  const gases = cena.gases.flatMap((g) => (g.id === GAS_DO_ESGOTO ? [{ ...g, casas: [{ bits: emTexto(bits) }] }, { ...g, id: GAS_DA_ENFERMARIA, casas: [{ bits: emTexto(daEnfermaria) }] }] : [g]))
  const m: MapData = { ...mapa, gas: { ...cena, gases } }
  return pino(m, CANO_DA_ENFERMARIA, 37.5, 17.5, 'alavanca', 'Cano rachado', 'Vaza gás.', { automacao: automacaoComItem(KIT_DE_REMENDO, 'Falta o kit de remendo.', [efeitoGas(GAS_DA_ENFERMARIA, 'desligar')]) })
}

/** A câmara que enche: o registro baixa a água e ela sobe de novo sozinha 2 rodadas depois (era à mão). */
function camaraQueEnche(mapa: MapData): MapData {
  const id = `${PREFIXO_DO_AVISO_DO_DESAFIO}${AGUA_DA_CAMARA}`
  if (!mapa.pins.some((p) => p.id === id)) throw new Error(`sem o registro ${id}`)
  const automacao: AutomacaoDoAcionavel = { quem: 'sozinho', soDePerto: true, deNovo: 'volta', travaS: 2, efeitos: [efeitoNivel(AGUA_DA_CAMARA, 'baixa'), { ...efeitoNivel(AGUA_DA_CAMARA, 'alta'), atrasoS: CAMARA_ENCHE_EM_S }] }
  return { ...mapa, pins: mapa.pins.map((p) => (p.id === id ? { ...p, aguaLigada: undefined, automacao } : p)) }
}

/** A válvula vermelha da grade das Eclusas (plano 10, linha E): alaga a ponte da câmara 1 (dá a volta) e soma 1 marca. */
function valvulaVermelha(mapa: MapData): MapData {
  const marcas = TABELA_DO_RELOGIO.find((t) => t.acionavel.id === VALVULA_VERMELHA)?.marcas ?? 1
  return pino(mapa, VALVULA_VERMELHA, 113.5, 25.5, 'alavanca', 'Válvula vermelha', 'Seta: CÂMARA 1.', { automacao: automacaoDaValvula([efeitoNivel('canal-da-camara-1', 'alta'), efeitoRelogio(marcas)]) })
}

/** Os retoques de texto: nomes distintos, a porta de ferro que diz qual é, rótulos afastados e mais curtos. */
function retoquesDeTexto(mapa: MapData): MapData {
  let m = mudarPino(mapa, 'mascara-da-boticaria', { nome: 'Máscara de pano', item: 'Máscara de pano' })
  m = mudarPino(m, 'valvula-de-b', { texto: 'Roda de ferro. Seta: COLETOR B.' })
  m = mudarPino(m, 'porta-de-ferro', { nome: 'Porta de ferro (norte)', x: 73, y: 31.6 })
  // O cofre (2 x 2): a engrenagem e a roda em cantos opostos; o selo do escritório longe da placa do eixo.
  m = mudarPino(m, 'engrenagem-3', { x: 37.4, y: 4.4 })
  m = mudarPino(m, 'roda-da-grande-comporta', { x: 38.6, y: 5.6 })
  m = mudarPino(m, 'selo-4', { x: 42.5, y: 7.2 })
  m = mudarPino(m, 'selo-6', { x: 65.3, y: 12.6 })
  m = mudarPino(m, 'pino-portao-castelo', { nome: 'Saída ao Castelo' })
  m = mudarPino(m, 'mecanismo-do-portao', { nome: 'Portão sem engrenagem' })
  // Os selos: "Selo n" (o lugar está na cola; o nome longo atropelava os vizinhos).
  return { ...m, pins: m.pins.map((p) => (/^selo-\d+$/.test(p.id) && p.colecao ? { ...p, nome: `Selo ${p.colecao.parte}` } : p)) }
}

export function montarT3b(mapa: MapData): MapData {
  let m = relogioEOnda(mapa)
  m = oFinal(m)
  m = manometros(m)
  m = canoDaEnfermaria(m)
  m = camaraQueEnche(m)
  m = valvulaVermelha(m)
  return retoquesDeTexto(m)
}
