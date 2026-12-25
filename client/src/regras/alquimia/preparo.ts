import { resumoDoEfeitoDoItem } from '../../lib/batalha/mecanica/resumoDoItem'
import { lerMecanica, type Efeito, type MecanicaV2 } from '../../lib/batalha/mecanica/modelo'
import { itemParaDar } from '../../lib/itemParaDar'
import { mochilaComItemDoAcervo, quantidadeDe, type ItemParaDar } from '../../lib/items'
import { pecasGuardadas } from '../../lib/itens/leitura'
import type { CarriedItem } from '../../types/map'
import { frascoDeFabrica } from './itens'
import { ingredienteDe, RECEITAS, type GestoDoPreparo, type ReceitaDaAlquimia } from './tabela'

/**
 * O PREPARO (docs/design/alquimia/DESENHO.md): da mochila e das notas de cada etapa ao frasco. A mesma regra vale no mestre, que
 * decide, e na tela da jogadora, que mostra antes. Puro: sem tela, sem rede, sem relógio.
 */

export type QualidadeDoFrasco = 'obra' | 'boa' | 'fraca' | 'borra'

/** A pureza (0 a 1) vira o que sai no frasco: da melhor para a pior, a primeira que a pureza alcança. */
export const QUALIDADES: readonly { id: QualidadeDoFrasco; nome: string; de: number }[] = [
  { id: 'obra', nome: 'Obra-prima', de: 0.93 },
  { id: 'boa', nome: 'Boa', de: 0.75 },
  { id: 'fraca', nome: 'Fraca', de: 0.4 },
  { id: 'borra', nome: 'Borra', de: -1 },
]
const BORRA = QUALIDADES[QUALIDADES.length - 1]

/** Daqui para cima a etapa passou, e a poção sai boa. */
export const PUREZA_DA_BOA = 0.75
/** A nota de cada etapa quando o mestre desliga o "Jogar o preparo": o frasco sai Bom na hora. */
export const NOTA_SEM_JOGAR = 0.8

export function qualidadeDe(pureza: number): (typeof QUALIDADES)[number] {
  return QUALIDADES.find((qualidade) => pureza >= qualidade.de) ?? BORRA
}

/** Metade é a média das etapas, metade é a pior delas: um passo ruim suja o resto, mas não perde tudo. */
export function purezaDe(notas: readonly number[]): number {
  if (notas.length === 0) return 1
  const media = notas.reduce((soma, nota) => soma + nota, 0) / notas.length
  return (media + Math.min(...notas)) / 2
}

/** Quantos frascos o preparo rende. A borra não rende nada, e por isso não gasta nada. */
export function rendimentoDe(qualidade: QualidadeDoFrasco): number {
  if (qualidade === 'borra') return 0
  return qualidade === 'obra' ? 2 : 1
}

/**
 * O mínimo de segundos que cada gesto leva com a mão mais rápida: os pingos têm hora para cair e a tigela tem vazão. Notas que
 * chegam antes disso não foram jogadas, e o mestre recusa. Folgado de propósito, para nunca barrar gente de verdade.
 */
const SEGUNDOS_NO_MINIMO: Readonly<Record<GestoDoPreparo, number>> = { moer: 2, extrair: 6, ferver: 4, misturar: 4 }

export function segundosNoMinimo({ preparo }: Pick<ReceitaDaAlquimia, 'preparo'>): number {
  return preparo.reduce((soma, [gesto]) => soma + SEGUNDOS_NO_MINIMO[gesto], 0)
}

// ─── A receita ──────────────────────────────────────────────────────────────

const chaveDe = (ids: readonly string[]): string => [...ids].sort().join('+')
const RECEITA_POR_CHAVE: ReadonlyMap<string, ReceitaDaAlquimia> = new Map(RECEITAS.map((receita) => [chaveDe(receita.ingredientes), receita]))

/** A receita que usa exatamente estes ingredientes, em qualquer ordem; `null` = eles não reagem entre si. */
export function receitaDe(ids: readonly string[]): ReceitaDaAlquimia | null {
  return RECEITA_POR_CHAVE.get(chaveDe(ids)) ?? null
}

/** As receitas que a mesa conhece. Sem a lista, todas; id que saiu da tabela fica de fora. */
export function receitasDaMesa(permitidas: readonly string[] | undefined): readonly ReceitaDaAlquimia[] {
  return permitidas === undefined ? RECEITAS : RECEITAS.filter((receita) => permitidas.includes(receita.id))
}

/** O que vai na etapa `i`: o que a linha diz, ou tudo (a mistura). */
export function ingredientesDaEtapa(receita: Pick<ReceitaDaAlquimia, 'preparo' | 'ingredientes'>, i: number): readonly string[] {
  const [, ...ids] = receita.preparo[i]
  return ids.length > 0 ? ids : receita.ingredientes
}

// ─── A mochila ──────────────────────────────────────────────────────────────

/** Quantos deste ingrediente há na mochila, somando as vagas dele. */
export function quantosNaMochila(mochila: readonly CarriedItem[], ingrediente: string): number {
  const itemId = ingredienteDe(ingrediente)?.itemId
  return itemId === undefined ? 0 : mochila.reduce((soma, vaga) => (vaga.itemId === itemId ? soma + quantidadeDe(vaga) : soma), 0)
}

/** Os ingredientes da receita que faltam na mochila (vazio = dá para preparar). */
export function faltaPara(mochila: readonly CarriedItem[], receita: ReceitaDaAlquimia): string[] {
  return receita.ingredientes.filter((ingrediente) => quantosNaMochila(mochila, ingrediente) === 0)
}

/** A mochila sem uma unidade deste item. A vaga some quando acaba. */
function semUm(mochila: readonly CarriedItem[], itemId: string): CarriedItem[] {
  const vaga = mochila.find((candidata) => candidata.itemId === itemId)
  if (vaga === undefined) return [...mochila]
  const sobra = quantidadeDe(vaga) - 1
  if (sobra < 1) return mochila.filter((outra) => outra !== vaga)
  const { quantidade: _antes, ...resto } = vaga
  return mochila.map((outra) => (outra === vaga ? { ...resto, ...(sobra > 1 ? { quantidade: sobra } : {}) } : outra))
}

/**
 * A mochila depois do preparo, numa conta só: um de cada ingrediente sai e o frasco entra. `null` = nada muda (falta ingrediente,
 * virou borra, ou a pilha do frasco já está no teto). `doMestre` = o frasco do Acervo do mestre; `null` = vale o de fábrica.
 */
export function mochilaDepoisDoPreparo(
  mochila: readonly CarriedItem[],
  receita: ReceitaDaAlquimia,
  qualidade: QualidadeDoFrasco,
  doMestre: ItemParaDar | null,
  vagaNova: string,
): { mochila: CarriedItem[]; frascos: number } | null {
  return qualidade === 'borra' ? null : trocarPorFrasco(mochila, receita.ingredientes, frascoDoPreparo(receita, qualidade, doMestre), rendimentoDe(qualidade), vagaNova)
}

/** Um de cada ingrediente sai e os frascos entram, numa conta só. `null` = falta ingrediente, ou a pilha está no teto. */
export function trocarPorFrasco(mochila: readonly CarriedItem[], ingredientes: readonly string[], frasco: ItemParaDar, quantos: number, vagaNova: string): { mochila: CarriedItem[]; frascos: number } | null {
  if (ingredientes.some((ingrediente) => quantosNaMochila(mochila, ingrediente) === 0)) return null
  const gasta = ingredientes.reduce<CarriedItem[]>((resto, ingrediente) => {
    const itemId = ingredienteDe(ingrediente)?.itemId
    return itemId === undefined ? resto : semUm(resto, itemId)
  }, [...mochila])
  const recebeu = mochilaComItemDoAcervo(gasta, frasco, quantos, vagaNova)
  return recebeu === null || recebeu.entraram === 0 ? null : { mochila: recebeu.mochila, frascos: recebeu.entraram }
}

// ─── O frasco ───────────────────────────────────────────────────────────────

/** A metade do efeito, quando ele tem número; a condição de dois turnos ou mais perde um. O que não muda volta o MESMO objeto. */
function efeitoFraco(efeito: Efeito): Efeito {
  if (efeito.tipo === 'cura' && 'fixo' in efeito.quanto) return { ...efeito, quanto: { fixo: Math.ceil(efeito.quanto.fixo / 2) } }
  if (efeito.tipo === 'selo' && typeof efeito.duracao === 'number' && efeito.duracao > 1) return { ...efeito, duracao: efeito.duracao - 1 }
  return efeito
}

/** A versão FRACA: número pela metade. O que só tira condição continua tirando, mas faz efeito devagar: gasta a Ação Completa. */
export function enfraquecer(mecanica: MecanicaV2): MecanicaV2 {
  const { dano } = mecanica
  const danoFraco = dano !== undefined && 'fixo' in dano.base ? { ...dano, base: { fixo: Math.ceil(dano.base.fixo / 2) } } : dano
  const efeitos = mecanica.efeitos.map(efeitoFraco)
  const mudou = danoFraco !== dano || efeitos.some((efeito, i) => efeito !== mecanica.efeitos[i])
  return { ...mecanica, ...(danoFraco === undefined ? {} : { dano: danoFraco }), efeitos, ...(mudou ? {} : { acao: 'completa' }) }
}

/** O item que o frasco vira na mochila, do Acervo do mestre ou de fábrica. Quem lê o efeito é o "Usar" de sempre. */
export function frascoDoPreparo(receita: ReceitaDaAlquimia, qualidade: Exclude<QualidadeDoFrasco, 'borra'>, doMestre: ItemParaDar | null): ItemParaDar {
  const deFabrica = itemParaDar(frascoDeFabrica(receita), [])
  const frasco = doMestre ?? deFabrica
  return qualidade === 'fraca' ? frascoFraco(receita, frasco, deFabrica) : frasco
}

/** O id da versão fraca na mochila. */
export const itemDaFraca = (receita: ReceitaDaAlquimia): string => `${receita.itemId}_fraca`

/**
 * A fraca é outra coisa na mochila: id, nome e efeito próprios. Com o id da boa, a pilha ficaria com o efeito da última que
 * entrou, e uma fraca estragaria as boas guardadas. Mestre que mexeu no efeito no Acervo vê a metade do número DELE.
 */
function frascoFraco(receita: ReceitaDaAlquimia, frasco: ItemParaDar, deFabrica: ItemParaDar): ItemParaDar {
  const lida = lerMecanica(frasco.efeito?.mecanica)
  const mecanica = pecasGuardadas(enfraquecer(lida.tipo === 'pecas' ? lida.mecanica : receita.mecanica))
  const base = frasco.efeito ?? deFabrica.efeito
  if (mecanica === undefined || base === undefined) return frasco
  const efeito = { ...base, mecanica }
  return {
    ...frasco,
    itemId: itemDaFraca(receita),
    nome: receita.nomeDaFraca,
    efeito,
    efeitoResumo: resumoDoEfeitoDoItem(efeito),
    ...(frasco.regra === undefined ? {} : { regra: { ...frasco.regra, aoUsar: mecanica } }),
  }
}

// ─── O que a tela escreve ───────────────────────────────────────────────────

/** "a, b e c". */
export function listaEscrita(partes: readonly string[]): string {
  return partes.length < 2 ? partes.join('') : `${partes.slice(0, -1).join(', ')} e ${partes[partes.length - 1]}`
}

const maiuscula = (texto: string): string => texto.charAt(0).toUpperCase() + texto.slice(1)

/** A frase do efeito, sempre lida das peças: o número da tela não pode divergir do número da regra. */
export function descreverEfeito(mecanica: MecanicaV2): string {
  const turnos = (n: number): string => `${n} turno${n === 1 ? '' : 's'}`
  const partes: string[] = mecanica.dano !== undefined && 'fixo' in mecanica.dano.base ? [`${mecanica.dano.base.fixo} de dano`] : []
  for (const efeito of mecanica.efeitos) {
    if (efeito.tipo === 'cura' && 'fixo' in efeito.quanto) partes.push(`cura ${efeito.quanto.fixo} de ${efeito.recurso === 'sp' ? 'SP' : 'vida'}`)
    if (efeito.tipo === 'tirarSelos') partes.push(typeof efeito.quais === 'object' ? `tira ${efeito.quais.nomes.length > 1 ? 'as condições' : 'a condição'} ${listaEscrita(efeito.quais.nomes)}` : 'tira todas as condições ruins')
    if (efeito.tipo === 'selo' && typeof efeito.duracao === 'number') partes.push(`${efeito.natureza === 'debuff' ? 'deixa' : 'dá'} ${efeito.nome} por ${turnos(efeito.duracao)}`)
  }
  return `${maiuscula(listaEscrita(partes))}.${mecanica.acao === 'completa' ? ' Faz efeito devagar: gasta a Ação Completa.' : ''}`
}
