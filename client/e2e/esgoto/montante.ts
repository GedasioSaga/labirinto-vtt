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
  const novas = [
    { id: 'nascente-da-enxurrada', nome: 'Nascente da enxurrada (cai do poço oeste)', tipo: 'rio', cor: '#3f5539', largura: 1.5, barra: true, beira: 'pedra', pontos: [{ x: bocaDaEnxurrada.x, y: px(11) }, bocaDaEnxurrada] },
    { id: 'nascente-do-coletor', nome: 'Nascente do coletor B (cai do poço leste)', tipo: 'rio', cor: '#3f5539', largura: 3, barra: true, beira: 'pedra', pontos: [{ x: bocaDoColetor.x, y: px(11) }, bocaDoColetor] },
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
  return { ...mapa, aguas: [...(mapa.aguas ?? []), ...novas] }
}


function conteudoDaMontante(mapa: MapData): MapData {
  let m = mapa
  m = setRoomConveyor(m, 'n-galeria', { direction: 'oeste', stepCells: 3 }, () => 'esteira-da-descarga')
  // A banqueta: uma passarela de pedra rente ao canal, do poço leste até a ponte baixa do coletor. Na Alta a água a cobre.
  m = objeto(m, 'banqueta-do-coletor', 'ponte', 87, 23.5, 3.5, 17)
  m = pino(m, 'perigo-da-onda', 106.5, 4.5, 'interrogacao', 'Perigo: a onda da descarga', 'Soltar o registro do tanque manda uma onda pela galeria, para o oeste. Quem não estiver num nicho é arrastado.')
  m = pino(m, 'marcas-da-cheia', 80, 5, 'interrogacao', 'Marcas da cheia', 'Lodo seco até a altura do peito nas duas paredes. Três nichos na parede norte: quem conhece a galeria corre para eles.')
  m = pino(m, 'caixa-dos-mercadores', 69, 2, 'exclamacao', 'Caixa dos mercadores', 'Uma caixa de madeira com o selo da Represa, presa no nicho.', item('Caixa dos mercadores', 'As mercadorias que a Zuleica perdeu na cheia. Devolver é o favor dos mercadores.', 'Tesouro', true))
  m = pino(m, 'nicho-do-meio', 83, 2, 'interrogacao', 'Nicho do meio', 'Um nicho fundo, com argolas de ferro para se segurar.')
  m = pino(m, 'grade-de-respiro', 97, 2, 'interrogacao', 'Grade de respiro', 'Sopra ar frio de cima: a rua do Castelo fica perto.')
  m = pino(m, 'registro-da-descarga', 109.5, 2.5, 'alavanca', 'Registro da descarga', 'Um volante grande na borda do tanque. Solta a água toda na galeria, de uma vez.', {
    aguaLigada: 'tanque-de-descarga',
    mudaOMundo: { estadoId: ESTADO_DESCARGA, valor: 'Solta', perguntar: false, deNovo: 'volta' },
  })
  m = objeto(m, 'volante-do-tanque', 'manivelaDeValvula', 109.5, 4.5)
  for (const [id, x] of [['chuva-oeste', 75], ['chuva-leste', 89]] as const) m = objeto(m, id, 'cascataEmDegraus', x, 8.5, 2, 2)
  m = pino(m, 'poco-oeste', 72.5, 13, 'interrogacao', 'Poço da chuva oeste', 'A chuva da rua cai aqui de vinte metros. Daqui sai a enxurrada que corta o hub.')
  m = pino(m, 'poco-leste', 91.5, 13, 'interrogacao', 'Poço da chuva leste', 'A outra boca de chuva. Daqui sai o coletor B; uma banqueta desce pela margem leste.')
  m = pino(m, 'leitura-das-reguas', 99, 12.5, 'exclamacao', 'Réguas de nível', 'Réguas pintadas na parede, com marcas de giz por dia.', item('Leitura das réguas', `A água da cisterna subiu toda noite em que as bombas pararam. Na régua mais alta, a giz: "…${METADES_DO_COFRE[1]}".`, 'Pista', true))
  m = objeto(m, 'regua-1', 'painelDeValvulas', 96, 10.6)
  m = objeto(m, 'regua-2', 'painelDeValvulas', 102, 10.6)
  m = pino(m, 'croque', 64, 14, 'exclamacao', 'Croque', 'Uma vara longa com gancho de ferro, encostada num canto seco.', item('Croque', 'Puxa coisas na água e força um mecanismo travado.', 'Ferramenta', true))
  m = objeto(m, 'prateleira-do-deposito', 'prateleiraDeCanos', 63, 15)
  m = pino(m, 'mecanismo-do-portao', 109, 10, 'interrogacao', 'Mecanismo do portão', 'Engrenagens de ferro. Falta uma, a do meio: o eixo gira em falso.')
  m = objeto(m, 'sucata-do-mecanismo', 'sucataEngrenagens', 111.5, 12.5)
  m = pino(m, 'pino-portao-castelo', 115, 10, 'viagem', 'Portão do Castelo (saída)', 'Uma escada estreita sobe para o pátio de serviço do Castelo.', { destino: null })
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
