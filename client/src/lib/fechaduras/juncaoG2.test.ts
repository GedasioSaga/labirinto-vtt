import { describe, expect, it } from 'vitest'
import { criarPartida as criarCofre } from '../../fechaduras/cofre/logica'
import { criarPartida as criarSenha, enviarDoCampo } from '../../fechaduras/senha/logica'
import { agirNaFechadura, type PedidoNaFechadura } from '../../net/fechaduraNoHost'
import type { DoorState, Token } from '../../types/map'
import { lockAccepts } from '../pinLock'
import { combinacaoLida, fechaduraLida, fechaduraParaOJogador, jogadaLida, senhaConfere, senhaTravada } from './fechadura'
import type { Fechadura, JogadaNaFechadura } from './tipos'

/**
 * G2 das fechaduras (docs/design/fechaduras/PLANO.md, seção "G2"): a
 * conferência única da Senha e do pino (`normalizeLockAnswer`), a trava da
 * Senha por tempo e a combinação do mestre no Cofre.
 */
const WALL = 'w-porta'
const ficha: Token = { id: 'tok-ana', characterId: null, name: 'Ana', x: 0, y: 0, size: 1, image: null, color: '#3cff00', mochila: [] }

function pedido(fechadura: Fechadura, jogada: JogadaNaFechadura | null, agora: number): PedidoNaFechadura {
  const door: DoorState = { open: false, locked: true, kind: 'normal', fechadura }
  return { wallId: WALL, door, fichas: [ficha], paradas: false, personagens: [], atributosDoSistema: [], jogada, nomeDoJogador: 'Bia', agora, sorteio: 0.5 }
}

function fechaduraDepois(r: ReturnType<typeof agirNaFechadura>): Fechadura {
  const nova = r.ok && r.tipo === 'falhou' ? r.aplicado?.fechadura?.fechadura : undefined
  if (nova === undefined) throw new Error(`esperava a fechadura gravada: ${JSON.stringify(r)}`)
  return nova
}

describe('a conferência da Senha é a mesma do pino (normalizeLockAnswer)', () => {
  const senha: Fechadura = { tipo: 'senha', dificuldade: 'normal', senha: 'Ab12' }

  it('traço, espaço, ponto e caixa não contam nas duas', () => {
    expect(senhaConfere(senha, 'ab-12')).toBe(true)
    expect(senhaConfere(senha, ' A B 1 2 ')).toBe(true)
    expect(senhaConfere(senha, 'ab.1/2')).toBe(true)
    expect(senhaConfere(senha, 'ab13')).toBe(false)
    expect(senhaConfere(senha, '')).toBe(false)
    expect(senhaConfere({ tipo: 'senha', dificuldade: 'normal' }, '')).toBe(false)
    // O pino de hoje continua igual.
    expect(lockAccepts({ resposta: '6-12-18', forma: 'teclado' }, '6 12 18')).toBe(true)
    expect(lockAccepts({ resposta: '6-12-18', forma: 'teclado' }, '61219')).toBe(false)
    expect(lockAccepts({ resposta: ' - ', forma: 'teclado' }, '')).toBe(false)
  })

  it('o fio aceita a tentativa do tamanho do campo do pino (64) e o host confere com separadores', () => {
    expect(jogadaLida({ resultado: 'senha', senha: 'x'.repeat(64) })).toEqual({ resultado: 'senha', senha: 'x'.repeat(64) })
    expect(jogadaLida({ resultado: 'senha', senha: 'x'.repeat(65) })).toBeNull()
    const r = agirNaFechadura(pedido(senha, { resultado: 'senha', senha: 'AB-12' }, 1000))
    expect(r.ok && r.tipo === 'abriu').toBe(true)
  })
})

describe('o campo do pino (PlayerLockPad) na tela da Senha', () => {
  it('manda a senha inteira pelo visor: sem separadores, em maiúscula, e o painel passa a conferir', () => {
    const p = criarSenha({ dificuldade: 'dificil' })
    const passo = enviarDoCampo(p, ' ab-12 ')
    expect(passo.tentativa).toBe('AB12')
    expect(passo.partida.fase).toBe('conferindo')
    expect(passo.eventos).toEqual(['enviou'])
    // Conferindo, o campo não manda de novo; vazio não manda nada.
    expect(enviarDoCampo(passo.partida, '1234').tentativa).toBeNull()
    expect(enviarDoCampo(p, ' - ').tentativa).toBeNull()
    // Maior que o visor vai inteiro: cortar poderia abrir com a senha errada.
    expect(enviarDoCampo(p, '1234567890123').tentativa).toBe('1234567890123')
  })
})

describe('a Senha trava por tempo', () => {
  const comTempo: Fechadura = { tipo: 'senha', dificuldade: 'normal', senha: '0451', travaApos: 2, travaS: 30 }

  it('no limite trava por N s, recusa durante e volta com as tentativas cheias depois', () => {
    const primeira = agirNaFechadura(pedido(comTempo, { resultado: 'senha', senha: '1111' }, 1000))
    const segunda = agirNaFechadura(pedido(fechaduraDepois(primeira), { resultado: 'senha', senha: '2222' }, 2000))
    expect(segunda.ok && segunda.tipo === 'falhou' ? segunda.texto : null).toBe('Senha errada. A fechadura travou por 30 s.')
    const travada = fechaduraDepois(segunda)
    expect(travada.travadaAte).toBe(32000)
    expect(senhaTravada(travada, 31999)).toBe(true)
    expect(senhaTravada(travada, 32000)).toBe(false)
    expect(agirNaFechadura(pedido(travada, null, 20000))).toEqual({ ok: false, motivo: 'fechadura_travada_por_tempo' })
    expect(agirNaFechadura(pedido(travada, null, 32000))).toEqual({ ok: true, tipo: 'entrou' })
    // Passou o tempo: um erro só não trava de novo (as tentativas voltaram cheias).
    const depois = agirNaFechadura(pedido(travada, { resultado: 'senha', senha: '3333' }, 33000))
    expect(depois.ok && depois.tipo === 'falhou' ? depois.texto : null).toBe('Senha errada. Resta 1 tentativa.')
    expect(fechaduraDepois(depois).travadaAte).toBeUndefined()
  })

  it('sem tempo, trava até o mestre destravar, como antes', () => {
    const semTempo: Fechadura = { tipo: 'senha', dificuldade: 'normal', senha: '0451', travaApos: 1 }
    const travada = fechaduraDepois(agirNaFechadura(pedido(semTempo, { resultado: 'senha', senha: '1111' }, 1000)))
    expect(travada.travadaAte).toBeUndefined()
    expect(agirNaFechadura(pedido(travada, null, 10_000_000))).toEqual({ ok: false, motivo: 'fechadura_travada' })
  })

  it('o tempo e o fim da trava são só do mestre e voltam do disco', () => {
    const travada: Fechadura = { ...comTempo, erros: 2, travadaAte: 32000 }
    expect(fechaduraLida(JSON.parse(JSON.stringify(travada)))).toEqual(travada)
    expect(fechaduraLida({ ...travada, travaS: 0, travadaAte: -1 })).toEqual({ ...comTempo, erros: 2, travaS: undefined, travadaAte: undefined })
    const doJogador = fechaduraParaOJogador(travada)
    expect(doJogador).not.toHaveProperty('travaS')
    expect(doJogador).not.toHaveProperty('travadaAte')
  })
})

describe('a combinação do mestre no Cofre', () => {
  it('o mestre escreve os números e o disco usa os dele, no tamanho dele', () => {
    const cofre: Fechadura = { tipo: 'cofre', dificuldade: 'normal', combinacao: [5, 17, 30] }
    expect(criarCofre(cofre, 3011).combinacao).toEqual([5, 17, 30])
    expect(criarCofre({ ...cofre, combinacao: [1, 2, 3, 4, 5, 6] }, 7).combinacao).toEqual([1, 2, 3, 4, 5, 6])
    // Sem a do mestre, sai da semente, como antes.
    expect(criarCofre({ tipo: 'cofre', dificuldade: 'normal' }, 3011).combinacao).toEqual(criarCofre({ tipo: 'cofre', dificuldade: 'normal' }, 3011).combinacao)
  })

  it('a combinação lida: de 2 a 6 números de 0 a 39, separados por espaço, traço ou vírgula', () => {
    expect(combinacaoLida('5-17-30')).toEqual([5, 17, 30])
    expect(combinacaoLida(' 0, 39 ')).toEqual([0, 39])
    expect(combinacaoLida('5')).toBeNull()
    expect(combinacaoLida('1 2 3 4 5 6 7')).toBeNull()
    expect(combinacaoLida('5 40')).toBeNull()
    expect(combinacaoLida('5 x')).toBeNull()
    expect(fechaduraLida({ tipo: 'cofre', dificuldade: 'facil', combinacao: [5, 17] })).toEqual({ tipo: 'cofre', dificuldade: 'facil', combinacao: [5, 17] })
    expect(fechaduraLida({ tipo: 'cofre', dificuldade: 'facil', combinacao: [5, 40] })).toEqual({ tipo: 'cofre', dificuldade: 'facil' })
    // A combinação vai ao jogador: o disco dele precisa dela (como a semente já ia).
    expect(fechaduraParaOJogador({ tipo: 'cofre', dificuldade: 'facil', combinacao: [5, 17] }).combinacao).toEqual([5, 17])
  })
})
