/** Os TEXTOS DA FICHA TELHADO da sala (30/12/2026). */
import { jaEAForma, NOME_DO_MODELO, type ModeloDoTeto, type ModeloQueEForma } from '../../lib/telhado/paletas'
import type { MotivoDaTroca } from '../../regras/telhado/catalogo'
import type { NomeDoPronto } from '../../regras/telhado/prontos'
import type { RoomMeta } from '../../types/map'
import type { CoisaDoTerraco, FormaDoTelhado } from '../../types/mapa/telhados'

export const TITULO = 'Telhado'
export const PRONTOS = 'Telhados prontos'
export const SORTEAR = 'Sortear'
export const DE_FABRICA = 'Voltar ao de fábrica'
export const FORMA = 'Forma do telhado'
/** O material que já é a própria forma: a ficha diz por que nenhuma forma está marcada. */
export const JA_E_A_FORMA: Readonly<Record<ModeloQueEForma, string>> = {
  cupula: 'A cúpula já é a forma. Escolha uma das formas acima para sair dela.',
  lona: 'A lona de circo já é a forma. Escolha uma das formas acima para sair dela.',
}
export const INCLINACAO = 'Inclinação'
export const BEIRAL = 'Beiral'
export const CUMEEIRA = 'Cumeeira'
export const NO_COMPRIDO = 'No comprido'
export const ATRAVESSADA = 'Atravessada'
export const DESCIDA = 'A água desce para'
export const NOME_DA_DESCIDA = ['A frente da sala', 'A esquerda da sala', 'O fundo da sala', 'A direita da sala'] as const

export const CHAMINE = 'Chaminé'
export const QUANTAS_CHAMINES = 'Quantas chaminés'
export const FUMACA = 'Fumaça'
export const LUCARNAS = 'Águas-furtadas'
export const QUANTAS_LUCARNAS = 'Quantas águas-furtadas'
export const LUCARNAS_ACESAS = 'Janelas acesas à noite'
export const DICA_LUCARNAS = 'Acendem pela hora, com gente em casa ou não.'
export const CLARABOIAS = 'Claraboia'
export const QUANTAS_CLARABOIAS = 'Quantas claraboias'
export const CATA_VENTO = 'Cata-vento'
export const CUMEEIRA_ENFEITADA = 'Cumeeira enfeitada'
export const CALHA = 'Calha'
export const NEVE = 'Neve no telhado'
export const SEM_NEVE = 'Nenhuma'
export const TORRINHA = 'Torrinha no canto'
export const QUAL_CANTO = 'Canto da torrinha'
export const NOME_DO_CANTO = ['De cima, à esquerda', 'De cima, à direita', 'De baixo, à direita', 'De baixo, à esquerda'] as const

/** "Só couberam 3 de 6 nesta sala." */
export const soCouberam = (quantos: number, pedidos: number): string =>
  quantos === 0 ? 'Não coube nenhuma nesta sala. Aumente a sala ou tire outro enfeite.' : `Só ${quantos === 1 ? 'coube 1' : `couberam ${quantos}`} de ${pedidos} nesta sala.`

export const NAO_COUBE_NO_TERRACO = 'Não coube nesta sala.'

export const NOME_DA_FORMA: Readonly<Record<FormaDoTelhado, string>> = {
  quatroAguas: 'Quatro águas',
  duasAguas: 'Duas águas',
  umaAgua: 'Uma água',
  mansarda: 'Mansarda',
  celeiro: 'Celeiro',
  duploM: 'Duplo em M',
  borboleta: 'Borboleta',
  dentesDeSerra: 'Dentes de serra',
  terraco: 'Terraço',
  berco: 'Abóbada',
  piramide: 'Pirâmide',
  cone: 'Cone de torre',
  pagode: 'Pagode',
  cruzado: 'Cruzado',
  octogonal: 'Octogonal',
  jardim: 'Teto-jardim',
}

const POR_QUE: Readonly<Record<MotivoDaTroca, string>> = {
  salaRedonda: 'Esta sala é redonda',
  soEmSalaRedonda: 'O cone só cabe em sala redonda',
  salaRecortada: 'Esta sala tem canto para dentro',
  poucosLados: 'O octogonal pede uma sala retangular ou de oito lados',
  salaCurta: 'Esta sala tem menos de 3 casas de comprimento',
  salaEstreita: 'Esta sala tem menos de 3 casas de largura',
}

/** "O cone só cabe em sala redonda: entrou Pirâmide. A escolha fica guardada." */
export const entrouOutra = (motivo: MotivoDaTroca, forma: FormaDoTelhado): string => `${POR_QUE[motivo]}: entrou ${NOME_DA_FORMA[forma]}. A escolha fica guardada.`
/** O selo do cartão que não cabe nesta sala. */
export const viraOutra = (forma: FormaDoTelhado): string => `vira ${NOME_DA_FORMA[forma].toLowerCase()}`

export const NOME_DO_PRONTO: Readonly<Record<NomeDoPronto, string>> = { casaDeVila: 'Casa de vila', celeiro: 'Celeiro', templo: 'Templo', fabrica: 'Fábrica', torre: 'Torre', casarao: 'Casarão' }
export const NOME_DA_COISA: Readonly<Record<CoisaDoTerraco, string>> = { escada: 'Escadinha', tanque: 'Tanque de água', varal: 'Varal', horta: 'Horta' }
/** No piso do terraço e do jardim o mesmo material tem outro nome. */
export const NOME_NO_PISO: Readonly<Partial<Record<ModeloDoTeto, string>>> = { telhas: 'Ladrilho', madeira: 'Deck', ardosia: 'Lajota' }

/** "Duas águas", ao lado do título da ficha fechada. */
export const resumoDoTelhado = (room: RoomMeta | undefined): string => (jaEAForma(room?.modeloDoTeto) ? NOME_DO_MODELO[room.modeloDoTeto] : NOME_DA_FORMA[room?.telhado?.forma ?? 'quatroAguas'])
