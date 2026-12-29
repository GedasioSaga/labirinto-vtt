import type { Ajuste } from '../../ajusteDaFicha'
import { numeroDaFicha, type Personagem } from '../../personagem'
import type { SistemaDeRpg } from '../../sistemaDeRpg'
import { recursoDeVida } from '../../vidaDaFicha'
import { comGastoNoAcumulador, comOEventoNosAcumuladores, textoDoGastoNoAcumulador } from '../acumuladorNaBatalha'
import type { CombateDoPersonagem } from '../combate'
import { comAContaZerada } from '../derrubados'
import { recursoDoCusto, recursoDoEscudo } from '../leituraDaFicha'
import type { Gasto } from './avaliar'
import type { AcumuladorDaFicha, RecursoDoAliado, Referencia } from './modelo'

/**
 * REQUISITOS, fase C (§6): os GASTOS dos requisitos que valem, na mesma linha do golpe, depois do
 * custo normal (SP, HP, acumulador, concentração, reação, item, munição, SP do aliado). Puro: devolve o
 * combate novo e o que a store tira das fichas; a store grava tudo com o antes e o depois na linha, e
 * o Desfazer dela devolve tudo.
 *
 * Puro: sem store, sem rede, sem Pixi.
 */

/** O que os gastos fazem, para a store gravar na linha. */
export interface GastosNaLinha {
  /** O SP e o HP que saem da ficha de quem usa (somados). */
  sp: number
  hp: number
  /** O combate de quem usa depois dos gastos de acumulador, concentração e reação (o mesmo objeto se nada mudou). */
  combate: CombateDoPersonagem
  /** Os itens que saem da mochila de quem usa. */
  itens: readonly { item: Referencia; n: number }[]
  municao: number
  /** O que o aliado paga (fase E: o pedido aceito). O aliado só paga; nada passa para quem pediu. */
  doAliado: readonly { aliadoTokenId: string; de: RecursoDoAliado; n: number }[]
  /** "gastou Polaridade 2 e 50 SP"; nada gasto = `null`. */
  texto: string | null
  /** B36: a mesma frase para quem não lê a ficha de NPC, sem os acumuladores ("gastou 50 SP"); só eles = `null`. */
  textoPublico: string | null
}

/** A carga depois do gasto, no tipo da concentração (0 a 3). */
function cargaQueFica(tem: CombateDoPersonagem['carga'], gasta: number): CombateDoPersonagem['carga'] {
  const fica = tem - gasta
  return fica <= 0 ? 0 : fica === 1 ? 1 : fica === 2 ? 2 : 3
}

function juntarComE(partes: readonly string[]): string {
  if (partes.length <= 1) return partes[0] ?? ''
  return `${partes.slice(0, -1).join(', ')} e ${partes[partes.length - 1] ?? ''}`
}

function fraseDosGastos(gastos: readonly string[]): string | null {
  return gastos.length === 0 ? null : `gastou ${juntarComE(gastos)}`
}

/**
 * Aplica os gastos ao combate de quem usa e diz o que sai das fichas. `definicoes` = os acumuladores
 * da ficha; `rodada` marca o uso do acumulador gasto (a queda por rodada sem uso). A reação gasta (A7)
 * conta como "gastou a reação" para os acumuladores que sobem com ela.
 */
export function aplicarGastos(combate: CombateDoPersonagem, gastos: readonly Gasto[], definicoes: readonly AcumuladorDaFicha[], rodada: number): GastosNaLinha {
  let novo = combate
  let sp = 0
  let hp = 0
  let municao = 0
  const itens: { item: Referencia; n: number }[] = []
  const doAliado: { aliadoTokenId: string; de: RecursoDoAliado; n: number }[] = []
  const textos: string[] = []
  const publicos: string[] = []
  const dizer = (texto: string): void => {
    textos.push(texto)
    publicos.push(texto)
  }
  for (const gasto of gastos) {
    switch (gasto.recurso) {
      case 'sp':
        sp += gasto.n
        break
      case 'hp':
        hp += gasto.n
        break
      case 'acumulador': {
        const depois = comGastoNoAcumulador(novo, definicoes, gasto.acumulador, gasto.n, rodada)
        // Kit magnético (E2): o acumulador "pelo que gastou" diz o dano do gasto ("gastou Carga Magnética 2 (+20)").
        if (depois !== novo) textos.push(textoDoGastoNoAcumulador(definicoes, gasto.acumulador, gasto.n))
        novo = depois
        break
      }
      case 'concentracao': {
        const tem = novo.carga
        const fica = cargaQueFica(tem, gasto.n)
        if (fica !== tem) {
          novo = { ...novo, carga: fica }
          dizer(`${tem - fica} ${tem - fica === 1 ? 'carga' : 'cargas'}`)
        }
        break
      }
      case 'reacao':
        if (novo.semReacao !== true) {
          novo = comOEventoNosAcumuladores({ ...novo, semReacao: true }, definicoes, { quando: 'gastaReacao' }, rodada)
          dizer('a reação')
        }
        break
      case 'derrubados':
        novo = comAContaZerada(novo)
        dizer('a conta de derrubados')
        break
      case 'item':
        itens.push({ item: gasto.item, n: gasto.n })
        dizer(`${gasto.n} ${gasto.item.nome}`)
        break
      case 'municao':
        municao += gasto.n
        dizer(`${gasto.n} ${gasto.n === 1 ? 'bala' : 'balas'}`)
        break
      case 'doAliado':
        doAliado.push({ aliadoTokenId: gasto.aliadoTokenId, de: gasto.de, n: gasto.n })
        break
    }
  }
  if (sp > 0) dizer(`${sp} SP`)
  if (hp > 0) dizer(`${hp} HP`)
  return { sp, hp, combate: novo, itens, municao, doAliado, texto: fraseDosGastos(textos), textoPublico: fraseDosGastos(publicos) }
}

/** Os ajustes da ficha de quem usa: o SP e o HP dos gastos, tirados do que ela tem AGORA (depois do custo normal), nunca abaixo de 0. */
export function ajustesDosGastos(personagem: Personagem, sistema: SistemaDeRpg, gastos: Pick<GastosNaLinha, 'sp' | 'hp'>): Ajuste[] {
  const ajustes: Ajuste[] = []
  const sp = gastos.sp > 0 ? recursoDoCusto(sistema, 'sp') : null
  if (sp !== null) ajustes.push({ parte: 'recurso', chave: sp.id, valor: Math.max(0, numeroDaFicha(personagem.recursos, sp.id) - gastos.sp) })
  const vida = gastos.hp > 0 ? recursoDeVida(sistema) : null
  if (vida !== null) ajustes.push({ parte: 'recurso', chave: vida.id, valor: Math.max(0, numeroDaFicha(personagem.recursos, vida.id) - gastos.hp) })
  return ajustes
}

const NOME_DO_RECURSO_DO_ALIADO: Readonly<Record<RecursoDoAliado, string>> = { sp: 'SP', hp: 'HP', escudo: 'Escudo' }

/**
 * Fase E (G1 aceito): o ajuste da ficha do ALIADO que paga. Sai do que ele tem agora, nunca abaixo de 0;
 * nada entra em quem pediu. Sem o recurso no sistema = nenhum ajuste.
 */
export function ajustesDoAliado(personagem: Personagem, sistema: SistemaDeRpg, de: RecursoDoAliado, n: number): Ajuste[] {
  const recurso = de === 'sp' ? recursoDoCusto(sistema, 'sp') : de === 'hp' ? recursoDeVida(sistema) : recursoDoEscudo(sistema)
  if (recurso === null || n <= 0) return []
  return [{ parte: 'recurso', chave: recurso.id, valor: Math.max(0, numeroDaFicha(personagem.recursos, recurso.id) - n) }]
}

/** "Marujo pagou 25 SP" (a linha do golpe aceito). */
export function fraseDoPagoPeloAliado(nome: string, de: RecursoDoAliado, n: number): string {
  return `${nome} pagou ${n} ${NOME_DO_RECURSO_DO_ALIADO[de]}`
}
