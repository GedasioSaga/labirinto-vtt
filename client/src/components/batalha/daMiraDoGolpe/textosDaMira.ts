/**
 * OS TEXTOS E AS NOTAS DA MIRA: os turnos do selo, o lado do alvo, a nota da reação, o dano dividido, a cor das casas
 * do golpe, a ação da mira que vai à mesa e o marcar e desmarcar na lista com teto. Saíram de `MiraDoGolpe.tsx` no corte
 * da Fase 3; a mira reexporta o que exportava, então importe de lá, como sempre.
 */

import { ALVOS_MAX } from '../../../lib/batalha/combate'
import { dividirDano } from '../../../lib/batalha/area'
import { corDoAlcance, type CorDoAlcance } from '../../../lib/batalha/alcance/cor'
import type { AcaoDaMira } from '../../../lib/batalha/golpe'
import type { AlvoNaMira, GolpeNaTela } from '../dadosDoMenu'

/** "1 turno", "2 turnos", "até tirar". */
export function textoDosTurnos(turnos: number | null): string {
  return turnos === null ? 'até tirar' : `${turnos} ${turnos === 1 ? 'turno' : 'turnos'}`
}

export const NOTA_SEM_FERIDO_DO_LADO = 'Ninguém do lado de quem usa está ferido. Marque alguém, se quiser.'
const NOTA_DA_REACAO = 'O alvo rola 1d20 para reagir: 10+ defende (metade), 15+ esquiva, 20 contra-ataca; 1 é crítico (×1,5).'
const NOTA_DO_BUFF = 'Buff: ninguém reage. O selo pega em todos que você marcar.'
/** L4 (ACU 5, nº 9b): o golpe certo nos inimigos (a peça "não erra") também não tem reação, mas não é Buff. */
const NOTA_DO_GOLPE_CERTO = 'Não erra: o alvo não reage.'
/** L6d (h): o reviver que mira o inimigo caído (o Erguer): o caído não reage (`reacaoDasPecas`). */
const NOTA_DO_REVIVER_NO_INIMIGO = 'Reviver: o caído não reage. O efeito pega em quem você marcar.'
const NOTA_DO_ITEM = 'Ninguém reage com o d20: o item vale em quem você marcar (o teste, quando ele pede, é rolado ao usar).'
const NOTA_DO_DEBUFF_SEM_DANO = 'O alvo rola 1d20 para reagir: se esquivar ou contra-atacar, o selo não pega.'

/** O botão que manda o golpe: "Lançar", "Lançar em 2 alvos" e, com alguém fora das casas, "Lançar em 2 alvos · 1 fora" (B27). */
export function textoDoBotaoDeLancar(verbo: string, marcados: number, fora: number): string {
  const quantos = marcados > 1 ? `${verbo} em ${marcados} alvos` : verbo
  return fora === 0 ? quantos : `${quantos} · ${fora} fora`
}

/** D8: o lado do alvo em palavra ("você", "aliado", "outro lado"). */
export function textoDoLado(alvo: AlvoNaMira, doMestre: boolean): string {
  if (alvo.lado === 'eu') return doMestre ? 'quem usa' : 'você'
  return alvo.lado === 'aliado' ? 'aliado' : 'outro lado'
}

/** A nota do pé da mira: se o alvo reage, como `alvosDoGolpe` (golpe.ts) decide. `semDano` = o da opção escolhida. */
export function notaDaReacao(golpe: GolpeNaTela, semReacao: boolean, semDano: boolean): string {
  // Fase 8: o item não é Buff: ninguém reage, e o efeito vale em quem foi marcado (o teste da granada é rolado ao usar).
  if (golpe.reacao === 'nunca' && golpe.vagaId !== undefined) return NOTA_DO_ITEM
  if (golpe.reacao === 'nunca' && golpe.contraInimigos === true && golpe.reviver === true) return NOTA_DO_REVIVER_NO_INIMIGO
  // 'Ficou da 9b-ACU' (h): também o golpe certo em todos (`golpeCerto`).
  if (golpe.reacao === 'nunca' && (golpe.contraInimigos === true || golpe.golpeCerto === true)) return NOTA_DO_GOLPE_CERTO
  if (golpe.reacao === 'nunca') return NOTA_DO_BUFF
  if (semReacao) return golpe.overload ? 'Overload: o alvo não reage.' : 'Surpresa: o alvo não reage.'
  if (semDano) return golpe.reacao === 'sempre' ? NOTA_DO_DEBUFF_SEM_DANO : 'Sem dano: o alvo não reage.'
  return NOTA_DA_REACAO
}

/** F2 (fatia F, Lua Incandescente): a nota do dano dividido ("71 ÷ 3 = 23 em cada"), com a mesma conta do host. */
export function textoDoDanoDividido(base: number | null, alvos: number, teto: number): string {
  const cada = base === null ? null : dividirDano(base, alvos, teto)
  if (base === null || alvos < 1) return `O dano se divide entre os marcados (até ${teto}).`
  if (cada === null) return `No máximo ${teto} alvos: desmarque ${alvos - teto}.`
  return alvos === 1 ? `Um alvo só: toma ${base} (o dano se divide entre até ${teto}).` : `O dano se divide: ${base} ÷ ${alvos} = ${cada} em cada.`
}

/** Fase E do alcance: a cor das casas pelo classificador único; o golpe que dá dano pinta como o Atacar. */
export function corDoGolpe(golpe: GolpeNaTela, semDano: boolean): CorDoAlcance {
  return corDoAlcance(golpe.tipo !== 'atacar' && semDano ? { tipo: 'cartao', dano: { tipo: 'semDano' } } : { tipo: 'atacar' })
}

/** Fase D do alcance: a ação que a mira manda à mesa (só o id; o host tira a forma do cartão dele), como `pedidoDoGolpe`. */
export function acaoDaMiraDoGolpe(golpe: GolpeNaTela): AcaoDaMira | null {
  if (golpe.vagaId !== undefined) return { tipo: 'item', vagaId: golpe.vagaId }
  if (golpe.tipo === 'atacar') return { tipo: 'atacar', armaId: golpe.armaId }
  return golpe.cartaoId === null ? null : { tipo: 'habilidade', cartaoId: golpe.cartaoId }
}

/** Marca ou desmarca `tokenId`; com o teto de 1 alvo, marcar outro troca (como escolher numa lista de um). */
export function alternarNaLista(antes: readonly string[], tokenId: string, tetoDeAlvos: number | undefined): readonly string[] {
  if (antes.includes(tokenId)) return antes.filter((id) => id !== tokenId)
  return tetoDeAlvos === 1 ? [tokenId] : [...antes, tokenId].slice(-ALVOS_MAX)
}
