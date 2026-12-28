// @vitest-environment node
/**
 * ARENA — Desfazer (pedido do dono de 02/11/2026: "na arena de teste ter a parte de desfazer"; respostas: "Botão no topo +
 * Ctrl+Z" e "Entra no log e desfaz" para o ajuste do boneco). Uma luta curta contra o Judge, desfeita passo a passo até o
 * começo: o golpe, a vez, o andar e o ajuste, cada um numa volta só, na ordem em que aconteceram. O Judge, que joga
 * sozinho, não pode refazer o que o mestre acabou de desfazer.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AUTOR_DA_ARENA } from '../lib/arena/estadoDaArena'
import { CASA_DA_ARENA } from '../lib/arena/grade'
import { CENA_DA_ARENA } from '../lib/arena/tipos'
import { novoPersonagem, type Personagem } from '../lib/personagem'
import { ID_ONE_PIECE, SISTEMA_ONE_PIECE } from '../lib/sistemaOnePiece'
import { batalhaDaArena, useArenaStore } from './arenaStore'

/** Mais que a espera do Judge antes de cada passo dele (600 ms). */
const O_JUDGE_JA_TERIA_JOGADO_MS = 1_000

const ANA: Personagem = { ...novoPersonagem(SISTEMA_ONE_PIECE, 'jogador', 'Ana'), id: 'p-ana', atributos: { ...novoPersonagem(SISTEMA_ONE_PIECE, 'jogador', 'Ana').atributos, agilidade: 40 }, recursos: { hp: 600, sp: 60, escudo: 0 }, maximos: { hp: 600, sp: 60 } }
const BIA: Personagem = { ...ANA, id: 'p-bia', nome: 'Bia' }
const CAIO: Personagem = { ...ANA, id: 'p-caio', nome: 'Caio' }

function arena() {
  const sessao = useArenaStore.getState().sessao
  const cena = batalhaDaArena.getState().cenas[CENA_DA_ARENA]
  if (sessao === null || sessao.boneco === null || cena === undefined) throw new Error('a luta não começou')
  return { sessao, cena, boneco: sessao.boneco }
}

/** Tudo o que o mestre vê e o Desfazer tem de devolver: a vida e os ajustes do Judge, a casa da Ana, a vez e o "Mov". */
function retrato() {
  const { sessao, cena, boneco } = arena()
  const ana = sessao.tokens.find((token) => token.name === 'Ana')
  const daVez = cena.turnos.cartas.find((carta) => carta.id === cena.turnos.vez)
  return {
    hpDoJudge: sessao.copias.find((copia) => copia.id === boneco.personagemId)?.recursos.hp,
    ajustes: [boneco.infinito, boneco.hp, boneco.reage, sessao.montagem.boneco.hp, sessao.montagem.boneco.reage],
    ana: [ana?.x, ana?.y],
    vez: [cena.turnos.rodada, sessao.tokens.find((token) => token.id === daVez?.tokenId)?.name],
    caminhos: Object.values(cena.caminhos),
    mov: daVez === undefined ? 0 : (cena.turnos.gastos[daVez.id]?.blocos ?? 0),
  }
}

const linhasDePe = () => arena().cena.registro.filter((linha) => linha.desfeita === undefined)

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  useArenaStore.getState().sair()
  vi.useRealTimers()
})

describe('arena: Desfazer', () => {
  it('volta a luta passo a passo até o começo, e o Judge não refaz sozinho o que foi desfeito', async () => {
    useArenaStore.getState().abrir(ID_ONE_PIECE)
    useArenaStore.getState().trocarModo('boneco')
    useArenaStore.getState().escolher(ANA.id, 'a')
    useArenaStore.getState().ajustarBoneco({ infinito: false, hp: 100 })
    expect(useArenaStore.getState().lutar([ANA])).toBe(true)
    await vi.advanceTimersByTimeAsync(O_JUDGE_JA_TERIA_JOGADO_MS)
    const comeco = retrato()
    const linhasDoComeco = linhasDePe().length
    expect(comeco).toMatchObject({ hpDoJudge: 100, vez: [1, 'Ana'], mov: 0 })
    const antes = [comeco]

    // 1. O campo do HP grava a cada tecla (2, 25, 250) e a reação muda junto: uma linha só, com o antes e o depois.
    for (const hp of [2, 25, 250]) useArenaStore.getState().ajustarBoneco({ hp })
    useArenaStore.getState().ajustarBoneco({ reage: 'parado' })
    expect(linhasDePe().slice(linhasDoComeco).map((linha) => linha.texto)).toEqual(['Ajustou o Judge: HP 100 → 250, reação: fica parado'])
    antes.push(retrato())

    // 2. A Ana anda uma casa. 3. 60 de dano no Judge. 4. A Ana passa a vez, e o Judge passa a dele sozinho.
    const ana = arena().sessao.tokens.find((token) => token.name === 'Ana')
    if (ana === undefined) throw new Error('sem a Ana')
    expect(useArenaStore.getState().moverFicha(ana.id, ana.x, ana.y + CASA_DA_ARENA)).toBe(true)
    antes.push(retrato())
    expect(retrato()).toMatchObject({ caminhos: [1], mov: 1 })
    expect(batalhaDaArena.getState().darDano(CENA_DA_ARENA, AUTOR_DA_ARENA, arena().boneco.tokenId, 60)).toBe(true)
    antes.push(retrato())
    expect(batalhaDaArena.getState().passarVez(CENA_DA_ARENA, AUTOR_DA_ARENA)).toBe(true)
    antes.push(retrato())
    await vi.advanceTimersByTimeAsync(O_JUDGE_JA_TERIA_JOGADO_MS)
    expect(retrato()).toMatchObject({ hpDoJudge: 190, vez: [2, 'Ana'] })

    // De volta, do mais novo ao mais velho. Um segundo depois de cada volta nada mudou: o Judge espera o mestre.
    const voltou: (string | null)[] = []
    for (const esperado of [...antes].reverse()) {
      voltou.push(useArenaStore.getState().desfazer())
      expect(retrato()).toEqual(esperado)
      await vi.advanceTimersByTimeAsync(O_JUDGE_JA_TERIA_JOGADO_MS)
      expect(retrato()).toEqual(esperado)
    }
    expect(voltou).toEqual([expect.stringContaining('Judge'), expect.stringContaining('Ana'), expect.stringContaining('60'), 'Ana andou', 'Ajustou o Judge: HP 100 → 250, reação: fica parado'])
    expect(linhasDePe().length).toBe(linhasDoComeco)
  })

  it('com uma aura ligada, cada Desfazer volta uma coisa só: a linha que a aura escreve sozinha não prende o botão', () => {
    const arenaDe = useArenaStore.getState
    arenaDe().abrir(ID_ONE_PIECE)
    arenaDe().escolher(ANA.id, 'a')
    arenaDe().escolher(BIA.id, 'a')
    arenaDe().escolher(CAIO.id, 'b')
    expect(arenaDe().lutar([ANA, BIA, CAIO])).toBe(true)
    const fichaDe = (nome: string) => {
      const token = arenaDe().sessao?.tokens.find((candidato) => candidato.name === nome)
      if (token === undefined) throw new Error(`sem ${nome}`)
      return token
    }
    const turnos = () => batalhaDaArena.getState().cenas[CENA_DA_ARENA].turnos
    const selosDaBia = () => (turnos().selos ?? []).filter((selo) => selo.tokenId === fichaDe('Bia').id).map((selo) => selo.nome)
    const andar = (nome: string, colunas: number) => expect(arenaDe().moverFicha(fichaDe(nome).id, fichaDe('Ana').x + colunas * CASA_DA_ARENA, fichaDe('Ana').y)).toBe(true)

    // A Bia sai de perto, a Ana fica Inspirada (a aura pega aliado a 2 casas), a Bia chega perto e o Caio leva 60.
    andar('Bia', 5)
    const longe = fichaDe('Bia').x
    expect(batalhaDaArena.getState().porSelo(CENA_DA_ARENA, fichaDe('Ana').id, { nome: 'Inspirado', turnos: 3 })).toBe(true)
    expect(selosDaBia()).toEqual([])
    andar('Bia', 1)
    expect(selosDaBia()).toEqual(['Inspirado'])
    expect(batalhaDaArena.getState().darDano(CENA_DA_ARENA, AUTOR_DA_ARENA, fichaDe('Caio').id, 60)).toBe(true)

    expect([arenaDe().desfazer(), selosDaBia()]).toEqual([expect.stringContaining('60'), ['Inspirado']])
    expect([arenaDe().desfazer(), selosDaBia(), fichaDe('Bia').x]).toEqual(['Bia andou', [], longe])
    expect([arenaDe().desfazer(), turnos().selos ?? []]).toEqual([expect.stringContaining('Inspirado'), []])
    expect(arenaDe().desfazer()).toBe('Bia andou')
    expect(fichaDe('Bia').x).not.toBe(longe)
  })
})
