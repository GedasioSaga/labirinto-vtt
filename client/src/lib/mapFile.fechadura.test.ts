import { describe, expect, it } from 'vitest'
import { fechaduraParaOJogador, senhaConfere } from './fechaduras/fechadura'
import type { Fechadura } from './fechaduras/tipos'
import { createEmptyMap } from './mapFactory'
import { deserializeMap, serializeMap } from './mapFile'

/**
 * FECHADURAS no disco (docs/design/fechaduras/PLANO.md): `DoorState.fechadura`
 * é campo novo e opcional. Só fechadura bem formada volta do arquivo; tipo ou
 * dificuldade tortos tiram o campo, campo torto sai sozinho, e mapa antigo
 * abre e grava igual.
 */
const parede = (door: string): string => `{"id": "w", "x1": 0, "y1": 0, "x2": 50, "y2": 0, "blocksLight": true, "blocksMove": true, "door": ${door}}`
const portaTrancada = (fechadura: string): string => parede(`{"open": false, "locked": true, "kind": "normal", "fechadura": ${fechadura}}`)

describe('mapFile: fechadura da porta', () => {
  it('a fechadura inteira vai e volta do disco', () => {
    const fechadura = { tipo: 'senha' as const, dificuldade: 'dificil' as const, senha: 'A7x9', dica: 'O ano da fundação', travaApos: 3, erros: 1 }
    const map = {
      ...createEmptyMap('map_a', 'A', 5, 5, 64),
      walls: [{ id: 'w', x1: 0, y1: 0, x2: 50, y2: 0, blocksLight: true, blocksMove: true, door: { open: false, locked: true, kind: 'normal' as const, fechadura } }],
    }
    expect(deserializeMap(serializeMap(map)).walls[0]?.door?.fechadura).toEqual(fechadura)
  })

  it('mapa antigo, sem fechadura, abre igual e grava sem o campo', () => {
    const antigo = deserializeMap(`{"id": "antigo", "walls": [${parede('{"open": false, "locked": true, "kind": "normal"}')}]}`)
    expect(antigo.walls[0]?.door).toEqual({ open: false, locked: true, kind: 'normal' })
    expect(serializeMap(antigo)).not.toContain('"fechadura"')
  })

  it('tipo ou dificuldade tortos: a porta volta sem fechadura', () => {
    for (const torta of ['"lockpick"', '{"tipo": "chave", "dificuldade": "normal"}', '{"tipo": "lockpick", "dificuldade": "impossivel"}', '{"tipo": "lockpick"}', 'null', '[]', '1']) {
      const lido = deserializeMap(`{"id": "t", "walls": [${portaTrancada(torta)}]}`)
      expect(lido.walls[0]?.door, `fechadura: ${torta}`).toEqual({ open: false, locked: true, kind: 'normal' })
    }
  })

  it('campo torto sai sozinho e o resto fica', () => {
    const lido = deserializeMap(`{"id": "t", "walls": [${portaTrancada('{"tipo": "senha", "dificuldade": "normal", "senha": "12 34; <b>", "dica": 7, "travaApos": 0, "erros": -2, "quebra": true, "cansaS": 9999, "extra": "x"}')}]}`)
    expect(lido.walls[0]?.door?.fechadura).toEqual({ tipo: 'senha', dificuldade: 'normal' })
  })

  it('as opções de cada tipo voltam', () => {
    const lido = deserializeMap(`{"id": "t", "walls": [${portaTrancada('{"tipo": "arrombar", "dificuldade": "facil", "barulho": false, "cansaS": 10}')}, ${parede('{"open": false, "locked": true, "kind": "gate", "fechadura": {"tipo": "mecanismo", "dificuldade": "normal", "peca": "Engrenagem de bronze", "ondeEstaAPeca": "No baú da cripta"}}').replace('"id": "w"', '"id": "w2"')}]}`)
    expect(lido.walls[0]?.door?.fechadura).toEqual({ tipo: 'arrombar', dificuldade: 'facil', barulho: false, cansaS: 10 })
    expect(lido.walls[1]?.door?.fechadura).toEqual({ tipo: 'mecanismo', dificuldade: 'normal', peca: 'Engrenagem de bronze', ondeEstaAPeca: 'No baú da cripta' })
  })

  it('SEGURANÇA: o jogador nunca recebe a senha, a trava, os erros nem o lugar da peça', () => {
    const doMestre = { tipo: 'senha' as const, dificuldade: 'normal' as const, senha: '0451', dica: 'Bem-vindo à Cidadela', travaApos: 3, erros: 2, peca: 'Chip', ondeEstaAPeca: 'Na mesa do guarda' }
    const doJogador = fechaduraParaOJogador(doMestre)
    expect(doJogador).toEqual({ tipo: 'senha', dificuldade: 'normal', dica: 'Bem-vindo à Cidadela', peca: 'Chip' })
    expect(JSON.stringify(doJogador)).not.toContain('0451')
  })

  it('Cofre (21/12/2026): quantos números e o clique vão e voltam; os tortos saem; sem a combinação o "sem clique" sai; o jogador recebe os dois', () => {
    const cego: Fechadura = { tipo: 'cofre', dificuldade: 'normal', combinacao: [12, 31, 7], numerosDoCofre: 2, clique: false }
    const map = {
      ...createEmptyMap('map_c', 'C', 5, 5, 64),
      // `as const` só estreita o literal ao tipo de porta 'normal' (como no teste de cima); não esconde tipo nenhum.
      walls: [{ id: 'w', x1: 0, y1: 0, x2: 50, y2: 0, blocksLight: true, blocksMove: true, door: { open: false, locked: true, kind: 'normal' as const, fechadura: cego } }],
    }
    expect(deserializeMap(serializeMap(map)).walls[0]?.door?.fechadura).toEqual(cego)

    const lida = (fechadura: string) => deserializeMap(`{"id": "t", "walls": [${portaTrancada(fechadura)}]}`).walls[0]?.door?.fechadura
    for (const torto of ['4', '1', '"2"', '2.5', 'null', 'true']) {
      expect(lida(`{"tipo": "cofre", "dificuldade": "normal", "numerosDoCofre": ${torto}}`), `numerosDoCofre: ${torto}`).toEqual({ tipo: 'cofre', dificuldade: 'normal' })
    }
    for (const torto of ['true', '"false"', '0', 'null']) {
      expect(lida(`{"tipo": "cofre", "dificuldade": "normal", "combinacao": [1, 2], "clique": ${torto}}`), `clique: ${torto}`).toEqual({ tipo: 'cofre', dificuldade: 'normal', combinacao: [1, 2] })
    }
    // Sem a combinação do mestre (ausente ou torta), a porta volta a clicar.
    expect(lida('{"tipo": "cofre", "dificuldade": "facil", "clique": false}')).toEqual({ tipo: 'cofre', dificuldade: 'facil' })
    expect(lida('{"tipo": "cofre", "dificuldade": "facil", "clique": false, "combinacao": [1, 99]}')).toEqual({ tipo: 'cofre', dificuldade: 'facil' })

    // Não são segredo: a tela do jogador precisa dos dois.
    expect(fechaduraParaOJogador(cego)).toEqual(cego)
  })

  it('a senha certa sempre abre, sem diferença de maiúscula; a errada nunca', () => {
    const fechadura = { tipo: 'senha' as const, dificuldade: 'normal' as const, senha: 'Ab12' }
    expect(senhaConfere(fechadura, 'ab12')).toBe(true)
    expect(senhaConfere(fechadura, ' AB12 ')).toBe(true)
    // Decisão 1 da G2 (PLANO das fechaduras): a conferência é a do pino, e traço, espaço e ponto não contam.
    expect(senhaConfere(fechadura, 'ab-12')).toBe(true)
    for (const errada of ['ab13', 'ab1', '', 'ab12 ab12']) expect(senhaConfere(fechadura, errada), errada).toBe(false)
    expect(senhaConfere({ tipo: 'senha', dificuldade: 'normal' }, '1234')).toBe(false)
  })
})
