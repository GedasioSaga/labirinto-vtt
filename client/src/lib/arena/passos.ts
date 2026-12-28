import { ultimaLinhaQueSeDesfaz } from '../../regras/batalha/desfazerAUltima'
import type { Casa } from '../batalha/area'
import type { LinhaDoRegistro, ParteDaFicha } from '../batalha/registro'
import type { TurnosDaCena } from '../batalha/turnos'
import type { ZonaDaBatalha } from '../batalha/combate'
import type { AjustesDoBoneco, SessaoDaArena } from './tipos'

/**
 * O DESFAZER DA ARENA (pedido do dono de 02/11/2026: "na arena de teste ter a parte de desfazer"; resposta: "Botão no topo
 * + Ctrl+Z"). O golpe, a vez e os ajustes já têm linha no registro, e a linha se desfaz. Andar e virar a ficha não têm:
 * ficam numa pilha à parte. O Desfazer volta o mais novo dos dois, então ele anda para trás na ordem em que tudo aconteceu.
 *
 * O molde é a arena do Dragon Ball (`stores/arenaDBTStore.ts`). Puro: sem store.
 */

/** Quantos passos a pilha guarda: mais que uma luta inteira de teste. */
const PASSOS_MAX = 200

interface Ponto {
  x: number
  y: number
}

/** Uma peça que saiu de `de` e parou em `para`. Só volta se ainda está em `para`. */
export interface Andou {
  de: Ponto
  para: Ponto
}

export type PassoDaArena =
  | {
      tipo: 'andar'
      /** Quem o mestre arrastou. */
      tokenId: string
      /** Quem andou, com quem foi arrastado junto pelo agarrão. */
      fichas: readonly (Andou & { tokenId: string })[]
      /** O Judge: o corpo do boneco que andou, ou o árbitro que saiu da frente. `null` = ficou onde estava. */
      judge: Andou | null
      /** O caminho e a trilha de antes (`undefined` = ainda não tinha andado nesta contagem). */
      caminho: number | undefined
      trilha: readonly Casa[] | undefined
      /** Quem estava dentro de cada zona antes: voltar para dentro não é entrar de novo (testaria outra vez). */
      dentroDasZonas: Readonly<Record<string, readonly string[]>>
      /** O que somou no "Mov" da carta da vez; `null` = andou fora da vez. */
      gasto: { chave: string; blocos: number } | null
      /** As linhas que o andar escreveu (quem foi arrastado, a armadilha, o ataque de oportunidade): saem com ele. */
      linhas: readonly string[]
      apos: number
    }
  | { tipo: 'virar'; tokenId: string; antes: number | undefined; apos: number }

/** O ajuste do Judge que uma linha do registro conta: os números de antes e de depois dela. */
export interface AjusteNoRegistro {
  antes: AjustesDoBoneco
  depois: AjustesDoBoneco
}

/** O que o Desfazer da Arena volta agora, com o texto que a tela diz antes de o mestre clicar. */
export type ProximoDesfazer = { tipo: 'passo'; passo: PassoDaArena; texto: string } | { tipo: 'linha'; linhaId: string; texto: string }

export function comPasso(passos: readonly PassoDaArena[], passo: PassoDaArena): PassoDaArena[] {
  return [...passos, passo].slice(-PASSOS_MAX)
}

/** De onde até onde a peça foi; `null` = ficou no lugar (ou não estava na grade). */
export function andouDe(de: Ponto | undefined, para: Ponto | undefined): Andou | null {
  return de === undefined || para === undefined || (de.x === para.x && de.y === para.y) ? null : { de: { x: de.x, y: de.y }, para: { x: para.x, y: para.y } }
}

/** As fichas que saíram do lugar entre as duas listas (as mesmas fichas, na mesma ordem). */
export function quemAndou(antes: readonly (Ponto & { id: string })[], depois: readonly (Ponto & { id: string })[]): (Andou & { tokenId: string })[] {
  return depois.flatMap((ficha, indice) => {
    const andou = andouDe(antes[indice], ficha)
    return andou === null ? [] : [{ tokenId: ficha.id, ...andou }]
  })
}

/** O "Mov" que o andar somou na carta da vez, lido da diferença; `null` = nada (andou fora da vez). */
export function gastoDoAndar(antes: TurnosDaCena, depois: TurnosDaCena): { chave: string; blocos: number } | null {
  for (const [chave, gasto] of Object.entries(depois.gastos)) {
    const blocos = gasto.blocos - (antes.gastos[chave]?.blocos ?? 0)
    if (blocos > 0) return { chave, blocos }
  }
  return null
}

/** Os turnos com o que o andar mudou de volta: o "Mov" da carta e quem estava dentro de cada zona. O resto volta pelas linhas dele. */
export function turnosAntesDoAndar(turnos: TurnosDaCena, passo: Extract<PassoDaArena, { tipo: 'andar' }>): TurnosDaCena {
  const { gasto, dentroDasZonas } = passo
  const daCarta = gasto === null ? undefined : turnos.gastos[gasto.chave]
  const gastos = gasto === null || daCarta === undefined ? turnos.gastos : { ...turnos.gastos, [gasto.chave]: { ...daCarta, blocos: Math.max(0, daCarta.blocos - gasto.blocos) } }
  const zonas = turnos.zonas?.map((zona): ZonaDaBatalha => (Object.hasOwn(dentroDasZonas, zona.id) ? { ...zona, dentro: dentroDasZonas[zona.id] } : zona))
  return zonas === undefined ? { ...turnos, gastos } : { ...turnos, gastos, zonas }
}

function textoDoPasso(passo: PassoDaArena, sessao: Pick<SessaoDaArena, 'tokens'>): string {
  const nomeDe = (tokenId: string) => sessao.tokens.find((token) => token.id === tokenId)?.name.trim() || 'Ficha'
  if (passo.tipo === 'virar') return `${nomeDe(passo.tokenId)} virou`
  const arrastados = passo.fichas.filter((ficha) => ficha.tokenId !== passo.tokenId).map((ficha) => nomeDe(ficha.tokenId))
  return arrastados.length === 0 ? `${nomeDe(passo.tokenId)} andou` : `${nomeDe(passo.tokenId)} andou e arrastou ${arrastados.join(', ')}`
}

/**
 * O mais novo entre o topo da pilha e a última linha que se desfaz. `apos` é o `seq` da linha seguinte ao passo: linha
 * com `seq` menor é de antes dele (ou foi o próprio andar que a escreveu). `null` = nada a desfazer nesta luta.
 */
export function proximoDesfazer(sessao: Pick<SessaoDaArena, 'passos' | 'tokens'>, registro: readonly LinhaDoRegistro[]): ProximoDesfazer | null {
  const linha = ultimaLinhaQueSeDesfaz(registro)
  const passo = sessao.passos[sessao.passos.length - 1]
  if (passo !== undefined && (linha === null || linha.seq < passo.apos)) return { tipo: 'passo', passo, texto: textoDoPasso(passo, sessao) }
  return linha === null ? null : { tipo: 'linha', linhaId: linha.id, texto: linha.texto }
}

// ───────────────────────────────────────────────────────────────────────────
// O ajuste do Judge no meio da luta
// ───────────────────────────────────────────────────────────────────────────

/** Os ajustes de `agora` com cada campo que a linha mudou de volta ao de antes, só onde ainda vale o que ela pôs (um ajuste mais novo fica). */
export function ajustesDeVolta(agora: AjustesDoBoneco, { antes, depois }: AjusteNoRegistro): AjustesDoBoneco {
  const volta = <C extends keyof AjustesDoBoneco>(campo: C): AjustesDoBoneco[C] => (agora[campo] === depois[campo] ? antes[campo] : agora[campo])
  return {
    infinito: volta('infinito'),
    hp: volta('hp'),
    escudo: volta('escudo'),
    modificador: volta('modificador'),
    reage: volta('reage'),
    recuperaACadaRodada: volta('recuperaACadaRodada'),
  }
}

function comSinal(valor: number): string {
  return valor > 0 ? `+${valor}` : String(valor)
}

/**
 * "Ajustou o Judge: HP 100 → 250, reação: fica parado". O HP e o Escudo saem do que mudou na ficha (`partes`), e não do
 * campo: o Judge já ferido vai de 60 a 250, mesmo que o campo dissesse 100. Os outros ajustes não moram na ficha.
 * `null` = nada mudou (foi e voltou): não há linha a escrever.
 */
export function textoDoAjusteDoBoneco({ antes, depois }: AjusteNoRegistro, partes: readonly ParteDaFicha[], ids: { vida: string | null; escudo: string | null }): string | null {
  const doRecurso = (id: string | null) => (id === null ? undefined : partes.find((parte) => parte.parte === 'recurso' && parte.chave === id))
  const [vida, escudo] = [doRecurso(ids.vida), doRecurso(ids.escudo)]
  const textos: string[] = []
  if (antes.infinito !== depois.infinito) textos.push(depois.infinito ? 'vida infinita' : `HP ${depois.hp}, sem vida infinita`)
  else if (vida !== undefined) textos.push(`HP ${vida.de} → ${vida.para}`)
  if (escudo !== undefined) textos.push(`Escudo ${escudo.de} → ${escudo.para}`)
  if (antes.modificador !== depois.modificador) textos.push(`modificador da reação ${comSinal(antes.modificador)} → ${comSinal(depois.modificador)}`)
  if (antes.reage !== depois.reage) textos.push(depois.reage === 'parado' ? 'reação: fica parado' : 'reação: rola o d20')
  if ((antes.recuperaACadaRodada === true) !== (depois.recuperaACadaRodada === true)) textos.push(depois.recuperaACadaRodada === true ? 'recupera tudo a cada rodada' : 'não recupera mais a cada rodada')
  return textos.length === 0 ? null : `Ajustou o Judge: ${textos.join(', ')}`
}
