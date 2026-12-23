/**
 * A FURTIVIDADE NÃO CONTA O GUARDA QUE ELA NÃO VÊ (23/12/2026): a ficha secreta, o guarda na zona oculta e o que está
 * além do raio dela têm a linha livre até ela, e a mesa com eles atrás dela manda as MESMAS mensagens que a mesa sem
 * eles: nem medidor, nem "Te viram", nem borda, nem "te alcançou". Presa por um deles, ela lê só que foi presa.
 */
import { expect, it } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import type { FichaComVida } from '../lib/vida/fichas'
import { depoisDosGuardas, type FurtividadeDasFichas, telasDaFurtividade } from '../lib/vida/furtividade'
import type { EventoDoGuarda, FaseDoGuarda } from '../lib/vida/guarda'
import { furtividadeDe } from '../regras/vida/furtividade'
import type { MapData, Token } from '../types/map'
import { createHostSession, type HostResult, type HostWorld } from './hostSession'
import type { VidaNoFio } from './protocoloDaVida'

const ficha = (id: string, x: number, y: number, extra: Partial<Token> = {}): Token => ({ id, characterId: null, name: id, x, y, size: 1, image: null, ...extra })
const guarda = (x: number, y: number, extra: Partial<Token> = {}): Token => ficha('g-vigia', x, y, { name: 'Vigia do segredo', vida: { jeito: 'guarda' }, ...extra })

/** O pátio aberto: a tenda oculta fica abaixo dela, nas duas mesas. */
function patio(guardas: readonly Token[]): MapData {
  return {
    ...createEmptyMap('patio', 'Pátio', 40, 20, 50),
    concealZones: [{ id: 'z-tenda', name: 'Tenda', revealed: false, points: [{ x: 400, y: 600 }, { x: 550, y: 600 }, { x: 550, y: 750 }, { x: 400, y: 750 }] }],
    vidaDaCena: { furtividade: { ligada: true, contarComoFoiVisto: true } },
    tokens: [ficha('ana', 475, 475), ...guardas],
  }
}

/** A caçada inteira, um tique por fase; no fim o guarda some atrás de quem a mesa escolher. Volta tudo o que a Ana recebeu. */
function cacada(guardas: readonly Token[], fases: readonly FaseDoGuarda[]): { mensagens: unknown[]; furtividade: VidaNoFio['fu'][] } {
  let agora = 100_000
  let n = 0
  const sessao = createHostSession({ code: 'AB12CD', visionRadius: 300, now: () => agora, randomId: () => `id-${(n += 1)}`, patchMinSnapshotLength: 0 })
  const map = patio(guardas)
  const f = furtividadeDe(map.vidaDaCena?.furtividade)
  const andar = new Map([['ana', { andouCasas: 1, casasEm3s: 4 }]])
  let estados: FurtividadeDasFichas = new Map()
  const mundo = (fase: FaseDoGuarda | null, eventos: readonly EventoDoGuarda[]): HostWorld => {
    const fichas = new Map(fase === null ? [] : guardas.map((g): [string, FichaComVida] => [g.id, { sala: null, alvo: null, esperaAte: 0, guarda: { fase, alvo: 'ana', desde: 0 } }]))
    estados = depoisDosGuardas({ map, f, fichas, eventos, andar, escuros: new Set(), estados, agora })
    return { open: { sceneId: null, name: 'Pátio', map, furtiva: telasDaFurtividade({ map, f, fichas, suspeitas: new Map(), estados, andar, agora }) }, background: [] }
  }
  const mensagens: unknown[] = []
  const furtividade: VidaNoFio['fu'][] = []
  const anotar = (r: HostResult): void => {
    for (const { msg } of r.outbound) {
      mensagens.push(msg)
      if ((msg.type === 'snapshot' || msg.type === 'patch') && msg.vida !== undefined) furtividade.push(msg.vida.fu)
    }
  }
  const inicio = mundo(null, [])
  const entrou = sessao.handleMessage('c-ana', { type: 'join', code: 'AB12CD', name: 'Ana' }, inicio)
  const welcome = entrou.outbound[0]?.msg
  if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
  sessao.assignToken(welcome.playerId, 'ana')
  anotar(sessao.handleMessage('c-ana', { type: 'view.patches', grupo: true, vida: true }, inicio))
  anotar(sessao.broadcast(inicio))
  for (const fase of fases) {
    agora += 200
    anotar(sessao.broadcast(mundo(fase, fase === 'flagrou' ? guardas.map((g): EventoDoGuarda => ({ tipo: 'flagrou', guarda: g.id, ficha: 'ana', em: agora })) : [])))
  }
  return { mensagens, furtividade }
}

const CACADA: readonly FaseDoGuarda[] = ['flagrou', 'corre', 'alcancou']
const ESCONDIDOS: [string, Token][] = [
  ['ficha secreta', guarda(600, 475, { secret: true })],
  ['guarda na zona oculta', guarda(475, 675)],
  ['guarda além do raio dela', guarda(900, 475)],
]

it.each(ESCONDIDOS)('%s: a caçada inteira manda o mesmo que a mesa sem ele; presa, ela lê só que foi presa', (_caso, escondido) => {
  expect(cacada([escondido], CACADA).mensagens).toEqual(cacada([], CACADA).mensagens)
  const presa = cacada([escondido], [...CACADA, 'prendeu'])
  expect(presa.furtividade.at(-1)).toMatchObject({ p: 1 })
  expect(JSON.stringify(presa.mensagens)).not.toMatch(/vigia/i)
})

it('controle: o guarda à vista dela conta tudo, e nenhuma mensagem diz de que guarda saiu a borda', () => {
  const { mensagens, furtividade } = cacada([guarda(600, 475)], CACADA)
  expect(furtividade.at(-1)).toMatchObject({ b: 1, v: [3, 1, 2], al: 'Vigia do segredo' })
  expect(furtividade.some((fu) => fu?.m?.[0]?.[0] === 'g-vigia' && fu.m[0][1] === 4)).toBe(true)
  expect(JSON.stringify(mensagens)).not.toContain('"quem"')
})
