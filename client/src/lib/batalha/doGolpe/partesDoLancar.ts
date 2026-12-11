/**
 * As partes que o `lancarGolpe` monta: os selos (do item, da peça, da técnica, o Diminui), o dano por
 * alvo (pela vida, dividido, somado, só num lado, sem os aliados), os custos e os ajustes de quem age,
 * e a bala do golpe. Saiu de `golpe.ts` no corte da Fase 3; a fachada reexporta os públicos, então
 * importe de lá, como sempre.
 */

import type { Ajuste } from '../../ajusteDaFicha'
import { type Personagem, numeroDaFicha, type CartaoDaFicha } from '../../personagem'
import type { SistemaDeRpg } from '../../sistemaDeRpg'
import { type PedidoDeAlvo, type SeloDoGolpe, type GolpeDaBatalha, DANO_MAX, type BalaDoGolpe, type SeloPedido } from '../combate'
import { normalizar, type ContextoDaFormula, alvoDaFormula } from '../formula'
import { type LeituraDoCusto, recursoDoCusto, type ArmaDaFicha, type BalaDaArma } from '../leituraDaFicha'
import { danoDaTecnica, danoDaTecnicaComAVida } from '../leituraDaTecnica'
import { ladoVale, type MecanicaAMao } from '../mecanicasAMao'
import { dividirDano } from '../area'
import { selosDasPecasDoItem } from '../mecanica/leitura'
import type { LadoDoEfeito } from '../mecanica/modelo'
import type { RespostasDoPedido } from '../perguntaNaHora'
import { naturezaDoTipo } from '../tiposDaHabilidade'
import type { ContextoDoGolpe, TecnicaPedida } from './tipos'
import { aliadoDeQuemAge } from './contexto'

/** O efeito da bala no registro: a linha inteira tem `REGISTRO_TEXTO_MAX`, e o efeito vem por último. */
export const EFEITO_DA_BALA_NO_REGISTRO_MAX = 80

/** Os ajustes do custo pago. O mesmo no golpe e na reação com técnica. */
export function ajustesDoCusto(personagem: Personagem, sistema: SistemaDeRpg, custo: LeituraDoCusto): Ajuste[] {
  if (custo.tipo !== 'valor' || custo.valor <= 0) return []
  const recurso = recursoDoCusto(sistema, custo.recurso)
  if (recurso === null) return []
  return [{ parte: 'recurso', chave: recurso.id, valor: Math.max(0, numeroDaFicha(personagem.recursos, recurso.id) - custo.valor) }]
}

/** F2 (fatia F, Lua Incandescente): a base de cada alvo dividida pelos marcados, para baixo; sem dano fica sem dano. */
export function comDanoDividido(alvos: readonly PedidoDeAlvo[], teto: number): readonly PedidoDeAlvo[] {
  return alvos.map((alvo) => (alvo.dano === null ? alvo : { ...alvo, dano: dividirDano(alvo.dano, alvos.length, teto) ?? alvo.dano }))
}

/**
 * D10 (o Diminui atributo): o selo da peça pronto para o golpe. O "de uma vez" fixo (só os mods) vira
 * a queda de um passo só no acerto, para o golpe novo no mesmo alvo só recomeçar o prazo (decisão 12),
 * sem pôr outro selo por cima.
 */
export function seloDoDiminui(selo: SeloDoGolpe): SeloDoGolpe {
  if (selo.queda !== undefined || selo.mods === undefined || selo.mods.length === 0) return selo
  const { mods, ...semMods } = selo
  return { ...semMods, queda: { passo: mods, desde: 0, vezes: 1 } }
}

/**
 * Pedido de 27/11/2026: os selos das peças de atributo do "Ao acertar" da arma e da bala (`selosDasPecasDoItem`, a
 * mesma leitura da técnica montada), cada um com o nome do seu item: os do Muda atributo e o do Diminui (como
 * `seloDoDiminui`, o golpe novo no mesmo alvo só recomeça o prazo) entram depois dos de sempre; o do dono vai em
 * `seloEmQuemUsa` quando o golpe ainda não tem um (o golpe guarda um só: o da arma vem antes do da bala).
 */
export function comOsSelosDoItem(golpe: GolpeDaBatalha, fontes: readonly Pick<ArmaDaFicha | BalaDaArma, 'nome' | 'aoAcertar'>[], valorNaFicha: ((formula: string) => number | null) | undefined): void {
  const novos: SeloDoGolpe[] = []
  for (const fonte of fontes) {
    const selos = selosDasPecasDoItem(fonte.aoAcertar?.atributos ?? [], fonte.nome, valorNaFicha)
    // A leitura recusou (o editor do item mostra o motivo antes do Salvar): nenhum selo das peças deste item.
    if (typeof selos === 'string') continue
    novos.push(...selos.noAlvo, ...(selos.diminui === null ? [] : [seloDoDiminui(selos.diminui)]))
    if (selos.emQuemUsa !== null && golpe.seloEmQuemUsa === undefined) golpe.seloEmQuemUsa = selos.emQuemUsa
  }
  if (novos.length > 0) comOsSelosNovos(golpe, novos, null)
}

/**
 * Rework das habilidades (E3): os selos novos das peças no golpe, depois dos de sempre: sai o selo do
 * tipo de antes (`tira`, o nome, quando a resposta trocou o tipo) e entram os `novos`, sem nome repetido.
 * O primeiro vira `golpe.selo` e os outros `selosAMais` (a store põe cada um com o seu teste).
 */
export function comOsSelosNovos(golpe: GolpeDaBatalha, novos: readonly SeloDoGolpe[], tira: string | null): void {
  const nomeDe = (selo: Pick<SeloDoGolpe, 'nome'>): string => normalizar(selo.nome).trim()
  const saiDoTipo = tira === null ? '' : normalizar(tira).trim()
  const todos = [...(golpe.selo === undefined ? [] : [golpe.selo]), ...(golpe.selosAMais ?? [])].filter((selo) => saiDoTipo === '' || nomeDe(selo) !== saiDoTipo)
  const vistos = new Set(todos.map(nomeDe))
  for (const selo of novos) {
    if (vistos.has(nomeDe(selo))) continue
    vistos.add(nomeDe(selo))
    todos.push(selo)
  }
  const [primeiro, ...outros] = todos
  if (primeiro === undefined) delete golpe.selo
  else golpe.selo = primeiro
  if (outros.length > 0) golpe.selosAMais = outros
  else delete golpe.selosAMais
}

/**
 * F2 (fatia C): o que o golpe cobra: o custo da técnica e o SP de todo golpe
 * (Electro). Os dois em SP viram UM custo (o ajuste é "fica com X": dois
 * ajustes no mesmo recurso, o segundo apagaria o primeiro).
 */
export function custosDoGolpe(daTecnica: LeituraDoCusto | null, extraEmSp: number): LeituraDoCusto[] {
  const extra: LeituraDoCusto = { tipo: 'valor', recurso: 'sp', valor: extraEmSp, porTurno: false }
  if (daTecnica === null) return extraEmSp > 0 ? [extra] : []
  if (extraEmSp <= 0) return [daTecnica]
  if (daTecnica.tipo === 'valor' && daTecnica.recurso === 'sp') return [{ ...daTecnica, valor: daTecnica.valor + extraEmSp }]
  return [daTecnica, extra]
}

/**
 * F2 (fatia D, Explosão): a técnica de dano "% da vida do alvo" (`precisaAlvo`)
 * tem o dano calculado AQUI, com a vida atual de cada alvo: o jogador não vê
 * a vida de ninguém, só o dano no registro. Alvo sem ficha com vida: vale o
 * número que veio da mira. As outras técnicas: os alvos como vieram.
 */
export function comDanoPelaVida(ctx: ContextoDoGolpe, cartao: CartaoDaFicha, formula: Omit<ContextoDaFormula, 'vidaDoAlvo'>, respostas: RespostasDoPedido | undefined, alvos: readonly PedidoDeAlvo[]): readonly PedidoDeAlvo[] {
  if (danoDaTecnica(cartao, formula, respostas).tipo !== 'precisaAlvo') return alvos
  return alvos.map((alvo) => {
    const personagemId = ctx.personagemDoToken(alvo.tokenId)
    const dele = typeof personagemId === 'string' ? ctx.personagens.find((candidato) => candidato.id === personagemId) : undefined
    // L4 (FOR): a vida, o SP e o Escudo do alvo de agora ("Vida que falta do alvo").
    const vida = dele === undefined ? null : alvoDaFormula(dele, formula.sistema)
    const lido = vida === null ? null : danoDaTecnicaComAVida(cartao, formula, vida, respostas)
    return lido?.tipo === 'valor' ? { ...alvo, dano: lido.valor } : alvo
  })
}

/** F2 (fatia C, o Atacar da Aira com a Bênção; o Electro): a soma no dano de cada alvo (o dano em branco segue em branco). */
export function comSomaNoDano(alvos: readonly PedidoDeAlvo[], soma: number): readonly PedidoDeAlvo[] {
  return soma <= 0 ? alvos : alvos.map((alvo) => (alvo.dano === null ? alvo : { ...alvo, dano: Math.min(DANO_MAX, alvo.dano + soma) }))
}

/** L4 (EMQ): o dano só nos alvos do lado pedido; quem usa conta como aliado. O outro lado fica sem dano (só os efeitos dele). */
export function danoSoNoLado(ctx: ContextoDoGolpe, alvos: readonly PedidoDeAlvo[], lado: LadoDoEfeito): PedidoDeAlvo[] {
  return alvos.map((alvo) => {
    const personagemId = ctx.personagemDoToken(alvo.tokenId)
    const aliado = typeof personagemId === 'string' && (personagemId === ctx.carta.personagemId || aliadoDeQuemAge(ctx, personagemId))
    return ladoVale(lado, aliado) ? alvo : { ...alvo, dano: null }
  })
}

/** F2 (fatia C, A Luz do Sol): os aliados marcados de quem age ficam sem dano (só recebem o selo). */
export function semDanoNosAliados(ctx: ContextoDoGolpe, alvos: readonly PedidoDeAlvo[]): PedidoDeAlvo[] {
  const aliados = ctx.aliados ?? new Set<string>()
  return alvos.map((alvo) => {
    const personagemId = ctx.personagemDoToken(alvo.tokenId)
    return typeof personagemId === 'string' && aliados.has(personagemId) ? { ...alvo, dano: null } : alvo
  })
}

/** F2 (fatia B): o HP que a técnica custa sempre (Sai Dai Rin: 200), pelo mesmo ajuste do custo. Sem mecânica: nada. */
export function ajustesDoHpQueCusta(personagem: Personagem, sistema: SistemaDeRpg, mecanica: MecanicaAMao | null, daPergunta = 0): Ajuste[] {
  // L10 (PCU): o HP da resposta da Pergunta soma no da técnica num ajuste só (dois ajustes do mesmo recurso, o 2º apagaria o 1º).
  const valor = (mecanica?.custoEmHp ?? 0) + daPergunta
  return valor <= 0 ? [] : ajustesDoCusto(personagem, sistema, { tipo: 'valor', recurso: 'hp', valor, porTurno: false })
}

/** A bala como o golpe a guarda: o efeito cortado para caber no registro, e só quando há. */
export function balaDoGolpe(bala: BalaDaArma): BalaDoGolpe {
  const efeito = bala.efeito.length <= EFEITO_DA_BALA_NO_REGISTRO_MAX ? bala.efeito : `${bala.efeito.slice(0, EFEITO_DA_BALA_NO_REGISTRO_MAX - 1).trimEnd()}…`
  return efeito.length === 0 ? { id: bala.id, nome: bala.nome } : { id: bala.id, nome: bala.nome, efeito }
}

/** Construtor C1: na peça, a natureza escrita vence a do Tipo. */
export function seloDaPecaNoGolpe(selo: SeloDoGolpe, tecnica: TecnicaPedida): SeloDoGolpe {
  return selo.natureza === undefined ? seloDaTecnicaNoGolpe(selo, tecnica) : { ...seloDaTecnicaNoGolpe(selo, tecnica), natureza: selo.natureza }
}

/** Tipos de habilidade F2: o selo da técnica leva a natureza do Tipo (Buff, Debuff) e o cartaoId, tirados aqui e nunca do fio. */
export function seloDaTecnicaNoGolpe(selo: SeloPedido, tecnica: TecnicaPedida): SeloDoGolpe {
  const natureza = naturezaDoTipo(tecnica.tipo)
  return natureza === undefined ? { ...selo, cartaoId: tecnica.cartao.id } : { ...selo, natureza, cartaoId: tecnica.cartao.id }
}
