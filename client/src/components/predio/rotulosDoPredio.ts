/** Os TEXTOS DO PRÉDIO POR FORA (Cidade viva, A2 a A5): a ficha da sala e o cartão da página Cena. */
import { roomHasRoof } from '../../lib/roomOps'
import type { RoomMeta } from '../../types/map'
import type { AlturaDoAndar, JeitoDoPredio, MaterialDoPredio } from '../../types/mapa/predios'

export const TITULO = 'Prédio'
export const CHAVE = 'Prédio por fora'
export const DICA_LIGADO = 'Quem está fora vê a fachada e o telhado. Quem entra vê a sala por dentro, e os outros seguem vendo o prédio.'
export const DICA_DESLIGADO = 'A sala vira um prédio visto da rua: parede, janelas, porta e telhado. Liga o teto junto.'
export const VER_DENTRO = 'Ver dentro'
export const DICA_VER_DENTRO = 'Só para você. Abre sozinho quando a ficha de um jogador entra.'
export const JEITO = 'Jeito'
export const ANDARES = 'Andares'
export const DICA_ANDARES = 'É o que todos veem por fora. Não conta os pisos de dentro.'
export const PAREDE = 'Parede'
export const COR = 'Cor da parede'
export const OUTRA_COR = 'Outra cor…'
export const PEGAR_A_COR = 'Pegar a cor da parede no mapa'
export const ALTURA_DO_ANDAR = 'Altura do andar'
export const ALTURA_DESLIGADA = 'A altura dos prédios está desligada em Esta cena: aqui só o telhado aparece.'
export const PLACA = 'Placa com o nome da sala'
export const PLACA_SEM_NOME = 'Dê um nome à sala para a placa aparecer.'
export const PLACA_ESCONDIDA = 'Os jogadores não veem a placa: “Jogadores veem o nome” está desligado.'
export const PLACA_LIDA = 'Cada jogador lê a placa depois de ver a frente do prédio.'

export const NOME_DO_JEITO: Readonly<Record<JeitoDoPredio, string>> = { casa: 'Casa', sobrado: 'Sobrado', apartamento: 'Prédio', torre: 'Torre', templo: 'Templo' }
export const NOME_DO_MATERIAL: Readonly<Record<MaterialDoPredio, string>> = { reboco: 'Reboco', pedra: 'Pedra', enxaimel: 'Enxaimel', madeira: 'Madeira', tijolo: 'Tijolo', concreto: 'Concreto', vidro: 'Vidro' }
export const NOME_DA_ALTURA: Readonly<Record<AlturaDoAndar, string>> = { baixa: 'Baixa', media: 'Média', alta: 'Alta' }
export const A_DA_CENA = 'A da cena'

/** "Sobrado, 2 andares", ao lado do título da ficha fechada. */
export function resumoDoPredio(room: RoomMeta | undefined): string {
  const predio = room?.predio
  if (predio === undefined || !roomHasRoof(room)) return 'Desligado'
  return `${NOME_DO_JEITO[predio.jeito]}, ${predio.andares} ${predio.andares === 1 ? 'andar' : 'andares'}`
}

/** O cartão "Prédios nesta cena", na página Cena. */
export const DA_CENA = {
  titulo: 'Prédios nesta cena',
  altura: 'Prédios em pé',
  sobreAAltura: 'Cada andar sobe este tanto. A sala com altura própria segue a dela.',
  semAltura: 'Desligado, só o telhado aparece, rente ao chão.',
  sombra: 'Sombra cresce com os andares',
  sobreASombra: 'Vale com o sol ligado em Sombras: a torre faz sombra mais comprida que a casa.',
  semSombra: 'Desligado, todos fazem a sombra de uma casa de um andar.',
  forca: 'Força',
  corte: 'Corte ao entrar',
  sobreOCorte: 'A fachada desce até o chão e o telhado some para quem entrou.',
  semCorte: 'Desligado, o prédio some na hora.',
  tempo: 'Tempo',
  veu: 'Translúcido com ficha atrás',
  sobreOVeu: 'Nenhuma ficha some atrás de um prédio.',
  semVeu: 'Desligado, o prédio tapa a ficha que passa por trás dele.',
  opacidade: 'Opacidade',
} as const
