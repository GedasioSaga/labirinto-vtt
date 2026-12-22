/**
 * MINHAS NOTAS E A VOLTA DA QUEDA (goal de 22/12, bugs 26 e 27). A lista que o mestre guarda chega atrás do mapa, e com
 * fotos no mapa ela demora: a tela mandava a dela antes, dava por entregue, e a guardada (velha) a apagava. O mesmo
 * caminho, ao contrário: quem perdeu as notas de outra pessoa no "Desfazer" as mandava de volta junto com a dele.
 * Mestre e página de verdade dos dois lados (`mesaComQueda.fixture.ts`), num fio em que cada mensagem leva um tempo.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createEmptyMap } from '../../lib/mapFactory'
import type { PersonalNote } from '../../lib/minhasNotas'
import type { HostWorld } from '../../net/hostSession'
import type { Token } from '../../types/map'
import { mesaComQueda } from './mesaComQueda.fixture'

const nota = (id: string, text: string): PersonalNote => ({ id, mapId: 'm-salao', x: 100, y: 100, text })
const [BARAO, RATO, SENHA, TORRE] = [nota('n1', 'o barão mente'), nota('n2', 'rato morto'), nota('n3', 'a senha é 4417'), nota('n4', 'torre ao norte')]
const ficha = (id: string, x: number): Token => ({ id, characterId: null, name: `nome-${id}`, x, y: 200, size: 1, image: null })
const SALAO: HostWorld = { open: { sceneId: 's-salao', name: 'Salão', map: { ...createEmptyMap('m-salao', 'Salão', 30, 10, 50), tokens: [ficha('t-ana', 200), ficha('t-bia', 300)] } }, background: [] }

type Mesa = ReturnType<typeof mesaComQueda>
const naTela = (m: Mesa, nome: string): string[] => (m.pagina(nome).estado().myNotes ?? []).map((n) => n.id)
const noMestre = (m: Mesa): string[] => m.s.savedMyNotes().flatMap((linha) => linha.notes.map((n) => n.id))

/** O Wi-Fi some, ela faz `muda` nesses segundos, a página percebe e volta sozinha por um fio em que cada mensagem leva 30 ms. */
function mudaNoEscuro(m: Mesa, nome: string, muda: () => void): void {
  m.pagina(nome).emudece()
  muda()
  m.passa(7_000)
  expect(m.pagina(nome).estado().reconnecting).toBeDefined()
  m.fio.msPorMensagem = 30
  m.pagina(nome).volta()
  m.passa(5_000)
  expect(m.pagina(nome).estado().reconnecting).toBeUndefined()
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(1_000_000)
})
afterEach(() => {
  vi.useRealTimers()
})

describe('a nota mudada com o fio já morto', () => {
  it('a escrita fica e a apagada não volta, na tela e no mestre, e a nota seguinte não leva nenhuma embora', () => {
    const m = mesaComQueda(SALAO, { Ana: 't-ana' })
    const ana = m.pagina('Ana')
    ana.conexao.setMyNotes([BARAO, RATO])
    m.passa(3_000)
    expect(noMestre(m)).toEqual(['n1', 'n2'])

    mudaNoEscuro(m, 'Ana', () => ana.conexao.setMyNotes([BARAO, SENHA]))
    expect({ tela: naTela(m, 'Ana'), mestre: noMestre(m) }).toEqual({ tela: ['n1', 'n3'], mestre: ['n1', 'n3'] })
    ana.conexao.setMyNotes([...(ana.estado().myNotes ?? []), TORRE])
    m.passa(3_000)
    expect(noMestre(m)).toEqual(['n1', 'n3', 'n4'])
  })

  it('o Desfazer tira as notas da dona da tela dele, com nota dele por mandar ou com ele fora do ar, e a dele fica', () => {
    const guardada = { restoreSeats: [{ name: 'Ana', tokenIds: ['t-ana'], visionRadius: null, sceneKey: null }], restoreMyNotes: [{ name: 'Ana', notes: [BARAO, RATO] }] }
    for (const foraDoAr of [false, true]) {
      const m = mesaComQueda(SALAO, { ana: 't-bia' }, guardada)
      const engano = m.pagina('ana')
      expect(naTela(m, 'ana')).toEqual(['n1', 'n2'])
      const escreveEOMestreDesfaz = (): void => {
        engano.conexao.setMyNotes([BARAO, RATO, SENHA])
        m.entrega(m.s.undoReclaim(m.idDe('ana')))
      }
      if (foraDoAr) mudaNoEscuro(m, 'ana', escreveEOMestreDesfaz)
      else escreveEOMestreDesfaz()
      m.passa(3_000)
      expect({ foraDoAr, tela: naTela(m, 'ana'), mestre: noMestre(m) }).toEqual({ foraDoAr, tela: ['n3'], mestre: ['n1', 'n2', 'n3'] })
    }
  })
})
