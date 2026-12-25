import { PADROES_DA_ZONA, type Epoca, type PadraoDaZona } from '../../../types/mapa/epoca'
import { arestaDaGrade, casasDaArestaNaGrade } from './arestaDaGrade'
import { gerarPlantas, type EntradaDaPlanta, type GradeDaPlanta } from './gerador'
import { programaDaCasa, TIPOS_DE_CASA, type TipoDeCasa } from './programa'
import { porQueNaoServe } from './tipoDaCasa'

/*
 * O QUE CABE (24/12/2026): o tipo que deu nenhuma ou uma planta só nesta casa (o apartamento, em cerca de um quarto delas).
 * Em vez de parar em "nenhuma planta coube", a tela diz o tamanho mais perto em que ele cabe e oferece o que serve nesta
 * mesma casa. As duas respostas saem do próprio gerador, e não de uma tabela: o que a tela oferece, ela tem.
 */

/** Com menos cartões que isto não há o que escolher, e a tela diz o que cabe. */
export const PLANTAS_PARA_ESCOLHER = 2
/** Os tamanhos vizinhos que se tentam, os mais perto antes e os maiores antes dos menores: [largura, altura] a mais. */
const VIZINHOS: readonly (readonly [largura: number, altura: number])[] = [[1, 0], [0, 1], [1, 1], [-1, 0], [0, -1], [2, 0], [0, 2], [2, 1], [1, 2]]

export interface CasaDoTipo {
  readonly grade: GradeDaPlanta
  readonly entrada: EntradaDaPlanta
  readonly tipo: TipoDeCasa
  readonly epoca: Epoca
  readonly padrao: PadraoDaZona
  readonly vez: number
}

export interface TamanhoDaCasa {
  readonly largura: number
  readonly altura: number
}

export interface EscolhaQueServe {
  readonly tipo: TipoDeCasa
  readonly padrao: PadraoDaZona
}

export interface OQueCabe {
  /** O tamanho desta casa, em quadrados. */
  readonly casa: TamanhoDaCasa
  /** O tamanho mais perto em que o tipo dá plantas para escolher; `null` = nenhum dos vizinhos. */
  readonly tamanho: TamanhoDaCasa | null
  /** O tipo e a riqueza que dão plantas para escolher nesta casa; `null` = nada mais nesta época. */
  readonly serve: EscolhaQueServe | null
}

type NaCasa = Pick<CasaDoTipo, 'grade' | 'entrada'>

/** O retângulo da casa na grade e em que casa da parede da rua a porta está. */
function medidas({ grade: { colunas, dentro }, entrada }: NaCasa): TamanhoDaCasa & { readonly daPorta: number } {
  const casas = Array.from(dentro.keys()).filter((i) => dentro[i] === 1)
  const xs = casas.map((i) => i % colunas)
  const ys = casas.map((i) => Math.floor(i / colunas))
  const [x0, y0] = [Math.min(...xs), Math.min(...ys)]
  const deLado = entrada.lado === 'leste' || entrada.lado === 'oeste'
  return { largura: Math.max(...xs) - x0 + 1, altura: Math.max(...ys) - y0 + 1, daPorta: deLado ? Math.floor(entrada.casa / colunas) - y0 : (entrada.casa % colunas) - x0 }
}

/** A mesma casa noutro tamanho: a mesma porta da rua, na mesma parede e na mesma altura dela. */
function casaDoTamanho({ largura, altura }: TamanhoDaCasa, { grade, entrada }: NaCasa, daPorta: number): NaCasa {
  const { lado } = entrada
  const [colunas, linhas] = [largura + 2, altura + 2]
  const dentro = new Uint8Array(colunas * linhas)
  for (let l = 1; l <= altura; l += 1) dentro.fill(1, l * colunas + 1, l * colunas + 1 + largura)
  const deLado = lado === 'leste' || lado === 'oeste'
  // Longe do canto pelo menos uma casa: na casa que encolhe, a porta anda com a parede.
  const onde = Math.max(1, Math.min(daPorta, (deLado ? altura : largura) - 2))
  const c = deLado ? (lado === 'leste' ? largura - 1 : 0) : onde
  const l = deLado ? onde : lado === 'sul' ? altura - 1 : 0
  const casa = (l + 1) * colunas + c + 1
  /** A casa da grade de antes no mesmo lugar em relação à porta. */
  const naNova = (i: number): number => {
    const [dl, dc] = [Math.floor(i / grade.colunas) - Math.floor(entrada.casa / grade.colunas), (i % grade.colunas) - (entrada.casa % grade.colunas)]
    return casa + dl * colunas + dc
  }
  const noVao = (entrada.noVao ?? []).map((chave) => {
    const [a, b] = casasDaArestaNaGrade(grade.colunas, chave)
    return arestaDaGrade(colunas, naNova(a), naNova(b))
  })
  return { grade: { colunas, linhas, dentro }, entrada: { casa, lado, noVao } }
}

/** O que mais se pode escolher nesta casa: outro tipo na mesma riqueza, o mesmo tipo noutra e, por fim, o resto. */
function outrasEscolhas(tipo: TipoDeCasa, padrao: PadraoDaZona): EscolhaQueServe[] {
  const longe = (e: EscolhaQueServe): number => (e.padrao === padrao ? 0 : e.tipo === tipo ? 1 : 2)
  return PADROES_DA_ZONA.flatMap((p) => TIPOS_DE_CASA.map((t) => ({ tipo: t, padrao: p })))
    .filter((e) => e.tipo !== tipo || e.padrao !== padrao)
    .sort((a, b) => longe(a) - longe(b))
}

/** O tamanho e a escolha que servem quando a casa pedida deu menos de `PLANTAS_PARA_ESCOLHER` plantas. */
export function oQueCabe({ tipo, epoca, padrao, vez, ...naCasa }: CasaDoTipo): OQueCabe {
  const { largura, altura, daPorta } = medidas(naCasa)
  const daParaEscolher = ({ grade, entrada }: NaCasa, qual: EscolhaQueServe, casas: number): boolean => {
    if (porQueNaoServe(qual.tipo, epoca, qual.padrao, casas) !== null) return false
    const programa = programaDaCasa(qual.tipo, epoca, qual.padrao, casas)
    return programa !== null && gerarPlantas(grade, { entrada, programa, vez }).plantas.length >= PLANTAS_PARA_ESCOLHER
  }
  const tamanho = VIZINHOS.map(([l, a]) => ({ largura: largura + l, altura: altura + a })).find((t) => daParaEscolher(casaDoTamanho(t, naCasa, daPorta), { tipo, padrao }, t.largura * t.altura))
  const serve = outrasEscolhas(tipo, padrao).find((e) => daParaEscolher(naCasa, e, largura * altura))
  return { casa: { largura, altura }, tamanho: tamanho ?? null, serve: serve ?? null }
}
