import { expect, it } from 'vitest'
import { criarMovel } from '../lib/doMobilia/catalogo'
import { createEmptyMap } from '../lib/mapFactory'
import { montarPreludioDaMesa } from '../lib/preparo/preludioDaMesa'
import { reveladoVazio } from '../lib/preparo/revelado'
import type { Verbete } from '../lib/preparo/tipos'
import { alfineteNaCortica, vagaLivre } from '../regras/quadro/estado'
import { COISAS_NO_QUADRO_MAX } from '../regras/quadro/leitura'
import type { MapData, Prop, Token } from '../types/map'
import type { ItemDoQuadro, QuadroDaPeca } from '../types/mapa/quadro'
import { createHostSession, type HostResult } from './hostSession'

/**
 * O QUADRO DE INVESTIGAÇÃO NO FIO (29/12/2026). Uma isca em cada coisa escondida (foto, legenda, bilhete, palavra do barbante, cartão
 * que ela não conhece) procurada em TODA mensagem das duas jogadoras, e o fio comparado byte a byte com o de um quadro sem nada
 * escondido: nem a conta das coisas sai. Vistos vermelhos antes, com `vistaDoQuadro` devolvendo o quadro inteiro. Dados inventados.
 */
const CASA = 50
const ISCA = /ISCA/i
const verbete: Verbete = { formato: 1, id: 'vb-ISCA', tipo: 'personagem', titulo: 'ISCA-TITULO', apelidos: [], campanhas: ['camp-1'], formaAtivaId: 'f', formas: [{ id: 'f', nome: 'Hoje', resumo: 'ISCA-RESUMO', imagens: [], secoes: [] }] }
const foto = (n: number, resto: Partial<ItemDoQuadro> = {}): ItemDoQuadro => ({ id: `fISCA${n}`, tipo: 'foto', imagem: `midia:ISCA${n}`, legenda: `ISCA-LEGENDA-${n}`, x: 100 + n * 30, y: 300, ...resto }) as ItemDoQuadro // o teste só junta campos comuns às três coisas

const VISTO: ItemDoQuadro = { id: 'b1', tipo: 'bilhete', texto: 'A porta estava aberta', x: 500, y: 100, vistoPor: 'todos' }
const ESCONDIDAS: QuadroDaPeca = {
  itens: [
    VISTO,
    foto(0),
    { id: 'bISCA', tipo: 'bilhete', texto: 'ISCA-BILHETE', x: 200, y: 600 },
    // Revelado no quadro, e nenhuma delas conhece o nome no Prelúdio.
    { id: 'cISCA', tipo: 'cartao', verbeteId: 'vb-ISCA', copia: 'ISCA-COPIA', x: 800, y: 600, vistoPor: 'todos' },
  ],
  // Um barbante com uma ponta só à vista, e outro com nenhuma.
  fios: [{ id: 'l1', de: 'b1', para: 'fISCA0', palavra: 'ISCA-PALAVRA' }, { id: 'l2', de: 'bISCA', para: 'cISCA', palavra: 'ISCA-PALAVRA' }],
}

function mesa(quadro: QuadroDaPeca) {
  let [relogio, sorteados] = [0, 0]
  const peca: Prop = { ...criarMovel('quadroDeInvestigacao', { x: 300, y: 300 }, CASA, 'quadro'), quadro }
  const ficha = (id: string, x: number): Token => ({ id, characterId: null, name: id, x, y: 350, size: 1, image: null })
  let map: MapData = { ...createEmptyMap('m', 'Delegacia', 20, 20, CASA), props: [peca], tokens: [ficha('ana', 275), ficha('bia', 325)] }
  const preludio = montarPreludioDaMesa({ campanhaId: 'camp-1', verbetes: new Map([[verbete.id, verbete]]), revelados: new Map([['camp-1', { revelado: reveladoVazio() }]]), imagemDe: () => undefined })
  const s = createHostSession({ code: 'PR12AB', visionRadius: 900, now: () => (relogio += 1000), randomId: () => `id-${(sorteados += 1)}`, getPreludio: () => preludio })
  const mundo = () => ({ open: { sceneId: 's', name: 'Cena', map }, background: [] })
  const fio: string[] = []
  const anota = ({ outbound }: HostResult) => {
    fio.push(...outbound.map(({ clientId, msg }) => `${clientId} ${JSON.stringify(msg)}`))
    return outbound
  }
  for (const nome of ['ana', 'bia']) {
    const chegou = anota(s.handleMessage(nome, { type: 'join', code: 'PR12AB', name: nome }, mundo()))[0]?.msg
    if (chegou?.type !== 'welcome') throw new Error('esperava welcome')
    s.assignToken(chegou.playerId, nome)
  }
  const difunde = () => anota(s.broadcast(mundo()))
  difunde()
  return {
    fio,
    difunde,
    olha: (quem: string) => anota(s.handleMessage(quem, { type: 'quadro.olhar', propId: 'quadro' }, mundo())).map(({ msg }) => msg),
    muda: (novo: QuadroDaPeca) => {
      map = { ...map, props: [{ ...peca, quadro: novo }] }
      return difunde().filter(({ msg }) => msg.type.startsWith('quadro.'))
    },
  }
}

it('nada escondido sai: nem isca, nem barbante de uma ponta, nem quantas coisas há', () => {
  const uma = mesa(ESCONDIDAS)
  const vista = { type: 'quadro.vista', propId: 'quadro', vista: { coisas: [{ id: 'b1', tipo: 'bilhete', texto: 'A porta estava aberta', x: 500, y: 100 }], fios: [] } }
  expect(uma.olha('ana')).toEqual([vista])
  uma.olha('bia')
  // Com a Ana olhando, mais vinte coisas escondidas: nada chega a ninguém.
  expect(uma.muda({ ...ESCONDIDAS, itens: [...ESCONDIDAS.itens, ...Array.from({ length: 20 }, (_, i) => foto(i + 1))] })).toEqual([])
  expect(uma.fio.length).toBeGreaterThan(4)
  expect(uma.fio.join('\n')).not.toMatch(ISCA)

  const limpa = mesa({ itens: [VISTO], fios: [] })
  limpa.olha('ana')
  limpa.olha('bia')
  limpa.difunde()
  expect(uma.fio, 'o fio de um quadro sem nada escondido').toEqual(limpa.fio)
})

it('revelar só à Ana chega a ela na hora, com o barbante, e a Bia não recebe nada', () => {
  const m = mesa(ESCONDIDAS)
  m.olha('ana')
  m.olha('bia')
  const soParaAna: QuadroDaPeca = { ...ESCONDIDAS, itens: ESCONDIDAS.itens.map((coisa) => (coisa.id === 'fISCA0' ? { ...coisa, vistoPor: ['ANA '] } : coisa)) }
  const saiu = m.muda(soParaAna)
  expect(saiu.map(({ clientId }) => clientId)).toEqual(['ana'])
  expect(saiu[0].msg).toMatchObject({ type: 'quadro.vista', vista: { coisas: [{ id: 'b1' }, { id: 'fISCA0', imagem: 'midia:ISCA0' }], fios: [{ id: 'l1', de: 'b1', para: 'fISCA0', palavra: 'ISCA-PALAVRA' }] } })
  expect(m.fio.filter((linha) => linha.startsWith('bia ')).join('\n')).not.toMatch(ISCA)
  expect(m.fio.join('\n'), 'quem mais vê não sai nem para ela').not.toContain('vistoPor')
})

it('com o quadro cheio, cada papel novo ainda cai num lugar só dele', () => {
  const presos: { x: number; y: number }[] = []
  for (let i = 0; i < COISAS_NO_QUADRO_MAX; i++) presos.push(vagaLivre(presos))
  expect(presos.map(alfineteNaCortica), 'inteiros na cortiça').toEqual(presos)
  const folgas = presos.map((um, i) => Math.min(...presos.filter((_, j) => j !== i).map((outro) => Math.hypot(outro.x - um.x, outro.y - um.y))))
  expect(Math.min(...folgas)).toBeGreaterThan(50)
})
