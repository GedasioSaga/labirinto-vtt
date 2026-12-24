import type { Lado } from '../../regras/interior/gradeDaSala'
import type { PlantaGerada } from '../../regras/interior/planta/gerador'
import type { UsoDoComodo } from '../../regras/interior/planta/programa'
import { listaDosComodos, listaEmFrase } from './rotulosDaPlanta'

/*
 * A FRASE DO CARTÃO (24/12/2026, o conselho dos cômodos): ela era uma por estratégia do gerador, e em 8 de 20 casas mentia
 * ("a sala e a cozinha na frente" com a cozinha no fundo). Agora sai da planta que saiu: quem encosta na parede da rua,
 * onde estão os quartos, por onde anda o corredor e de que lado fica o quintal.
 */

/** Quantos cômodos da frente a frase diz pelo nome; o resto vira "mais 2". */
const NOMES_NA_FRENTE = 3
/** Os da frente por ordem de importância: a sala antes da despensa. */
const PRIMEIROS: readonly UsoDoComodo[] = ['loja', 'salaDeEstar', 'jantar', 'cozinha', 'quarto', 'banheiro']

/** Com menos cômodos que isto ninguém espera um corredor, e a frase não fala dele. */
const COMODOS_DE_UMA_CASA = 3

/** A porta da rua na grade: a casa colada a ela e o lado em que ela está. */
interface PortaDaRua {
  readonly casa: number
  readonly lado: Lado
}

/** A caixa das casas contada a partir da rua: `de`/`ate` para dentro da casa (0 = a fileira da porta), `esq`/`dir` ao longo dela. */
interface Caixa {
  readonly de: number
  readonly ate: number
  readonly esq: number
  readonly dir: number
}

function caixaDaRua(casas: readonly number[], colunas: number, { casa, lado }: PortaDaRua): Caixa {
  const deitada = lado === 'norte' || lado === 'sul'
  const sinal = lado === 'norte' || lado === 'oeste' ? 1 : -1
  const paraDentro = (i: number): number => (deitada ? Math.floor(i / colunas) : i % colunas)
  const fundos = casas.map((i) => sinal * (paraDentro(i) - paraDentro(casa)))
  const lados = casas.map((i) => (deitada ? i % colunas : Math.floor(i / colunas)))
  return { de: Math.min(...fundos), ate: Math.max(...fundos), esq: Math.min(...lados), dir: Math.max(...lados) }
}

/** "Sala e cozinha na frente, quartos atrás, corredor até o fundo, quintal ao lado"; a casa de salão diz "sem corredor". */
export function fraseDaPlanta({ comodos }: Pick<PlantaGerada, 'comodos'>, colunas: number, porta: PortaDaRua): string {
  const caixaDe = (casas: readonly number[]): Caixa => caixaDaRua(casas, colunas, porta)
  const de = (...usos: UsoDoComodo[]): number[] => comodos.filter((c) => usos.includes(c.comodo.uso)).flatMap((c) => c.casas)
  const casa = caixaDe(comodos.filter((c) => c.comodo.uso !== 'quintal').flatMap((c) => c.casas))
  const ordem = (uso: UsoDoComodo): number => (PRIMEIROS.includes(uso) ? PRIMEIROS.indexOf(uso) : PRIMEIROS.length)
  const daRua = comodos.filter((c) => !['quintal', 'corredor'].includes(c.comodo.uso) && caixaDe(c.casas).de <= 0).map((c) => c.comodo.uso).sort((a, b) => ordem(a) - ordem(b))
  const partes: string[] = []

  const nomes = listaDosComodos(daRua, true).split(', ').filter((nome) => nome !== '')
  const ditos = nomes.length > NOMES_NA_FRENTE + 1 ? [...nomes.slice(0, NOMES_NA_FRENTE), `mais ${nomes.length - NOMES_NA_FRENTE}`] : nomes
  if (ditos.length > 0) partes.push(`${listaEmFrase(ditos)} na frente`)

  const quartos = comodos.filter((c) => c.comodo.uso === 'quarto').length
  if (quartos > 0 && !daRua.includes('quarto')) partes.push(quartos === 1 ? 'quarto atrás' : 'quartos atrás')

  const corredor = de('corredor')
  if (corredor.length > 0) {
    const c = caixaDe(corredor)
    partes.push(c.ate === casa.ate ? 'corredor até o fundo' : c.esq === casa.esq && c.dir === casa.dir ? 'corredor de lado a lado' : 'corredor no meio')
  } else if (comodos.filter((c) => c.comodo.uso !== 'quintal').length >= COMODOS_DE_UMA_CASA) partes.push('sem corredor')

  const quintal = de('quintal')
  if (quintal.length > 0) {
    const q = caixaDe(quintal)
    partes.push(q.de > 0 ? 'quintal no fundo' : q.ate > casa.ate ? 'quintal em volta' : 'quintal ao lado')
  }
  const frase = partes.join(', ')
  return frase.charAt(0).toUpperCase() + frase.slice(1)
}
