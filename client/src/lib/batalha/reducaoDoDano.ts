import { valorDoRank } from '../ajusteDaFicha'
import type { Personagem } from '../personagem'
import { rankDoValor, type SistemaDeRpg } from '../sistemaDeRpg'
import { recursoDeVida, vidaDoPersonagem } from '../vidaDaFicha'
import { reducaoDaRaca } from './mecanicasAMao'
import { efeitosDasFormasLigadas } from './transformacao'
import type { CombateDoPersonagem, SeloDaBatalha } from './combate'
import { nomesDosSelos, retratoDoDono } from './requisitos/montar'
import type { TurnosDaCena } from './turnos'
import { comportamentoDoSelo, regrasDoSelo } from './condicoes'
import { NOMES_DOS_TIPOS_DE_DANO, type TipoDoGolpe } from '../condicoes/modelo'

/**
 * O DANO RECEBIDO QUE CAI, conserto das fichas F1 (fatia S4): o que tira
 * uma parte de todo dano que chega na ficha, no golpe e no "Dar dano" / "Me
 * dar dano" (o jogador digita o dano CHEIO; o app desconta e avisa).
 *  - a forma ligada (R6, Resiliente: −20%);
 *  - a Determinação (regra do livro, aplicada pelo app para toda ficha,
 *    resposta da May): a partir do rank 4, com o HP ABAIXO da metade, −10%
 *    no rank 4 até −50% no rank 10.
 * Duas reduções vão uma depois da outra (−20% e −10% = −28%, como a
 * Armadura Humana com o Resiliente na resposta do Vagn).
 *
 * Puro: sem store, sem rede.
 */

/** O id do atributo Determinação no sistema One Piece. */
export const ATRIBUTO_DA_DETERMINACAO = 'determinacao'

/** Livro, Status > Determinação: o rank e quanto do dano sai (rank 10 e acima: 50%). */
const REDUCAO_POR_RANK: Readonly<Record<number, number>> = { 4: 10, 5: 15, 6: 20, 7: 25, 8: 30, 9: 40, 10: 50 }
const RANK_MINIMO_DA_DETERMINACAO = 4
const RANK_MAXIMO_DA_TABELA = 10
/** "Ao perder 50% da vida": vale com o HP abaixo desta porcentagem do máximo. */
const VIDA_DA_DETERMINACAO = 50

export interface ReducaoDoDano {
  /** "Resiliente", "Determinação". */
  nome: string
  /** Quanto sai, de 1 a 100. */
  porcento: number
}

/** A Determinação de agora: quanto tira do dano (0 = nada: rank abaixo de 4, HP na metade ou acima, ou sistema sem o atributo). */
export function reducaoDaDeterminacao(personagem: Personagem, sistema: SistemaDeRpg): number {
  const atributo = sistema.atributos.find((candidato) => candidato.id === ATRIBUTO_DA_DETERMINACAO)
  if (atributo === undefined) return 0
  const rank = rankDoValor(atributo.rank, valorDoRank(personagem, atributo.id))
  if (rank === null || rank < RANK_MINIMO_DA_DETERMINACAO) return 0
  const recurso = recursoDeVida(sistema)
  const vida = recurso === null ? null : vidaDoPersonagem(personagem, recurso)
  if (vida === null || vida.atual * 100 >= VIDA_DA_DETERMINACAO * vida.maximo) return 0
  return REDUCAO_POR_RANK[Math.min(rank, RANK_MAXIMO_DA_TABELA)] ?? 0
}

/**
 * O que tira do dano que chega na ficha AGORA, na ordem forma, raça (F2 fatia
 * E, Superioridade do Ogro: −30% em tudo, `mecanicasAMao.ts`), Determinação.
 * Nenhum: lista vazia. `ordem` = os selos da cena, para o "Enquanto a técnica X ligada" (ausente = não sei, não liga).
 */
export function reducoesDoDano(personagem: Personagem, sistema: SistemaDeRpg, combate?: CombateDoPersonagem, selos?: readonly string[], ordem?: Pick<TurnosDaCena, 'selos'>): ReducaoDoDano[] {
  const reducoes: ReducaoDoDano[] = []
  const { reducaoDoDano, formaDaReducao } = efeitosDasFormasLigadas(personagem, sistema)
  if (reducaoDoDano > 0) reducoes.push({ nome: formaDaReducao ?? 'forma', porcento: reducaoDoDano })
  // L4 (SOS 1): a raça com "Enquanto" confere o estado de agora (a vida da ficha; o combate, os selos e a ordem quando quem lê os tem).
  const raca = reducaoDaRaca(personagem, retratoDoDono(personagem, sistema, combate, selos, ordem))
  if (raca !== null && raca.porcento > 0) reducoes.push(raca)
  const determinacao = reducaoDaDeterminacao(personagem, sistema)
  if (determinacao > 0) reducoes.push({ nome: 'Determinação', porcento: determinacao })
  return reducoes
}

/**
 * L4 (9b-SOS (e)): as reduções da ficha NA CENA, com tudo que o host sabe: o combate dela, os selos no token e a ordem
 * (as técnicas ligadas). É a leitura das prévias e do dano do mestre (o Dar dano, o aviso da reação, o dano por vez),
 * a mesma do golpe no host.
 */
export function reducoesDoDanoNaCena(personagem: Personagem, sistema: SistemaDeRpg, turnos: Pick<TurnosDaCena, 'selos' | 'combate'>, tokenId: string): ReducaoDoDano[] {
  return reducoesDoDano(personagem, sistema, turnos.combate?.[personagem.id], nomesDosSelos(turnos.selos, tokenId), turnos)
}

/** O selo como o dano o lê: de quem é, o nome, a regra própria e, no host, a congelada da condição. */
export type SeloQueMexeNoDano = Pick<SeloDaBatalha, 'tokenId' | 'nome'> & Partial<Pick<SeloDaBatalha, 'regra' | 'regras'>>

/**
 * Fase 5 (SISTEMA.md, `regra.danoRecebido` do selo montado): o selo de quem
 * toma o golpe que corta ou aumenta o dano (−20 = toma 20% a menos, +50 = 50%
 * a mais). Vira uma redução com o nome do selo (o aumento é a redução
 * negativa), na mesma conta da forma e da raça. Rework das condições (E3):
 * com `tipos` (os do golpe), também o dano de um tipo só da condição.
 */
export function reducoesDosSelos(selos: readonly SeloQueMexeNoDano[] | undefined, tokenId: string, tipos?: readonly TipoDoGolpe[]): ReducaoDoDano[] {
  return (selos ?? []).flatMap((selo) => {
    if (selo.tokenId !== tokenId) return []
    // Rework das condições (D2, D3): a regra própria do selo; sem ela e sem a congelada, a da de fábrica pelo nome (Vulnerável: +25%).
    const recebido = selo.regra?.danoRecebido ?? (selo.regra === undefined && selo.regras === undefined ? comportamentoDoSelo(selo.nome)?.danoRecebido : undefined) ?? 0
    // E3: o dano de um tipo só (Congelado: Impacto +50%), quando o golpe é daquele tipo (o golpe sem tipo é "qualquer": não pega).
    const doTipo = (regrasDoSelo(selo)?.danoPorTipo ?? []).filter((porTipo) => (tipos ?? []).includes(porTipo.tipo))
    const reducoes: ReducaoDoDano[] = recebido === 0 ? [] : [{ nome: selo.nome, porcento: -recebido }]
    for (const porTipo of doTipo) reducoes.push({ nome: `${selo.nome} (${NOMES_DOS_TIPOS_DE_DANO[porTipo.tipo]})`, porcento: -porTipo.porcento })
    return reducoes
  })
}

/**
 * Rework das condições (E3, o Dano e cura "dano causado"): o que os selos de QUEM BATE fazem no dano que
 * ele causa (Amedrontado: −20% = causa 20% a menos; Fortalecido: +10%), como uma redução com o nome do selo
 * (o aumento é a redução negativa), na mesma conta das do alvo. Nenhum: lista vazia.
 */
export function reducoesDoDanoCausado(selos: readonly SeloQueMexeNoDano[] | undefined, atacanteTokenId: string): ReducaoDoDano[] {
  return (selos ?? []).flatMap((selo) => {
    const causado = selo.tokenId === atacanteTokenId ? (regrasDoSelo(selo)?.danoCausado ?? 0) : 0
    return causado === 0 ? [] : [{ nome: `${selo.nome} (de quem bate)`, porcento: -causado }]
  })
}

/** Pedido de 30/11/2026 (o Dano e cura em número): o que um selo soma no dano do golpe depois das %, com o nome dele. */
export interface AcrescimoDoDano {
  /** "Agarrado", "Amedrontado (de quem bate)". */
  nome: string
  /** +10 = toma 10 a mais; −5 = 5 a menos. */
  valor: number
}

/**
 * Pedido de 30/11/2026: o dano em número que os selos de quem toma o golpe somam ("recebe +10 por golpe"), o de qualquer
 * tipo e o de um tipo só pelos tipos do golpe (o golpe sem tipo pega só o de qualquer). Nenhum: lista vazia.
 */
export function acrescimosDosSelos(selos: readonly SeloQueMexeNoDano[] | undefined, tokenId: string, tipos?: readonly TipoDoGolpe[]): AcrescimoDoDano[] {
  return (selos ?? []).flatMap((selo) => {
    if (selo.tokenId !== tokenId) return []
    return (regrasDoSelo(selo)?.danoFixo ?? [])
      .filter((fixo) => fixo.valor !== 0 && (fixo.tipo === undefined || (tipos ?? []).includes(fixo.tipo)))
      .map((fixo): AcrescimoDoDano => ({ nome: fixo.tipo === undefined ? selo.nome : `${selo.nome} (${NOMES_DOS_TIPOS_DE_DANO[fixo.tipo]})`, valor: fixo.valor }))
  })
}

/** Pedido de 30/11/2026: o dano em número que os selos de QUEM BATE somam no que ele causa ("causa −5"). Nenhum: lista vazia. */
export function acrescimosDoDanoCausado(selos: readonly SeloQueMexeNoDano[] | undefined, atacanteTokenId: string): AcrescimoDoDano[] {
  return (selos ?? []).flatMap((selo) => {
    const valor = selo.tokenId === atacanteTokenId ? (regrasDoSelo(selo)?.danoCausadoFixo ?? 0) : 0
    return valor === 0 ? [] : [{ nome: `${selo.nome} (de quem bate)`, valor }]
  })
}

/** O dano depois das % com os acréscimos em número (nunca abaixo de 0). Sem acréscimo: o MESMO número. */
export function danoComOsAcrescimos(dano: number, acrescimos: readonly AcrescimoDoDano[]): number {
  return acrescimos.length === 0 ? dano : Math.max(0, dano + acrescimos.reduce((soma, acrescimo) => soma + acrescimo.valor, 0))
}

/** "Agarrado +10, Fraco (de quem bate) −5": o pedaço do registro. Nenhum = vazio. */
export function notaDosAcrescimos(acrescimos: readonly AcrescimoDoDano[]): string {
  return acrescimos.map(({ nome, valor }) => `${nome} ${valor < 0 ? `−${-valor}` : `+${valor}`}`).join(', ')
}

/** O teto do aumento (a redução negativa): toma no máximo o triplo (+200%). */
const AUMENTO_MAX = 200

/** O que sobra de 1 depois das reduções, uma depois da outra (−20% e −10% = 0,72). O aumento do selo (porcento negativo) multiplica para cima. */
function fatorQueSobra(reducoes: readonly ReducaoDoDano[]): number {
  return reducoes.reduce((fator, reducao) => (fator * (100 - Math.min(100, Math.max(-AUMENTO_MAX, reducao.porcento)))) / 100, 1)
}

/** O dano que chega com as reduções, arredondado (como a forma sempre fez). Sem redução: o MESMO número. */
export function danoComAsReducoes(dano: number, reducoes: readonly ReducaoDoDano[]): number {
  return reducoes.length === 0 ? dano : Math.max(0, Math.round(dano * fatorQueSobra(reducoes)))
}

/** Quanto sai no total, em porcento (−20% e −10% = 28). */
export function porcentoDasReducoes(reducoes: readonly ReducaoDoDano[]): number {
  return Math.round((1 - fatorQueSobra(reducoes)) * 100)
}

/** "Resiliente", "Resiliente e Determinação": os nomes, para o registro. */
export function nomesDasReducoes(reducoes: readonly ReducaoDoDano[]): string {
  const nomes = reducoes.map((reducao) => reducao.nome)
  return nomes.length <= 1 ? (nomes[0] ?? '') : `${nomes.slice(0, -1).join(', ')} e ${nomes[nomes.length - 1] ?? ''}`
}

/** "Resiliente −20% e Determinação −10% (HP abaixo da metade)": o aviso da tela; sem redução, vazio. */
export function avisoDasReducoes(reducoes: readonly ReducaoDoDano[]): string {
  const partes = reducoes.map((reducao) => `${reducao.nome} −${reducao.porcento}%${reducao.nome === 'Determinação' ? ' (HP abaixo da metade)' : ''}`)
  return partes.length <= 1 ? (partes[0] ?? '') : `${partes.slice(0, -1).join(', ')} e ${partes[partes.length - 1] ?? ''}`
}
