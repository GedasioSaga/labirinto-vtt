import { describe, expect, it } from 'vitest'
import type { SeloDaBatalha, SeloDoGolpe } from '../../lib/batalha/combate'
import { danoPorVezDoSelo, esquivaComDesvantagem } from '../../lib/batalha/condicoes'
import { selosQueALimpezaTira } from '../../lib/batalha/debuffs'
import { criarMarca, moldeDaMarca, vezesDaMarca } from '../../lib/batalha/marca'
import { lerMecanicaParaOMotor } from '../../lib/batalha/mecanica/golpe'
import { linhaDoCartaoMontado, selosDasPecas } from '../../lib/batalha/mecanica/leitura'
import { criarSelo, entradaDoSelo } from '../../lib/batalha/selos'
import type { TurnosDaCena } from '../../lib/batalha/turnos'
import { PRAZO_PADRAO, type CondicaoMontada } from '../../lib/condicoes/modelo'
import { traduzirCondicao } from '../../lib/condicoes/traducao'
import type { CondicaoPropria } from '../../types/map'
import { comPilhasDaMesa, condicaoDoPedido, pedidoComACondicao } from './selos'

/**
 * CONDIÇÕES PERSONALIZÁVEIS, E3 (docs/design/condicoes-personalizaveis/PLANO.md §4): os 3 testes do motor. A técnica é
 * lida pelo leitor de verdade (`lerMecanicaParaOMotor`), e o selo nasce pela store (`pedidoComACondicao`, a mesma função
 * de todo selo que a store cria) sem o catálogo do mestre: é o caminho do duelo do Worker (`lib/treino/duelo.ts` usa a
 * mesma store, numa mesa em memória sem `condicoesCriadas`).
 *  1. o caso do dono: a Marca ×2 sem "desvia" não dá o d20 a mais na esquiva; com "desvia", dá; a de antes, como hoje;
 *  2. a variação "Envenenado (Punho Tóxico)": tira 5, não sai no teste, e "Tira Envenenado", a Contra-condição e o
 *     "se ganhar de novo" a tratam como o Envenenado (pela base);
 *  3. pilhas e força: 3 pilhas de Envenenado tiram 9, 5 de Sangrando ficam no teto 3, a força ×2 no Queimando tira 20.
 */

const ALVO = 'token-alvo'
const QUEM_BATE = 'p-quem-bate'
const SEM_CATALOGO: readonly CondicaoPropria[] = []

/** A técnica comum, sem nada além do que cada teste põe. */
const TECNICA = { acao: 'simples', custos: [], limite: {}, alvo: { quem: 'inimigos', forma: { tipo: 'um' } }, teste: { tipo: 'reacao' }, efeitos: [], dano: { base: { fixo: 20 } } }

const TURNOS: TurnosDaCena = { cartas: [], vez: null, rodada: 1, desempate: 'd20', d20: {}, empates: {}, extras: {}, gastos: {} }

/** Os selos que a técnica v7 com estes Efeitos põe no alvo, pelo leitor do motor. */
function selosDaTecnica(efeitos: readonly unknown[]): SeloDoGolpe[] {
  const lida = lerMecanicaParaOMotor({ ...TECNICA, versao: 7, efeitos })
  if (lida.tipo !== 'pecas') throw new Error(`a técnica foi recusada: ${JSON.stringify(lida)}`)
  return selosDasPecas(lida.mecanica).noAlvo
}

function primeiro(selos: readonly SeloDoGolpe[]): SeloDoGolpe {
  const [selo] = selos
  if (selo === undefined) throw new Error('a técnica não pôs selo')
  return selo
}

/** O selo do golpe no alvo, como a store o cria (a condição resolvida e congelada ao nascer). */
function noAlvo(pedido: SeloDoGolpe, id: string): SeloDaBatalha {
  return criarSelo(ALVO, pedidoComACondicao(pedido, SEM_CATALOGO, QUEM_BATE), { id, rodada: 1, tokenDaVez: null })
}

/** A marca que a técnica com esta peça Marca deixa no alvo acertado (leitura da peça, molde e `criarMarca`, como no golpe). */
function marcaDaTecnica(versao: 6 | 7, peca: Readonly<Record<string, unknown>>): SeloDaBatalha {
  const linha = linhaDoCartaoMontado({ mecanica: { ...TECNICA, versao, pecas: [{ tipo: 'marca', ...peca }] }, nome: 'Desenhar o Alvo' })
  if (linha?.marca === undefined) throw new Error('a técnica não marca')
  return criarMarca(TURNOS, ALVO, { selo: 'marca-1', linha: 'linha-1' }, { id: 'tecnica-1', nome: 'Desenhar o Alvo' }, moldeDaMarca(linha.marca, QUEM_BATE))
}

describe('E3 (1): o caso do dono, a Marca ×2 da técnica', () => {
  it('sem "desvia", a esquiva do marcado rola 1 d20; com "desvia", 2 d20 (fica o menor); a técnica de antes, 2 d20 como hoje', () => {
    // `esquivaComDesvantagem` é o portão da store (stores/batalha/golpe.ts): verdadeiro = mais um d20 na esquiva, fica o menor.
    const semDesviar = marcaDaTecnica(7, { vezes: 2, desvDesv: false })
    expect(esquivaComDesvantagem([semDesviar], undefined)).toBe(false)
    expect(semDesviar.regras?.esquivaComDesvantagem).toBeUndefined()
    expect(vezesDaMarca(semDesviar)).toBe(2)

    const desviando = marcaDaTecnica(7, { vezes: 2, desvDesv: true })
    expect(esquivaComDesvantagem([desviando], undefined)).toBe(true)
    expect(vezesDaMarca(desviando)).toBe(2)

    // A salva antes da leva (versão 6, sem a chave): o nome "Marcado" decide, como hoje (D2).
    const deAntes = marcaDaTecnica(6, { vezes: 2 })
    expect(deAntes.nome).toBe('Marcado')
    expect(esquivaComDesvantagem([deAntes], undefined)).toBe(true)
    expect(vezesDaMarca(deAntes)).toBe(2)
    // Nada chega pelo nome depois: a regra nasce congelada nas três.
    expect([semDesviar, desviando, deAntes].map((marca) => marca.regras?.condId)).toEqual(['marcado', 'marcado', 'marcado'])
  })
})

const PUNHO_TOXICO = {
  rotulo: 'Punho Tóxico',
  pecas: [
    { tipo: 'vez', quando: 'comeco', faz: 'tira', v: 5, conta: 'fixo', recurso: 'vida' },
    { tipo: 'danoCura', curaV: -50 },
  ],
  saidas: [],
}

/** Uma Contra-condição que tira o Envenenado ao entrar (o Molhado de fábrica só tira o Queimando). */
const ANTIDOTO: CondicaoMontada = { id: 'cond_antidoto', nome: 'Antídoto', tipo: 'positiva', pecas: [{ tipo: 'contra', apaga: ['envenenado'], impede: false }], prazo: PRAZO_PADRAO, saidas: [] }

describe('E3 (2): a variação mora na técnica e, para o resto, é a base', () => {
  it('"Envenenado (Punho Tóxico)" tira 5 e não sai no teste; "Tira Envenenado", a Contra e o "de novo" a tratam como o Envenenado', () => {
    const pedido = primeiro(selosDaTecnica([{ tipo: 'selo', nome: 'Envenenado', duracao: 3, ajuste: PUNHO_TOXICO }]))
    expect(condicaoDoPedido(pedido, SEM_CATALOGO)?.variacao).toBe('Punho Tóxico')
    const variacao = noAlvo(pedido, 'selo-1')
    // O nome do selo tem teto de 24: o rótulo que não cabe é cortado com reticências.
    expect(variacao.nome).toBe('Envenenado (Punho Tóxi…)')
    expect(variacao.regras).toMatchObject({ condId: 'envenenado', base: 'Envenenado', variacao: 'Punho Tóxico', deNovo: 'pilha' })
    expect(danoPorVezDoSelo(variacao)).toBe(5)
    expect(variacao.regra?.curaRecebida).toBe(-50)
    // Sem a saída "teste de Resistência CD 12": nada a testar para sair.
    expect(variacao.regras?.saidas).toBeUndefined()

    expect(selosQueALimpezaTira([variacao], ALVO, { nomes: ['Envenenado'] })).toEqual([variacao])
    const antidoto = criarSelo(ALVO, traduzirCondicao(ANTIDOTO), { id: 'selo-2', rodada: 1, tokenDaVez: null })
    const comOAntidoto = entradaDoSelo([variacao], antidoto)
    expect(comOAntidoto.tipo === 'entrou' ? comOAntidoto.apagados : comOAntidoto.tipo).toEqual([variacao])

    // A mesma técnica de novo: soma a pilha com os números da variação (5 por pilha).
    const deNovo = entradaDoSelo([variacao], noAlvo(pedido, 'selo-3'), { comPilhas: comPilhasDaMesa(SEM_CATALOGO, condicaoDoPedido(pedido, SEM_CATALOGO)) })
    expect(deNovo.tipo).toBe('pilha')
    if (deNovo.tipo === 'pilha') expect([deNovo.depois.pilhas, danoPorVezDoSelo(deNovo.depois)]).toEqual([2, 10])
    // O Envenenado de fábrica em quem tem a variação é a mesma condição: soma a pilha, não entra um segundo selo.
    const base = primeiro(selosDaTecnica([{ tipo: 'selo', nome: 'Envenenado', duracao: 3 }]))
    expect(entradaDoSelo([variacao], noAlvo(base, 'selo-4'), { comPilhas: comPilhasDaMesa(SEM_CATALOGO, condicaoDoPedido(base, SEM_CATALOGO)) }).tipo).toBe('pilha')
  })
})

describe('E3 (3): pilhas e força chegam à tradução', () => {
  it('3 pilhas de Envenenado tiram 9; 5 de Sangrando ficam no teto 3; a força ×2 no Queimando tira 20 e fica quando pega de novo', () => {
    const [envenenado, sangrando, queimando] = selosDaTecnica([
      { tipo: 'selo', nome: 'Envenenado', duracao: 3, pilhas: 3 },
      { tipo: 'selo', nome: 'Sangrando', duracao: 3, pilhas: 5 },
      { tipo: 'selo', nome: 'Queimando', duracao: 3, forca: 2 },
    ])
    if (envenenado === undefined || sangrando === undefined || queimando === undefined) throw new Error('a técnica não pôs os 3 selos')

    const tresPilhas = noAlvo(envenenado, 'selo-1')
    expect([tresPilhas.pilhas, danoPorVezDoSelo(tresPilhas)]).toEqual([3, 9])

    const noTeto = noAlvo(sangrando, 'selo-2')
    expect([noTeto.pilhas, danoPorVezDoSelo(noTeto)]).toEqual([3, 30])

    const comForca = noAlvo(queimando, 'selo-3')
    expect([comForca.regras?.forca, danoPorVezDoSelo(comForca)]).toEqual([2, 20])

    // D6: a força não muda quando pega de novo (o Envenenado ×2 com 2 pilhas tira 3 × 2 × 2).
    const forte = primeiro(selosDaTecnica([{ tipo: 'selo', nome: 'Envenenado', duracao: 3, forca: 2 }]))
    const deNovo = entradaDoSelo([noAlvo(forte, 'selo-4')], noAlvo(forte, 'selo-5'), { comPilhas: comPilhasDaMesa(SEM_CATALOGO, condicaoDoPedido(forte, SEM_CATALOGO)) })
    expect(deNovo.tipo === 'pilha' ? [deNovo.depois.pilhas, deNovo.depois.regras?.forca, danoPorVezDoSelo(deNovo.depois)] : deNovo.tipo).toEqual([2, 2, 12])
  })
})
