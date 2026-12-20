/**
 * A T1b DO ESGOTO ABANDONADO (plano `docs/design/esgoto-grande/10-plano-do-abandonado.md`, seções 3 e 6; ordens do dono
 * em PEDIDOS 19/12): o estado Esgoto (Parado/Funcionando), as 5 válvulas atrás de grades que só abrem com o esgoto
 * funcionando, cada uma com a lista de efeitos (a automação dos acionáveis); o eixo-mestre de 6 engrenagens na casa das
 * máquinas e a sala de partida; G1 (Beco do tanque), G2 (Ninho), G3 (cofre) e G4 (Depósito do croque); as 4 trancas
 * da comporta-mestra; os textos cortados ao teto (12 palavras por pino). Sem história, sem criatura. Casas.
 */
import { aplicarEstadoNoMapa } from '../../src/lib/estadoDoMundo'
import type { EfeitoDaAutomacao, MapData, Pin } from '../../src/types/map'
import { item, luz, mudarPorta, objeto, pino, porta, px, sala } from './geometria'
import { ESTADO_BOMBAS, ESTADO_REPRESA } from './mercado'
import { ESTADO_DESCARGA } from './montante'
import {
  automacaoDaValvula,
  comDesafioDePuzzle,
  efeitoEstado,
  efeitoNivel,
  efeitoPorta,
  ESGOTO_FUNCIONANDO,
  ESGOTO_PARADO,
  ESTADO_ESGOTO,
  itemDaEngrenagem,
  puzzleDeAneis,
  puzzleDeNumeros,
  puzzleDoEixo,
} from './pecasDaT1b'

export const COR_DO_NICHO = '#5d6b5a'
export const VERDE = '#6dff8a'
/** A cor de cada engrenagem (1 a 6): a luz do encaixe no eixo e a luz da sala onde ela está. O verde é das válvulas. */
export const COR_DA_ENGRENAGEM = ['#ff4a3d', '#ff9a2e', '#ffe14a', '#4aa8ff', '#b46bff', '#f4f4f4'] as const

/** A grade que só abre com o esgoto funcionando. */
export const GRADE_DO_ESGOTO = { estadoId: ESTADO_ESGOTO, efeitos: [{ valor: ESGOTO_PARADO, efeito: 'trancada' as const }, { valor: ESGOTO_FUNCIONANDO, efeito: 'aberta' as const }] }
export const LUZ_DO_ESGOTO = { estadoId: ESTADO_ESGOTO, efeitos: [{ valor: ESGOTO_PARADO, efeito: 'apagada' as const }, { valor: ESGOTO_FUNCIONANDO, efeito: 'acesa' as const }] }

/**
 * As trancas da comporta-mestra (seção 3): cada válvula de LINHA solta uma e acende a luz dela. Na T2 a tranca A virou
 * a O (a válvula da Linha Oeste, na Fornalha) e a C virou a E (a da Linha Leste, nas Eclusas); a Válvula de B e o
 * desvio ficam só com a água deles (decisão do Claude, 20/12). A M (descarga) e a N (registro) seguem até a T3.
 */
export const TRANCAS = ['tranca-o', 'tranca-e', 'tranca-m', 'tranca-n'] as const
const acenderLuz = (alvo: string): EfeitoDaAutomacao => ({ tipo: 'luz', ligado: true, alvo, valor: 'acender' })

/** Um nicho de válvula: a sala pequena, a grade e a luz verde que acende quando o esgoto funciona. */
interface Nicho {
  id: string
  nome: string
  caixa: [number, number, number, number]
  grade: [number, number]
}

/** Os 5 nichos, nos cantos sem porta das salas de cada válvula (conferido contra as paredes da fatia e do M/N). */
export const NICHOS: readonly Nicho[] = [
  { id: 'nicho-valvula-b', nome: 'A: Nicho da Válvula de B', caixa: [58, 46, 60, 48], grade: [59, 48] },
  { id: 'nicho-desvio', nome: 'C: Nicho do desvio', caixa: [34, 45, 36, 47], grade: [35, 45] },
  { id: 'nicho-descarga', nome: 'M: Nicho da descarga', caixa: [54, 2, 56, 4], grade: [55, 4] },
  { id: 'nicho-bombas', nome: 'M: Nicho das bombas', caixa: [48, 13, 50, 15], grade: [49, 13] },
  { id: 'nicho-registro', nome: 'N: Nicho do registro', caixa: [108, 1, 110, 3], grade: [109, 3] },
]

/** O acionável de cada válvula, o lugar dele no nicho e a lista nova (a ligação antiga sai, senão rodaria duas vezes). */
export const VALVULAS: ReadonlyArray<{ tipo: 'pino' | 'objeto'; id: string; x: number; y: number; efeitos: EfeitoDaAutomacao[] }> = [
  { tipo: 'pino', id: 'valvula-de-b', x: 59.4, y: 47.2, efeitos: [efeitoNivel('coletor-b', 'baixa')] },
  { tipo: 'pino', id: 'valvula-de-desvio', x: 35.4, y: 46.2, efeitos: [efeitoNivel('sifao', 'baixa'), efeitoNivel('vertedouro', 'alta')] },
  { tipo: 'pino', id: 'descarga-de-emergencia', x: 55, y: 3, efeitos: [efeitoNivel('anel-do-capataz', 'baixa'), efeitoEstado(ESTADO_REPRESA, 'Aberta'), efeitoPorta('tranca-m', 'abrir'), acenderLuz('luz-tranca-m')] },
  { tipo: 'objeto', id: 'bombas-do-mercado', x: 49, y: 14, efeitos: [efeitoEstado(ESTADO_BOMBAS, 'Trabalhando')] },
  { tipo: 'pino', id: 'registro-da-descarga', x: 108.6, y: 2.4, efeitos: [efeitoNivel('tanque-de-descarga', 'baixa'), efeitoEstado(ESTADO_DESCARGA, 'Solta'), efeitoPorta('tranca-n', 'abrir'), acenderLuz('luz-tranca-n')] },
]

/** Os objetos decorativos de cada válvula que vão junto para dentro do nicho. */
const JUNTO_NO_NICHO: Record<string, [number, number]> = { 'manivela-b-6': [58.6, 46.6], 'manivela-de-desvio': [34.6, 46.4], 'volante-do-tanque': [109.4, 1.6] }

function nichosDasValvulas(mapa: MapData): MapData {
  let m = mapa
  for (const n of NICHOS) {
    const [x0, y0, x1, y1] = n.caixa
    m = sala(m, n.id, n.nome, x0, y0, x1, y1, COR_DO_NICHO)
    const grade = `grade-${n.id}`
    m = porta(m, grade, n.grade[0], n.grade[1], 2, 'gate')
    m = mudarPorta(m, grade, { locked: true, open: false, porEstado: GRADE_DO_ESGOTO })
    m = luz(m, `luz-${n.id}`, (x0 + x1) / 2, (y0 + y1) / 2, 2, VERDE, { porEstado: LUZ_DO_ESGOTO })
  }
  for (const v of VALVULAS) {
    const automacao = automacaoDaValvula(v.efeitos)
    if (v.tipo === 'pino') {
      if (!m.pins.some((p) => p.id === v.id)) throw new Error(`sem o pino ${v.id}`)
      m = { ...m, pins: m.pins.map((p) => (p.id === v.id ? { ...semLigacaoAntiga(p), x: px(v.x), y: px(v.y), automacao } : p)) }
    } else {
      if (!m.props.some((p) => p.id === v.id)) throw new Error(`sem o objeto ${v.id}`)
      m = { ...m, props: m.props.map((p) => (p.id === v.id ? { ...p, mudaOMundo: undefined, x: px(v.x), y: px(v.y), automacao } : p)) }
    }
  }
  return { ...m, props: m.props.map((p) => (JUNTO_NO_NICHO[p.id] ? { ...p, x: px(JUNTO_NO_NICHO[p.id][0]), y: px(JUNTO_NO_NICHO[p.id][1]) } : p)) }
}

function semLigacaoAntiga(p: Pin): Pin {
  return { ...p, aguaLigada: undefined, mudaOMundo: undefined }
}

/** As 4 trancas em fila diante do nicho da comporta-mestra (no norte da cisterna, fora do rio de saída), e a lista da comporta. */
function trancasDaComporta(mapa: MapData): MapData {
  // Em pé, entre a parede oeste (a faixa de 1,5 casa até a porta da galeria fica livre) e o lago (x 72): o nicho no
  // norte, 3 passagens de 1,5 casa entre as 4 grades, e a última grade dá para o chão seco acima do rio de saída.
  let m = sala(mapa, 'nicho-comporta', 'D: Nicho da comporta-mestra', 69.5, 45, 72, 47, COR_DO_NICHO)
  const GRADES = [47, 48.5, 50, 51.5]
  for (let i = 0; i + 1 < GRADES.length; i += 1) m = sala(m, `d-passagem-${i + 1}`, `D: Passagem das trancas ${i + 1}`, 69.5, GRADES[i], 72, GRADES[i + 1], COR_DO_NICHO)
  TRANCAS.forEach((id, i) => {
    m = porta(m, id, 70.75, GRADES[i], 2, 'gate')
    m = mudarPorta(m, id, { locked: true, open: false, fechadura: { tipo: 'arrombar', dificuldade: 'dificil' } })
    m = luz(m, `luz-${id}`, 69.8, GRADES[i] + 0.3, 1, VERDE, { apagada: true })
  })
  m = { ...m, props: m.props.map((p) => (p.id === 'manivela-mestra-16' ? { ...p, x: px(70.1), y: px(45.6) } : p)) }
  const automacao = automacaoDaValvula([efeitoNivel('cisterna', 'baixa')])
  return { ...m, pins: m.pins.map((p) => (p.id === 'comporta-mestra-alavanca' ? { ...semLigacaoAntiga(p), x: px(71.2), y: px(46), automacao } : p)) }
}

const engrenagem = (n: number): ReturnType<typeof item> => {
  const base = item(`Engrenagem do eixo ${n}`, `Peça ${n} do eixo-mestre.`, 'Peças', true)
  return { item: { ...base.item, itemId: itemDaEngrenagem(n) } }
}

/** A sala de partida (dentro da casa das máquinas): só abre com o eixo-mestre completo. Dentro, a alavanca de partida. */
function eixoESalaDePartida(mapa: MapData): MapData {
  let m = sala(mapa, 'c-partida', 'C: Sala de partida', 43, 33, 46, 36, COR_DO_NICHO)
  m = porta(m, 'porta-da-partida', 43, 34.5, 2, 'normal')
  m = mudarPorta(m, 'porta-da-partida', { locked: true, open: false })
  const partida = automacaoDaValvula([efeitoEstado(ESTADO_ESGOTO, ESGOTO_FUNCIONANDO), efeitoNivel('anel-do-capataz', 'alta'), { tipo: 'luz', ligado: true, alvo: 'luz-da-partida', valor: 'acender' }], false)
  m = objeto(m, 'alavanca-de-partida', 'alavancaDeChao', 44.5, 34.5, 1, 1, { automacao: partida })
  m = luz(m, 'luz-da-partida', 44.5, 34.5, 3, VERDE, { apagada: true })
  m = comDesafioDePuzzle(m, 'eixo-mestre', puzzleDoEixo(), 41.5, 34.5, 'porta-da-partida')
  // A casa das máquinas é sala ESCURA: sem luz, o selo do eixo só aparece à jogadora encostada nele (a casa em volta
  // da ficha). A luz própria o deixa à vista desde a sala inteira (ponta A1 da T1b, 20/12).
  m = luz(m, 'luz-do-selo-do-eixo', 41.5, 34.5, 2.5, '#fff2c4')
  COR_DA_ENGRENAGEM.forEach((cor, i) => {
    m = luz(m, `luz-do-eixo-${i + 1}`, 38 + i * 0.8, 33.5, 1, cor)
  })
  // A placa fica a 2 casas do selo: perto dele, um toque no selo abria a escolha "Aqui há 2 coisas" (sonda s4, 20/12).
  return pino(m, 'placa-do-eixo', 39.5, 33, 'interrogacao', 'Eixo-mestre', 'Seis encaixes. Seis cores.')
}

/** G1 no Beco do tanque: a porta do beco tranca (lock pick ou a chave). */
function engrenagemDoBeco(mapa: MapData): MapData {
  // A porta da fatia entre o beco e a junção (x = 58, y de 35 a 37).
  const portaDoBeco = mapa.walls.find((w) => w.door && Math.abs((w.x1 + w.x2) / 2 - px(58)) < 1 && Math.abs((w.y1 + w.y2) / 2 - px(36)) < 1)
  if (!portaDoBeco) throw new Error('sem a porta do Beco do tanque')
  let m: MapData = { ...mapa, walls: mapa.walls.map((w) => (w.id === portaDoBeco.id ? { ...w, id: 'porta-do-beco' } : w)) }
  m = mudarPorta(m, 'porta-do-beco', { locked: true, open: false, abreCom: 'Chave do beco', fechadura: { tipo: 'lockpick', dificuldade: 'normal' } })
  m = pino(m, 'engrenagem-1', 56, 37, 'exclamacao', 'Engrenagem do eixo 1', '', engrenagem(1))
  m = luz(m, 'luz-engrenagem-1', 56, 36.5, 2, COR_DA_ENGRENAGEM[0])
  m = pino(m, 'placa-eixo-1', 58.6, 36.6, 'interrogacao', 'Placa', 'EIXO 1')
  return pino(m, 'chave-do-beco', 63, 29, 'exclamacao', 'Chave do beco', '', item('Chave do beco', 'Abre a porta do beco.', 'Chaves', true))
}

/** G2 no Ninho: atrás de uma grade que abre com o puzzle dos canos (anéis giratórios). */
function engrenagemDoNinho(mapa: MapData): MapData {
  let m = sala(mapa, 'b-armario-do-ninho', 'B: Armário do ninho', 104, 57, 106, 59, COR_DO_NICHO, true)
  m = porta(m, 'porta-do-armario', 105, 59, 2, 'gate')
  m = mudarPorta(m, 'porta-do-armario', { locked: true, open: false })
  m = comDesafioDePuzzle(m, 'canos-do-ninho', puzzleDeAneis('Canos do ninho', 7), 105, 60.4, 'porta-do-armario')
  m = pino(m, 'engrenagem-2', 105, 58, 'exclamacao', 'Engrenagem do eixo 2', '', engrenagem(2))
  m = luz(m, 'luz-engrenagem-2', 105, 58, 2, COR_DA_ENGRENAGEM[1])
  return pino(m, 'placa-eixo-2', 100.6, 60.4, 'interrogacao', 'Placa', 'EIXO 2')
}

/** G3 no cofre do Mercado (a senha das duas metades, ou arrombar). */
function engrenagemDoCofre(mapa: MapData): MapData {
  let m = pino(mapa, 'engrenagem-3', 37.5, 4.6, 'exclamacao', 'Engrenagem do eixo 3', '', engrenagem(3))
  m = luz(m, 'luz-engrenagem-3', 37.6, 4.6, 1.5, COR_DA_ENGRENAGEM[2])
  return pino(m, 'placa-eixo-3', 39.4, 6.4, 'interrogacao', 'Placa', 'EIXO 3')
}

/** G4 no Depósito do croque: a grade abre com a combinação (a placa de dígitos na escada) ou forçada. */
export const COMBINACAO_DO_DEPOSITO = [4, 1, 7]
function engrenagemDoDeposito(mapa: MapData): MapData {
  let m = sala(mapa, 'n-armario-do-deposito', 'N: Armário do depósito', 62, 12, 64, 14, COR_DO_NICHO)
  m = porta(m, 'porta-do-armario-n', 63, 14, 2, 'gate')
  m = mudarPorta(m, 'porta-do-armario-n', { locked: true, open: false, fechadura: { tipo: 'arrombar', dificuldade: 'dificil' } })
  m = comDesafioDePuzzle(m, 'rodas-do-deposito', puzzleDeNumeros('Rodas do depósito', COMBINACAO_DO_DEPOSITO), 64.6, 14.6, 'porta-do-armario-n')
  m = pino(m, 'engrenagem-4', 63, 13, 'exclamacao', 'Engrenagem do eixo 4', '', engrenagem(4))
  m = luz(m, 'luz-engrenagem-4', 63, 13, 1.5, COR_DA_ENGRENAGEM[3])
  m = pino(m, 'placa-eixo-4', 65.6, 15.6, 'interrogacao', 'Placa', 'EIXO 4')
  return pino(m, 'placa-dos-digitos', 68, 20, 'interrogacao', 'Placa riscada', COMBINACAO_DO_DEPOSITO.join(' '))
}

/** Os textos ao teto (12 palavras por pino, contando nome, texto e item): sem história, só o que se vê. */
const TEXTOS_CURTOS: Record<string, { nome?: string; texto?: string; doItem?: string }> = {
  'pino-castelo-19': { texto: 'Sobe ao Castelo.' },
  'valvula-de-b': { texto: 'Roda vermelha. Seta: COLETOR B.' },
  'comporta-mestra-alavanca': { texto: 'Volante emperrado de lodo. Solta a cisterna.' },
  'valvula-de-desvio': { texto: 'Volante amarelo. Setas: CISTERNA, VERTEDOURO.' },
  manometros: { texto: 'A no zero. B no alto. Cisterna no vermelho.' },
  diario: { nome: 'Esquema das válvulas', texto: 'B, cisterna, comporta-mestra.' },
  placa: { texto: 'RUA DO MERCADO. Seta para o sul.' },
  giz: { texto: 'Um T apontando a cisterna.' },
  'lanterna-do-tri': { texto: 'Lanterna apagada. Pegadas molhadas para o sul.' },
  'porta-de-ferro': { texto: 'Sem maçaneta deste lado. Arrombar faz barulho.' },
  'roda-da-grande-comporta': { doItem: 'Encaixa no eixo da Grande Comporta.' },
  'mascara-de-fuga': { texto: 'Filtro de couro.', doItem: 'Protege do gás uns minutos.' },
  'painel-da-casa-pino': { texto: 'Luzes: COLETOR B acesa, DESVIO apagada.' },
  'relogio-de-pressao': { texto: 'Oito marcas. Na oitava, o bolsão afoga.' },
  'chave-de-manobra': { texto: 'Chave em T.', doItem: 'Abre as grades do serviço.' },
  'chave-da-mirta': { texto: 'Pendurada num prego.', doItem: 'Abre a grade do cano.' },
  'tabua-do-vertedouro': { texto: 'Ponte.', doItem: 'Vence 2 casas de água.' },
  'bolsa-do-ninho': { texto: 'Moedas e um apito.', doItem: 'Apito agudo.' },
  'cogumelos-de-luz': { texto: 'Brilho verde. Pisar forte apaga.' },
  'registro-da-enfermaria': { doItem: 'Fecha o cano rachado.' },
  'canal-do-capataz': { texto: 'Na Alta, a água cobre as pontes.' },
  'livro-de-contas': { doItem: 'Arromba o cofre. Teste difícil.' },
  'descarga-de-emergencia': { texto: 'Alavanca: baixa o canal. De novo, volta.' },
  'bombas-manuais': { texto: 'Manivela: destranca a enfermaria.' },
  'perigo-da-onda': { texto: 'Empurra 3 casas a oeste por rodada.' },
  'registro-da-descarga': { texto: 'Alavanca: baixa o tanque. De novo, volta.' },
  'perigo-destroco-submerso': { texto: 'Na Alta, prende quem nada. Teste.' },
}

function textosAoTeto(mapa: MapData): MapData {
  return {
    ...mapa,
    pins: mapa.pins.map((p) => {
      const t = TEXTOS_CURTOS[p.id]
      if (!t) return p
      const itemNovo = p.item && t.doItem !== undefined ? { ...p.item, descricao: t.doItem } : p.item
      return { ...p, nome: t.nome ?? p.nome, description: t.texto ?? p.description, ...(itemNovo ? { item: itemNovo } : {}) }
    }),
  }
}

/** O esgoto parado: o canal do anel nasce em Baixa (as pontes à vista e o cofre alcançável na Parte 1). */
function anelParado(mapa: MapData): MapData {
  if (!(mapa.aguas ?? []).some((a) => a.id === 'anel-do-capataz')) throw new Error('sem o anel do capataz')
  return { ...mapa, aguas: (mapa.aguas ?? []).map((a) => (a.id === 'anel-do-capataz' ? { ...a, nivel: undefined } : a)) }
}

export function montarT1b(mapa: MapData): MapData {
  let m = anelParado(mapa)
  m = nichosDasValvulas(m)
  m = trancasDaComporta(m)
  m = eixoESalaDePartida(m)
  m = engrenagemDoBeco(m)
  m = engrenagemDoNinho(m)
  m = engrenagemDoCofre(m)
  m = engrenagemDoDeposito(m)
  // Pista à vista no portão da represa (a descarga foi para o nicho): a seta de giz até a grade.
  m = pino(m, 'giz-do-portao', 52, 8, 'interrogacao', 'Marca de giz', 'Seta para a grade.')
  return textosAoTeto(aplicarEstadoNoMapa(m, ESTADO_ESGOTO, ESGOTO_PARADO))
}
