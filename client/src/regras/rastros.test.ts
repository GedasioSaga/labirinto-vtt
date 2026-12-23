import { describe, expect, it } from 'vitest'
import type { Poca } from '../types/mapa/pocas'
import type { MarcaDeRastro, RastrosDoMapa } from '../types/mapa/rastros'
import { alfaDaMarca, CASAS_MOLHADAS, comRastro, deixaRastro, marcarPasso, rastroDaFicha, rastrosDe, rastrosQueValem, TETO_DE_MARCAS, type FichaQueAnda, type MundoDoPasso } from './rastros'

const GRID = 50
const MIN = 60_000
const LIGADOS: RastrosDoMapa = { ligado: true, duracaoMin: 10, pegadas: true, sangue: { ligado: true, limiarDaVida: 30 }, arrasto: true, molhada: true, quem: 'jogadores' }
const ANA: FichaQueAnda = { id: 'f-ana', rastro: 'cena', deJogador: true, caida: false, vida: 80 }
const mundo = (extra: Partial<MundoDoPasso> = {}): MundoDoPasso => ({ grid: GRID, agora: 1_000, proximoId: 1, molhada: null, ...extra })
/** Anda da casa (cx, 0) para a casa (cx + casas, 0), pelo meio das casas. */
const andar = (ficha: FichaQueAnda, cx: number, casas: number, config = rastrosDe(LIGADOS), m = mundo(), marcas: readonly MarcaDeRastro[] = []) =>
  marcarPasso(marcas, { ficha, antes: { x: cx * GRID + 25, y: 25 }, depois: { x: (cx + casas) * GRID + 25, y: 25 }, piso: 0 }, config, m)

describe('rastros: a regra', () => {
  it('quem deixa, que tipo e uma marca por casa: jogador sim, NPC só com "todos", "Nunca deixa" nunca; caída arrasta, ferida sangra', () => {
    expect(andar(ANA, 0, 3).marcas.map((m) => [m.tipo, Math.floor(m.x / GRID), m.fichaId])).toEqual([
      ['pegada', 1, 'f-ana'],
      ['pegada', 2, 'f-ana'],
      ['pegada', 3, 'f-ana'],
    ])
    const npc: FichaQueAnda = { ...ANA, id: 'npc', deJogador: false }
    expect(andar(npc, 0, 3).marcas).toEqual([])
    expect(andar(npc, 0, 3, rastrosDe({ ...LIGADOS, quem: 'todos' })).marcas).toHaveLength(3)
    expect(andar({ ...ANA, rastro: 'nunca' }, 0, 3).marcas).toEqual([])
    expect(andar({ ...ANA, caida: true }, 0, 2).marcas.map((m) => m.tipo)).toEqual(['arrasto', 'arrasto'])
    expect(andar({ ...ANA, caida: true }, 0, 2, rastrosDe({ ...LIGADOS, arrasto: false })).marcas).toEqual([])
    expect(andar({ ...ANA, vida: 20 }, 0, 1).marcas.map((m) => m.tipo)).toEqual(['sangue'])
    expect(andar({ ...ANA, vida: null }, 0, 1).marcas.map((m) => m.tipo)).toEqual(['pegada'])
    expect(andar(ANA, 0, 2, rastrosDe(undefined)).marcas).toEqual([])
    // Mexer dentro da mesma casa não marca; salto longo do mestre marca só a chegada.
    expect(marcarPasso([], { ficha: ANA, antes: { x: 10, y: 10 }, depois: { x: 40, y: 40 }, piso: 0 }, rastrosDe(LIGADOS), mundo()).marcas).toEqual([])
    expect(andar(ANA, 0, 20).marcas.map((m) => Math.floor(m.x / GRID))).toEqual([20])
  })

  it('o rastro da ficha: "Sempre deixa" vale com a cena em "Só jogadores", "Nunca deixa" cala até o jogador, e o semRastro do mapa antigo é "Nunca deixa"', () => {
    const soJogadores = rastrosDe(LIGADOS)
    const npc: FichaQueAnda = { ...ANA, id: 'npc', deJogador: false }
    const quemDeixa = (config: typeof soJogadores): boolean[] =>
      [ANA, npc, { ...ANA, rastro: 'nunca' as const }, { ...npc, rastro: 'sempre' as const }].map((ficha) => deixaRastro(config, ficha))
    expect(quemDeixa(soJogadores)).toEqual([true, false, false, true])
    expect(quemDeixa(rastrosDe({ ...LIGADOS, quem: 'todos' }))).toEqual([true, true, false, true])
    // A chave da cena desligada cala até quem "Sempre deixa".
    expect(quemDeixa(rastrosDe({ ...LIGADOS, ligado: false }))).toEqual([false, false, false, false])

    // O arquivo: a ficha de antes (sem campo, ou só com o `semRastro`) lê igual, e voltar para "Segue a cena" não deixa campo nenhum.
    expect([{}, { semRastro: true as const }, { rastroSempre: true as const }].map(rastroDaFicha)).toEqual(['cena', 'nunca', 'sempre'])
    expect(comRastro({ semRastro: true as const }, 'sempre')).toEqual({ rastroSempre: true })
    expect(comRastro({ rastroSempre: true as const }, 'nunca')).toEqual({ semRastro: true })
    expect(Object.keys(comRastro({ semRastro: true as const }, 'cena'))).toEqual([])
  })

  it('quanto dura e como some: inteira até 30%, desbota em linha reta, some na duração; tipo desligado esconde as já feitas; teto tira a mais velha', () => {
    expect(alfaDaMarca(0, 10)).toBe(1)
    expect(alfaDaMarca(3 * MIN, 10)).toBe(1)
    expect(alfaDaMarca(6.5 * MIN, 10)).toBeCloseTo(0.5, 5)
    expect(alfaDaMarca(10 * MIN, 10)).toBe(0)
    const { marcas } = andar({ ...ANA, vida: 20 }, 0, 2)
    const config = rastrosDe(LIGADOS)
    expect(rastrosQueValem(marcas, 1_000 + 9.9 * MIN, { config })).toHaveLength(2)
    expect(rastrosQueValem(marcas, 1_000 + 10 * MIN, { config })).toEqual([])
    expect(rastrosQueValem(marcas, 1_000, { config: rastrosDe({ ...LIGADOS, sangue: { ligado: false, limiarDaVida: 30 } }) })).toEqual([])
    expect(rastrosQueValem(marcas, 1_000, { config: rastrosDe({ ...LIGADOS, ligado: false }) })).toEqual([])
    expect(rastrosQueValem(marcas, 1_000, { config, piso: 1 })).toEqual([])

    let cheia: readonly MarcaDeRastro[] = []
    let proximoId = 1
    for (let volta = 0; cheia.length < TETO_DE_MARCAS; volta++) {
      const r = andar(ANA, 0, 8, config, mundo({ proximoId, agora: volta }), cheia)
      cheia = r.marcas
      proximoId = r.proximoId
    }
    const depois = andar(ANA, 0, 2, config, mundo({ proximoId, agora: 9_999 }), cheia).marcas
    expect(depois).toHaveLength(TETO_DE_MARCAS)
    expect(depois[0]?.id).toBe((cheia[0]?.id ?? 0) + 2)
    expect(depois.at(-1)?.nasceu).toBe(9_999)
  })

  it('a pegada molhada pela poça: dentro da poça nada, ao sair segue molhada da cor do líquido por CASAS_MOLHADAS.padrao casas (6), depois volta a pegada', () => {
    const poca: Poca = { id: 'p', x: 2 * GRID + 25, y: 25, raio: 0.4, liquido: 'sangue' }
    // Dois passos de 5 casas: a molhada que sobra do primeiro segue no segundo.
    const a = andar(ANA, 0, 5, rastrosDe(LIGADOS), mundo({ pocas: [poca] }))
    const r = andar(ANA, 5, 5, rastrosDe(LIGADOS), mundo({ pocas: [poca], proximoId: a.proximoId, molhada: a.molhada }), a.marcas)
    expect(r.marcas.map((m) => [Math.floor(m.x / GRID), m.tipo, m.liquido ?? null])).toEqual([
      [1, 'pegada', null],
      ...Array.from({ length: CASAS_MOLHADAS.padrao }, (_, i) => [3 + i, 'molhada', 'sangue']),
      [3 + CASAS_MOLHADAS.padrao, 'pegada', null],
      [4 + CASAS_MOLHADAS.padrao, 'pegada', null],
    ])
    expect(r.molhada).toBeNull()
    // Sem a molhada ligada, a poça não muda nada; o resto do caminho segue com pegada.
    const sem = andar(ANA, 0, 4, rastrosDe({ ...LIGADOS, molhada: false }), mundo({ pocas: [poca] }))
    expect(sem.marcas.map((m) => m.tipo)).toEqual(['pegada', 'pegada', 'pegada', 'pegada'])
    // A molhada que sobrou passa para o próximo passo.
    const meio = andar(ANA, 0, 4, rastrosDe(LIGADOS), mundo({ pocas: [poca] }))
    expect(meio.molhada).toEqual({ casas: CASAS_MOLHADAS.padrao - 2, liquido: 'sangue' })
  })

  it('as casas da pegada molhada são do mestre: com 2, só 2 casas molhadas; fora da faixa vai à beira (1 a 20), torto ou ausente vale 6', () => {
    const poca: Poca = { id: 'p', x: 2 * GRID + 25, y: 25, raio: 0.4, liquido: 'agua' }
    const duas = andar(ANA, 0, 8, rastrosDe({ ...LIGADOS, casasMolhadas: 2 }), mundo({ pocas: [poca] }))
    expect(duas.marcas.map((m) => [Math.floor(m.x / GRID), m.tipo])).toEqual([
      [1, 'pegada'],
      [3, 'molhada'],
      [4, 'molhada'],
      [5, 'pegada'],
      [6, 'pegada'],
      [7, 'pegada'],
      [8, 'pegada'],
    ])
    expect(duas.molhada).toBeNull()
    expect(rastrosDe({ ...LIGADOS, casasMolhadas: 99 }).casasMolhadas).toBe(20)
    expect(rastrosDe({ ...LIGADOS, casasMolhadas: 0 }).casasMolhadas).toBe(1)
    expect(rastrosDe({ ...LIGADOS, casasMolhadas: Number.NaN }).casasMolhadas).toBe(6)
    expect(rastrosDe(LIGADOS).casasMolhadas).toBe(6)
  })
})
