// @vitest-environment node
/**
 * LC-3 (PENDENCIAS das condições personalizáveis, nº 15): a condição criada pelo mestre no "Ao acertar" do item.
 * 1. O "O que acontece" do item (`frasesDoItem`) diz o que a criada faz, pelo catálogo do mestre (antes: "o mestre narra").
 * 2. A prévia da mira (`textoDoAoAcertar`) lê a regra da criada pelo mesmo catálogo.
 * LC-3c (nº 5 no item): "Aplica N pilhas", "Força xN" e o "Ajustar só neste item" na peça Condição, pelos dois caminhos
 * da batalha: a FICHA (a condição posta guarda os três e o espelho os traduz) e o SELO da batalha (a mesa sem condição
 * na ficha: o treino, a Arena, o token sem ficha). O Envenenado ajustado tira 9 por pilha; 3 pilhas com força 2 = 54.
 */
import { describe, expect, it } from 'vitest'
import { cartaoComAMecanica } from '../components/batalha/editor/gravarNoCartao'
import type { ItemDoCatalogo } from '../lib/acervoDeItens'
import { quemUsaDeTreino } from '../lib/batalha/ensaio/ensaioDoItem'
import { entradaDoAcervo } from '../lib/livros/acervoNoLivro'
import { dadosDaLinha } from '../lib/livros/linhaDaBiblioteca'
import { efeitosAoAcertar, fichaComAsCondicoesDoAcerto, textoDoAoAcertar } from '../lib/batalha/aoAcertarDoItem'
import type { PedidoDeAcao } from '../lib/batalha/combate'
import { danoPorVezDoSelo } from '../lib/batalha/condicoes'
import { ficha } from '../lib/batalha/fichasDaFatiaB.testkit'
import { PREFIXO_DA_ARMA_DA_MOCHILA, PREFIXO_DA_MUNICAO } from '../lib/batalha/leituraDaFicha'
import type { MecanicaV1 } from '../lib/batalha/mecanica/modelo'
import { mecanicaDoModelo } from '../lib/batalha/mecanica/modelos'
import { cartaoComTextoGerado } from '../lib/batalha/mecanica/textoGerado'
import { combatentesIniciais, type AutorDaAcao } from '../lib/batalha/turnos'
import { condicaoDaFabrica } from '../lib/condicoes/fabrica'
import type { AjusteDaCondicao } from '../lib/condicoes/modelo'
import { lerCondicaoPropria } from '../lib/condicoesProprias'
import { frasesDoItem, pecasDoItemGuardadas } from '../lib/itens/editorDoItem'
import type { PecaSimplesDoItem } from '../lib/itens/pecasDoItem'
import { novoCartao, novoPersonagem, type Personagem } from '../lib/personagem'
import { chaveDoSelo, pedidosDasCondicoesDaFicha } from '../lib/ponteDasCondicoes'
import { lutadoresDe, SISTEMA_DO_TESTE } from '../lib/treino/fichasDeTreino.testkit'
import { criarMesaEmMemoria } from '../lib/treino/mesaEmMemoria'
import type { CarriedItem, CondicaoPropria } from '../types/map'
import { criarBatalhaStore } from './batalhaFabrica'

const VENENO = 'Veneno da Bruxa'
/** A criada de antes que tira 5 por vez (a mesma de `batalhaFabrica.condicoesNadaSome.test.ts`). */
const DA_BRUXA: CondicaoPropria = (() => {
  const lida = lerCondicaoPropria({ id: 'cond_bruxa', nome: VENENO, cor: '#7ac74f', simbolo: 'gota', regra: 'vida', n: 5 })
  if (lida === null) throw new Error('a criada não leu')
  return lida
})()

describe('LC-3, nº 15: a condição criada no "Ao acertar" do item', () => {
  it('o "O que acontece" da bala diz o que o Veneno da Bruxa faz (perde 5 por vez), não "o mestre narra"', () => {
    const bala = { id: 'item_bruxa', nome: 'Bala da Bruxa', tipo: 'municao' as const, aoAcertar: pecasDoItemGuardadas([{ tipo: 'condicao', nome: VENENO, duracao: 2 }], 'acerto') }
    const contexto = { nomeDoItem: () => null, nomeDoAtributo: (id: string) => id, armasQueAceitam: () => [], criadas: [DA_BRUXA] }
    const frase = frasesDoItem(bala, contexto).find((linha) => linha.includes(VENENO))
    expect(frase).toContain('perde 5 de vida')
    expect(frase).not.toContain('o mestre narra')
  })

  it('a mira diz o número da peça como a criada o usa (vida por vez)', () => {
    expect(textoDoAoAcertar({ condicoes: [{ nome: VENENO, duracao: 2, n: 7 }], danoExtra: 0, empurrar: 0 }, [DA_BRUXA])).toBe(`Ao acertar: ${VENENO} (7 por vez) por 2 turnos`)
  })

  it('LC-3c (sobra (c) da LC-3a): a linha do Livros › Itens diz o que a criada faz, com as criadas da prévia', () => {
    // A linha mostra só a 1ª frase do "O que acontece": na arma de corpo sem o bloco do ataque, é a do "Ao acertar".
    const unha: ItemDoCatalogo = { id: 'item_bruxa', nome: 'Unha da Bruxa', imagem: null, descricao: '', categoria: 'Armas', preco: null, empilhavel: false, tipo: 'corpo', aoAcertar: pecasDoItemGuardadas([{ tipo: 'condicao', nome: VENENO, duracao: 2 }], 'acerto') }
    const ficha = { personagem: quemUsaDeTreino(SISTEMA_DO_TESTE), sistema: SISTEMA_DO_TESTE, soNomes: true as const, condicoes: [DA_BRUXA] }
    expect(dadosDaLinha(entradaDoAcervo(unha), 'corpo', ficha, SISTEMA_DO_TESTE, new Map()).frase).toContain('perde 5 de vida')
  })
})

// ─── LC-3c: o 5 no item (pilhas, força e Ajustar) ───────────────────────────

const ENVENENADO = (() => {
  const condicao = condicaoDaFabrica('envenenado')
  if (condicao === null) throw new Error('sem o Envenenado de fábrica')
  return condicao
})()
/** "Ajustar só neste item": o Envenenado da Bala Tóxica tira 9 por pilha (o de fábrica, 3). */
const AJUSTE: AjusteDaCondicao = { rotulo: 'Bala Tóxica', pecas: ENVENENADO.pecas.map((peca) => (peca.tipo === 'vez' ? { ...peca, v: 9 } : peca)) }
const PECA: PecaSimplesDoItem = { tipo: 'condicao', nome: ENVENENADO.nome, duracao: 3, pilhas: 3, forca: 2, ajuste: AJUSTE }
const POR_VEZ = 9 * 3 * 2
const ATRIBUTOS = { forca: 30, agilidade: 40, percepcao: 10, resistencia: 10, intuicao: 10, espirito: 10, carisma: 10, determinacao: 10 }

/** O Tiro Certeiro com a Bala Tóxica no pente, na mesa em memória (sem condição na ficha): o que o Envenenado do alvo tira por vez. */
function venenoDoAlvoNoTreino(): (number | null)[] {
  const CENA = 'cena_do_item'
  const bala: CarriedItem = { id: 'vaga_toxica', nome: 'Bala Tóxica', itemId: 'item_toxica', tipo: 'municao', quantidade: 10, empilhavel: true, regra: { bala: { modo: 'soma', valor: 5 }, aoAcertar: pecasDoItemGuardadas([PECA], 'acerto') } }
  const pistola: CarriedItem = {
    id: 'vaga_pistola',
    nome: 'Pistola',
    tipo: 'fogo',
    equipado: true,
    pente: { balaId: 'item_toxica', n: 6 },
    regra: { ataque: { dano: 20, soma: 'percepcao', acao: 'Ação Simples', alvos: 1 }, pente: { capacidade: 6, aceita: ['item_toxica'], recarga: { acao: 'Ação Simples', rodadas: 0 } } },
  }
  const semTecnica: Personagem = { ...ficha('Atiradora', ATRIBUTOS, { hp: 500, sp: 200, escudo: 0 }, {}), tipo: 'jogador', mochila: [pistola, bala] }
  const modelo = mecanicaDoModelo('golpe', SISTEMA_DO_TESTE)
  if (modelo.dano === undefined) throw new Error('o modelo golpe veio sem dano')
  const mecanica: MecanicaV1 = { ...modelo, acao: 'simples', dano: { ...modelo.dano, base: { formula: 'Dano da Bala + 30' } } }
  const base = novoCartao('Tiro Certeiro')
  const montado = cartaoComAMecanica(base, mecanica, 'mestre', { personagem: semTecnica, sistema: SISTEMA_DO_TESTE })
  if (montado === null) throw new Error('o editor recusou o Tiro Certeiro')
  const tiro = cartaoComTextoGerado(base, montado, SISTEMA_DO_TESTE, 'tecnica')
  const atiradora: Personagem = { ...semTecnica, abas: { ...semTecnica.abas, habilidades: [tiro] } }
  const alvo = ficha('Alvo', { ...ATRIBUTOS, agilidade: 5 }, { hp: 500, sp: 0, escudo: 0 }, {})
  const mesa = criarMesaEmMemoria(SISTEMA_DO_TESTE, lutadoresDe([{ ficha: atiradora, lado: 'a' }, { ficha: alvo, lado: 'b' }]))
  const loja = criarBatalhaStore(mesa, { rolarD20: () => 10, outraBatalhaLigada: () => false })
  const tokens = mesa.tokens()
  loja.getState().ligar(CENA, {}, { combatentes: combatentesIniciais(tokens, mesa.personagens(), mesa.sistema(), new Set(tokens.map((token) => token.id))), regras: null, desempate: 'd20' })
  const turnos = loja.getState().cenas[CENA]?.turnos
  const doAlvo = turnos?.cartas.find((carta) => carta.nome === 'Alvo')?.tokenId ?? ''
  if (turnos?.vez == null) throw new Error('sem vez')
  const jogador: AutorDaAcao = { tipo: 'jogador', playerId: 'jogador_1', nome: 'Jogador' }
  const pedido: PedidoDeAcao = { tipo: 'habilidade', cartaoId: tiro.id, armaId: `${PREFIXO_DA_ARMA_DA_MOCHILA}${pistola.id}`, balaId: `${PREFIXO_DA_MUNICAO}item_toxica`, alvos: [{ tokenId: doAlvo, dano: 35 }], surpresa: false, perfurante: false, custo: null, acao: null }
  expect(loja.getState().agir(CENA, jogador, { cartaId: turnos.vez, rodada: turnos.rodada }, pedido)).toBe(true)
  const golpeId = loja.getState().cenas[CENA]?.turnos.golpes?.[0]?.id ?? ''
  expect(loja.getState().reagir(CENA, { tipo: 'mestre' }, { tipo: 'naoReagir', golpeId, tokenId: doAlvo })).toBe(true)
  return (loja.getState().cenas[CENA]?.turnos.selos ?? []).filter((selo) => selo.tokenId === doAlvo && selo.nome.startsWith(ENVENENADO.nome)).map((selo) => danoPorVezDoSelo(selo))
}

describe('LC-3c, nº 5 no item: pilhas, força e Ajustar na condição do item', () => {
  it('na ficha: a condição posta guarda as 3 pilhas, a força 2 e o ajuste, e o espelho da batalha tira 54 por vez', () => {
    const blocos = { aoAcertar: pecasDoItemGuardadas([PECA], 'acerto') }
    const boneco = fichaComAsCondicoesDoAcerto(novoPersonagem(SISTEMA_DO_TESTE, 'npc', 'Boneco'), { condicoes: efeitosAoAcertar(blocos).condicoes, origem: 'Bala Tóxica' }, [])
    expect(boneco.condicoes?.[0]).toMatchObject({ pilhas: 3, forca: 2, ajuste: { rotulo: 'Bala Tóxica' } })
    const espelho = pedidosDasCondicoesDaFicha(boneco, []).get(chaveDoSelo(ENVENENADO.nome))
    if (espelho === undefined) throw new Error('o Envenenado da ficha não espelhou')
    expect(danoPorVezDoSelo(espelho)).toBe(POR_VEZ)
  })

  it('no selo da batalha (o treino): o Tiro Certeiro com a Bala Tóxica deixa o Envenenado que tira 54 por vez', () => {
    expect(venenoDoAlvoNoTreino()).toEqual([POR_VEZ])
  })
})
