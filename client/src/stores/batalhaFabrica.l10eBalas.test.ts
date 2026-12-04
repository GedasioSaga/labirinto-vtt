/**
 * L10e do laboratório (docs/design/laboratorio-de-mecanicas/PLANO.md §6, L10, "Ficou da L10" (c); fila nº 19b (b)): o PCU
 * pediu a resposta da Pergunta que custa "SP, HP ou balas"; as balas ficaram de fora na L10. Agora a resposta pode custar
 * +N balas da bala com que a técnica atira (a do pedido): o tiro gasta 1 e a resposta mais N, do pente ou da mochila, cada
 * uma com a parte dela no Desfazer. A que não cabe fica apagada na mira ("+2 balas") e o host a recusa.
 *
 * (1) A Rajada do Vincent ("Três tiros (+2 balas)") com 6 no pente da Rosa: o pente desce 3, e o Desfazer devolve as 3;
 *     com 2 no pente, a mesma resposta é recusada e o pente fica como estava.
 * (2) A leitura: o rótulo da mira, a frase do editor, a mira que apaga com 2 balas, e a versão 14 (a 0.6.22 lê a 13 e
 *     recusaria o "balas" como mecânica inválida, não como "atualize o app").
 */
import { describe, expect, it } from 'vitest'
import type { PedidoDeAcao } from '../lib/batalha/combate'
import { ARMA_DA_ROSA, BALA_DA_PRATA, ryokoCom, VAGA_DA_ROSA, vincentArmado } from '../lib/batalha/fichasDaFatiaE.testkit'
import { custoDaPergunta, perguntasComOPreco, perguntasDoCartao } from '../lib/batalha/mecanicasAMao'
import { chaveDaPerguntaDaPeca } from '../lib/batalha/mecanica/leitura'
import { mecanicaDoModelo } from '../lib/batalha/mecanica/modelos'
import { precisaDaVersao14 } from '../lib/batalha/mecanica/modelo'
import type { MecanicaV1 } from '../lib/batalha/mecanica/modelo'
import type { PecaPergunta } from '../lib/batalha/mecanica/pecas'
import { fraseDaPeca } from '../lib/batalha/mecanica/resumo'
import { combatentesIniciais, type AutorDaAcao } from '../lib/batalha/turnos'
import { novoCartao, type CartaoDaFicha, type Personagem } from '../lib/personagem'
import { lutadoresDe, SISTEMA_DO_TESTE } from '../lib/treino/fichasDeTreino.testkit'
import { criarMesaEmMemoria, type MesaEmMemoria } from '../lib/treino/mesaEmMemoria'
import { cartaoComAMecanica } from '../components/batalha/editor/gravarNoCartao'
import { criarBatalhaStore, type LojaDaBatalha } from './batalhaFabrica'

const CENA = 'cena_da_batalha'
const MESTRE: AutorDaAcao = { tipo: 'mestre' }
const RAJADA: PecaPergunta = {
  tipo: 'pergunta',
  npc: 'primeira',
  perguntas: [{ texto: 'Quantos tiros?', respostas: [{ nome: 'Um tiro', dano: 0, perfuracao: 0 }, { nome: 'Três tiros', dano: 60, perfuracao: 0, custo: { recurso: 'balas', valor: 2 } }] }],
}
const CHAVE = chaveDaPerguntaDaPeca(0)

/** A Rajada: atira com a bala da arma ("Dano da Bala"), e a Pergunta escolhe um tiro ou três. */
function rajada(dono: Personagem): CartaoDaFicha {
  const modelo = mecanicaDoModelo('golpe', SISTEMA_DO_TESTE)
  if (modelo.dano === undefined) throw new Error('o modelo golpe veio sem dano')
  const mecanica: MecanicaV1 = { ...modelo, acao: 'simples', custos: [], dano: { ...modelo.dano, base: { formula: 'Dano da Bala' } }, pecas: [RAJADA] }
  const montado = cartaoComAMecanica(novoCartao('Rajada'), mecanica, 'mestre', { personagem: dono, sistema: SISTEMA_DO_TESTE })
  if (montado === null) throw new Error('o editor recusou a Rajada')
  return montado
}

function batalha(noPente: number): { loja: LojaDaBatalha; mesa: MesaEmMemoria; cartaoId: string } {
  const armado = vincentArmado(noPente, 0)
  const tiro = rajada(armado)
  const vincent: Personagem = { ...armado, abas: { ...armado.abas, habilidades: [...(armado.abas.habilidades ?? []), tiro] } }
  const mesa = criarMesaEmMemoria(SISTEMA_DO_TESTE, lutadoresDe([{ ficha: vincent, lado: 'a' }, { ficha: ryokoCom(), lado: 'b' }]))
  const loja = criarBatalhaStore(mesa, { rolarD20: () => 10, outraBatalhaLigada: () => false })
  const tokens = mesa.tokens()
  loja.getState().ligar(CENA, {}, { combatentes: combatentesIniciais(tokens, mesa.personagens(), mesa.sistema(), new Set(tokens.map((token) => token.id))), regras: null, desempate: 'd20' })
  return { loja, mesa, cartaoId: tiro.id }
}

/** A vez do Vincent (passa a de quem vier antes). */
function vezDoVincent(loja: LojaDaBatalha): { cartaId: string; rodada: number } {
  for (let i = 0; i < 3; i += 1) {
    const turnos = loja.getState().cenas[CENA]?.turnos
    if (turnos?.vez == null) throw new Error('sem vez')
    const atual = { cartaId: turnos.vez, rodada: turnos.rodada }
    if (turnos.cartas.find((carta) => carta.id === turnos.vez)?.nome?.startsWith('Vincent') === true) return atual
    expect(loja.getState().passarVez(CENA, MESTRE, atual)).toBe(true)
  }
  throw new Error('a vez do Vincent não chegou')
}

const noPente = (mesa: MesaEmMemoria): number => mesa.personagens().find((personagem) => personagem.nome.startsWith('Vincent'))?.mochila?.find((vaga) => vaga.id === VAGA_DA_ROSA)?.pente?.n ?? 0

function pedido(loja: LojaDaBatalha, cartaoId: string, resposta: string): PedidoDeAcao {
  const ryoko = loja.getState().cenas[CENA]?.turnos.cartas.find((carta) => carta.nome?.startsWith('Ryoko') === true)?.tokenId ?? ''
  return { tipo: 'habilidade', cartaoId, armaId: ARMA_DA_ROSA, balaId: BALA_DA_PRATA, alvos: [{ tokenId: ryoko, dano: 30 }], surpresa: false, perfurante: false, custo: null, acao: null, respostas: { [CHAVE]: resposta } }
}

describe('L10e: as balas como preço da resposta da Pergunta', () => {
  it('(1) "Três tiros (+2 balas)" tira 3 do pente e o Desfazer devolve as 3; com 2 no pente, é recusada', () => {
    const { loja, mesa, cartaoId } = batalha(6)
    expect(loja.getState().agir(CENA, MESTRE, vezDoVincent(loja), pedido(loja, cartaoId, 'Três tiros'))).toBe(true)
    const gastou = noPente(mesa)
    const linha = loja.getState().cenas[CENA]?.registro.at(-1)
    expect(loja.getState().desfazer(CENA, linha?.id ?? '', MESTRE)).toBe(true)
    const curta = batalha(2)
    const recusada = curta.loja.getState().agir(CENA, MESTRE, vezDoVincent(curta.loja), pedido(curta.loja, curta.cartaoId, 'Três tiros'))
    expect([gastou, noPente(mesa), recusada, noPente(curta.mesa)]).toEqual([3, 6, false, 2])
  })

  it('(2) o rótulo "+2 balas", a frase do editor, a mira que apaga com 2 balas e a versão 14', () => {
    const tiro = rajada(vincentArmado(6, 0))
    const [pergunta] = perguntasComOPreco(perguntasDoCartao(tiro), { sp: null, hp: null, balas: 2 }, 0, 0)
    const opcoes = pergunta?.tipo === 'opcoes' ? pergunta.opcoes.map((opcao) => [opcao.rotulo, opcao.motivo ?? null]) : []
    expect([
      opcoes,
      custoDaPergunta(tiro, { [CHAVE]: 'Três tiros' }),
      fraseDaPeca(RAJADA, mecanicaDoModelo('golpe', SISTEMA_DO_TESTE)).includes('custa +2 balas'),
      precisaDaVersao14({ pecas: [RAJADA] }),
    ]).toEqual([[['Um tiro', null], ['Três tiros (+2 balas)', 'Balas insuficientes: custa 3, você tem 2']], { sp: 0, hp: 0, balas: 2 }, true, true])
  })
})
