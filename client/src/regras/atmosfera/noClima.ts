/**
 * A ATMOSFERA NO CLIMA DE SEMPRE (31/12/2026): ela SOMA por cima do que o mestre ligou, pelo maior dos dois, e nunca escreve nos campos dele. O
 * vento é um só, o da cena; o da receita vale quando o mestre não mexeu nele. Pura.
 */
import { ventoDoMapa } from '../../lib/ambiente'
import type { MapData } from '../../types/map'
import type { VentoDaCena } from '../../types/mapa/ambiente'
import type { NumerosDaAtmosfera } from '../../types/mapa/atmosfera'

/** O vento que sopra na cena agora: o do mestre, senão o da atmosfera, senão o de fábrica. */
export const ventoNaCena = (map: Pick<MapData, 'ambiente' | 'atmosferaNaTela'>): VentoDaCena => map.ambiente?.vento ?? map.atmosferaNaTela?.ventoDaReceita ?? ventoDoMapa(map)

/** Como `ventoNaCena`, mas `null` quando ninguém escolheu vento: a fumaça das peças segue o jeito delas. */
export const ventoEscolhido = (map: Pick<MapData, 'ambiente' | 'atmosferaNaTela'>): VentoDaCena | null => map.ambiente?.vento ?? map.atmosferaNaTela?.ventoDaReceita ?? null

const LUMA = [0.299, 0.587, 0.114] as const
/** Quanto uma cor `#rrggbb` clareia, de 0 a 1. */
const claridade = (cor: string): number => LUMA.reduce((soma, peso, i) => soma + (peso * Number.parseInt(cor.slice(1 + i * 2, 3 + i * 2), 16)) / 255, 0)

const grampear01 = (v: number): number => Math.min(1, Math.max(0, v))

const degrau = (de: number, ate: number, v: number): number => {
  const k = grampear01((v - de) / (ate - de))
  return k * k * (3 - 2 * k)
}

/** Quanto a atmosfera escurece a cena, de 0 a 1: a luz ocre forte escurece menos que a azul fraca. */
export const escuroDaAtmosfera = (n: Pick<NumerosDaAtmosfera, 'luz' | 'corDaLuz' | 'nuvens'>): number => grampear01(n.luz * (1 - claridade(n.corDaLuz)) + n.nuvens * 0.12)

/** As janelas e as tochas acendem com o escuro da atmosfera, também de dia: de 0 a 1. */
export const luzesComAtmosfera = (n: Pick<NumerosDaAtmosfera, 'luz' | 'corDaLuz' | 'nuvens'>): number => degrau(0.12, 0.34, escuroDaAtmosfera(n))
