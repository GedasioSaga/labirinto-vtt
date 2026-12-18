/**
 * Os TEXTOS DA GENTE DE FUNDO (rotina de NPC, R1.1, R1.2 e R1.4): o painel da sala, o "Falo com aquele ali" e a
 * legenda do mapa. Arquivo próprio, fora do `labels.ts`.
 */
import type { FazerDaGente, NivelDaGente } from '../../types/mapa/genteDeFundo'
import type { LugarDaGente } from '../../types/mapa/vida'
import { NOME_DA_HORA } from '../vida/rotulosDaVida'

/** O nome da hora é um só, o da vida (`components/vida/rotulosDaVida.ts`). */
export { NOME_DA_HORA }

export const DICA_SEM_GENTE = 'Gente que anda pela sala, sem ficha. Ninguém nasce à vista dos jogadores: chegam andando.'
export const ROTULO_DO_NIVEL = 'Quanta gente'
export const NOME_DO_NIVEL: Readonly<Record<NivelDaGente, string>> = { pouca: 'Pouca', media: 'Média', cheia: 'Cheia' }
export const ROTULO_DO_FAZER = 'O que fazem'
export const NOME_DO_FAZER: Readonly<Record<FazerDaGente, string>> = { passeia: 'Passeia', assiste: 'Assiste', trabalha: 'Trabalha', fila: 'Faz fila' }
export const DICA_DO_FAZER: Readonly<Record<FazerDaGente, string>> = {
  passeia: 'Andam pela sala toda.',
  assiste: 'Fazem roda em volta do objeto do meio da sala.',
  trabalha: 'Ficam nas bancadas e nos objetos da sala.',
  fila: 'Fazem fila no balcão da sala.',
}
export const LIGADA = 'Gente andando'
export const ASSUSTAR = 'Assustar'
export const DICA_DE_ASSUSTAR = 'Correm para longe do meio da sala e voltam aos poucos.'
export const FALO_COM_AQUELE_ALI = 'Falo com aquele ali'
export const DICA_DO_FALO = 'Clique num figurante no mapa: ele vira ficha no mesmo lugar, com nome e dia.'
export const TIRAR_A_GENTE = 'Tirar a gente'
export const AJUSTES = 'Ajustes'
export const POR_HORA = 'Muda com a hora'
export const ROUPA_DO_LUGAR = 'Roupa do lugar'
export const LUGAR_DO_MAPA = 'Pelo mapa'
export const NOME_DO_LUGAR: Readonly<Record<LugarDaGente, string>> = {
  cidade: 'Cidade',
  porto: 'Porto',
  oficina: 'Oficina',
  templo: 'Templo',
  militar: 'Quartel',
  castelo: 'Castelo',
  campo: 'Campo',
}
export const BALANCO = 'Balanço ao andar'
export const FORCA = 'Força'
export const SUSTO = 'Foge com barulho'
export const VOLTA = 'Volta em'

/** "24 pessoas · Passeia": o resumo da ficha fechada. */
export function resumoDaGente(quantos: number, fazer: FazerDaGente): string {
  return `${quantos} ${quantos === 1 ? 'pessoa' : 'pessoas'} · ${NOME_DO_FAZER[fazer]}`
}

/** "Agora, de Tarde: 14". */
export function agoraNaHora(hora: 'dia' | 'tarde' | 'noite', quantos: number): string {
  return `Agora, de ${NOME_DA_HORA[hora]}: ${quantos}`
}

export const AVISO_DO_FALO = 'Clique no figurante com quem quer falar'
export const CANCELAR = 'Cancelar'
export const NINGUEM_ALI = 'Nenhum figurante ali. Clique mais perto de um.'
export function viraramFicha(nome: string): string {
  return `Figurante virou ficha: ${nome}. Agora tem nome, dia e conversa.`
}
export function correram(quantos: number): string {
  return quantos === 0 ? 'Ninguém para assustar agora.' : `${quantos} correram. Voltam aos poucos.`
}

export const LEGENDA = 'Legenda'
export const LINHAS_DA_LEGENDA = [
  { marca: 'cor', texto: 'Cor da ficha: o jeito dela' },
  { marca: 'proibida', texto: 'Hachura vermelha: área proibida' },
  { marca: 'figurante', texto: 'Figura pequena: figurante (sem ficha)' },
] as const

// Cidade viva, C6: o Senta no cartão da gente. Volta 1 do conselho da V2 (18/12/2026): cada número diz de quê e quando
// vale (`lib/vida/gente/senta.ts`: a chance a cada escolha do que fazer; o teto sobre a gente da área agora).
export const SENTA = 'Senta nas cadeiras'
/** A frase inteira do deslizante, com o número dentro: lida de uma vez, sem a coluna do número ao lado. */
export function chanceDeSentar(chance: number): string {
  return `${chance}% de chance de sentar, a cada vez que a pessoa escolhe o que fazer`
}
export function quantosSentam(quantos: number): string {
  return `Até ${quantos}% das pessoas da sala sentadas ao mesmo tempo`
}
export const SENTADO_PELO_MENOS = 'Pelo menos'
export const SENTADO_NO_MAXIMO = 'No máximo'
/** "Fica sentado de 20 a 90 s": o título do par, com os dois números. */
export function tempoSentado(minS: number, maxS: number): string {
  return minS === maxS ? `Fica sentado ${minS} s` : `Fica sentado de ${minS} a ${maxS} s`
}
/** "8 lugares para sentar nesta sala" ou o aviso de que não há nenhum, com os dois caminhos para pôr assento. */
export function lugaresParaSentar(quantos: number): string {
  if (quantos === 0) return 'Nenhum lugar para sentar nesta sala. Ponha cadeiras ou bancos: painel Objeto › Mesas e assentos, ou Mobiliar na ficha Interior.'
  return `${quantos} ${quantos === 1 ? 'lugar' : 'lugares'} para sentar nesta sala. Sem lugar livre, seguem o que está em “${ROTULO_DO_FAZER}”.`
}
