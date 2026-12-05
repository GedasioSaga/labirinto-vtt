// @vitest-environment node
/**
 * B10h do balanceador (docs/design/balanceador-completo/PLANO.md, "Ficou da B10f" (f)): a resposta da tabela à mão que troca
 * a FÓRMULA, quando a pergunta é escolha de quem usa (`escolha` na `PerguntaNaHora`, marca posta pela trilha Balanceador).
 * O fogo do Vagn na Projeção Letal ("Imbuir fogo?": Sim = "Espírito + 20 + 10", sem `soma`) ficava no "Não" na Esperta;
 * agora ela o liga e o golpe sai 10 maior. A Simples segue na 1ª resposta ("Não").
 *
 * Bloco 17: a 1ª versão deste caso (bloco 16) dava 0 de diferença porque o Vagn de `vagnCom()` tem a Ignição na aba das
 * transformações: o robô a liga (ação livre, 1 ataque a mais) antes do golpe, e com ela ligada o fogo é vetado
 * (`respostaVetada`, "apagado com a Ignição ligada"), então o pedido saía com o "Não" (55). Aqui o Vagn sem a Ignição isola
 * a fórmula; e a Ignição já ligada confere que o veto vence a escolha da Esperta (o robô não pede o fogo que a regra tira).
 */
import { describe, expect, it } from 'vitest'
import { ficha } from '../batalha/fichasDaFatiaB.testkit'
import { IGNICAO, PROJECAO, vagnCom } from '../batalha/fichasDaFatiaD.testkit'
import { comDano, tecnica } from '../laboratorio/personas.testkit'
import type { MecanicaV1 } from '../batalha/mecanica/modelo'
import type { CartaoDaFicha, Personagem } from '../personagem'
import { lutadoresDe, SISTEMA_DO_TESTE } from './fichasDeTreino.testkit'
import { comecarLuta } from './lutaAutomatica'
import { OPCOES_DO_BALANCEADOR, type EstrategiaDoRobo } from './opcoesDoRobo'

const SEMENTE = 9
const PASSOS_MAX = 40

const cutucada = (dono: Personagem): CartaoDaFicha => tecnica('Cutucada', dono, (golpe): MecanicaV1 => ({ ...golpe, custos: [], dano: comDano(golpe, 1) }))

/** O dano pedido no 1º golpe da Projeção Letal do Vagn (só com ela, sem transformações na aba) no Boneco; `null` = não saiu. */
function primeiraProjecao(estrategia: EstrategiaDoRobo, ativos: string[] = []): number | null {
  const vagn = vagnCom(ativos)
  const soAProjecao = { ...vagn, abas: { ...vagn.abas, habilidades: [PROJECAO], transformacoes: [] } }
  const base = ficha('Boneco', { forca: 1, agilidade: 1 }, { hp: 5000, sp: 0, escudo: 0 }, {})
  const boneco = { ...base, abas: { ...base.abas, habilidades: [cutucada(base)] } }
  const luta = comecarLuta({ sistema: SISTEMA_DO_TESTE, lutadores: lutadoresDe([{ ficha: soAProjecao, lado: 'a' }, { ficha: boneco, lado: 'b' }]), semente: SEMENTE, opcoes: { ...OPCOES_DO_BALANCEADOR, mapa: false, estrategia } })
  const golpe = () => (luta.cena().turnos.golpes ?? []).find((um) => um.nome.includes('Projeção'))
  for (let passo = 0; passo < PASSOS_MAX && golpe() === undefined && luta.resumo() === null; passo++) {
    if (luta.passo() === null) break
  }
  return golpe()?.alvos[0]?.dano ?? null
}

describe('B10h (f): a resposta de escolha que troca a fórmula', () => {
  it('a Esperta liga o fogo do Vagn (+10 pela fórmula); a Simples fica no "Não"; com a Ignição ligada o veto vence', () => {
    const esperta = primeiraProjecao('esperta')
    const simples = primeiraProjecao('simples')
    const espertaComIgnicao = primeiraProjecao('esperta', [IGNICAO.id])
    expect([esperta !== null && simples !== null, esperta !== null && simples !== null ? esperta - simples : null, espertaComIgnicao === simples]).toEqual([true, 10, true])
  })
})
