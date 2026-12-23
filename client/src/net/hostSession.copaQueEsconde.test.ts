/**
 * O QUE ACONTECE DEBAIXO DA COPA FECHADA (23/12/2026, item 20; `coberturas.copa.esconde`): com a chave ligada, a ficha do
 * mestre já não vai no recorte de quem está fora (`lib/fogFilter.copaQueEsconde.test.ts`). Aqui, o que ela deixa e o som
 * que ela faz: a pegada no chão e a onda do grito diriam o lugar dela casa a casa.
 */
import { expect, it } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import { ondaDoBarulho } from '../lib/vida/ouvir'
import type { MapData, RegionPoint, Token } from '../types/map'
import type { CoberturasDoMapa } from '../types/mapa/coberturas'
import type { MarcaDeRastro } from '../types/mapa/rastros'
import { createHostSession, type HostWorld } from './hostSession'

const CASA = 50
const INICIO = 1_000_000
const RUA = { x: 3 * CASA, y: 10 * CASA }
/** Debaixo da mesma copa que o Lobo, a duas casas dele. */
const DEBAIXO = { x: 9 * CASA, y: 10 * CASA }
const LOBO = { x: 11 * CASA, y: 10 * CASA }

const ficha = (id: string, onde: RegionPoint): Token => ({ id, characterId: null, name: id, x: onde.x, y: onde.y, size: 1, image: null })

/** A copa vista de cima, de 6 casas, com o Lobo no meio. */
const mapa = (ana: RegionPoint, copa: NonNullable<CoberturasDoMapa['copa']>): MapData => ({
  ...createEmptyMap('m', 'M', 40, 40, CASA),
  offFloor: 'free',
  carimbos: [{ id: 'copa', tipo: 'copa-redonda', ...LOBO, tamanho: 6 * CASA, giro: 0 }],
  tokens: [ficha('ficha-ana', ana), ficha('ficha-lobo', LOBO)],
  rastros: { ligado: true, duracaoMin: 20, pegadas: true, sangue: { ligado: false, limiarDaVida: 30 }, quem: 'todos' },
  coberturas: { copa },
})

const SO_COBRE = { ligada: true, forca: 100, clareira: 3 }
const ESCONDE = { ...SO_COBRE, esconde: true }

const pegada = (id: number, x: number): MarcaDeRastro => ({ id, x: x * CASA, y: 10 * CASA, ang: 0, tipo: 'pegada', nasceu: INICIO - 5_000, piso: 0, fichaId: 'ficha-lobo' })
/** O Lobo veio da rua e andou debaixo da copa: a primeira pegada ficou na grama. */
const PEGADAS = [pegada(1, 7), pegada(2, 10), pegada(3, 11)]

/** O que chega à Ana em cada passo da mesa: as casas das pegadas da tela dela e quantas ondas novas. O Lobo grita em todo passo. */
function daAna(passos: ReadonlyArray<{ ana: RegionPoint; copa: NonNullable<CoberturasDoMapa['copa']> }>): Array<{ pegadas: number[]; ondas: number }> {
  let agora = INICIO
  let n = 0
  const s = createHostSession({ code: 'COPA01', visionRadius: 12 * CASA, now: () => agora, randomId: () => `id-${(n += 1)}`, patchMinSnapshotLength: 0 })
  const mundo = (i: number): HostWorld => {
    const passo = passos[Math.max(0, i)]
    if (passo === undefined) throw new Error('passo fora da lista')
    const map = mapa(passo.ana, passo.copa)
    const ondas = i < 0 ? [] : [{ id: i + 1, onda: ondaDoBarulho(map, LOBO, 10, 0), piso: 0, ate: Number.POSITIVE_INFINITY }]
    return { open: { sceneId: 'mata', name: 'Mata', map, ...(i < 0 ? {} : { rastros: PEGADAS }), avisos: { marcas: [], ondas } }, background: [] }
  }
  const welcome = s.handleMessage('c-ana', { type: 'join', code: 'COPA01', name: 'Ana' }, mundo(-1)).outbound[0]?.msg
  if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
  s.assignToken(welcome.playerId, 'ficha-ana')
  s.handleMessage('c-ana', { type: 'view.patches', grupo: true, vida: true, rastros: true }, mundo(-1))
  s.broadcast(mundo(-1))
  let pegadas: number[] = []
  return passos.map((_, i) => {
    agora += 1_000
    let ondas = 0
    for (const { msg } of s.broadcast(mundo(i)).outbound) {
      if (msg.type !== 'snapshot' && msg.type !== 'patch') continue
      // Como na página: no remendo, o campo ausente quer dizer "as de antes"; na tela inteira, nenhuma.
      if (msg.rastros !== undefined || msg.type === 'snapshot') pegadas = (msg.rastros?.m ?? []).map(([x]) => x / CASA)
      ondas += msg.vida?.ondas?.length ?? 0
    }
    return { pegadas, ondas }
  })
}

it('de fora, nem a pegada nem o grito do Lobo debaixo da copa fechada vão no fio; voltam quando a copa abre para ela', () => {
  const tudo = { pegadas: [7, 10, 11], ondas: 1 }
  const fora = { ana: RUA, copa: ESCONDE }
  const [naRua, debaixo, deVolta] = daAna([fora, { ana: DEBAIXO, copa: ESCONDE }, fora])
  expect(naRua, 'só a pegada da grama, e nenhum grito').toEqual({ pegadas: [7], ondas: 0 })
  expect(debaixo, 'a copa abriu para ela').toEqual(tudo)
  expect(deVolta, 'a copa fechou de novo').toEqual({ pegadas: [7], ondas: 0 })
  expect(daAna([{ ana: RUA, copa: SO_COBRE }]), 'com a chave desligada, como antes').toEqual([tudo])
})
