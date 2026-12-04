// @vitest-environment node
/**
 * L10 do laboratório (docs/design/laboratorio-de-mecanicas/PLANO.md §6, testes 2 e 3): o preço na Pergunta (PCU) e o
 * crítico da Marca (CRI) na luta de teste do balanceador.
 *
 * (PCU) O Pacto Variável da Lyra pergunta "Quanto você paga?": Fraco (+10 HP, +20 de dano), Médio (+20 HP, +45) e
 * Forte (+40 HP, +100). Com 35 de vida, o Forte a derrubaria: fica apagado. A Esperta escolhe a paga de mais dano (o
 * Médio) e o host cobra o HP da resposta; a Simples manda a 1ª (o Fraco), como antes.
 *
 * (CRI) A Sombra marca a garganta (crita com o d20 de 1 a 3, x2): na luta de teste, a reação de quem tem a marca rola com
 * a faixa e o multiplicador na rolagem.
 */
import { describe, expect, it } from 'vitest'
import { ficha } from '../batalha/fichasDaFatiaB.testkit'
import { BALA_DA_PRATA, VAGA_DA_ROSA, vincentArmado } from '../batalha/fichasDaFatiaE.testkit'
import { criticoDaReacao } from '../batalha/condicoes'
import { chaveDaPerguntaDaPeca } from '../batalha/mecanica/leitura'
import type { PecaPergunta } from '../batalha/mecanica/pecas'
import { custoDaPergunta, perguntasComOPreco, perguntasDoGolpe } from '../batalha/mecanicasAMao'
import { comAs, comDano, SISTEMA_DO_LABORATORIO, tecnica } from '../laboratorio/personas.testkit'
import type { CondicaoNaHabilidade } from '../condicoes/modelo'
import { novoCartao, type CartaoDaFicha, type Personagem } from '../personagem'
import { recursoDeVida, vidaDoPersonagem } from '../vidaDaFicha'
import { lutadoresDe } from './fichasDeTreino.testkit'
import { comecarLuta, type LutaEmAndamento, type PassoDaLuta } from './lutaAutomatica'
import type { EscolhaDaVaga } from './mesaEmMemoria'
import { OPCOES_DO_BALANCEADOR, type OpcoesDoRobo } from './opcoesDoRobo'

const ESPERTA: OpcoesDoRobo = { ...OPCOES_DO_BALANCEADOR, invocacao: false, mapa: false, estrategia: 'esperta' }
const SIMPLES: OpcoesDoRobo = { ...ESPERTA, estrategia: 'simples' }
const SEMENTE = 7
const PASSOS_MAX = 400
const VIDA_DA_LYRA = 35

function lutador(nome: string, hp: number, agilidade = 20): Personagem {
  return ficha(nome, { forca: 20, agilidade, percepcao: 20, resistencia: 20, intuicao: 20, espirito: 20, carisma: 20, determinacao: 20 }, { hp, sp: 200, escudo: 0 }, {})
}

function hpDe(luta: LutaEmAndamento, nome: string): number {
  const recurso = recursoDeVida(SISTEMA_DO_LABORATORIO)
  const copia = luta.mesa().personagens().find((personagem) => personagem.nome === nome)
  const vida = recurso === null || copia === undefined ? null : vidaDoPersonagem(copia, recurso)
  if (vida === null) throw new Error(`sem a vida de ${nome}`)
  return vida.atual
}

/** O primeiro golpe de `tokenId` (o passo 'agir'), com a luta andando até ele sair. */
function primeiroGolpe(luta: LutaEmAndamento, tokenId: string): PassoDaLuta | null {
  for (let passos = 0; passos < PASSOS_MAX && luta.resumo() === null; passos++) {
    const passo = luta.passo()
    if (passo === null) return null
    if (passo.tipo === 'agir' && passo.tokenId === tokenId) return passo
  }
  return null
}

const PACTO: PecaPergunta = {
  tipo: 'pergunta',
  npc: 'primeira',
  perguntas: [
    {
      texto: 'Quanto você paga?',
      respostas: [
        { nome: 'Fraco', dano: 20, perfuracao: 0, custo: { recurso: 'hp', valor: 10 } },
        { nome: 'Médio', dano: 45, perfuracao: 0, custo: { recurso: 'hp', valor: 20 } },
        { nome: 'Forte', dano: 100, perfuracao: 0, custo: { recurso: 'hp', valor: 40 } },
      ],
    },
  ],
}

/** A Lyra rápida (age antes) com 35 de vida e o Pacto Variável (30 de dano, sem custo próprio, não erra). */
function lyraComOPacto(): { lyra: Personagem; pacto: CartaoDaFicha } {
  const base = lutador('Lyra', VIDA_DA_LYRA, 90)
  const pacto = tecnica('Pacto Variável', base, (golpe) => ({ ...golpe, custos: [], teste: { tipo: 'naoErra' }, dano: comDano(golpe, 30), pecas: [PACTO] }))
  return { lyra: comAs(base, [pacto]), pacto }
}

function lutaDaLyra(opcoes: OpcoesDoRobo): LutaEmAndamento {
  const { lyra } = lyraComOPacto()
  const escolhas: EscolhaDaVaga[] = [
    { ficha: lyra, lado: 'a' },
    { ficha: lutador('Alvo', 600), lado: 'b' },
  ]
  return comecarLuta({ sistema: SISTEMA_DO_LABORATORIO, lutadores: lutadoresDe(escolhas), semente: SEMENTE, opcoes })
}

const CHAVE = chaveDaPerguntaDaPeca(0)

/** A Garganta Exposta do Olho da Garganta (CRI): a marca x1 que fica, só de quem pôs, crita com o d20 de 1 a 10, x2. */
const GARGANTA_EXPOSTA: CondicaoNaHabilidade = {
  nome: 'Garganta Exposta',
  cor: '#7a3b3b',
  simbolo: 'alvo',
  tipo: 'negativa',
  pecas: [{ tipo: 'marca', mult: 1, quem: 'quemPos', sai: false, desvDesv: false, critaAte: 10, critico: 2 }],
  prazo: { modo: 'turnos', n: 3, deNovo: 'renova' },
  saidas: [],
}

describe('L10 (CRI): o crítico da Marca na luta de teste', () => {
  it('(robô) o golpe da Sombra deixa a marca com o crítico no alvo, e o golpe dela nele lê a faixa e o multiplicador', () => {
    const base = lutador('Sombra', 600, 90)
    const olho = tecnica('Olho da Garganta', base, (golpe) => ({ ...golpe, custos: [], teste: { tipo: 'naoErra' }, dano: comDano(golpe, 30), efeitos: [{ tipo: 'selo', nome: GARGANTA_EXPOSTA.nome, duracao: 3, propria: GARGANTA_EXPOSTA }] }))
    const escolhas: EscolhaDaVaga[] = [
      { ficha: comAs(base, [olho]), lado: 'a' },
      { ficha: lutador('Alvo', 900), lado: 'b' },
    ]
    const luta = comecarLuta({ sistema: SISTEMA_DO_LABORATORIO, lutadores: lutadoresDe(escolhas), semente: SEMENTE, opcoes: ESPERTA })
    // A luta anda até a marca estar no Alvo (o robô reage e resolve no mesmo passo: a rolagem não fica à vista entre passos).
    const marcaNoAlvo = () => (luta.cena().turnos.selos ?? []).filter((selo) => selo.tokenId === 'treino_tok_b1' && selo.nome === GARGANTA_EXPOSTA.nome)
    for (let passos = 0; passos < PASSOS_MAX && luta.resumo() === null && marcaNoAlvo().length === 0; passos++) {
      if (luta.passo() === null) break
    }
    const sombra = luta.mesa().personagens().find((personagem) => personagem.nome === 'Sombra')
    // O que o host grava na rolagem do próximo golpe dela no Alvo (`rolarReacao` lê o mesmo `criticoDaReacao`).
    expect(criticoDaReacao(marcaNoAlvo(), { atacantePersonagemId: sombra?.id ?? null }, [], null)).toEqual({ critaAte: 10, critico: 2 })
  })
})

describe('L10 (PCU): o preço da resposta da Pergunta', () => {
  it('o Pacto Variável com 35 de vida: o Forte fica apagado na mira, e o custo cobrado é o da resposta', () => {
    const { pacto: cartao } = lyraComOPacto()
    const perguntas = perguntasComOPreco(perguntasDoGolpe(cartao, []),{ sp: 200, hp: VIDA_DA_LYRA }, 0, 0)
    const opcoes = perguntas[0]?.tipo === 'opcoes' ? perguntas[0].opcoes.map((opcao) => [opcao.rotulo, opcao.motivo ?? null]) : []
    expect(opcoes).toEqual([
      ['Fraco (+10 HP)', null],
      ['Médio (+20 HP)', null],
      ['Forte (+40 HP)', 'A vida não paga: custa 40 de HP, você tem 35'],
    ])
    // L10e: o preço da resposta ganhou as balas (o laboratório, fila nº 19b (b)); de graça aqui.
    expect(custoDaPergunta(cartao, { [CHAVE]: 'Médio' })).toEqual({ sp: 0, hp: 20, balas: 0 })
  })

  it('(robô) a Esperta paga o Médio (o de mais dano que a vida paga); a Simples, o Fraco; o host cobra o HP da resposta', () => {
    const esperta = lutaDaLyra(ESPERTA)
    const golpe = primeiroGolpe(esperta, 'treino_tok_a1')
    const simples = lutaDaLyra(SIMPLES)
    const golpeSimples = primeiroGolpe(simples, 'treino_tok_a1')
    const respostaDe = (passo: PassoDaLuta | null) => (passo?.tipo === 'agir' && passo.pedido.tipo === 'habilidade' ? passo.pedido.respostas?.[CHAVE] : undefined)
    expect([respostaDe(golpe), hpDe(esperta, 'Lyra'), respostaDe(golpeSimples), hpDe(simples, 'Lyra')]).toEqual(['Médio', VIDA_DA_LYRA - 20, 'Fraco', VIDA_DA_LYRA - 10])
  })
})

describe('B10b (o que o laboratório mandou): "Ficou da L10" (e)', () => {
  const respostaDe = (passo: PassoDaLuta | null) => (passo?.tipo === 'agir' && passo.pedido.tipo === 'habilidade' ? [passo.pedido.cartaoId, passo.pedido.respostas?.[CHAVE]] : null)

  it('(e1) a Esperta pesa o golpe com a resposta paga: o Pacto com o Médio (30 + 45) vem antes da Rajada de 60', () => {
    const { lyra, pacto } = lyraComOPacto()
    const rajada = tecnica('Rajada', lyra, (golpe) => ({ ...golpe, custos: [], teste: { tipo: 'naoErra' }, dano: comDano(golpe, 60) }))
    const escolhas: EscolhaDaVaga[] = [
      { ficha: comAs(lyra, [pacto, rajada]), lado: 'a' },
      { ficha: lutador('Alvo', 600), lado: 'b' },
    ]
    const luta = comecarLuta({ sistema: SISTEMA_DO_LABORATORIO, lutadores: lutadoresDe(escolhas), semente: SEMENTE, opcoes: ESPERTA })
    expect(respostaDe(primeiroGolpe(luta, 'treino_tok_a1'))).toEqual([pacto.id, 'Médio'])
  })

  it('(e2) a Simples com a 1ª resposta que não cabe (o Forte, +40 HP com 35 de vida) manda a 1ª que cabe (o Fraco)', () => {
    const base = lutador('Lyra', VIDA_DA_LYRA, 90)
    const [forte, fraco] = [PACTO.perguntas[0]?.respostas[2], PACTO.perguntas[0]?.respostas[0]]
    const caro: PecaPergunta = { ...PACTO, perguntas: PACTO.perguntas.map((pergunta) => ({ ...pergunta, respostas: forte === undefined || fraco === undefined ? pergunta.respostas : [forte, fraco] })) }
    const pacto = tecnica('Pacto Caro', base, (golpe) => ({ ...golpe, custos: [], teste: { tipo: 'naoErra' }, dano: comDano(golpe, 30), pecas: [caro] }))
    const escolhas: EscolhaDaVaga[] = [
      { ficha: comAs(base, [pacto]), lado: 'a' },
      { ficha: lutador('Alvo', 600), lado: 'b' },
    ]
    const luta = comecarLuta({ sistema: SISTEMA_DO_LABORATORIO, lutadores: lutadoresDe(escolhas), semente: SEMENTE, opcoes: SIMPLES })
    expect([respostaDe(primeiroGolpe(luta, 'treino_tok_a1')), hpDe(luta, 'Lyra')]).toEqual([[pacto.id, 'Fraco'], VIDA_DA_LYRA - 10])
  })
})

/** A Gram: Alvorada do Siegfried (id da ficha real): a tabela à mão pergunta "Imbuir fogo? (+10 de dano)", Não ou Sim. */
const GRAM = 'cart_bce515c2-a102-4ee0-b0ac-748878dce49a'
/** A Ignição do Siegfried: ligada, o fogo fica vetado ("Com a Ignição ligada não dá para imbuir fogo"). */
const IGNICAO = 'cart_d6374db1-54d6-4859-9938-1765e2684c38'
/** Força 20 + 20 da Gram: o dano cru; o fogo soma 10 por cima no host (`somaDasRespostas`). */
const DANO_DA_GRAM = 40
const FOGO = 10

function lutaDoSiegfried(opcoes: OpcoesDoRobo, ativos: readonly string[] = []): LutaEmAndamento {
  const base = lutador('Siegfried', 600, 90)
  const gram: CartaoDaFicha = { ...novoCartao('Gram: Alvorada'), id: GRAM, campos: { acao: 'Ação Simples', custo: '-10', tempo: '2', dano: 'Força + 20' } }
  const ignicao: CartaoDaFicha = { ...novoCartao('Ignição'), id: IGNICAO, campos: { requisito: 'Forma' } }
  // A Ignição só na ficha que a traz ligada: desligada, a Esperta (com `formas`) a ligaria antes do golpe.
  const siegfried: Personagem = { ...base, abas: { ...base.abas, habilidades: [gram], transformacoes: ativos.includes(IGNICAO) ? [ignicao] : [] }, cartoesAtivos: [...ativos] }
  const escolhas: EscolhaDaVaga[] = [
    { ficha: siegfried, lado: 'a' },
    { ficha: lutador('Alvo', 900), lado: 'b' },
  ]
  return comecarLuta({ sistema: SISTEMA_DO_LABORATORIO, lutadores: lutadoresDe(escolhas), semente: SEMENTE, opcoes })
}

/** O fogo pedido e o dano que o golpe da Gram leva ao Alvo (o host já somou o fogo), logo depois do 1º golpe do Siegfried. */
function fogoEDano(luta: LutaEmAndamento): [string | number | undefined, number | null | undefined] {
  const passo = primeiroGolpe(luta, 'treino_tok_a1')
  const pedido = passo?.tipo === 'agir' && passo.pedido.tipo === 'habilidade' && passo.pedido.cartaoId === GRAM ? passo.pedido : null
  const golpe = (luta.cena().turnos.golpes ?? []).find((umGolpe) => umGolpe.atacanteTokenId === 'treino_tok_a1')
  return [pedido?.respostas?.fogo, golpe?.alvos[0]?.dano]
}

describe('B10f ("Ficou da B10e" (b)): a técnica da tabela à mão com a Pergunta na hora', () => {
  it('(b1) a Esperta imbui o fogo da Gram (+10 no Alvo); a Simples manda a 1ª resposta (Não), e as duas vão com a resposta', () => {
    expect([fogoEDano(lutaDoSiegfried(ESPERTA)), fogoEDano(lutaDoSiegfried(SIMPLES))]).toEqual([
      ['sim', DANO_DA_GRAM + FOGO],
      ['nao', DANO_DA_GRAM],
    ])
  })

  it('(b2) com a Ignição ligada o fogo é vetado: a Esperta manda Não e o golpe sai (o host não o recusa)', () => {
    expect(fogoEDano(lutaDoSiegfried(ESPERTA, [IGNICAO]))).toEqual(['nao', DANO_DA_GRAM])
  })
})

/**
 * B10g ("Ficou da B10f" (a), a (h) da B10e; laboratório L10e, `b5460d691`): a Rajada do Vincent atira com a bala da Rosa
 * ("Dano da Bala + 200") e pergunta "Um tiro" ou "Três tiros (+2 balas)", como em `stores/batalhaFabrica.l10eBalas.test.ts`.
 */
const RAJADA: PecaPergunta = {
  tipo: 'pergunta',
  npc: 'primeira',
  perguntas: [{ texto: 'Quantos tiros?', respostas: [{ nome: 'Um tiro', dano: 0, perfuracao: 0 }, { nome: 'Três tiros', dano: 60, perfuracao: 0, custo: { recurso: 'balas', valor: 2 } }] }],
}

/** A resposta e a bala do 1º pedido da Rajada que o host aceitou, e o pente da Rosa logo depois, com `noPente` balas (sem pilha fora). */
function tiroDaRajada(noPente: number): [string | number | undefined, string | undefined, number | undefined] {
  const armado = vincentArmado(noPente, 0)
  const rajada = tecnica('Rajada', armado, (golpe) => ({ ...golpe, acao: 'simples', custos: [], teste: { tipo: 'naoErra' }, ...(golpe.dano === undefined ? {} : { dano: { ...golpe.dano, base: { formula: 'Dano da Bala + 200' } } }), pecas: [RAJADA] }))
  // Só a Rajada no menu: o Desenhar o alvo do Vincent também diz "Dano da Bala".
  const vincent: Personagem = { ...armado, abas: { ...armado.abas, habilidades: [rajada] } }
  const escolhas: EscolhaDaVaga[] = [
    { ficha: vincent, lado: 'a' },
    { ficha: lutador('Alvo', 900), lado: 'b' },
  ]
  const luta = comecarLuta({ sistema: SISTEMA_DO_LABORATORIO, lutadores: lutadoresDe(escolhas), semente: SEMENTE, opcoes: ESPERTA })
  for (let passos = 0; passos < PASSOS_MAX && luta.resumo() === null; passos++) {
    const passo = luta.passo()
    if (passo === null) break
    if (passo.tipo !== 'agir' || passo.pedido.tipo !== 'habilidade' || passo.pedido.cartaoId !== rajada.id) continue
    const pente = luta.mesa().personagens().find((personagem) => personagem.nome.startsWith('Vincent'))?.mochila?.find((vaga) => vaga.id === VAGA_DA_ROSA)?.pente?.n
    return [passo.pedido.respostas?.[CHAVE], passo.pedido.balaId, pente]
  }
  return [undefined, undefined, undefined]
}

describe('B10g ("Ficou da B10f" (a)): as balas como preço da resposta no robô', () => {
  it('a Esperta manda a bala na Rajada; com 2 no pente, "Um tiro" (o pente desce 1); com 6, "Três tiros" (desce 3)', () => {
    expect([tiroDaRajada(2), tiroDaRajada(6)]).toEqual([
      ['Um tiro', BALA_DA_PRATA, 1],
      ['Três tiros', BALA_DA_PRATA, 3],
    ])
  })
})
