// @vitest-environment node
/**
 * RECARREGAR / TROCAR BALA NA VEZ (docs/design/itens-rework/PLANO.md, E6a: "trocar de bala conta como
 * recarga"; protótipo `fazerRecarga` com `balaQuer`). Pedido da sessão de 09/12/2026: o jogador com bala
 * perfurante na mochila não tinha onde recarregar com ela na batalha. O host com a store de verdade:
 * - na vez dele, trocar Prata por Perfurante: o pente leva a nova, as de antes voltam à mochila, a ação
 *   da recarga é gasta, a linha entra no registro e o Desfazer volta tudo;
 * - fora da vez dele, ou com bala que a arma não aceita: recusa com o motivo, e nada muda.
 * Fichas inventadas.
 */
import { describe, expect, it } from 'vitest'
import { armasDe } from '../lib/batalha/leituraDaFicha'
import type { MesaDaBatalha } from '../lib/batalha/mesa'
import type { PonteDaBatalha, VezEsperada } from '../lib/batalha/ponte'
import { combatentesIniciais } from '../lib/batalha/turnos'
import { quantidadeDe } from '../lib/items'
import { personagemDoArquivo, type Personagem } from '../lib/personagem'
import { SISTEMA_ONE_PIECE } from '../lib/sistemaOnePiece'
import type { Token } from '../types/map'
import { criarBatalhaStore, type LojaDaBatalha } from '../stores/batalhaFabrica'
import { criarBatalhaNoHost, type ConexaoNaBatalha } from './batalhaNoHost'
import { parsePlayerMessage } from './protocol'

const CENA = 'cena_do_galpao'
const PRATA = 'item_bala-de-prata-teste'
const PERFURANTE = 'item_bala-perfurante-teste'
const FLECHA = 'item_flecha-teste'

function ficha(dados: Record<string, unknown>): Personagem {
  const lida = personagemDoArquivo(dados)
  if (lida === null) throw new Error('ficha de teste inválida')
  return lida
}

/** A mesa mínima: as fichas numa lista, o ajuste troca a da vez. */
function mesaDe(inicio: readonly Personagem[]): MesaDaBatalha {
  let personagens = inicio
  return {
    personagens: () => personagens,
    sistema: () => SISTEMA_ONE_PIECE,
    equipes: () => [],
    ajustarPersonagem: (personagemId, ajustar) => {
      const atual = personagens.find((personagem) => personagem.id === personagemId)
      if (atual === undefined) return false
      const novo = ajustar(atual)
      if (novo !== atual) personagens = personagens.map((personagem) => (personagem.id === personagemId ? novo : personagem))
      return true
    },
    trocarEquipe: () => false,
  }
}

function ponteDa(loja: LojaDaBatalha): PonteDaBatalha {
  const s = () => loja.getState()
  return {
    cena: (sceneKey) => s().cenas[sceneKey] ?? null,
    passarVez: (sceneKey, autor, esperado) => s().passarVez(sceneKey, autor, esperado),
    desfazer: (sceneKey, linhaId, autor) => s().desfazer(sceneKey, linhaId, autor),
    registrarAjuste: () => {},
    agir: (sceneKey, autor, vez, pedido) => s().agir(sceneKey, autor, vez, pedido),
    reagir: (sceneKey, autor, pedido) => s().reagir(sceneKey, autor, pedido),
    darDano: (sceneKey, autor, tokenId, valor) => s().darDano(sceneKey, autor, tokenId, valor),
    escolherArmas: (sceneKey, autor, personagemId, armas) => s().escolherArmas(sceneKey, autor, personagemId, armas),
    zerarCarga: (sceneKey, autor, personagemId) => s().zerarCarga(sceneKey, autor, personagemId),
    recarregar: (sceneKey, autor, vez, armaId, balaId) => s().recarregar(sceneKey, autor, vez, armaId, balaId),
  }
}

/** O Atirador (Agilidade 40, joga primeiro) com o Revólver de Teste: 3 Prata no pente, 10 Prata, 8 Perfurante e 5 Flechas na mochila. */
function galpao() {
  const atirador = ficha({
    id: 'pers_atirador_teste',
    tipo: 'jogador',
    nome: 'Atirador Teste',
    recursos: { hp: 300, sp: 60 },
    maximos: { hp: 300, sp: 60 },
    atributos: { percepcao: 30, agilidade: 40 },
    mochila: [
      {
        id: 'vaga_revolver',
        nome: 'Revólver de Teste',
        itemId: 'item_revolver-teste',
        tipo: 'fogo',
        equipado: true,
        pente: { balaId: PRATA, n: 3, nome: 'Bala de Prata Teste' },
        regra: { ataque: { dano: 20, soma: 'percepcao', acao: 'Ação Simples', alvos: 1 }, pente: { capacidade: 6, aceita: [PRATA, PERFURANTE], recarga: { acao: 'Ação Simples', rodadas: 0 } } },
      },
      { id: 'vaga_prata', nome: 'Bala de Prata Teste', itemId: PRATA, tipo: 'municao', quantidade: 10, empilhavel: true },
      { id: 'vaga_perfurante', nome: 'Bala Perfurante Teste', itemId: PERFURANTE, tipo: 'municao', quantidade: 8, empilhavel: true, regra: { bala: { modo: 'soma', valor: 5, perfurante: true } } },
      { id: 'vaga_flecha', nome: 'Flecha Teste', itemId: FLECHA, tipo: 'municao', quantidade: 5, empilhavel: true },
    ],
  })
  const boneco = ficha({ id: 'pers_boneco_teste', tipo: 'npc', nome: 'Boneco Teste', recursos: { hp: 100 }, maximos: { hp: 100 }, atributos: { agilidade: 5 } })
  const mesa = mesaDe([atirador, boneco])
  const tokens: Pick<Token, 'id' | 'characterId' | 'name' | 'hidden'>[] = [
    { id: 'tok_atirador', characterId: atirador.id, name: 'Atirador Teste', hidden: false },
    { id: 'tok_boneco', characterId: boneco.id, name: 'Boneco Teste', hidden: false },
  ]
  const loja = criarBatalhaStore(mesa, { rolarD20: () => 10, outraBatalhaLigada: () => false })
  const combatentes = combatentesIniciais(tokens, mesa.personagens(), mesa.sistema(), new Set(tokens.map((token) => token.id)))
  loja.getState().ligar(CENA, {}, { combatentes, regras: null, desempate: 'd20' })
  const host = criarBatalhaNoHost({ ponte: ponteDa(loja), agora: () => 1_000, paraOFio: (personagem) => personagem })
  const jogador: ConexaoNaBatalha = {
    clientId: 'c-jogador',
    playerId: 'jogador_teste',
    nome: 'Jogador Teste',
    lugar: {
      sceneKey: CENA,
      meusTokens: new Set(['tok_atirador']),
      fichasNaTela: tokens.map((token) => ({ id: token.id, name: token.name })),
      meusPersonagens: new Set([atirador.id]),
      personagemDaFicha: new Map([['tok_atirador', atirador.id]]),
    },
  }
  const turnos = () => {
    const cena = loja.getState().cenas[CENA]
    if (cena === undefined) throw new Error('a batalha não ligou')
    return cena.turnos
  }
  const vez = (): VezEsperada => {
    const atual = turnos()
    if (atual.vez === null) throw new Error('sem vez')
    return { cartaId: atual.vez, rodada: atual.rodada }
  }
  const doAtirador = () => {
    const achada = mesa.personagens().find((personagem) => personagem.id === atirador.id)
    if (achada === undefined) throw new Error('sem o Atirador na mesa')
    return achada
  }
  const naMochila = (itemId: string) => (doAtirador().mochila ?? []).filter((vaga) => vaga.itemId === itemId).reduce((soma, vaga) => soma + quantidadeDe(vaga), 0)
  const revolver = () => armasDe(doAtirador()).find((arma) => arma.pente !== undefined)
  return { loja, host, jogador, turnos, vez, doAtirador, naMochila, revolver }
}

/** O pedido como vem do fio: passa pelo parser do host. */
function pedidoDoFio(reqId: string, vez: VezEsperada, armaId: string, balaId: string) {
  const lido = parsePlayerMessage({ type: 'batalha.recarregar', reqId, vez, armaId, balaId })
  if (lido === null || lido.type !== 'batalha.recarregar') throw new Error('o parser recusou o pedido')
  return lido
}

describe('Recarregar / Trocar bala na vez (E6a)', () => {
  it('na vez dele, trocar Prata por Perfurante: o pente leva a nova, as 3 Prata voltam, a Simples é gasta, entra no registro e o Desfazer volta tudo', () => {
    const { loja, host, jogador, turnos, vez, naMochila, revolver } = galpao()
    const arma = revolver()
    if (arma === undefined) throw new Error('o Revólver não está no Atacar')
    expect(arma.balas.map((bala) => bala.itemId)).toEqual([PRATA])

    const resposta = host.recarregar(jogador, pedidoDoFio('r1', vez(), arma.id, PERFURANTE))
    expect(resposta.saidas.map((saida) => saida.msg)).toEqual([{ type: 'batalha.resultado', reqId: 'r1', ok: true }])
    expect(resposta.mudou).toBe(true)

    // O pente com 6 Perfurante; as 3 Prata de volta (10 -> 13); a Perfurante saiu da mochila (8 -> 2).
    expect(revolver()?.pente).toMatchObject({ n: 6, balaId: PERFURANTE })
    expect(naMochila(PRATA)).toBe(13)
    expect(naMochila(PERFURANTE)).toBe(2)
    // A mira lista a bala nova, e ela liga o Perfurante.
    expect(revolver()?.balas).toEqual([expect.objectContaining({ itemId: PERFURANTE, perfurante: true })])
    const carta = turnos().cartas.find((candidata) => candidata.tokenId === 'tok_atirador')
    expect(turnos().gastos[carta?.id ?? '']?.simples).toBe(1)
    const linha = loja.getState().cenas[CENA]?.registro.at(-1)
    expect(linha?.texto).toContain('Bala Perfurante Teste')
    expect(linha?.autor).toMatchObject({ tipo: 'jogador', playerId: 'jogador_teste' })

    // O Desfazer do jogador, pelo host: pente, mochila e ação voltam.
    expect(host.desfazer(jogador, { type: 'batalha.desfazer', reqId: 'd1', linhaId: linha?.id ?? '' }).mudou).toBe(true)
    expect(revolver()?.pente).toMatchObject({ n: 3, balaId: PRATA })
    expect(naMochila(PRATA)).toBe(10)
    expect(naMochila(PERFURANTE)).toBe(8)
    expect(turnos().gastos[carta?.id ?? '']?.simples ?? 0).toBe(0)
  })

  it('recusa com o motivo, sem mudar nada: bala que a arma não aceita, e fora da vez dele', () => {
    const { host, jogador, vez, naMochila, revolver } = galpao()
    const arma = revolver()
    if (arma === undefined) throw new Error('o Revólver não está no Atacar')

    const flecha = host.recarregar(jogador, pedidoDoFio('r1', vez(), arma.id, FLECHA))
    expect(flecha.mudou).toBe(false)
    expect(flecha.saidas.map((saida) => saida.msg)).toEqual([{ type: 'batalha.resultado', reqId: 'r1', ok: false, motivo: 'Revólver de Teste não aceita Flecha Teste' }])

    // Passa a vez ao Boneco: a vez de agora não é dele.
    const daVez = vez()
    expect(host.passar(jogador, { type: 'batalha.passar', reqId: 'p1', cartaId: daVez.cartaId, rodada: daVez.rodada }).mudou).toBe(true)
    const foraDaVez = host.recarregar(jogador, pedidoDoFio('r2', vez(), arma.id, PERFURANTE))
    expect(foraDaVez.mudou).toBe(false)
    expect(foraDaVez.saidas.map((saida) => saida.msg)).toEqual([{ type: 'batalha.resultado', reqId: 'r2', ok: false, motivo: 'Essa ficha não pode fazer isso agora' }])

    expect(revolver()?.pente).toMatchObject({ n: 3, balaId: PRATA })
    expect(naMochila(PERFURANTE)).toBe(8)
    expect(naMochila(FLECHA)).toBe(5)
  })
})
