// @vitest-environment node
/**
 * Migração das habilidades (docs/design/migracao-habilidades/PLANO.md, P1 a P3), o balanceador com fichas inventadas: a luta
 * automática (o motor de verdade e o robô) com as técnicas montadas pelas peças novas.
 * - P1: a pergunta de escolha com a resposta que troca a fórmula: a Esperta a liga (o dano sai pela fórmula dela), a Simples
 *   fica na 1ª; com a forma que veta a resposta ligada, o veto vence.
 * - P2: o teste depois do acerto com a reação do alvo: o alvo reage antes, e o teste rola só em quem foi acertado.
 * - P3: a técnica sem alvo com dano: o robô a usa como as outras.
 */
import { describe, expect, it } from 'vitest'
import { ficha } from '../batalha/fichasDaFatiaB.testkit'
import { IGNICAO } from '../batalha/fichasDaFatiaD.testkit'
import { comDano, tecnica } from '../laboratorio/personas.testkit'
import type { MecanicaV1 } from '../batalha/mecanica/modelo'
import type { PecaPergunta } from '../batalha/mecanica/pecas'
import type { CartaoDaFicha, Personagem } from '../personagem'
import { lutadoresDe, SISTEMA_DO_TESTE } from './fichasDeTreino.testkit'
import { comecarLuta } from './lutaAutomatica'
import { OPCOES_DO_BALANCEADOR, type EstrategiaDoRobo } from './opcoesDoRobo'

const SEMENTE = 9
const PASSOS_MAX = 40
const DANO_DA_TECNICA = 30
const DANO_DA_FORMULA = 45

const cutucada = (dono: Personagem): CartaoDaFicha => tecnica('Cutucada', dono, (golpe): MecanicaV1 => ({ ...golpe, custos: [], dano: comDano(golpe, 1) }))

/** A pergunta de escolha: "Sim" troca a fórmula do dano e não vale com a forma (a Ignição do testkit) ligada. */
const FOGO: PecaPergunta = {
  tipo: 'pergunta',
  npc: 'primeira',
  perguntas: [{ texto: 'Pôr fogo?', escolha: true, respostas: [{ nome: 'Não', dano: 0, perfuracao: 0 }, { nome: 'Sim', dano: 0, perfuracao: 0, formula: String(DANO_DA_FORMULA), naoValeCom: IGNICAO.id }] }],
}

/** As linhas do registro da luta até a técnica `nome` do dono resolver no Boneco (a 1ª linha dela sem "esperando reação"). */
function linhasDaTecnica(nome: string, mudar: (golpe: MecanicaV1) => MecanicaV1, estrategia: EstrategiaDoRobo, ativos: string[] = []): string[] {
  const base = ficha('Inventado', { espirito: 10, forca: 10 }, { hp: 500, sp: 200, escudo: 0 }, {}, ativos)
  const dono = { ...base, abas: { ...base.abas, habilidades: [tecnica(nome, base, (golpe) => mudar({ ...golpe, custos: [], dano: comDano(golpe, DANO_DA_TECNICA) }))], transformacoes: ativos.length === 0 ? [] : [IGNICAO] } }
  const alvo = ficha('Boneco', { forca: 1, agilidade: 1 }, { hp: 5000, sp: 0, escudo: 0 }, {})
  const boneco = { ...alvo, abas: { ...alvo.abas, habilidades: [cutucada(alvo)] } }
  const luta = comecarLuta({ sistema: SISTEMA_DO_TESTE, lutadores: lutadoresDe([{ ficha: dono, lado: 'a' }, { ficha: boneco, lado: 'b' }]), semente: SEMENTE, opcoes: { ...OPCOES_DO_BALANCEADOR, mapa: false, estrategia } })
  const linhas = () => luta.cena().registro.map((linha) => linha.texto).filter((texto) => texto.includes(nome) || texto.includes('o selo'))
  // Resolvida = a linha dela sem "esperando reação" e sem o d20 da reação ainda sem a saída escolhida.
  const resolvida = () => linhas().some((texto) => texto.includes(`usa ${nome}`) && !texto.includes('esperando') && !/d20 \d+\+\d+ = \d+$/u.test(texto))
  for (let passo = 0; passo < PASSOS_MAX && !resolvida() && luta.resumo() === null; passo++) {
    if (luta.passo() === null) break
  }
  return linhas()
}

/** O dano da 1ª linha "usa <nome>" e a resposta dela ("Sim"/"Não"); `null` = não saiu. */
function danoDaLinha(linhas: readonly string[], nome: string): string | null {
  const linha = linhas.find((texto) => texto.includes(`usa ${nome}`))
  const achado = linha === undefined ? null : /\? (Sim|Não)\) em Boneco: (\d+)/u.exec(linha)
  return achado === null ? null : `${achado[1] ?? ''} ${achado[2] ?? ''}`
}

describe('migração das habilidades, P1 a P3, no balanceador', () => {
  it('P1: a Esperta escolhe a resposta que troca a fórmula; a Simples fica na 1ª; com a forma ligada o veto vence', () => {
    const comFogo = (golpe: MecanicaV1): MecanicaV1 => ({ ...golpe, teste: { tipo: 'naoErra' }, pecas: [FOGO] })
    const dano = (estrategia: EstrategiaDoRobo, ativos?: string[]) => danoDaLinha(linhasDaTecnica('Golpe de Fogo', comFogo, estrategia, ativos), 'Golpe de Fogo')
    expect([dano('esperta'), dano('simples'), dano('esperta', [IGNICAO.id])]).toEqual([`Sim ${DANO_DA_FORMULA}`, `Não ${DANO_DA_TECNICA}`, `Não ${DANO_DA_TECNICA}`])
  })

  it('P2: no teste depois do acerto com reação, o alvo reage antes e o teste rola em quem foi acertado; P3: o robô usa a técnica sem alvo', () => {
    const testeNoAcerto = (golpe: MecanicaV1): MecanicaV1 => ({ ...golpe, teste: { tipo: 'resistencia', alvo: { atributo: 'resistencia' }, cd: { fixo: 40 }, sePassar: 'nada', noAcerto: 'comReacao' }, efeitos: [{ tipo: 'selo', nome: 'Atordoado', duracao: 1, natureza: 'debuff' }] })
    const comReacao = linhasDaTecnica('Golpe Testado', testeNoAcerto, 'simples')
    const semAlvo = linhasDaTecnica('Golpe Solto', (golpe) => ({ ...golpe, teste: { tipo: 'naoErra' }, alvo: { ...golpe.alvo, semAlvo: true } }), 'simples')
    // O Boneco rola o d20 da reação e defende (toma a metade); só então o teste depois do acerto rola nele, e a condição pega.
    expect([comReacao, semAlvo.find((texto) => texto.includes('usa Golpe Solto')) ?? null]).toEqual([
      [`Inventado usa Golpe Testado em Boneco: ${DANO_DA_TECNICA} · d20 13+0 = 13 · defendeu, recebeu 15 · teste d20 13+0 = 13 contra CD 40, o selo pegou`],
      `Inventado usa Golpe Solto em Boneco: ${DANO_DA_TECNICA} sem reação`,
    ])
  })
})
