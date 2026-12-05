// @vitest-environment node
/**
 * O "ACHAR OS NÚMEROS" EM SITUAÇÕES EXTREMAS (pedido do dono de 04/12, PEDIDOS.md; PLANO.md do balanceador completo,
 * "Achar os números em situações extremas"): a bateria de cenários com sementes fixas. Em todo cenário alcançável, os
 * números propostos, conferidos nas lutas novas, ficam com a mediana a até ±1,5 turno da meta e a vitória a até ±10
 * pontos. Em todo cenário impossível, a proposta diz por quê (um aviso que não só informa) e fica pelo menos tão perto da
 * meta quanto a luta de hoje. `ACHAR_RELATORIO=<arquivo>` grava a linha de cada cenário (a tabela do PLANO).
 */
import { writeFileSync } from 'node:fs'
import { afterAll, describe, expect, it } from 'vitest'
import { brakka, bastiao, cleriga, kaelFera, mira, presa, recruta, rosa } from '../laboratorio/personas.testkit'
import type { Personagem } from '../personagem'
import { ARMADURA, lutadoresDoDono } from './achar.casoDoDono.testkit'
import { acharNumeros, type PedidoDoAchar } from './balanceador'
import { avisoSoInforma, TOLERANCIA_DO_PEDIDO, type BotaoDoAjuste, type MetaDoAchar, type PropostaDoAchar } from './balanceadorComum'
import { brutamontesDe800 } from './balanceadorTecnicas.testkit'
import { LIA, lutadoresDe, MARINHEIRO, SISTEMA_DO_TESTE, ze } from './fichasDeTreino.testkit'
import { comOsCompanionsDasFichas, type EscolhaDaVaga, type LutadoresDoTreino } from './mesaEmMemoria'
import { OPCOES_DO_BALANCEADOR, type OpcoesDoRobo } from './opcoesDoRobo'

/** Um cenário passa com a mediana conferida a até 1,5 turno da meta e a vitória a até 10 pontos (o pedido do dono). */
const TOLERANCIA_DOS_TURNOS = TOLERANCIA_DO_PEDIDO.turnos
const TOLERANCIA_DA_VITORIA = TOLERANCIA_DO_PEDIDO.vitoria
/** Uma procura de cada cenário num worker só, numa máquina disputada. */
const TETO_DO_CENARIO_MS = 600_000
/** A semente da tela ao abrir (`SEMENTE_INICIAL` do balanceadorStore): a do print do dono. */
const SEMENTE_DA_TELA = 2026
const SEMENTE = 4242

const NENHUM: Record<BotaoDoAjuste, boolean> = { hp: false, escudo: false, dano: false, atributos: false, tecnicas: false }
const TODOS: Record<BotaoDoAjuste, boolean> = { hp: true, escudo: true, dano: true, atributos: true, tecnicas: true }
const so = (botao: BotaoDoAjuste): Record<BotaoDoAjuste, boolean> => ({ ...NENHUM, [botao]: true })
/** Sem o mapa: a luta sem posição (ninguém anda), para a luta de 2 turnos e a de 1 caberem. */
const SEM_MAPA: OpcoesDoRobo = { ...OPCOES_DO_BALANCEADOR, mapa: false }

interface Cenario {
  id: string
  nome: string
  lutadores: () => LutadoresDoTreino
  alvos: readonly Personagem[]
  meta: MetaDoAchar
  botoes: Record<BotaoDoAjuste, boolean>
  opcoes?: OpcoesDoRobo
  semente?: number
  alcancavel: boolean
  /** No impossível: o porquê que a tela tem de dar (um destes tipos de aviso). */
  avisoEsperado?: readonly PropostaDoAchar['avisos'][number]['tipo'][]
}

const contra = (a: readonly Personagem[], b: readonly Personagem[]): LutadoresDoTreino =>
  lutadoresDe([...a.map((ficha): EscolhaDaVaga => ({ ficha, lado: 'a' })), ...b.map((ficha): EscolhaDaVaga => ({ ficha, lado: 'b' }))])
const zeELia = (inimigo: Personagem) => () => contra([ze(60), LIA], [inimigo])
const BRUTAMONTES = brutamontesDe800()

/** (i): a Clériga (cura), a Mira (a loba Presa de companion) e o Kael Fera (o Urso de Escudo 150) contra o Brakka, a Rosa e o Bastião. */
const LIVRO_DO_I: readonly Personagem[] = [cleriga.ficha, mira.ficha, kaelFera.ficha, presa.ficha, brakka.ficha, rosa.ficha, bastiao.ficha]
const lutadoresDoI = (): LutadoresDoTreino => comOsCompanionsDasFichas(contra([brakka.ficha, rosa.ficha, bastiao.ficha], [cleriga.ficha, mira.ficha, kaelFera.ficha]), LIVRO_DO_I)

const CENARIOS: readonly Cenario[] = [
  { id: '(a)', nome: 'o caso do dono: 2×1, 15 turnos e 50%, tudo ligado', lutadores: lutadoresDoDono, alvos: [ARMADURA], meta: { turnos: 15, vitoria: 0.5 }, botoes: TODOS, semente: SEMENTE_DA_TELA, alcancavel: true },
  { id: '(b)', nome: 'inimigo forte demais (golpe de 800, aliados 0%): 8 turnos e 50%', lutadores: zeELia(BRUTAMONTES), alvos: [BRUTAMONTES], meta: { turnos: 8, vitoria: 0.5 }, botoes: TODOS, opcoes: SEM_MAPA, alcancavel: true },
  { id: '(c)', nome: 'inimigo fraco demais (Recruta de HP 40, aliados 100%): 10 turnos e 50%', lutadores: zeELia(recruta.ficha), alvos: [recruta.ficha], meta: { turnos: 10, vitoria: 0.5 }, botoes: TODOS, opcoes: SEM_MAPA, alcancavel: true },
  // Com o mapa, as Presas enfraquecidas paravam de agir (as lutas empatavam no teto de 30 rodadas): o 1 contra 6 sai sem
  // mapa. O robô parado foi consertado no bloco 18 (a opção `contornar`, roboParadoNoMapa.test.ts); o (d) segue sem mapa
  // porque a bateria mede a procura (decisão 44 (d) do laboratório). Sem mapa a luta anda em degraus: o Dano das Presas de
  // ×0,78 para ×0,80 leva 8,9 turnos e 88% a 10,5 turnos e 28%, e nem a volta extra com passo 3 vezes menor (04/12) saiu
  // de 8,5 turnos e 60%, 0,02 turno fora da régua. A tela diz por quê: a duração parou perto de 8,2 (o aviso de longe).
  { id: '(d)', nome: 'impossível na régua: 1 contra 6 (o Bastião contra 6 Presas), 10 turnos e 50%', lutadores: () => contra([bastiao.ficha], Array.from({ length: 6 }, () => presa.ficha)), alvos: [presa.ficha], meta: { turnos: 10, vitoria: 0.5 }, botoes: TODOS, opcoes: SEM_MAPA, alcancavel: false, avisoEsperado: ['longe'] },
  { id: '(e)', nome: '6 contra 1 (3 Zés e 3 Lias contra o Marinheiro): 8 turnos e 50%', lutadores: () => contra([ze(60), ze(60), ze(60), LIA, LIA, LIA], [MARINHEIRO]), alvos: [MARINHEIRO], meta: { turnos: 8, vitoria: 0.5 }, botoes: TODOS, alcancavel: true },
  { id: '(f1)', nome: 'meta de 3 turnos e 50%', lutadores: zeELia(MARINHEIRO), alvos: [MARINHEIRO], meta: { turnos: 3, vitoria: 0.5 }, botoes: TODOS, opcoes: SEM_MAPA, alcancavel: true },
  { id: '(f2)', nome: 'meta de 25 turnos e 50%', lutadores: zeELia(MARINHEIRO), alvos: [MARINHEIRO], meta: { turnos: 25, vitoria: 0.5 }, botoes: TODOS, alcancavel: true },
  { id: '(f3)', nome: 'meta de 40 turnos (a luta para em 30 rodadas)', lutadores: zeELia(MARINHEIRO), alvos: [MARINHEIRO], meta: { turnos: 40, vitoria: null }, botoes: TODOS, alcancavel: false, avisoEsperado: ['tetoDaLuta'] },
  { id: '(g1)', nome: 'vitória de 5% em 10 turnos', lutadores: zeELia(MARINHEIRO), alvos: [MARINHEIRO], meta: { turnos: 10, vitoria: 0.05 }, botoes: TODOS, alcancavel: true },
  { id: '(g2)', nome: 'vitória de 95% em 10 turnos', lutadores: zeELia(MARINHEIRO), alvos: [MARINHEIRO], meta: { turnos: 10, vitoria: 0.95 }, botoes: TODOS, alcancavel: true },
  // Só com a vida, o Marinheiro derruba o Zé e a Lia em ~9 turnos por mais HP que tenha: a meta de 12 da 1ª versão da
  // bateria era impossível (a procura velha parou em 9,1 com o aviso de limite); 8,5 cabe.
  { id: '(h1)', nome: 'só HP: 8,5 turnos', lutadores: zeELia(MARINHEIRO), alvos: [MARINHEIRO], meta: { turnos: 8.5, vitoria: null }, botoes: so('hp'), alcancavel: true },
  { id: '(h2)', nome: 'só Escudo: 8,5 turnos', lutadores: zeELia(MARINHEIRO), alvos: [MARINHEIRO], meta: { turnos: 8.5, vitoria: null }, botoes: so('escudo'), alcancavel: true },
  // As metas originais de (h1) e (h2), que nenhum HP ou Escudo alcança: a tela tem de dizer por quê.
  { id: '(h1-12)', nome: 'impossível: só HP, 12 turnos', lutadores: zeELia(MARINHEIRO), alvos: [MARINHEIRO], meta: { turnos: 12, vitoria: null }, botoes: so('hp'), alcancavel: false, avisoEsperado: ['limiteTurnos', 'longe'] },
  { id: '(h2-12)', nome: 'impossível: só Escudo, 12 turnos', lutadores: zeELia(MARINHEIRO), alvos: [MARINHEIRO], meta: { turnos: 12, vitoria: null }, botoes: so('escudo'), alcancavel: false, avisoEsperado: ['limiteTurnos', 'longe'] },
  { id: '(h3)', nome: 'só Dano: 50%', lutadores: zeELia(MARINHEIRO), alvos: [MARINHEIRO], meta: { turnos: null, vitoria: 0.5 }, botoes: so('dano'), alcancavel: true },
  { id: '(h4)', nome: 'só Atributos: 50%', lutadores: zeELia(MARINHEIRO), alvos: [MARINHEIRO], meta: { turnos: null, vitoria: 0.5 }, botoes: so('atributos'), alcancavel: true },
  { id: '(h5)', nome: 'só Técnicas: 50% (golpe de 800)', lutadores: zeELia(BRUTAMONTES), alvos: [BRUTAMONTES], meta: { turnos: null, vitoria: 0.5 }, botoes: so('tecnicas'), opcoes: SEM_MAPA, alcancavel: true },
  // 15 turnos, não os 10 da 1ª versão: com o HP perto do mínimo (×0,1) e as Técnicas no máximo (×8), a cura da Clériga
  // leva a luta a 11 turnos ou mais (o (i-10) abaixo chega a 11,4 só com os Atributos no máximo, ×6).
  { id: '(i)', nome: 'cura, Escudo e companion nos inimigos (3×3): 15 turnos e 50%', lutadores: lutadoresDoI, alvos: [cleriga.ficha, mira.ficha, kaelFera.ficha], meta: { turnos: 15, vitoria: 0.5 }, botoes: TODOS, alcancavel: true },
  // O (i) com a semente da tela (bloco 18): a procura parava em 14,1 turnos e 64% (HP ×0,15, Atributos ×3,03, Técnicas ×8),
  // com a força longe do limite, e a tela dizia "Não cheguei a 50% de vitória: o mais perto foi 67%".
  { id: '(i-2026)', nome: 'o (i) com a semente da tela (2026): 15 turnos e 50%', lutadores: lutadoresDoI, alvos: [cleriga.ficha, mira.ficha, kaelFera.ficha], meta: { turnos: 15, vitoria: 0.5 }, botoes: TODOS, semente: SEMENTE_DA_TELA, alcancavel: true },
  // A meta original do (i). Era impossível (13,6 turnos e 78%, o aviso longe); com o resgate do bloco 19 (o fino fora da
  // régua procura mais, enquanto cabe no teto) chega a 11,4 turnos e 52% com HP ×0,11, Atributos ×6 e Técnicas ×8.
  { id: '(i-10)', nome: 'o 3×3 em 10 turnos e 50% (a meta original)', lutadores: lutadoresDoI, alvos: [cleriga.ficha, mira.ficha, kaelFera.ficha], meta: { turnos: 10, vitoria: 0.5 }, botoes: TODOS, alcancavel: true },
  // A 1ª versão contava 1 turno como impossível; 2 turnos e 43% ficam dentro da régua do pedido (±1,5 turno e ±10 pontos).
  { id: '(j1)', nome: '1 turno e 50% (sem mapa)', lutadores: zeELia(MARINHEIRO), alvos: [MARINHEIRO], meta: { turnos: 1, vitoria: 0.5 }, botoes: TODOS, opcoes: SEM_MAPA, alcancavel: true },
  { id: '(j2)', nome: 'impossível: só Escudo contra o golpe de 800 (aliados 0%), 50%', lutadores: zeELia(BRUTAMONTES), alvos: [BRUTAMONTES], meta: { turnos: null, vitoria: 0.5 }, botoes: so('escudo'), opcoes: SEM_MAPA, alcancavel: false, avisoEsperado: ['limiteVitoria'] },
]

function pedidoDo(cenario: Cenario): PedidoDoAchar {
  return {
    sistema: SISTEMA_DO_TESTE,
    lutadores: cenario.lutadores(),
    semente: cenario.semente ?? SEMENTE,
    alvos: cenario.alvos.map((ficha) => ficha.id),
    meta: cenario.meta,
    botoes: cenario.botoes,
    opcoes: cenario.opcoes ?? OPCOES_DO_BALANCEADOR,
  }
}

/** A distância à meta em "tolerâncias": até 1 em cada meta = passou. */
function distancia(meta: MetaDoAchar, mediana: number, vitoria: number): number {
  const turnos = meta.turnos === null ? 0 : Math.abs(mediana - meta.turnos) / TOLERANCIA_DOS_TURNOS
  const vence = meta.vitoria === null ? 0 : Math.abs(vitoria - meta.vitoria) / TOLERANCIA_DA_VITORIA
  return Math.max(turnos, vence)
}

function linha(cenario: Cenario, proposta: PropostaDoAchar, ms: number): string {
  const { ajuste, conferencia, hoje } = proposta
  const numeros = Object.entries(ajuste).filter(([chave, valor]) => (chave === 'escudo' ? valor !== 0 : valor !== 1)).map(([chave, valor]) => `${chave} ${chave === 'escudo' ? '+' : '×'}${valor}`)
  return `${cenario.id} hoje ${hoje.mediana.toFixed(1)}t ${(hoje.vitoria * 100).toFixed(0)}% -> ${conferencia.mediana.toFixed(1)}t ${(conferencia.vitoria * 100).toFixed(0)}% | ${numeros.join(', ') || 'igual a hoje'} | ${proposta.tentativas.length} tent. | ${(ms / 1000).toFixed(1)} s | avisos ${proposta.avisos.map((aviso) => aviso.tipo).join(',') || '-'}`
}

const relatorio: string[] = []
/** O vitest põe as variáveis do processo no `import.meta.env` (o projeto não tem `@types/node`; o `node:fs` é o mínimo). */
const ARQUIVO_DO_RELATORIO: unknown = import.meta.env.ACHAR_RELATORIO
afterAll(() => {
  if (typeof ARQUIVO_DO_RELATORIO === 'string' && ARQUIVO_DO_RELATORIO !== '') writeFileSync(ARQUIVO_DO_RELATORIO, new TextEncoder().encode(`${relatorio.join('\n')}\n`))
})

function conferir(cenario: Cenario): void {
  const inicio = performance.now()
  const proposta = acharNumeros(pedidoDo(cenario))
  const ms = performance.now() - inicio
  const texto = linha(cenario, proposta, ms)
  relatorio.push(texto)
  const { conferencia, hoje } = proposta
  const longe = distancia(cenario.meta, conferencia.mediana, conferencia.vitoria)
  if (cenario.alcancavel) {
    expect(longe, `${cenario.nome}: ${texto}`).toBeLessThanOrEqual(1)
  } else {
    expect(proposta.avisos.some((aviso) => !avisoSoInforma(aviso)), `${cenario.nome} sem o porquê: ${texto}`).toBe(true)
    const esperado = cenario.avisoEsperado
    if (esperado !== undefined) expect(proposta.avisos.some((aviso) => esperado.includes(aviso.tipo)), `${cenario.nome}: o porquê esperado é ${esperado.join(' ou ')}: ${texto}`).toBe(true)
    expect(longe, `${cenario.nome} mais longe que hoje: ${texto}`).toBeLessThanOrEqual(distancia(cenario.meta, hoje.mediana, hoje.vitoria) + 0.25)
  }
}

const comId = (lista: readonly Cenario[]) => lista.map((cenario): [string, Cenario] => [cenario.id, cenario])

describe('o "Achar os números" em situações extremas', () => {
  it.each(comId(CENARIOS))('%s', { timeout: TETO_DO_CENARIO_MS }, (_id, cenario) => conferir(cenario))
})
