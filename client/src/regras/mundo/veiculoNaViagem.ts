/**
 * O VEÍCULO DA CAMPANHA NA VIAGEM: de que jeito a ficha anda pelo mundo, quantos km faz por dia e o que dela aparece no mapa. A velocidade sai
 * da peça, e o mestre a troca em cada mundo. Viajar não tira a ficha da cena dela. Pura.
 */
import type { TipoMobilia, Token } from '../../types/map'
import type { ModoDeViagem, MundoDaCena, PassageiroNoMapa, TransporteDoGrupo, VeiculoNoMapa } from '../../types/mapa/mundo'
import { pecaQueAnda } from '../veiculo/corpo'
import { MODOS } from './caminhos'

/** O desenho vai dentro do mapa e em cada passo da viagem: em letras, no máximo isto. */
export const ARTE_MAXIMA = 40_000
/** `peca`: o objeto de que a ficha nasceu. Ausente = ficha redonda que o mestre fez veículo. */
export interface VeiculoNaViagem { ficha: string; nome: string; peca?: TipoMobilia }

/** O que anda diferente do modo dele, em km por dia. */
const KM_DA_PECA: Partial<Record<TipoMobilia, number>> = {
  bote: 60, balaoDeCesto: 150, dirigivelDeCarga: 300, dirigivelDeGuerra: 360,
  bicicleta: 80, treno: 60, trenoAVapor: 120, tanqueDeGuerra: 150, meiaLagarta: 200, cidadeQueAnda: 30,
  carroAntigo: 250, caminhaoAntigo: 220, carroModerno: 500, moto: 450, onibus: 450, furgao: 450, caminhao: 450, foodTruck: 400, viaturaDePolicia: 500, ambulancia: 500,
}
/** Pelo ar, pela água ou por terra, onde ele segue o caminho da carroça: nenhum deles sobe a serra. */
export function modoDoVeiculo({ corpo, veiculo }: Pick<Token, 'corpo' | 'veiculo'>): ModoDeViagem {
  const peca = pecaQueAnda(corpo?.objeto.mobilia)
  if (peca?.voa) return 'dirigivel'
  return peca?.nada || veiculo?.soNaAgua ? 'navio' : 'carroca'
}
export const kmPorDia = (cena: Pick<MundoDaCena, 'ritmo'>, modo: ModoDeViagem): number => cena.ritmo?.[modo] ?? MODOS[modo].dia
export const kmDoVeiculo = (cena: Pick<MundoDaCena, 'ritmo' | 'ritmoDosVeiculos'>, modo: ModoDeViagem, { ficha, peca }: VeiculoNaViagem): number => cena.ritmoDosVeiculos?.[ficha] ?? (peca && KM_DA_PECA[peca]) ?? kmPorDia(cena, modo)

export const EH_IMAGEM = /^data:image\/(webp|png|jpeg);base64,[A-Za-z0-9+/=]+$/
const grau = (v: unknown): v is number => typeof v === 'number' && v >= 0 && v <= 360
/** O desenho que vem de fora: o do arquivo e o que chega à jogadora. */
export function lerVeiculoNoMapa({ arte, frente, rumo, disco, voa }: Readonly<Record<string, unknown>>): VeiculoNoMapa | null {
  return typeof arte === 'string' && arte.length <= ARTE_MAXIMA && EH_IMAGEM.test(arte) && grau(frente) && grau(rumo) ? { arte, frente, rumo, ...(disco === true && { disco: true }), ...(voa === true && { voa: true }) } : null
}
/** O que o mapa desenha no lugar da bandeira: sem a ficha, o jeito de viajar nem a velocidade. `null` = a bandeira. */
export function veiculoNoMapa({ transporte: t, semVeiculo }: Pick<MundoDaCena, 'transporte' | 'semVeiculo'>): VeiculoNoMapa | null {
  return !t || semVeiculo ? null : { arte: t.arte, frente: t.frente, rumo: t.rumo, ...(t.disco && { disco: true }), ...(t.voa && { voa: true }) }
}
/** Os jogadores veem o veículo? Vale a ficha de agora; apagada da campanha, vale o que ela era na última viagem. */
export const escondidoDosJogadores = (t: Pick<TransporteDoGrupo, 'escondido'>, ficha: Pick<Token, 'hidden' | 'secret'> | undefined): boolean => (ficha ? ficha.hidden === true || ficha.secret === true : t.escondido === true)
/** A cor de fábrica do disco da ficha (`lib/tokenColor.ts`), em texto. */
const COR_DO_DISCO = '#5a8fd6'
export const comoPassageiro = ({ name, color }: Pick<Token, 'name' | 'color'>): PassageiroNoMapa => ({ inicial: ([...name.trim()][0] ?? '?').toUpperCase(), cor: color && /^#[0-9a-f]{6}$/i.test(color) ? color : COR_DO_DISCO })
/** Quem viaja nele: quem está a bordo da ficha e as fichas de jogador que o mestre já trouxe para o mapa do mundo. */
export const quemViajaNele = <T extends Pick<Token, 'id' | 'veiculo'>>(aBordo: readonly T[], noMundo: readonly T[], deJogador: ReadonlySet<string>): T[] => [...aBordo, ...noMundo.filter((t) => deJogador.has(t.id) && t.veiculo === undefined && !aBordo.some((q) => q.id === t.id))]
/** Para onde se olha andando de um ponto ao outro, em graus: 0 é para cima e cresce no sentido horário, como no giro da ficha. */
export const rumoDe = (dx: number, dy: number): number => Math.round(((Math.atan2(dx, -dy) * 180) / Math.PI + 360) % 360)
export function comTransporte({ transporte: _antes, ...cena }: MundoDaCena, transporte: TransporteDoGrupo | undefined): MundoDaCena {
  return transporte ? { ...cena, transporte } : cena
}
