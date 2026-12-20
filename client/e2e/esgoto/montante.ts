/**
 * SETOR N, MONTANTE (T1 do 08-plano-da-expansao.md). Cantaria molhada, os 2 poços redondos com a chuva
 * caindo (onde nascem a enxurrada e o coletor B), luz fria. O jeito novo de jogar é a perseguição: soltar
 * a descarga manda a onda pela galeria (a esteira, um "Avançar esteiras" do mestre por rodada).
 */
import { setRoomConveyor } from '../../src/lib/conveyors'
import type { Agua, MapData } from '../../src/types/map'
import { item, luz, mudarPorta, objeto, pino, porta, px, sala, salaRedonda, vao } from './geometria'
import { prefixoDosIds } from './ids'
import { METADES_DO_COFRE } from './mercado'
import { bueiroNaParede } from './retoques'

const COR_N = '#4c5660'
const LUZ_FRIA = '#9ec8ff'
export const ESTADO_DESCARGA = 'estado-descarga'

export const SALAS_DA_MONTANTE: ReadonlyArray<readonly [string, string, number, number, number, number]> = [
  ['n-galeria', 'N: Galeria da descarga', 58, 3, 108, 6],
  ['n-nicho-1', 'N: Nicho 1 da galeria', 68, 1, 70, 3],
  ['n-nicho-2', 'N: Nicho 2 da galeria', 82, 1, 84, 3],
  ['n-nicho-3', 'N: Nicho 3 da galeria', 96, 1, 98, 3],
  ['n-tanque', 'N: Tanque de descarga', 108, 1, 116, 6],
  ['n-portao-castelo', 'N: Portão do Castelo', 104, 6, 113, 14],
  ['n-saida-castelo', 'N: Saída do Castelo', 113, 8, 117, 12],
  ['n-reguas', 'N: Sala das réguas', 94, 10, 104, 15],
  ['n-deposito', 'N: Depósito do croque', 62, 12, 66, 16],
  ['n-rampa', 'N: Rampa da galeria', 58, 6, 60, 22],
  ['n-escada-oeste', 'N: Escada do poço oeste', 66, 11, 70, 22],
  ['n-banqueta', 'N: Banqueta do coletor (coberta na cheia)', 85, 16, 89, 28],
  ['n-servico-bueiro', 'N: Poço de serviço do bueiro', 62, 24, 64, 28],
]
/** Os 2 poços redondos (id, nome, centro, largura em casas). */
export const POCOS_DA_MONTANTE: ReadonlyArray<readonly [string, string, number, number, number]> = [
  ['n-poco-oeste', 'N: Poço da chuva oeste (nasce a enxurrada)', 75, 11, 10],
  ['n-poco-leste', 'N: Poço da chuva leste (nasce o coletor B)', 89, 11, 10],
]

function salasDaMontante(mapa: MapData): MapData {
  let m = mapa
  for (const [id, nome, x0, y0, x1, y1] of SALAS_DA_MONTANTE) m = sala(m, id, nome, x0, y0, x1, y1, COR_N)
  for (const [id, nome, cx, cy, largura] of POCOS_DA_MONTANTE) m = salaRedonda(m, id, nome, cx, cy, largura, COR_N)
  return m
}

/** O lado da porta de mão única: abre só do norte (o lado de cima da parede). */
function ladoNorte(mapa: MapData, idDaPorta: string): 'left' | 'right' {
  const parede = mapa.walls.find((w) => w.id === idDaPorta)
  if (!parede) throw new Error(`porta ${idDaPorta} não existe`)
  return parede.x2 > parede.x1 ? 'left' : 'right'
}

function portasDaMontante(mapa: MapData): MapData {
  let m = mapa
  m = porta(m, 'porta-n-1', 58, 4.5) // galeria | portão da represa (M)
  m = vao(m, 59, 6) // galeria | rampa
  m = vao(m, 59, 22) // rampa | galeria norte de C (vão 1)
  m = vao(m, 75, 6) // galeria | poço oeste
  m = vao(m, 70, 12) // poço oeste | escada do poço oeste
  m = vao(m, 68, 22) // escada do poço oeste | galeria norte de C (vão 2)
  m = porta(m, 'porta-n-2', 66, 14) // escada do poço oeste | depósito do croque (beco)
  m = vao(m, 89, 6) // galeria | poço leste
  m = vao(m, 94, 11.5) // poço leste | sala das réguas
  m = vao(m, 88, 16) // poço leste | banqueta
  m = vao(m, 87, 28) // banqueta | coletor B (a banqueta corre sobre o canal: só passa com B em Baixa)
  for (const x of [69, 83, 97]) m = vao(m, x, 3) // os 3 nichos
  m = porta(m, 'porta-n-3', 106, 6) // galeria | portão do Castelo
  m = porta(m, 'porta-n-4', 104, 12) // sala das réguas | portão do Castelo
  m = porta(m, 'porta-n-5', 108, 4.5) // comporta do tanque | galeria (segue a descarga)
  m = mudarPorta(m, 'porta-n-5', { porEstado: { estadoId: ESTADO_DESCARGA, efeitos: [{ valor: 'Presa', efeito: 'trancada' }, { valor: 'Solta', efeito: 'aberta' }] }, locked: true })
  m = porta(m, 'porta-n-6', 111, 6) // tanque | portão do Castelo
  m = porta(m, 'porta-n-7', 113, 10) // portão do Castelo | saída (o mecanismo sem a engrenagem)
  m = mudarPorta(m, 'porta-n-7', { locked: true, fechadura: { tipo: 'mecanismo', dificuldade: 'normal', peca: 'Engrenagem' } })
  m = vao(m, 63, 24) // galeria norte de C | poço de serviço
  m = porta(m, 'porta-n-8', 63, 28) // poço de serviço | bueiro de A (abre só do lado do poço de serviço)
  m = mudarPorta(m, 'porta-n-8', { opensFrom: ladoNorte(m, 'porta-n-8') })
  return m
}

function aguasDaMontante(mapa: MapData): MapData {
  const enxurrada = (mapa.aguas ?? []).find((a) => a.id === 'enxurrada')
  const coletor = (mapa.aguas ?? []).find((a) => a.id === 'coletor-b')
  if (!enxurrada || !coletor) throw new Error('a fatia deslocada perdeu a enxurrada ou o coletor B')
  const bocaDaEnxurrada = enxurrada.pontos[0]
  const bocaDoColetor = coletor.pontos[0]
  // A chuva entra pela boca no teto de cada poço (o bueiro de cima, desenhado no ponto onde a água nasce) e desce
  // para o sul: a enxurrada passa a parede do poço oeste pela grade do bueiro; o coletor sai pelo vão da banqueta.
  const novas = [
    { id: 'nascente-da-enxurrada', nome: 'Nascente da enxurrada (chuva do poço oeste)', tipo: 'rio', cor: '#3f5539', largura: 1.5, barra: true, beira: 'pedra', pontos: [{ x: bocaDaEnxurrada.x, y: px(10.3) }, bocaDaEnxurrada] },
    { id: 'nascente-do-coletor', nome: 'Nascente do coletor B (chuva do poço leste)', tipo: 'rio', cor: '#3f5539', largura: 3, barra: true, beira: 'pedra', pontos: [{ x: bocaDoColetor.x, y: px(10.3) }, bocaDoColetor] },
    {
      id: 'tanque-de-descarga',
      nome: 'Tanque de descarga',
      tipo: 'lago',
      reto: true,
      parada: true,
      cor: '#3f5539',
      barra: true,
      nivel: 'alta',
      pontos: [[111, 2], [115, 2], [115, 5], [111, 5]].map(([x, y]) => ({ x: px(x), y: px(y) })),
    },
  ] as Agua[]
  let m: MapData = { ...mapa, aguas: [...(mapa.aguas ?? []), ...novas] }
  m = objeto(m, 'chuva-oeste', 'bueiro', bocaDaEnxurrada.x / px(1), 10, 1.5, 1.5)
  m = objeto(m, 'chuva-leste', 'bueiro', bocaDoColetor.x / px(1), 10, 2, 2)
  return bueiroNaParede(m, 'bueiro-do-poco-oeste', bocaDaEnxurrada.x / px(1), 16, 1.5, true)
}


function conteudoDaMontante(mapa: MapData): MapData {
  let m = mapa
  m = setRoomConveyor(m, 'n-galeria', { direction: 'oeste', stepCells: 3 }, () => 'esteira-da-descarga')
  // A banqueta: a calçada de pedra rente ao canal (a água corre do lado oeste dela), do poço leste até a ponte
  // baixa do coletor. Na Alta a água a cobre. Passa pelos 2 vãos (poço | banqueta, banqueta | coletor B).
  m = objeto(m, 'banqueta-do-coletor', 'calcadaSobreAgua', 87.5, 23.5, 2, 17)
  m = pino(m, 'perigo-da-onda', 106.5, 4.5, 'interrogacao', 'Perigo: onda da descarga', 'Descarga solta: a galeria empurra 3 casas para o oeste por rodada. Nichos ao norte.')
  m = pino(m, 'perigo-rampa', 59, 14, 'interrogacao', 'Perigo: rampa escorregadia', 'Molhada: teste ou escorrega até a galeria norte (1d4).')
  m = pino(m, 'perigo-banqueta', 87, 21, 'interrogacao', 'Perigo: banqueta coberta', 'Na Alta a água cobre a passarela: não passa.')
  m = pino(m, 'poco-de-servico', 63, 26, 'interrogacao', 'Poço de serviço', '')
  m = pino(m, 'escada-do-poco-oeste', 68, 17, 'interrogacao', 'Escada do poço oeste', '')
  m = pino(m, 'marcas-da-cheia', 80, 5, 'interrogacao', 'Galeria da descarga', '')
  m = pino(m, 'caixa-dos-mercadores', 69, 2, 'exclamacao', 'Caixa', '', item('Caixa', '', 'Achado', true))
  m = pino(m, 'nicho-do-meio', 83, 2, 'interrogacao', 'Nicho', '')
  m = pino(m, 'grade-de-respiro', 97, 2, 'interrogacao', 'Grade de respiro', '')
  m = pino(m, 'registro-da-descarga', 109.5, 2.5, 'alavanca', 'Registro da descarga', 'Alavanca: baixa o tanque e abre a comporta para a galeria. Puxar de novo volta.', {
    aguaLigada: 'tanque-de-descarga',
    mudaOMundo: { estadoId: ESTADO_DESCARGA, valor: 'Solta', perguntar: false, deNovo: 'volta' },
  })
  m = objeto(m, 'volante-do-tanque', 'manivelaDeValvula', 109.5, 4.5)
  m = pino(m, 'poco-oeste', 72.5, 13, 'interrogacao', 'Poço da chuva oeste', '')
  m = pino(m, 'poco-leste', 91.5, 13, 'interrogacao', 'Poço da chuva leste', '')
  m = pino(m, 'leitura-das-reguas', 99, 12.5, 'exclamacao', 'Senha do cofre: metade 2', `${METADES_DO_COFRE[1]}`, item('Senha do cofre, metade 2', `${METADES_DO_COFRE[1]}`, 'Pista', true))
  m = objeto(m, 'regua-1', 'painelDeValvulas', 96, 10.6)
  m = objeto(m, 'regua-2', 'painelDeValvulas', 102, 10.6)
  m = pino(m, 'croque', 64, 14, 'exclamacao', 'Croque', '', item('Croque', 'Força um mecanismo travado (2 sucessos).', 'Ferramenta', true))
  m = objeto(m, 'prateleira-do-deposito', 'prateleiraDeCanos', 63, 15)
  m = pino(m, 'mecanismo-do-portao', 109, 10, 'interrogacao', 'Portão: falta 1 engrenagem', '')
  m = objeto(m, 'sucata-do-mecanismo', 'sucataEngrenagens', 111.5, 12.5)
  m = pino(m, 'pino-portao-castelo', 115, 10, 'viagem', 'Portão do Castelo (saída)', '', { destino: null })
  for (const [id, x, y] of [['luz-n-poco-oeste', 75, 11], ['luz-n-poco-leste', 89, 11], ['luz-n-reguas', 99, 12], ['luz-n-portao', 109, 10]] as const) m = luz(m, id, x, y, 4, LUZ_FRIA)
  m = luz(m, 'luz-da-onda', 84, 4.5, 4, '#5fa8ff', { porEstado: { estadoId: ESTADO_DESCARGA, efeitos: [{ valor: 'Presa', efeito: 'apagada' }, { valor: 'Solta', efeito: 'acesa' }] } })
  return m
}

export function montarMontante(mapa: MapData): MapData {
  prefixoDosIds('n')
  let m = salasDaMontante(mapa)
  m = portasDaMontante(m)
  m = aguasDaMontante(m)
  return conteudoDaMontante(m)
}
