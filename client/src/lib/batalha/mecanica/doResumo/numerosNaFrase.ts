import type { Personagem } from '../../../personagem'
import type { SistemaDeRpg } from '../../../sistemaDeRpg'
import type { CondicaoPropria } from '../../../../types/map'
import type { AlvoDaMecanica, MecanicaV1, Numero, NumeroSimples } from '../modelo'
import { normalizar } from '../../formula'
import { valoresDaFicha } from '../../valoresDaFicha'
import { nomeDoAtributoDaPeca } from '../pecas'

/** A ficha da prévia e os números na frase: a fórmula com os nomes do sistema, o número simples e o da carga (parte de `resumo.ts`, que reexporta tudo). */

/** A ficha para a prévia do número ("= 80 com a ficha de hoje"); ausente = só a fórmula. */
export interface FichaDaPrevia {
  personagem: Personagem
  sistema: SistemaDeRpg
  /**
   * Fase ED2: só os nomes do sistema (atributos), sem a prévia do número. É o texto que vai a um
   * campo do cartão (`textoGerado.ts`): a conta de hoje mudaria com a ficha e o campo diria outra
   * coisa que o golpe. Ausente = com a prévia.
   */
  soNomes?: true
  /**
   * Condições personalizáveis (D3): o catálogo do mestre (as criadas), para a frase dizer a condição que a mesa resolve
   * pelo nome. Ausente = só as de fábrica e as das fichas, o mesmo que a Arena e o site resolvem (eles não veem o catálogo).
   */
  condicoes?: readonly CondicaoPropria[]
}

export const RECURSO: Readonly<Record<'sp' | 'hp', string>> = { sp: 'SP', hp: 'HP' }

export const ACAO: Readonly<Record<Exclude<MecanicaV1['acao'], 'perguntar'>, string>> = {
  simples: 'a Ação Simples',
  bonus: 'a Ação Bônus',
  completa: 'a Ação Completa',
  livre: 'uma Ação Livre',
  movimento: 'a Ação de Movimento',
}

/** "1,5": o número com a vírgula da ficha. */
export function numeroComVirgula(valor: number): string {
  return String(valor).replace('.', ',')
}

/** Uma palavra da fórmula (letras com acento, depois letras, dígitos e "_"). */
const PALAVRA_DA_FORMULA = /\p{L}[\p{L}\d_]*/gu

/**
 * A fórmula como se lê numa frase: o atributo pelo nome que o sistema usa (com acento, "Espirito" →
 * "Espírito") e "×" no lugar de "*" ("Espirito*3" → "Espírito × 3"). Só a leitura muda: a conta
 * guardada e os campos que o app escreve (`textoGerado.ts`, lidos de volta pelo `lerDano`) ficam
 * como estão.
 */
export function formulaNaFrase(formula: string, ficha?: FichaDaPrevia): string {
  const nomes = new Map<string, string>()
  for (const atributo of ficha?.sistema.atributos ?? []) {
    const nome = atributo.nome.trim()
    if (nome === '') continue
    nomes.set(normalizar(nome), nome)
    nomes.set(normalizar(atributo.id), nome)
  }
  const comNomes = formula.trim().replace(PALAVRA_DA_FORMULA, (palavra) => nomes.get(normalizar(palavra)) ?? palavra)
  return comOsValoresDaFicha(comNomes, ficha).replace(/\s*\*\s*/g, ' × ')
}

/**
 * Kit magnético (PLANO.md D8): na prévia (com a ficha e sem `soNomes`), o valor da ficha ganha o número ao lado
 * ("Proficiência em Fruta (1)"); no campo do cartão fica só o nome (o número muda com a ficha).
 */
function comOsValoresDaFicha(texto: string, ficha?: FichaDaPrevia): string {
  if (ficha === undefined || ficha.soNomes === true) return texto
  const valores = valoresDaFicha(ficha.personagem)
  if (valores.length === 0) return texto
  const palavras = [...texto.matchAll(/\p{L}+/gu)].map((achada) => ({ chave: normalizar(achada[0]), fim: achada.index + achada[0].length }))
  const numeros: { fim: number; n: number }[] = []
  for (let i = 0; i < palavras.length; i += 1) {
    const valor = valores.find((candidato) => candidato.palavras.every((palavra, k) => palavras[i + k]?.chave === palavra))
    const ultima = valor === undefined ? undefined : palavras[i + valor.palavras.length - 1]
    if (valor === undefined || ultima === undefined) continue
    numeros.push({ fim: ultima.fim, n: valor.n })
    i += valor.palavras.length - 1
  }
  let saida = ''
  let desde = 0
  for (const { fim, n } of numeros) {
    saida += `${texto.slice(desde, fim)} (${n})`
    desde = fim
  }
  return saida + texto.slice(desde)
}

/** Kit magnético (lacuna 4): " Só vale em quem tem Polarizado ou é Metálico." (o selo, a etiqueta ou os dois: basta um). */
export function fraseDoQueOAlvoPrecisa(alvo: Pick<AlvoDaMecanica, 'exigeSelo' | 'exigeEtiqueta'>): string {
  const { exigeSelo: selo, exigeEtiqueta: etiqueta } = alvo
  if (selo === undefined && etiqueta === undefined) return ''
  if (etiqueta === undefined) return ` Só vale em quem tem ${selo}.`
  if (selo === undefined) return ` Só vale em quem é ${etiqueta}.`
  return ` Só vale em quem tem ${selo} ou é ${etiqueta}.`
}

export function numeroSimples(numero: NumeroSimples, ficha?: FichaDaPrevia): string {
  return 'fixo' in numero ? String(numero.fixo) : formulaNaFrase(numero.formula, ficha)
}

/** "100" ou "100 (com Concentração: 150 / 200 / 350)". */
export function numeroDaPeca(numero: Numero, ficha?: FichaDaPrevia): string {
  if (!('porCarga' in numero)) return numeroSimples(numero, ficha)
  const [zero, um, dois, tres] = numero.porCarga
  return `${numeroSimples(zero, ficha)} (com Concentração: ${numeroSimples(um, ficha)} / ${numeroSimples(dois, ficha)} / ${numeroSimples(tres, ficha)})`
}

/** "deslocamento", "deslocamento e desarme", "deslocamento, desarme e derrubar". */
export function listaComE(itens: readonly string[]): string {
  return itens.length <= 1 ? (itens[0] ?? '') : `${itens.slice(0, -1).join(', ')} e ${itens[itens.length - 1] ?? ''}`
}

/** O nome do atributo na frase: o do sistema da ficha, senão o da peça. */
export function nomeDoAtributoNaFrase(id: string, ficha?: FichaDaPrevia): string {
  return ficha?.sistema.atributos.find((atributo) => atributo.id === id)?.nome ?? nomeDoAtributoDaPeca(id)
}

export function comSinal(valor: number): string {
  return valor > 0 ? `+${valor}` : String(valor)
}

export function turnosNaFrase(turnos: number): string {
  return `${turnos} ${turnos === 1 ? 'turno' : 'turnos'}`
}

export function primeiraMaiuscula(texto: string): string {
  return `${texto.charAt(0).toLocaleUpperCase('pt-BR')}${texto.slice(1)}`
}
