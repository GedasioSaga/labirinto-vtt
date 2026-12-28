/**
 * A VIAGEM, regra pura (27/12/2026): dentro do veículo que anda, o fundo da cena corre, a tela balança e o motor soa. Aqui
 * estão as escolhas do mestre com a fábrica resolvida, a leitura do arquivo e a medida de quem está andando pelos passos.
 * Quem chama: `lib/vehicle.ts` (o dado), `lib/veiculo/medidorDasViagens.ts` (a medida), `stores/viagemStore.ts` e `net/viagemNoHost.ts`
 * (o que a cena de dentro sente) e `components/veiculo/ViagemDoVeiculo.tsx` (o painel).
 */
import type { FrenteNoMapaDeDentro, ModoDaViagem, ViagemDoVeiculo } from '../../types/mapa/fichas'

/** Para que lado do mapa de dentro o veículo anda. O mapa se desenha deitado, com a frente à direita. */
export type FrenteDaViagem = 'direita' | FrenteNoMapaDeDentro
/** 'automatico' = segue os passos do veículo no mapa de fora. */
export type ModoEscolhido = 'automatico' | ModoDaViagem
/** 0 parado, 1 andando devagar, 2 andando rápido. */
export type RitmoDoVeiculo = 0 | 1 | 2

/** As escolhas do mestre, com a fábrica no lugar do que ele não mexeu. As barras vão de 0 a 100, e 0 é desligado. */
export interface EscolhasDaViagem {
  modo: ModoEscolhido
  frente: FrenteDaViagem
  fundo: number
  balanco: number
  som: number
}

export const VIAGEM_DE_FABRICA: Readonly<EscolhasDaViagem> = { modo: 'automatico', frente: 'direita', fundo: 60, balanco: 30, som: 50 }

/** O que a cena de dentro sente com o veículo andando. Não diz qual veículo é, onde está nem para onde vai. */
export interface ViagemDaCena {
  ritmo: 1 | 2
  frente: FrenteDaViagem
  fundo: number
  balanco: number
  som: number
}

export const viagemDe = (viagem: ViagemDoVeiculo | undefined): EscolhasDaViagem => ({ ...VIAGEM_DE_FABRICA, ...viagem })

const ehBarra = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 100

/** Só o que foge da fábrica fica gravado; igual à fábrica em tudo = nada. */
function soOQueFoge({ modo, frente, fundo, balanco, som }: EscolhasDaViagem): ViagemDoVeiculo | undefined {
  const viagem: ViagemDoVeiculo = {
    ...(modo === 'automatico' ? {} : { modo }),
    ...(frente === 'direita' ? {} : { frente }),
    ...(fundo === VIAGEM_DE_FABRICA.fundo ? {} : { fundo }),
    ...(balanco === VIAGEM_DE_FABRICA.balanco ? {} : { balanco }),
    ...(som === VIAGEM_DE_FABRICA.som ? {} : { som }),
  }
  return Object.keys(viagem).length === 0 ? undefined : viagem
}

export const comMudancaNaViagem = (antes: ViagemDoVeiculo | undefined, mudanca: Partial<EscolhasDaViagem>): ViagemDoVeiculo | undefined =>
  soOQueFoge({ ...viagemDe(antes), ...mudanca })

/** `TokenVehicle.viagem` como vem do disco: o campo torto volta à fábrica, sozinho. */
export function lerViagem(value: unknown): ViagemDoVeiculo | undefined {
  if (typeof value !== 'object' || value === null) return undefined
  const { modo, frente, fundo, balanco, som } = value as Record<string, unknown>
  return soOQueFoge({
    modo: modo === 'parado' || modo === 'devagar' || modo === 'rapido' ? modo : VIAGEM_DE_FABRICA.modo,
    frente: frente === 'esquerda' || frente === 'cima' || frente === 'baixo' ? frente : VIAGEM_DE_FABRICA.frente,
    fundo: ehBarra(fundo) ? fundo : VIAGEM_DE_FABRICA.fundo,
    balanco: ehBarra(balanco) ? balanco : VIAGEM_DE_FABRICA.balanco,
    som: ehBarra(som) ? som : VIAGEM_DE_FABRICA.som,
  })
}

/** Os passos dos últimos segundos é que dizem se ele anda; sem passo nenhum neste tempo, parou. */
export const JANELA_DOS_PASSOS_MS = 6000
/** Menos que isto é acerto de posição, não viagem. */
const CASAS_PARA_ANDAR = 0.5
const CASAS_PARA_CORRER = 12
/** Uma troca de ritmo por vez: passo e pausa alternados não fazem o fundo arrancar e frear sem parar. */
export const DESCANSO_ENTRE_TROCAS_MS = 2000

/** O que se sabe do andar de um veículo: os passos recentes, o ritmo que vale e quando ele trocou. */
export interface MedidaDoVeiculo {
  readonly passos: readonly { readonly em: number; readonly casas: number }[]
  readonly ritmo: RitmoDoVeiculo
  readonly trocouEm: number
}

export const VEICULO_PARADO: MedidaDoVeiculo = { passos: [], ritmo: 0, trocouEm: Number.NEGATIVE_INFINITY }

export const comPasso = (medida: MedidaDoVeiculo, casas: number, agora: number): MedidaDoVeiculo => ({ ...medida, passos: [...medida.passos, { em: agora, casas }] })

function ritmoDosPassos(passos: MedidaDoVeiculo['passos'], antes: RitmoDoVeiculo): RitmoDoVeiculo {
  if (passos.length === 0) return 0
  const casas = passos.reduce((soma, p) => soma + p.casas, 0)
  if (casas >= CASAS_PARA_CORRER) return 2
  // Quem já andava só para sem passo nenhum: o arrasto bem lento não vira para e anda.
  return casas >= CASAS_PARA_ANDAR || antes > 0 ? 1 : 0
}

/** A medida de agora e quando conferir de novo mesmo sem passo novo; `null` = nada mais vai mudar sozinho. */
export function medir(medida: MedidaDoVeiculo, agora: number): { medida: MedidaDoVeiculo; conferirEm: number | null } {
  const passos = medida.passos.filter((p) => agora - p.em < JANELA_DOS_PASSOS_MS)
  const pedido = ritmoDosPassos(passos, medida.ritmo)
  const descansou = agora - medida.trocouEm >= DESCANSO_ENTRE_TROCAS_MS
  const troca = pedido !== medida.ritmo && descansou
  const nova: MedidaDoVeiculo = { passos, ritmo: troca ? pedido : medida.ritmo, trocouEm: troca ? agora : medida.trocouEm }
  const esperas = [
    ...(passos.length > 0 ? [passos[0].em + JANELA_DOS_PASSOS_MS] : []),
    ...(pedido !== nova.ritmo ? [medida.trocouEm + DESCANSO_ENTRE_TROCAS_MS] : []),
  ]
  return { medida: nova, conferirEm: esperas.length === 0 ? null : Math.min(...esperas) }
}

const RITMO_DO_MODO: Readonly<Record<ModoDaViagem, RitmoDoVeiculo>> = { parado: 0, devagar: 1, rapido: 2 }

/** O ritmo que vale: o que o mestre mandou ou, no automático, o medido. */
export const ritmoQueVale = (modo: ModoEscolhido, medido: RitmoDoVeiculo): RitmoDoVeiculo => (modo === 'automatico' ? medido : RITMO_DO_MODO[modo])

/** O que a cena de dentro sente; `null` = parado, ou tudo desligado. */
export function viagemDaCena(viagem: ViagemDoVeiculo | undefined, medido: RitmoDoVeiculo): ViagemDaCena | null {
  const { modo, frente, fundo, balanco, som } = viagemDe(viagem)
  const ritmo = ritmoQueVale(modo, medido)
  if (ritmo === 0 || (fundo === 0 && balanco === 0 && som === 0)) return null
  return { ritmo, frente, fundo, balanco, som }
}

/** Para onde o veículo anda no mapa de dentro (+x à direita, +y para baixo). O fundo passa ao contrário, da frente para trás. */
export const RUMO_DA_FRENTE: Readonly<Record<FrenteDaViagem, readonly [number, number]>> = {
  direita: [1, 0],
  esquerda: [-1, 0],
  cima: [0, -1],
  baixo: [0, 1],
}

/** O ladrilho do fundo é deitado (o trilho e a rua vão de lado): com a frente em pé, ele vira um quarto de volta. */
export const GIRO_DA_FRENTE: Readonly<Record<FrenteDaViagem, number>> = { direita: 0, esquerda: 0, cima: -Math.PI / 2, baixo: Math.PI / 2 }
