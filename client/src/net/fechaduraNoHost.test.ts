import { describe, expect, it } from 'vitest'
import type { Fechadura, JogadaNaFechadura } from '../lib/fechaduras/tipos'
import type { CarriedItem, DoorState, Token } from '../types/map'
import { agirNaFechadura, type PedidoNaFechadura } from './fechaduraNoHost'

/**
 * FECHADURAS no host (docs/design/fechaduras/PLANO.md, "Via de rede"): o host
 * é a autoridade. Confere a porta, o alcance, o item, a trava e o fôlego; a
 * senha certa sempre abre e a errada nunca; o lock pick quebra pelo sorteio.
 */
const WALL = 'w-porta'

function ficha(mochila: CarriedItem[] = []): Token {
  return { id: 'tok-ana', characterId: null, name: 'Ana', x: 0, y: 0, size: 1, image: null, color: '#3cff00', mochila }
}

function porta(fechadura: Fechadura, locked = true): DoorState {
  return { open: false, locked, kind: 'normal', fechadura }
}

function pedido(fechadura: Fechadura, jogada: JogadaNaFechadura | null, extra: Partial<PedidoNaFechadura> = {}): PedidoNaFechadura {
  return { wallId: WALL, door: porta(fechadura), fichas: [ficha()], paradas: false, personagens: [], atributosDoSistema: [], jogada, nomeDoJogador: 'Bia', agora: 1000, sorteio: 0.5, ...extra }
}

const LOCK_PICK: CarriedItem = { id: 'v1', nome: 'lock PICK ', quantidade: 2 }

describe('agirNaFechadura', () => {
  it('a senha certa sempre abre: destranca e abre a porta, com aviso ao mestre', () => {
    const r = agirNaFechadura(pedido({ tipo: 'senha', dificuldade: 'normal', senha: '0451' }, { resultado: 'senha', senha: '0451' }))
    expect(r.ok && r.tipo === 'abriu' ? r.aplicado.abrirPorta : null).toBe(WALL)
    expect(r.ok && r.tipo === 'abriu' ? r.aplicado.aviso?.titulo : null).toBe('Bia abriu a porta')
  })

  it('a senha errada nunca abre, conta o erro e trava no limite', () => {
    const fechadura: Fechadura = { tipo: 'senha', dificuldade: 'normal', senha: '0451', travaApos: 2 }
    const primeira = agirNaFechadura(pedido(fechadura, { resultado: 'senha', senha: '1234' }))
    if (!primeira.ok || primeira.tipo !== 'falhou') throw new Error(`esperava falhou: ${JSON.stringify(primeira)}`)
    expect(primeira.aplicado?.abrirPorta).toBeUndefined()
    expect(primeira.texto).toBe('Senha errada. Resta 1 tentativa.')
    const comUmErro = primeira.aplicado?.fechadura?.fechadura
    expect(comUmErro?.erros).toBe(1)
    if (comUmErro === undefined) throw new Error('sem fechadura nova')
    const segunda = agirNaFechadura(pedido(comUmErro, { resultado: 'senha', senha: '9999' }))
    expect(segunda.ok && segunda.tipo === 'falhou' ? segunda.texto : null).toBe('Senha errada. A fechadura travou.')
    const travada = segunda.ok && segunda.tipo === 'falhou' ? segunda.aplicado?.fechadura?.fechadura : undefined
    if (travada === undefined) throw new Error('sem fechadura travada')
    expect(agirNaFechadura(pedido(travada, { resultado: 'senha', senha: '0451' }))).toEqual({ ok: false, motivo: 'fechadura_travada' })
    // Na Senha, só a senha abre: "venceu" do jogador não vale.
    expect(agirNaFechadura(pedido(fechadura, { resultado: 'venceu' }))).toEqual({ ok: false, motivo: 'indisponivel' })
  })

  it('o Lock pick é exigido já ao entrar', () => {
    const lockpick: Fechadura = { tipo: 'lockpick', dificuldade: 'normal' }
    expect(agirNaFechadura(pedido(lockpick, null))).toEqual({ ok: false, motivo: 'sem_lock_pick' })
    expect(agirNaFechadura(pedido(lockpick, null, { fichas: [ficha([LOCK_PICK])] }))).toEqual({ ok: true, tipo: 'entrou' })
  })

  it('o Lock pick quebra pelo sorteio (Normal 25%) e sai um da mochila; desligado, nunca', () => {
    const lockpick: Fechadura = { tipo: 'lockpick', dificuldade: 'normal' }
    const quebrou = agirNaFechadura(pedido(lockpick, { resultado: 'falhou' }, { fichas: [ficha([LOCK_PICK])], sorteio: 0.2 }))
    if (!quebrou.ok || quebrou.tipo !== 'falhou') throw new Error('esperava falhou')
    expect(quebrou.texto).toBe('Seu Lock pick quebrou.')
    expect(quebrou.aplicado?.mochilasDosBonecos).toEqual([{ tokenId: 'tok-ana', mochila: [{ ...LOCK_PICK, quantidade: 1 }] }])
    const inteiro = agirNaFechadura(pedido(lockpick, { resultado: 'falhou' }, { fichas: [ficha([LOCK_PICK])], sorteio: 0.3 }))
    expect(inteiro.ok && inteiro.tipo === 'falhou' ? [inteiro.texto, inteiro.aplicado] : null).toEqual(['Não abriu. Tente de novo.', null])
    const semQuebrar = agirNaFechadura(pedido({ ...lockpick, quebra: false }, { resultado: 'falhou' }, { fichas: [ficha([LOCK_PICK])], sorteio: 0 }))
    expect(semQuebrar.ok && semQuebrar.tipo === 'falhou' ? semQuebrar.aplicado : 'x').toBeNull()
  })

  it('Arrombar: falhar faz barulho no aviso do mestre e, com Cansa, tira o fôlego', () => {
    const arrombar: Fechadura = { tipo: 'arrombar', dificuldade: 'normal', cansaS: 10 }
    const r = agirNaFechadura(pedido(arrombar, { resultado: 'falhou' }))
    if (!r.ok || r.tipo !== 'falhou') throw new Error('esperava falhou')
    expect(r.aplicado?.aviso?.titulo).toBe('Barulho: Bia tentou arrombar uma porta')
    expect(r.semFolegoAte).toBe(11_000)
    expect(agirNaFechadura(pedido(arrombar, null, { agora: 5000, semFolegoAte: 11_000 }))).toEqual({ ok: false, motivo: 'sem_folego' })
    const quieto = agirNaFechadura(pedido({ tipo: 'arrombar', dificuldade: 'normal', barulho: false }, { resultado: 'falhou' }))
    expect(quieto.ok && quieto.tipo === 'falhou' ? quieto.aplicado : 'x').toBeNull()
  })

  it('Mecanismo com peça faltando: sem ela não abre; com ela abre e a peça fica no mecanismo', () => {
    const mecanismo: Fechadura = { tipo: 'mecanismo', dificuldade: 'normal', peca: 'Engrenagem' }
    expect(agirNaFechadura(pedido(mecanismo, { resultado: 'venceu' }))).toEqual({ ok: false, motivo: 'sem_a_peca' })
    const r = agirNaFechadura(pedido(mecanismo, { resultado: 'venceu' }, { fichas: [ficha([{ id: 'v9', nome: 'Engrenagem' }])] }))
    expect(r.ok && r.tipo === 'abriu' ? [r.aplicado.abrirPorta, r.aplicado.mochilasDosBonecos] : null).toEqual([WALL, [{ tokenId: 'tok-ana', mochila: [] }]])
  })

  it('Mecanismo com a peça da lista: confere pelo item do Acervo e não pelo nome, e tira uma da pilha', () => {
    const mecanismo: Fechadura = { tipo: 'mecanismo', dificuldade: 'normal', peca: 'Mola de aço', pecaItemId: 'item_peca_mec-mola' }
    // O mesmo nome, mas outro item (escrito à mão): não serve.
    expect(agirNaFechadura(pedido(mecanismo, { resultado: 'venceu' }, { fichas: [ficha([{ id: 'v1', nome: 'Mola de aço' }])] }))).toEqual({ ok: false, motivo: 'sem_a_peca' })
    // O item da lista, renomeado pelo mestre no Acervo depois: serve.
    const mola: CarriedItem = { id: 'v2', itemId: 'item_peca_mec-mola', nome: 'Mola velha', quantidade: 2 }
    const r = agirNaFechadura(pedido(mecanismo, { resultado: 'venceu' }, { fichas: [ficha([mola])] }))
    expect(r.ok && r.tipo === 'abriu' ? r.aplicado.mochilasDosBonecos : null).toEqual([{ tokenId: 'tok-ana', mochila: [{ ...mola, quantidade: 1 }] }])
  })

  it('recusa longe, parada e porta já destrancada', () => {
    const cofre: Fechadura = { tipo: 'cofre', dificuldade: 'facil' }
    expect(agirNaFechadura(pedido(cofre, null, { fichas: [] }))).toEqual({ ok: false, motivo: 'longe' })
    expect(agirNaFechadura(pedido(cofre, null, { fichas: [], paradas: true }))).toEqual({ ok: false, motivo: 'congelado' })
    expect(agirNaFechadura({ ...pedido(cofre, { resultado: 'venceu' }), door: porta(cofre, false) })).toEqual({ ok: false, motivo: 'porta_destrancada' })
  })

  it('toda tentativa conferida vira uma linha do registro da página Jogos, também as que não dão aviso', () => {
    const registro = (fechadura: Fechadura, jogada: JogadaNaFechadura, extra: Partial<PedidoNaFechadura> = {}) => {
      const r = agirNaFechadura(pedido(fechadura, jogada, extra))
      return r.ok && (r.tipo === 'abriu' || r.tipo === 'falhou') ? r.registro : null
    }
    const comLockPick = { fichas: [ficha([LOCK_PICK])] }
    expect(registro({ tipo: 'cofre', dificuldade: 'normal' }, { resultado: 'venceu' })).toEqual({ resultado: 'abriu', ficha: 'Ana', texto: 'Cofre de disco, Normal.' })
    expect(registro({ tipo: 'cofre', dificuldade: 'normal' }, { resultado: 'falhou' })).toEqual({ resultado: 'nao_abriu', ficha: 'Ana', texto: 'Não abriu. Tente de novo.' })
    expect(registro({ tipo: 'lockpick', dificuldade: 'dificil' }, { resultado: 'falhou' }, { ...comLockPick, sorteio: 0 })?.resultado).toBe('quebrou')
    expect(registro({ tipo: 'lockpick', dificuldade: 'dificil' }, { resultado: 'falhou' }, { ...comLockPick, sorteio: 0.99 })?.resultado).toBe('nao_abriu')
    expect(registro({ tipo: 'senha', dificuldade: 'normal', senha: '0451' }, { resultado: 'senha', senha: '1' })?.resultado).toBe('senha_errada')
    expect(registro({ tipo: 'senha', dificuldade: 'normal', senha: '0451', travaApos: 1 }, { resultado: 'senha', senha: '1' })?.resultado).toBe('travou')
    expect(registro({ tipo: 'arrombar', dificuldade: 'normal' }, { resultado: 'falhou' })).toEqual({ resultado: 'barulho', ficha: 'Ana', texto: 'A porta aguentou. Fez barulho.' })
    expect(registro({ tipo: 'arrombar', dificuldade: 'normal', barulho: false, cansaS: 10 }, { resultado: 'falhou' })).toEqual({ resultado: 'nao_abriu', ficha: 'Ana', texto: 'A porta aguentou. Recupere o fôlego por 10 s.' })
  })
})
