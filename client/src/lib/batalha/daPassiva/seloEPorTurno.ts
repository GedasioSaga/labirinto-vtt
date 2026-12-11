/**
 * O selo que o Ativar da passiva sugere (o nome curto, os turnos e os mods do Efeito), o alvo padrão,
 * o efeito "a cada turno" do Aplicar (HP, SP e mods que somam no mesmo selo) e o selo de cada opção do
 * Ativar. M2: a montada que liga à mão tira tudo isso da peça. Saiu de `passivas.ts` no corte da
 * Fase 3; a fachada reexporta tudo, então importe de lá, como sempre.
 */

import type { Ajuste } from '../../ajusteDaFicha'
import { numeroDaFicha, type CartaoDaFicha, type Personagem } from '../../personagem'
import type { SistemaDeRpg } from '../../sistemaDeRpg'
import { DANO_MAX, MODS_POR_SELO_MAX, NOME_DO_SELO_MAX, type ModDoSelo, type SeloPedido } from '../combate'
import { cartaoDaVariante, type VarianteDaHabilidade } from '../escolhaEEvolucao'
import { normalizar } from '../formula'
import { CAMPO_DA_ACAO, CAMPO_DO_EFEITO, CAMPO_DO_TEMPO, recursoDoCusto } from '../leituraDaFicha'
import { ligadaDoCartao, type PassivaLigadaDasPecas } from '../mecanica/leitura'
import { atributoNoMotor, type ModDaForma, type PecaLigada } from '../mecanica/pecas'
import { ehNomeDeSelo, lerDuracao, lerMods, textoDoMod } from '../selos'

/** "a cada turno", "no início de cada turno", "por turno", "toda rodada". "por 2 turnos" é duração, não repetição. */
const SINAL_DO_POR_TURNO = /\b(?:a cada|cada|todo|toda|todos os|todas as|por) (?:turnos?|rodadas?)\b/
/** "recupera 30 de HP", "cura 20 de vida", "ganha 15 de SP". */
const RECURSO_QUE_SOMA = /\b(?:recuper|cur|regener|ganh|receb|restaur|recobr)\w* (?:mais )?(\d{1,7}) ?(?:pontos? )?(?:(?:de|em) )?(hp|vida|pv|sp)\b/
/** "perde 10 de HP", "gasta 15 de SP". */
const RECURSO_QUE_TIRA = /\b(?:perd|gast|consom)\w* (\d{1,7}) ?(?:pontos? )?(?:de )?(hp|vida|pv|sp)\b/

/** As frases de um texto (o efeito por turno vem numa frase; o imediato, nas outras). */
function frasesDe(texto: string): string[] {
  return texto.split(/[.;\n]+/).map((frase) => frase.trim()).filter((frase) => frase.length > 0)
}

function ehPorTurno(frase: string): boolean {
  return SINAL_DO_POR_TURNO.test(normalizar(frase))
}

/** Onde o selo da passiva vai por padrão: no dono, ou num oponente que a tela pede ("escolhendo um oponente"). */
export type AlvoDaPassiva = 'dono' | 'oponente'

const SINAL_DO_OPONENTE = /\bescolhendo (?:um|o|uma|a) (?:oponente|inimigo|alvo)\b|\bcontra (?:um|o) (?:oponente|inimigo)\b/

/** Melodia ("escolhendo um oponente") = oponente; o resto, o dono. A tela deixa trocar. */
export function alvoDaPassiva(cartao: Pick<CartaoDaFicha, 'campos'> & Partial<Pick<CartaoDaFicha, 'mecanica'>>): AlvoDaPassiva {
  // M2: a montada que liga à mão: o alvo "si" fica no dono; o resto, no oponente escolhido no Ativar.
  const ligada = ligadaDoCartao(cartao)
  if (ligada !== null) return ligada.mecanica.alvo.quem === 'si' ? 'dono' : 'oponente'
  const textos = [cartao.campos[CAMPO_DO_EFEITO] ?? '', cartao.campos[CAMPO_DA_ACAO] ?? '']
  return textos.some((texto) => SINAL_DO_OPONENTE.test(normalizar(texto))) ? 'oponente' : 'dono'
}

/** A palavra de ligação que o corte deixa pendurada no fim ("Melodia de todas as"). */
const LIGACAO_NO_FIM = /\s+(?:de|da|do|das|dos|e|a|o|as|os|em|no|na|nos|nas|com|para|por)$/i

/**
 * O nome que cabe na pílula: sem parênteses ("(Passiva)"), cortado na palavra
 * dentro do teto e sem ligação pendurada ("Melodia de todas as coisas" =
 * "Melodia de todas"). Nada sobra: "Passiva".
 */
function nomeDoSeloDaPassiva(nome: string): string {
  const limpo = nome.replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim()
  if (limpo.length <= NOME_DO_SELO_MAX && ehNomeDeSelo(limpo)) return limpo
  const corte = limpo.slice(0, NOME_DO_SELO_MAX + 1)
  const espaco = corte.lastIndexOf(' ')
  let curto = (espaco > 0 ? corte.slice(0, espaco) : corte.slice(0, NOME_DO_SELO_MAX)).trim()
  while (LIGACAO_NO_FIM.test(curto)) curto = curto.replace(LIGACAO_NO_FIM, '')
  return ehNomeDeSelo(curto) ? curto : 'Passiva'
}

/**
 * O selo que Ativar sugere (pílula dourada, editável na tela): o nome curto
 * da passiva, os turnos de "por N turnos" (sem número = até desligar) e os
 * mods do Efeito, SEM as frases "a cada turno" (essas são do Aplicar).
 * Fortaleza (Efeito "Passiva") = Fortaleza, sem mods; os +10 de FOR vêm a
 * cada Aplicar.
 */
export function seloDaPassiva(cartao: Pick<CartaoDaFicha, 'nome' | 'campos'> & Partial<Pick<CartaoDaFicha, 'mecanica'>>, sistema: SistemaDeRpg): SeloPedido {
  const ligada = ligadaDoCartao(cartao)
  if (ligada !== null) return seloDaLigada(ligada, cartao.nome)
  const imediato = frasesDe(cartao.campos[CAMPO_DO_EFEITO] ?? '')
    .filter((frase) => !ehPorTurno(frase))
    .join('. ')
  const mods = lerMods(imediato, sistema)
  const selo: SeloPedido = { nome: nomeDoSeloDaPassiva(cartao.nome), turnos: lerDuracao(imediato, cartao.nome)?.turnos ?? null }
  return mods.length === 0 ? selo : { ...selo, mods }
}

/** Um recurso que o efeito por turno mexe: HP ou SP, com sinal. */
export interface RecursoDoPorTurno {
  recurso: 'hp' | 'sp'
  delta: number
}

/** O que a passiva repete a cada turno: recursos (cura, gasto) e mods que se somam ao selo dela. */
export interface EfeitoPorTurno {
  recursos: readonly RecursoDoPorTurno[]
  mods: readonly ModDoSelo[]
}

function recursoDoPorTurno(normal: string): RecursoDoPorTurno | null {
  const soma = RECURSO_QUE_SOMA.exec(normal)
  const tira = RECURSO_QUE_TIRA.exec(normal)
  const achado = soma ?? tira
  const valor = Number.parseInt(achado?.[1] ?? '', 10)
  if (achado === null || !(valor > 0) || valor > DANO_MAX) return null
  return { recurso: achado[2] === 'sp' ? 'sp' : 'hp', delta: soma === null ? -valor : valor }
}

/**
 * O efeito "a cada turno" (sugestão do Aplicar): as frases com "a cada
 * turno", "no início de cada turno" ou "por turno" do Efeito, do Tempo e dos
 * extras. Um recurso de cada (HP, SP) e um mod por alvo, o primeiro.
 * Fortaleza ("recupera 30 de HP no início de cada turno", "vai ganhando 10
 * de força a cada turno") = HP +30, FOR +10. `null` = nada a repetir.
 */
export function efeitoPorTurno(cartao: Pick<CartaoDaFicha, 'campos' | 'extras'> & Partial<Pick<CartaoDaFicha, 'mecanica'>>, sistema: SistemaDeRpg): EfeitoPorTurno | null {
  const ligada = ligadaDoCartao(cartao)
  if (ligada !== null) return porTurnoDaLigada(ligada.peca)
  const textos = [cartao.campos[CAMPO_DO_EFEITO] ?? '', cartao.campos[CAMPO_DO_TEMPO] ?? '', ...cartao.extras.map((extra) => extra.valor)]
  const recursos: RecursoDoPorTurno[] = []
  const mods: ModDoSelo[] = []
  for (const frase of textos.flatMap(frasesDe).filter(ehPorTurno)) {
    const recurso = recursoDoPorTurno(normalizar(frase))
    if (recurso !== null && !recursos.some((outro) => outro.recurso === recurso.recurso)) recursos.push(recurso)
    for (const mod of lerMods(frase, sistema)) if (!mods.some((outro) => outro.alvo === mod.alvo)) mods.push(mod)
  }
  if (recursos.length === 0 && mods.length === 0) return null
  return { recursos, mods: mods.slice(0, MODS_POR_SELO_MAX) }
}

function comSinal(numero: number): string {
  return numero < 0 ? String(numero) : `+${numero}`
}

/** "HP +30, FOR +10": o efeito por turno no lembrete e na linha do registro. */
export function textoDoPorTurno(efeito: EfeitoPorTurno, sistema: SistemaDeRpg | null): string {
  const recursos = efeito.recursos.map((parte) => {
    const recurso = sistema === null ? null : recursoDoCusto(sistema, parte.recurso)
    return `${recurso?.nome ?? parte.recurso.toUpperCase()} ${comSinal(parte.delta)}`
  })
  return [...recursos, ...efeito.mods.map((mod) => textoDoMod(mod, sistema))].join(', ')
}

/** Os ajustes de HP/SP do Aplicar (a cura para no máximo em `aplicarAjustes`; o gasto, no 0). */
export function ajustesDoPorTurno(personagem: Personagem, sistema: SistemaDeRpg, efeito: EfeitoPorTurno): Ajuste[] {
  return efeito.recursos.flatMap((parte): Ajuste[] => {
    const recurso = recursoDoCusto(sistema, parte.recurso)
    if (recurso === null) return []
    return [{ parte: 'recurso', chave: recurso.id, valor: Math.max(0, numeroDaFicha(personagem.recursos, recurso.id) + parte.delta) }]
  })
}

/** Os mods do selo com os do Aplicar somados por alvo (FOR +10 e FOR +10 = FOR +20), no teto; soma 0 sai. */
export function modsSomados(antes: readonly ModDoSelo[] | undefined, mais: readonly ModDoSelo[]): ModDoSelo[] {
  const porAlvo = new Map<string, number>()
  for (const mod of [...(antes ?? []), ...mais]) porAlvo.set(mod.alvo, (porAlvo.get(mod.alvo) ?? 0) + mod.delta)
  return [...porAlvo.entries()]
    .map(([alvo, delta]) => ({ alvo, delta: Math.max(-DANO_MAX, Math.min(DANO_MAX, delta)) }))
    .filter((mod) => mod.delta !== 0)
    .slice(0, MODS_POR_SELO_MAX)
}

/** M2: os mods da peça Liga à mão no nome do motor. */
function modsDaLigada(mods: readonly ModDaForma[]): ModDoSelo[] {
  return mods.map((mod) => ({ alvo: atributoNoMotor(mod.atributo), delta: mod.valor }))
}

/** M2: o selo principal (até desligar): o nome e os mods fixos do 1º selo dos Efeitos; sem ele, o nome curto da passiva. */
function seloDaLigada(ligada: PassivaLigadaDasPecas, nomeDaPassiva: string): SeloPedido {
  const efeito = ligada.mecanica.efeitos.find((candidato) => candidato.tipo === 'selo')
  if (efeito === undefined || efeito.tipo !== 'selo') return { nome: nomeDoSeloDaPassiva(nomeDaPassiva), turnos: null }
  const mods = (efeito.mods ?? []).flatMap((mod): ModDoSelo[] => ('fixo' in mod.delta ? [{ alvo: mod.alvo, delta: mod.delta.fixo }] : []))
  const selo: SeloPedido = { nome: efeito.nome, turnos: null }
  return mods.length === 0 ? selo : { ...selo, mods }
}

/** M2: o Aplicar do começo da vez: HP e SP (nessa ordem, como o texto dá) e os mods que somam no MESMO selo. */
function porTurnoDaLigada(peca: PecaLigada): EfeitoPorTurno | null {
  const vez = peca.aCadaVez
  if (vez === undefined) return null
  const recursos: RecursoDoPorTurno[] = []
  if (vez.hp !== 0) recursos.push({ recurso: 'hp', delta: vez.hp })
  if (vez.sp !== 0) recursos.push({ recurso: 'sp', delta: vez.sp })
  return { recursos, mods: modsDaLigada(vez.mods) }
}

/**
 * O selo que o Ativar põe com a opção escolhida (`null` ou a principal = o da passiva). M2: na que liga à mão, a opção leva
 * o MESMO nome e só os mods dela; na de texto, o selo lido do texto da opção (Tipos de habilidade F4).
 */
export function seloDaOpcaoDaPassiva(cartao: CartaoDaFicha, variante: VarianteDaHabilidade | null, sistema: SistemaDeRpg): SeloPedido {
  if (variante === null || variante.principal) return seloDaPassiva(cartao, sistema)
  const ligada = ligadaDoCartao(cartao)
  if (ligada === null) return seloDaPassiva(cartaoDaVariante(cartao, variante), sistema)
  const opcao = (ligada.peca.opcoes ?? []).find((candidata) => candidata.nome === variante.chave)
  const selo: SeloPedido = { nome: seloDaLigada(ligada, cartao.nome).nome, turnos: null }
  return opcao === undefined || opcao.mods.length === 0 ? selo : { ...selo, mods: modsDaLigada(opcao.mods) }
}
