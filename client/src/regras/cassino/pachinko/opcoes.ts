/**
 * O QUE O MESTRE AJUSTA NO PACHINKO, e o que vale quando ele não ajustou. O padrão não se grava: mapa sem o campo é a máquina de
 * fábrica. Número novo só entra na mesa vazia (`net/pachinkoNoHost.ts`): a bola que já caiu com um peso acaba de cair com ele.
 */
import { limitarNaFaixa, type Faixa } from '../../faixa'
import { RAIO_DA_BOLA } from './mesa'

/** `efeito` = só o que se vê e se ouve: vale na hora, sem esperar a mesa. */
interface Ajuste extends Faixa {
  readonly nome: string
  /** O que o número quer dizer, para quem mexe nele. */
  readonly explica: string
  readonly efeito?: true
}

export const AJUSTES_DO_PACHINKO = {
  ritmo: { minimo: 40, maximo: 100, padrao: 60, nome: 'Tempo entre as bolas', explica: 'Quanto menos, mais bolas caem ao mesmo tempo.' },
  peso: { minimo: 60, maximo: 140, padrao: 100, nome: 'Peso da bola', explica: 'Mais pesada cai mais depressa.' },
  quique: { minimo: 40, maximo: 150, padrao: 100, nome: 'Quique', explica: 'Quanto a bola pula nos pregos.' },
  folga: { minimo: 88, maximo: 140, padrao: 101, nome: 'Vão da boca do meio', explica: `Mais aberto, mais bolas entram. A bola tem ${RAIO_DA_BOLA * 2} mm.` },
  meio: { minimo: 0, maximo: 10, padrao: 3, nome: 'A boca do meio paga', explica: 'Além de girar os três números.' },
  lados: { minimo: 0, maximo: 20, padrao: 7, nome: 'As bocas dos lados pagam', explica: '' },
  portao: { minimo: 1, maximo: 60, padrao: 16, nome: 'Na festa, o portão paga', explica: 'Por bola que entra.' },
  aberturas: { minimo: 1, maximo: 12, padrao: 6, nome: 'Vezes que o portão abre', explica: 'Com o 777. As outras trincas abrem um terço disto.' },
  rastro: { minimo: 0, maximo: 100, padrao: 100, nome: 'Rastro da bola', explica: '', efeito: true },
  faisca: { minimo: 0, maximo: 100, padrao: 100, nome: 'Brilho e faísca nas batidas', explica: '', efeito: true },
  tique: { minimo: 0, maximo: 100, padrao: 100, nome: 'Tique dos pregos', explica: '', efeito: true },
  suspense: { minimo: 0, maximo: 100, padrao: 100, nome: 'Suspense do terceiro número', explica: '', efeito: true },
} as const satisfies Record<string, Ajuste>

export type AjusteDoPachinko = keyof typeof AJUSTES_DO_PACHINKO
export const AJUSTES = Object.keys(AJUSTES_DO_PACHINKO).filter((nome): nome is AjusteDoPachinko => Object.hasOwn(AJUSTES_DO_PACHINKO, nome))
export const ehEfeito = (qual: AjusteDoPachinko): boolean => 'efeito' in AJUSTES_DO_PACHINKO[qual]

/** No arquivo do mapa (`MinigameCassino.pachinko`). Tudo ausente = a máquina de fábrica. */
export type OpcoesDoPachinko = Partial<Record<AjusteDoPachinko, number>>
export type EscolhasDoPachinko = Record<AjusteDoPachinko, number>

const cada = (valor: (qual: AjusteDoPachinko) => number): EscolhasDoPachinko => ({
  ritmo: valor('ritmo'), peso: valor('peso'), quique: valor('quique'), folga: valor('folga'), meio: valor('meio'), lados: valor('lados'), portao: valor('portao'), aberturas: valor('aberturas'),
  rastro: valor('rastro'), faisca: valor('faisca'), tique: valor('tique'), suspense: valor('suspense'),
})

/** Os números que o jogo lê, sempre inteiros e dentro da faixa: um torto vale o de fábrica, e nunca vira NaN. */
export const escolhasDoPachinko = (opcoes: OpcoesDoPachinko = {}): EscolhasDoPachinko => cada((qual) => limitarNaFaixa(opcoes[qual] ?? AJUSTES_DO_PACHINKO[qual].padrao, AJUSTES_DO_PACHINKO[qual]))

/** O caminho de volta: só o que foge do padrão. `undefined` = nada foge, e o campo sai do mapa. */
export function opcoesDasEscolhas(escolhas: EscolhasDoPachinko): OpcoesDoPachinko | undefined {
  const mexidas = AJUSTES.filter((qual) => escolhas[qual] !== AJUSTES_DO_PACHINKO[qual].padrao)
  return mexidas.length === 0 ? undefined : Object.fromEntries(mexidas.map((qual) => [qual, escolhas[qual]]))
}

/** Do arquivo do mapa ou da rede: o que vier torto volta ao de fábrica. */
export function lerOpcoesDoPachinko(valor: unknown): OpcoesDoPachinko | undefined {
  if (typeof valor !== 'object' || valor === null) return undefined
  return opcoesDasEscolhas(cada((qual) => {
    const lido: unknown = Reflect.get(valor, qual)
    return limitarNaFaixa(typeof lido === 'number' ? lido : AJUSTES_DO_PACHINKO[qual].padrao, AJUSTES_DO_PACHINKO[qual])
  }))
}

/** Os que mudam o jogo e o dinheiro, e que por isso entram na conta da casa. */
export const mexeuNoJogo = (opcoes: OpcoesDoPachinko | undefined): boolean => opcoes !== undefined && AJUSTES.some((qual) => !ehEfeito(qual) && opcoes[qual] !== undefined)
