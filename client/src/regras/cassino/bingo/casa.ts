/**
 * A CASA DO BINGO, só do mestre: quanto das cartelas vira prêmio em cada nível, a chance do prêmio relâmpago, o que a casa
 * devolve, as noites no lucro, como nasce uma cartela e como o robô se comporta. As bolas saem iguais em todo nível. A página
 * não importa isto (`regras/alquimia/livre/segredo.test.ts`).
 */
import { embaralhar, sortearInteiro, type Sorteio } from '../../../lib/jogosDeMesa/sorteio'
import type { NivelDoCassino } from '../niveis'
import { noitesPelaConta } from '../noitesPelaConta'
import { CENTRO, LADO, LETRAS, LINHAS, NUMEROS, POR_LETRA, RELAMPAGO, type CartelaDoBingo, type PremioDoBingo } from './cartela'
import { vooMs } from './ritmo'

/** De cada 100 fichas em cartelas, quantas voltam como a linha e o bingo. */
const PARTE_DO_NIVEL: Readonly<Record<NivelDoCassino, number>> = { impiedoso: 0.54, cassino: 0.68, normal: 0.74, amigavel: 0.82 }
/** Quanto do que volta é da linha. */
const PARTE_DA_LINHA = 0.25

export interface PremiosDaRodada {
  linha: number
  bingo: number
}

/** O assento do mestre entre os jogadores. Ninguém mais tem este id: os deles são sorteados, sem arroba. */
export const MESTRE_NO_BINGO = '@mestre'

/** Quantas cartelas a rodada conta: a sala que o mestre escolheu, ou as de gente, se forem mais. */
export const cartelasNaRodada = (sala: number, deGente: number): number => Math.max(sala, deGente)

/** Os dois prêmios, em fichas, com `cartelas` na sala inteira. */
export function premiosDaRodada(cartelas: number, preco: number, nivel: NivelDoCassino): PremiosDaRodada {
  const total = Math.round(cartelas * preco * PARTE_DO_NIVEL[nivel])
  const linha = Math.round(total * PARTE_DA_LINHA)
  return { linha, bingo: total - linha }
}

const CHEIA = LADO * LADO - 1
/** A chance de estes `quantos` números já terem saído com `bolas` bolas na mesa. */
const jaSairam = (quantos: number, bolas: number): number =>
  Array.from({ length: quantos }, (_, i) => Math.max(0, bolas - i) / (NUMEROS - i)).reduce((chance, uma) => chance * uma, 1)

/** A chance de uma cartela encher com as primeiras `RELAMPAGO.ate` bolas: C(55, 24) / C(75, 24). */
export const CHANCE_DO_RELAMPAGO = jaSairam(CHEIA, RELAMPAGO.ate)

/**
 * A chance de uma cartela já ter fechado com 0, 1, ... 75 bolas. No bingo, é a de os 24 números dela terem saído. Na linha, as 12
 * se cruzam: a conta soma cada linha, tira cada par, soma cada trio, e assim por diante (inclusão e exclusão).
 */
function chancesDeFechar(premio: PremioDoBingo): number[] {
  /** Quantos números cada junção de linhas pede, e quantas junções pedem isso, com o sinal. */
  const pedem = new Map<number, number>(premio === 'bingo' ? [[CHEIA, 1]] : [])
  for (let junta = 1; premio === 'linha' && junta < 1 << LINHAS.length; junta++) {
    const nela = LINHAS.filter((_, i) => ((junta >> i) & 1) === 1)
    const { size } = new Set(nela.flat().filter((lugar) => lugar !== CENTRO))
    pedem.set(size, (pedem.get(size) ?? 0) + (nela.length % 2 === 1 ? 1 : -1))
  }
  return Array.from({ length: NUMEROS + 1 }, (_, bolas) => [...pedem].reduce((soma, [quantos, vezes]) => soma + vezes * jaSairam(quantos, bolas), 0))
}
const jaFeitas = new Map<PremioDoBingo, number[]>()
/** Uma vez só por prêmio, e só quando o painel pede. */
function fecharam(premio: PremioDoBingo): number[] {
  const chances = jaFeitas.get(premio) ?? chancesDeFechar(premio)
  jaFeitas.set(premio, chances)
  return chances
}

/** Empate de mais gente que isto é raro demais para mudar a conta. */
const EMPATE_MAX = 6
/** O que UMA das `cartelas` pode levar de um prêmio, e com que chance: sozinha, o valor inteiro; no empate, a parte dela. */
function fatias(premio: PremioDoBingo, valor: number, cartelas: number): { ganho: number; chance: number }[] {
  const ate = fecharam(premio)
  /** De quantos jeitos as outras podem empatar com ela. */
  let jeitos = 1
  return Array.from({ length: Math.min(cartelas, EMPATE_MAX) }, (_, i) => {
    const juntas = i + 1
    const chance = ate.slice(1).reduce((soma, agora, bola) => soma + jeitos * (agora - ate[bola]) ** juntas * (1 - agora) ** (cartelas - juntas), 0)
    jeitos *= (cartelas - juntas) / juntas
    return { ganho: repartir(valor, 1, juntas), chance }
  })
}

/** De tudo o que se paga em cartelas, quanto a sala devolve (0 a 1), já sem a sobra dos empates. */
export function devolucaoExata(cartelas: number, preco: number, nivel: NivelDoCassino): number {
  const { linha, bingo } = premiosDaRodada(cartelas, preco, nivel)
  const porCartela = [...fatias('linha', linha, cartelas), ...fatias('bingo', bingo, cartelas)].reduce((soma, { ganho, chance }) => soma + ganho * chance, 0)
  return porCartela / preco + CHANCE_DO_RELAMPAGO * RELAMPAGO.paga
}

export interface NoiteNoBingo {
  /** Quantas ela compra por rodada. */
  dela: number
  sala: number
  preco: number
  nivel: NivelDoCassino
  /** Com quantas fichas ela chega. */
  fichas: number
}

/** De cada 100 noites, em quantas ela sai no lucro. Cada cartela da sala tem a mesma chance em cada prêmio. */
export function noitesNoLucro({ dela, sala, preco, nivel, fichas }: NoiteNoBingo): number {
  const cartelas = cartelasNaRodada(sala, dela)
  const { linha, bingo } = premiosDaRodada(cartelas, preco, nivel)
  const comORestoZero = (partes: { ganho: number; chance: number }[]) => [...partes, { ganho: 0, chance: 1 - partes.reduce((soma, { chance }) => soma + chance, 0) }]
  const dasDela = (premio: PremioDoBingo, valor: number) => fatias(premio, valor, cartelas).map(({ ganho, chance }) => ({ ganho, chance: chance * dela }))
  const relampago = dela * CHANCE_DO_RELAMPAGO
  // Quem enche tão cedo quase nunca empata: o relâmpago sai da fatia de quem fechou sozinha.
  const [sozinha, ...juntas] = dasDela('bingo', bingo)
  const noBingo = comORestoZero([{ ganho: sozinha.ganho + RELAMPAGO.paga * preco, chance: relampago }, { ...sozinha, chance: sozinha.chance - relampago }, ...juntas])
  const premios = new Map<number, number>()
  for (const naLinha of comORestoZero(dasDela('linha', linha))) {
    for (const cheia of noBingo) premios.set(naLinha.ganho + cheia.ganho, (premios.get(naLinha.ganho + cheia.ganho) ?? 0) + naLinha.chance * cheia.chance)
  }
  return noitesPelaConta({ custo: dela * preco, premios, fichas })
}

/** Uma cartela nova: 5 números de cada letra, e o centro livre. */
export function sortearCartela(sorteio: Sorteio): CartelaDoBingo {
  const cartela = LETRAS.flatMap((_, coluna) => {
    const daLetra = Array.from({ length: POR_LETRA }, (_, i) => coluna * POR_LETRA + i + 1)
    for (let i = 0; i < LADO; i++) {
      const j = i + sortearInteiro(sorteio, POR_LETRA - i)
      const numero = daLetra[i]
      daLetra[i] = daLetra[j]
      daLetra[j] = numero
    }
    return daLetra.slice(0, LADO)
  })
  cartela[CENTRO] = 0
  return cartela
}

/** O que o grito vale. `fechou` = em que bola a cartela fechou; `gritaram` = alguém já está sendo conferido. */
export type ValeDoGrito = 'certo' | 'toa' | 'tarde'
export function julgarGrito(fechou: number | null, sairam: number, gritaram: boolean): ValeDoGrito {
  if (fechou === null) return 'toa'
  return !gritaram || fechou === sairam ? 'certo' : 'tarde'
}

/** Quanto leva quem fechou `dele` das `todas` cartelas do empate. A sobra fica com a casa. */
export const repartir = (premio: number, dele: number, todas: number): number => Math.floor((premio * dele) / todas)

/** Ninguém reage antes disto. */
const REACAO_MS = 250
/** Da bola saindo do globo até o robô gritar: ele também precisa ver o número, reagir e procurar na cartela. */
export const atrasoDoRobo = (vao: number, acaso: number): number => vooMs(vao) + REACAO_MS + Math.round(acaso * 0.3 * vao)

/** Gente inventada, que enche o salão. Sempre há mais nomes que cadeiras. */
const NOMES_DO_SALAO: readonly string[] = [
  'Dona Firmina', 'Seu Anacleto', 'Tia Cotinha', 'Seu Belmiro', 'Dona Eufrásia', 'Zé do Porto', 'Madame Olívia', 'Seu Quirino',
  'Dona Graciosa', 'Velho Tibúrcio', 'Tia Zulmira', 'Seu Leôncio', 'Dona Perpétua', 'Chico Lanterna', 'Dona Hortênsia', 'Seu Crispim',
  'Tia Benedita', 'Mestre Adauto', 'Dona Clotilde', 'Seu Honório', 'Nina das Rendas', 'Seu Evaristo', 'Dona Filó', 'Tonho Barqueiro',
  'Dona Rosália', 'Seu Gervásio', 'Tia Jandira', 'Seu Plínio', 'Dona Ondina', 'Juca Ferreiro', 'Dona Violante', 'Seu Macário',
  'Tia Generosa', 'Seu Otacílio', 'Dona Marieta', 'Bento Moleiro', 'Dona Serafina', 'Seu Ladislau', 'Tia Noêmia', 'Seu Raimundo',
]

/** Os nomes desta rodada, sem repetir, tirados os que já estão na mesa. */
export const nomesDoSalao = (quantos: number, naMesa: ReadonlySet<string>, sorteio: Sorteio): string[] =>
  embaralhar(NOMES_DO_SALAO.filter((nome) => !naMesa.has(nome)), sorteio).slice(0, quantos)
