import type { CondicaoPropria } from '../../../../types/map'
import type { SeloDoGolpe } from '../../combate'
import { fraseDoSelo, type FraseDoSelo, textoDoSeloResultante } from '../../../condicoes/frasesDaCondicao'
import { condicaoDoPedido, condicaoDoSelo, pedidoComACondicao } from '../../../condicoes/seloResultante'
import type { GolpeDaMecanica, MecanicaV1, TipoComRegra, TipoDoGolpe } from '../modelo'
import { condicaoDoTipo, pecasParaOMotor } from '../golpe'
import { seloDaCondicao, selosDasPecas } from '../leitura'
import { normalizar } from '../../formula'
import type { CondicaoDaPeca, PecaMarca } from '../pecas'
import type { MarcaAMao } from '../../mecanicasAMao'
import { fraseDoValeEm } from '../../requisitos/frases'
import { regrasDaMarca } from '../../marca'
import { type FichaDaPrevia, nomeDoAtributoNaFrase, turnosNaFrase } from './numerosNaFrase'

/** A frase da condição posta (a do selo resultante, D3) e a da marca. */

/** "3 vezes dele": a duração da condição, contada na vez de quem a tem. */
function vezesDele(vezes: number): string {
  return `${vezes} ${vezes === 1 ? 'vez' : 'vezes'} dele`
}

// ─── Condições personalizáveis (D3): a frase da condição posta é a do selo resultante ───

/** Sem o catálogo do mestre na ficha da prévia: só as de fábrica e as das fichas. */
export const SO_AS_DE_FABRICA: readonly CondicaoPropria[] = []
/**
 * Quem pôs, na frase: a técnica sempre tem quem a usa, então a Marca "só para quem pôs" e o relógio "na vez de quem pôs"
 * aparecem (no golpe, é o personagem de quem bate). Só a frase usa este nome; ele nunca vai a um selo da batalha.
 */
const QUEM_POS_NA_FRASE = 'quem usa'
/** A fórmula do número próprio só tem valor na ficha de quem usa, na hora: na frase ela conta como número próprio (vence a da condição, como no golpe) e se lê como fórmula. */
export const FORMULA_COMO_NUMERO_PROPRIO = 1

/** O selo que a batalha põe por este pedido (a condição escolhida já traduzida, `pedidoComACondicao`), e de que condição ele veio. */
export function seloResultante(pedido: SeloDoGolpe, ficha?: FichaDaPrevia, criadas: readonly CondicaoPropria[] = ficha?.condicoes ?? SO_AS_DE_FABRICA): { selo: SeloDoGolpe; frase: (selo: SeloDoGolpe) => FraseDoSelo } {
  const origem = condicaoDoPedido(pedido, criadas)?.montada ?? null
  return { selo: pedidoComACondicao(pedido, criadas, QUEM_POS_NA_FRASE), frase: (selo) => fraseDoSelo(selo, { origem, nomeDoAtributo: (id) => nomeDoAtributoNaFrase(id, ficha) }) }
}

/** As orações do selo, sem o "se ganhar de novo" quando quem põe não passa por ele (a marca, a queda do Diminui, a Fadiga). */
export function oracoesDoSelo(frase: FraseDoSelo, comODeNovo: boolean): string[] {
  return textoDoSeloResultante(comODeNovo ? frase : { ...frase, deNovo: null })
}

/** " (a; b)"; nenhuma oração = nada. */
export function entreParenteses(oracoes: readonly string[]): string {
  return oracoes.length === 0 ? '' : ` (${oracoes.join('; ')})`
}

/** O tipo que põe condição (todos menos o Perfurante). */
type TipoComCondicao = TipoComRegra<Exclude<TipoDoGolpe, 'perfurante'>>

/** O selo que o tipo do golpe põe, pelo mesmo caminho do motor (`pecasParaOMotor`), com só este tipo; `null` = não virou peça. */
function seloDoTipo(mecanica: MecanicaV1, isolado: GolpeDaMecanica): SeloDoGolpe | null {
  const lida = pecasParaOMotor({ ...mecanica, golpe: isolado, efeitos: [], pecas: undefined })
  return lida.tipo === 'pecas' ? (selosDasPecas(lida.mecanica).noAlvo[0] ?? null) : null
}

/** "Congelado por 2 vezes dele: reage com desvantagem; −10 de Velocidade; …": a condição do tipo, do selo resultante (§1 linha 8). */
export function regraDoTipoEmFrase(escolha: TipoComCondicao, isolado: GolpeDaMecanica, mecanica: MecanicaV1, ficha?: FichaDaPrevia): string {
  const nome = condicaoDoTipo(escolha)
  const vezes = vezesDele(escolha.regra.vezes)
  // O selo dos Efeitos com o mesmo nome entra no lugar do do tipo (`selosDoTipoQueEntram`, golpe.ts).
  const chave = normalizar(nome).trim()
  if (mecanica.efeitos.some((efeito) => efeito.tipo === 'selo' && efeito.em === undefined && normalizar(efeito.nome).trim() === chave)) return `${nome}: vale o ${nome} dos Efeitos (o tipo não põe outro).`
  const pedido = seloDoTipo(mecanica, isolado)
  if (pedido === null) return `${nome} por ${vezes}.`
  const { selo, frase } = seloResultante(pedido, ficha)
  const oracoes = [...oracoesDoSelo(frase(selo), true), ...(escolha.regra.soOQueOTipoDiz === true ? ['só o que o tipo diz'] : [])]
  return `${selo.nome} por ${vezes}${oracoes.length === 0 ? '' : `: ${oracoes.join('; ')}`}.`
}

/** O Perfurante: a parte do dano que passa o Escudo (não põe condição). */
export function fraseDoPerfurante(porcento: number): string {
  return porcento >= 100 ? 'Todo o dano vai direto no HP: o Escudo não segura nada.' : `${porcento}% do dano vai direto no HP; o resto bate no Escudo antes.`
}

/** Mecânica 16: a condição do gatilho que fica até tirarem (sem os turnos da peça). */
export function condicaoAteTirarNaFrase(condicao: CondicaoDaPeca, ficha?: FichaDaPrevia): string {
  const { selo, frase } = seloResultante({ ...seloDaCondicao(condicao), turnos: null }, ficha)
  return `${selo.nome} até tirarem${entreParenteses(oracoesDoSelo(frase(selo), true))}`
}

/** A condição posta por uma peça (Pergunta, Imbuir, Gatilho, Zona, Mover), como o golpe a põe: o nome, os turnos e o selo resultante. */
export function condicaoNaFrase(condicao: CondicaoDaPeca, ficha?: FichaDaPrevia): string {
  const { selo, frase } = seloResultante(seloDaCondicao(condicao), ficha)
  return `${selo.nome} por ${turnosNaFrase(condicao.turnos)}${entreParenteses(oracoesDoSelo(frase(selo), true))}`
}

/** A Zona sem teste: a condição vale enquanto dentro (sem turnos, como `stores/batalha/nucleo.ts` a põe). */
export function condicaoEnquantoDentro(condicao: CondicaoDaPeca, ficha?: FichaDaPrevia): string {
  const { selo, frase } = seloResultante({ ...seloDaCondicao(condicao), turnos: null }, ficha)
  return `${selo.nome.trim()} enquanto estiver dentro${entreParenteses(oracoesDoSelo(frase(selo), false))}`
}

/** A marca que a peça ou a forma deixa, no molde da batalha (`MarcaAMao`): o nome, os turnos e o que o golpe nela faz. */
type MarcaNaFrase = Pick<MarcaAMao, 'vezes' | 'soDoDono' | 'some' | 'vantagem' | 'so' | 'desvDesv'> & { nome: string; turnos: number | null; ateUsada?: true }

export function marcaDaPecaNaFrase(peca: PecaMarca): MarcaNaFrase {
  // Migração das habilidades (rodada 3): a marca "até ser usada" não tem turnos (os da peça ficam guardados e não contam).
  const { ateUsada, ...comPrazo } = peca
  if (ateUsada === true) return { ...marcaDaPecaNaFrase(comPrazo), turnos: null, ateUsada: true }
  return { nome: peca.nome, turnos: peca.turnos, vezes: peca.vezes, soDoDono: peca.quem === 'dono', some: peca.some, ...(peca.vantagem === true ? { vantagem: true } : {}), ...(peca.so === undefined ? {} : { so: peca.so }), ...(peca.desvDesv === undefined ? {} : { desvDesv: peca.desvDesv }) }
}

export function marcaDaLinhaNaFrase(marca: MarcaAMao): MarcaNaFrase {
  return { ...marca, nome: marca.selo.nome, turnos: marca.selo.turnos }
}

/**
 * "deixa Marcado no alvo (até 3 turnos); o próximo golpe do dono nela dá 2× o dano e a marca some; enquanto marcado,
 * desvia (Esquiva e Contra-ataque) com desvantagem". O que a marca herda vem da regra congelada dela (`regrasDaMarca`,
 * lib/batalha/marca.ts: a da condição do nome, com o "desvia" que a peça escolheu, §1 linha 3), nunca de frase fixa.
 */
export function fraseDaMarca(marca: MarcaNaFrase, ficha?: FichaDaPrevia): string {
  const so = marca.so === undefined ? '' : ` (${fraseDoValeEm(marca.so)})`
  const vantagem = marca.vantagem === true ? 'sai com vantagem (o marcado reage com desvantagem)' : ''
  // Condições personalizáveis (§1 linha 4): o ×1 sem vantagem dá o dano normal.
  const faz = marca.vezes === 1 ? vantagem || 'dá o dano normal' : `dá ${marca.vezes}× o dano${vantagem === '' ? '' : ` e ${vantagem}`}`
  const duracao = marca.turnos !== null ? ` (até ${turnosNaFrase(marca.turnos)})` : marca.ateUsada === true ? ' (até ser usada)' : ''
  const regras = regrasDaMarca(marca.nome, marca.desvDesv)
  const origem = condicaoDoSelo(marca.nome, ficha?.condicoes ?? SO_AS_DE_FABRICA)
  const herda = regras === undefined ? [] : oracoesDoSelo(fraseDoSelo({ nome: marca.nome, turnos: marca.turnos, regras }, { origem, nomeDoAtributo: (id) => nomeDoAtributoNaFrase(id, ficha) }), false)
  return `deixa ${marca.nome} no alvo${duracao}; o próximo golpe ${marca.soDoDono ? 'do dono' : 'de qualquer um do grupo'}${so} nela ${faz}${marca.some ? ' e a marca some' : ''}${herda.length === 0 ? '' : `; enquanto marcado, ${herda.join('; ')}`}`
}
