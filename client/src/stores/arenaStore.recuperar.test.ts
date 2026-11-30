// @vitest-environment node
/**
 * ARENA — "Recuperar" (pedido do dono de 30/11/2026: "na Arena não tem uma opção de só no teste o boneco recuperar a
 * vida e SP e ESCUDO"). Na carta: HP, SP e Escudo da cópia ao máximo, uma linha no registro e o Desfazer volta; tudo
 * cheio = nada grava. No Judge com "Recupera tudo no começo de cada rodada": a rodada vira e ele volta cheio, com uma
 * linha curta.
 */
import { afterEach, describe, expect, it } from 'vitest'
import { AUTOR_DA_ARENA } from '../lib/arena/estadoDaArena'
import { CENA_DA_ARENA } from '../lib/arena/tipos'
import type { MudancaDoAjuste } from '../lib/batalha/combate'
import { novoPersonagem, type Personagem } from '../lib/personagem'
import { ID_ONE_PIECE, SISTEMA_ONE_PIECE } from '../lib/sistemaOnePiece'
import { batalhaDaArena, recuperarNaArena, useArenaStore } from './arenaStore'

/** Uma ficha cheia: HP 600/600, SP 60/60, Escudo 20 (o Iniciar grava 20 como o cheio). */
function ficha(id: string, nome: string, agilidade: number): Personagem {
  const base = novoPersonagem(SISTEMA_ONE_PIECE, 'jogador', nome)
  return { ...base, id, atributos: { ...base.atributos, agilidade }, recursos: { hp: 600, sp: 60, escudo: 20 }, maximos: { hp: 600, sp: 60 } }
}

const VINCENT = ficha('p-vincent', 'Vincent G.', 40)
const SIEGFRIED = ficha('p-siegfried', 'Siegfried', 20)

function cena() {
  const atual = batalhaDaArena.getState().cenas[CENA_DA_ARENA]
  if (atual === undefined) throw new Error('a luta não começou')
  return atual
}

function copiaDe(nome: string): Personagem {
  const copia = useArenaStore.getState().sessao?.copias.find((candidata) => candidata.nome === nome)
  if (copia === undefined) throw new Error(`sem a cópia de ${nome}`)
  return copia
}

function tokenDe(nome: string): string {
  const token = useArenaStore.getState().sessao?.tokens.find((candidato) => candidato.name === nome)
  if (token === undefined) throw new Error(`sem o token de ${nome}`)
  return token.id
}

afterEach(() => {
  useArenaStore.getState().sair()
})

describe('arena: Recuperar', () => {
  it('na carta: HP, SP e Escudo ao máximo, a linha "recuperou" e o Desfazer volta; tudo cheio não grava nada', () => {
    const arena = useArenaStore.getState()
    arena.abrir(ID_ONE_PIECE)
    arena.escolher(VINCENT.id, 'a')
    arena.escolher(SIEGFRIED.id, 'b')
    expect(useArenaStore.getState().lutar([VINCENT, SIEGFRIED])).toBe(true)
    const vincent = tokenDe('Vincent G.')
    const mudancas: MudancaDoAjuste[] = [
      { tipo: 'atual', recursoId: 'hp', valor: 450 },
      { tipo: 'atual', recursoId: 'sp', valor: 5 },
      { tipo: 'atual', recursoId: 'escudo', valor: 3 },
    ]
    expect(batalhaDaArena.getState().ajustar(CENA_DA_ARENA, AUTOR_DA_ARENA, { tokenId: vincent, mudancas })).toBe(true)
    expect(copiaDe('Vincent G.').recursos).toMatchObject({ hp: 450, sp: 5, escudo: 3 })

    expect(recuperarNaArena([vincent], 'carta')).toBe(true)
    const linha = cena().registro.at(-1)
    if (linha === undefined) throw new Error('sem a linha da recuperação')
    expect(copiaDe('Vincent G.').recursos).toMatchObject({ hp: 600, sp: 60, escudo: 20 })
    expect(linha.texto).toBe('Vincent G. recuperou: HP 600/600, SP 60/60, Escudo 20/20')

    expect(batalhaDaArena.getState().desfazer(CENA_DA_ARENA, linha.id, AUTOR_DA_ARENA)).toBe(true)
    expect(copiaDe('Vincent G.').recursos).toMatchObject({ hp: 450, sp: 5, escudo: 3 })

    // O Siegfried está cheio: nada a recuperar, nenhuma linha nova.
    const linhas = cena().registro.length
    expect(recuperarNaArena([tokenDe('Siegfried')], 'carta')).toBe(false)
    expect(cena().registro.length).toBe(linhas)
  })

  it('o Judge com "Recupera tudo no começo de cada rodada" volta cheio quando a rodada vira, com a linha curta', async () => {
    const arena = useArenaStore.getState()
    arena.abrir(ID_ONE_PIECE)
    arena.trocarModo('boneco')
    arena.escolher(VINCENT.id, 'a')
    arena.ajustarBoneco({ infinito: false, hp: 100, escudo: 20, recuperaACadaRodada: true })
    expect(useArenaStore.getState().lutar([VINCENT])).toBe(true)
    const judge = useArenaStore.getState().sessao?.boneco?.tokenId
    if (judge === undefined) throw new Error('sem o Judge')
    // 50 de dano: o Escudo (20) primeiro, o resto no HP (100 → 70).
    expect(batalhaDaArena.getState().darDano(CENA_DA_ARENA, AUTOR_DA_ARENA, judge, 50)).toBe(true)
    expect(copiaDe('Judge').recursos).toMatchObject({ hp: 70, escudo: 0 })

    const rodada = cena().turnos.rodada
    for (let passe = 0; passe < 4 && cena().turnos.rodada === rodada; passe += 1) batalhaDaArena.getState().passarVez(CENA_DA_ARENA, AUTOR_DA_ARENA)
    expect(cena().turnos.rodada).toBe(rodada + 1)
    // A recuperação entra numa microtarefa, depois da ação que virou a rodada.
    await Promise.resolve()
    expect(copiaDe('Judge').recursos).toMatchObject({ hp: 100, escudo: 20 })
    expect(cena().registro.at(-1)?.texto).toBe(`Judge recuperou tudo no começo da rodada ${rodada + 1}`)
  })

  it('Dois lados (P5): a chave do Vincent recupera só ele na rodada nova; a da luta inteira, os dois numa linha', async () => {
    const arena = useArenaStore.getState()
    arena.abrir(ID_ONE_PIECE)
    arena.escolher(VINCENT.id, 'a')
    arena.escolher(SIEGFRIED.id, 'b')
    expect(useArenaStore.getState().lutar([VINCENT, SIEGFRIED])).toBe(true)
    // Valores novos a cada vez: o ajuste que não muda nada devolve `false`.
    const machucarOsDois = (hp: number, sp: number) => {
      for (const nome of ['Vincent G.', 'Siegfried']) {
        const mudancas: MudancaDoAjuste[] = [
          { tipo: 'atual', recursoId: 'hp', valor: hp },
          { tipo: 'atual', recursoId: 'sp', valor: sp },
        ]
        expect(batalhaDaArena.getState().ajustar(CENA_DA_ARENA, AUTOR_DA_ARENA, { tokenId: tokenDe(nome), mudancas })).toBe(true)
      }
    }
    const virarARodada = async (): Promise<number> => {
      const rodada = cena().turnos.rodada
      for (let passe = 0; passe < 4 && cena().turnos.rodada === rodada; passe += 1) batalhaDaArena.getState().passarVez(CENA_DA_ARENA, AUTOR_DA_ARENA)
      expect(cena().turnos.rodada).toBe(rodada + 1)
      // A recuperação entra numa microtarefa, depois da ação que virou a rodada.
      await Promise.resolve()
      return rodada + 1
    }

    // A chave de uma ficha (o menu da carta, na luta): só o Vincent volta cheio.
    useArenaStore.getState().ligarRecuperacaoNaRodada({ personagemId: VINCENT.id, lado: 'a' }, true)
    machucarOsDois(450, 5)
    let rodada = await virarARodada()
    expect(copiaDe('Vincent G.').recursos).toMatchObject({ hp: 600, sp: 60 })
    expect(copiaDe('Siegfried').recursos).toMatchObject({ hp: 450, sp: 5 })
    expect(cena().registro.at(-1)?.texto).toBe(`Vincent G. recuperou tudo no começo da rodada ${rodada}`)

    // A luta inteira (a chave da barra): os dois, numa linha só.
    useArenaStore.getState().ligarRecuperacaoNaRodada('todos', true)
    machucarOsDois(400, 4)
    rodada = await virarARodada()
    expect(copiaDe('Vincent G.').recursos).toMatchObject({ hp: 600, sp: 60 })
    expect(copiaDe('Siegfried').recursos).toMatchObject({ hp: 600, sp: 60 })
    expect(cena().registro.at(-1)?.texto).toBe(`Vincent G., Siegfried recuperaram tudo no começo da rodada ${rodada}`)
  })
})
