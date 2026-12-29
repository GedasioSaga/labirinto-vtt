import { quemEncantou } from '../batalha/condicoes'
import { quemDaOLadoNaBatalha, quemLutaPeloDono, type QuemLutaNosTurnos } from '../batalha/equipes'
import { seguraDePe, type TurnosDaCena } from '../batalha/turnos'
import type { SistemaDeRpg } from '../sistemaDeRpg'
import { recursoDeVida, vidaDoPersonagem } from '../vidaDaFicha'
import type { LadoDaLuta, LadoDoTreino, LutadoresDaLuta, MesaDaLuta, VagaDaLuta } from './mesaEmMemoria'

/**
 * O FIM DA LUTA DE TREINO (LOBBY v2, fatia T2 de
 * docs/planos/lobby-jogadores-2026-11-05.md §8.2): depois de cada passo, a
 * luta acabou? Quatro jeitos de acabar:
 *  - vitória de um lado: o outro não tem ninguém de pé;
 *  - todos caídos: os dois lados ficaram sem ninguém de pé no mesmo passo
 *    (empate);
 *  - tempo: passou do teto de rodadas ou de passos sem ninguém vencer (o
 *    empate por tempo; o teto é quem chama que dá, e é ele que garante que a
 *    luta automática sempre para).
 * Cair vale antes do tempo: o golpe que derruba o último no passo do teto é
 * vitória, não tempo. Relógio torto (rodada ou passos que não são inteiro de
 * 0 em diante, como NaN) também é tempo: com ele as comparações com o teto
 * dariam sempre falso e a luta nunca pararia.
 *
 * Caído = a vida da cópia em 0, pela mesma leitura da barra e do "Passar a
 * vez" (`recursoDeVida` + `vidaDoPersonagem`, como `tokensCaidos` em
 * `lib/batalha/turnos.ts`). Cópia sem vida legível (sistema sem recurso de
 * vida, máximo abaixo de 1) nunca cai: na dúvida ela luta, e a luta acaba por
 * tempo. Cópia que sumiu da mesa não luta: conta como fora; a vaga que saiu
 * da luta (`fora`, a conta sumiu na luta v4) também.
 *
 * N LADOS (Arena multijogador, fatia F2): vence o único lado com alguém de
 * pé; ninguém de pé = todos caídos; o tempo pelos mesmos tetos. Com 2 lados
 * é a mesma conta de sempre.
 *
 * Puro: sem store.
 */

/** Os tetos da luta. Inteiros de 1 em diante. */
export interface TetosDaLuta {
  /** A última rodada que ainda se joga: a rodada seguinte já é tempo. */
  rodadas: number
  /** Quantos passos a luta dá no máximo: com esse tanto dado, é tempo. */
  passos: number
}

/** Onde a luta está: a rodada da ordem (`TurnosDaCena.rodada`) e os passos dados até agora. */
export interface RelogioDaLuta {
  rodada: number
  passos: number
}

export type FimDaLuta<L extends LadoDaLuta = LadoDoTreino> =
  | { tipo: 'vitoria'; vencedor: L }
  | { tipo: 'todosCaidos' }
  | { tipo: 'tempo'; teto: 'rodadas' | 'passos' }

/** O que o fim lê da mesa: as vagas, as cópias de agora e o sistema. */
export type MesaParaOFim<L extends LadoDaLuta = LadoDoTreino> = Pick<MesaDaLuta<L>, 'vagas' | 'personagens' | 'sistema'> & {
  /** A peça "De pé": as quedas de agora (quem está de pé com 0 de vida ainda luta). Quem as põe é o `noLadoDeAgora`. */
  quedas?: () => TurnosDaCena['quedas']
}

/** A leitura do fim sobre os lutadores guardados (o estado do duelo e da luta v4), sem montar a mesa inteira. */
export function mesaDosLutadores<L extends LadoDaLuta>(sistema: SistemaDeRpg | null, lutadores: LutadoresDaLuta<L>): MesaParaOFim<L> {
  return { vagas: () => lutadores.vagas, personagens: () => lutadores.personagens, sistema: () => sistema }
}

/** O que o lado de agora lê dos turnos: os selos (o "Luta por quem pôs") e os invocados (o quem pôs que é invocado). */
export type TurnosDoLado = Pick<QuemLutaNosTurnos, 'selos' | 'invocados'> & Pick<TurnosDaCena, 'quedas'>

/**
 * L6 do laboratório (LAD): o lado em que a vaga luta agora: o de quem a encantou ou ergueu (o "Luta por quem pôs", a mesma
 * regra do host em `quemLutaPeloDono`), ou o dela. L6c: salto a salto (`quemDaOLadoNaBatalha`): o encantado por quem foi
 * encantado segue o último, e o encantado por um invocado segue a vaga do dono dele. Quem pôs sem vaga na luta não muda nada.
 */
export function ladoNaLutaDaVaga<L extends string>(vagas: readonly { lado: L; personagemId: string; tokenId: string }[], turnos: TurnosDoLado, vaga: { lado: L; personagemId: string; tokenId: string }): L {
  return vagaQueComanda(vagas, turnos, vaga).lado
}

/**
 * W1b do balanceador (decisão 17): a vaga que comanda agora a vez e a reação de `vaga`: a de quem a encantou ou ergueu (o
 * mesmo salto a salto do `ladoNaLutaDaVaga`), ou ela mesma. O duelo do site e a luta v4 dão a jogada do encantado e do
 * erguido com carta própria à conta dessa vaga, como a carta do bando já é de quem ergueu.
 */
export function vagaQueComanda<V extends { personagemId: string; tokenId: string }>(vagas: readonly V[], turnos: TurnosDoLado, vaga: V): V {
  if (quemEncantou(turnos.selos, vaga.tokenId) === null) return vaga
  const porQuem = quemDaOLadoNaBatalha(vaga.personagemId, quemLutaPeloDono({ ...turnos, cartas: vagas }))
  return vagas.find((outra) => outra.personagemId === porQuem) ?? vaga
}

/**
 * W1b (decisões 17 e 19 do balanceador): a conta que joga a vaga agora na luta v4: a da vaga de quem a encantou ou ergueu
 * (`vagaQueComanda`), enquanto essa vaga ainda luta; senão a dela. Quem pôs e saiu da luta não leva a ficha junto: ela
 * volta à conta de sempre, para a vez dela não ficar parada sem ninguém que a jogue. A jogada, o robô e a vista leem daqui.
 */
export function contaQueComanda(vagas: readonly VagaDaLuta[], turnos: TurnosDoLado, vaga: VagaDaLuta): string | undefined {
  const dona = vagaQueComanda(vagas, turnos, vaga)
  return dona.fora === true ? vaga.contaId : dona.contaId
}

/**
 * L6c (f): a mesa do fim com cada vaga no lado em que luta agora (`ladoNaLutaDaVaga`), lidos os turnos a cada leitura. A
 * luta automática, o duelo do site e a luta v4 contam o fim por aqui: o lado que só tem de pé o encantado do outro já perdeu.
 */
export function noLadoDeAgora<L extends LadoDaLuta>(mesa: MesaParaOFim<L>, turnos: () => TurnosDoLado | undefined): MesaParaOFim<L> {
  return {
    ...mesa,
    quedas: () => turnos()?.quedas,
    vagas: () => {
      const vagas = mesa.vagas()
      const deAgora = turnos()
      return deAgora === undefined || (deAgora.selos ?? []).length === 0 ? vagas : vagas.map((vaga) => ({ ...vaga, lado: ladoNaLutaDaVaga(vagas, deAgora, vaga) }))
    },
  }
}

function tetoValido(valor: number): boolean {
  return Number.isSafeInteger(valor) && valor >= 1
}

/** A rodada ou os passos do relógio: inteiro de 0 em diante. */
function contagemValida(valor: number): boolean {
  return Number.isSafeInteger(valor) && valor >= 0
}

/** Quantas cópias de cada lado que tem vaga estão de pé agora, na ordem das vagas. */
export function dePeNosLados<L extends LadoDaLuta>(mesa: MesaParaOFim<L>): Map<L, number> {
  const recurso = recursoDeVida(mesa.sistema())
  const porId = new Map(mesa.personagens().map((personagem) => [personagem.id, personagem]))
  const dePe = new Map<L, number>()
  const quedas = mesa.quedas?.()
  for (const vaga of mesa.vagas()) {
    const antes = dePe.get(vaga.lado) ?? 0
    dePe.set(vaga.lado, antes)
    const copia = porId.get(vaga.personagemId)
    if (copia === undefined || vaga.fora === true) continue
    const vida = recurso === null ? null : vidaDoPersonagem(copia, recurso)
    if (vida === null || vida.atual > 0 || seguraDePe(quedas, vaga.personagemId)) dePe.set(vaga.lado, antes + 1)
  }
  return dePe
}

/**
 * Como a luta acabou, ou `null` se ela continua. Teto que não é inteiro de 1
 * em diante = `RangeError`: com ele a luta automática nunca pararia. Relógio
 * torto = tempo (no teto do campo torto), não erro: o teto vem de quem chama e
 * é conferido antes da luta; o relógio é o estado da luta em curso (no duelo,
 * gravado no servidor), e o erro travaria cada jogada sem nunca acabar a luta.
 */
export function fimDaLuta<L extends LadoDaLuta = LadoDoTreino>(mesa: MesaParaOFim<L>, relogio: RelogioDaLuta, tetos: TetosDaLuta): FimDaLuta<L> | null {
  if (!tetoValido(tetos.rodadas) || !tetoValido(tetos.passos)) throw new RangeError(`tetos da luta inválidos: ${tetos.rodadas} rodadas, ${tetos.passos} passos`)
  const ladosDePe = [...dePeNosLados(mesa)].filter(([, quantos]) => quantos > 0).map(([lado]) => lado)
  const [unico] = ladosDePe
  if (unico === undefined) return { tipo: 'todosCaidos' }
  if (ladosDePe.length === 1) return { tipo: 'vitoria', vencedor: unico }
  if (!contagemValida(relogio.rodada) || relogio.rodada > tetos.rodadas) return { tipo: 'tempo', teto: 'rodadas' }
  if (!contagemValida(relogio.passos) || relogio.passos >= tetos.passos) return { tipo: 'tempo', teto: 'passos' }
  return null
}
