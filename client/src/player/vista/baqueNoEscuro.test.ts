/**
 * O BAQUE NO ESCURO (26/12/2026): a bala dela cai fora da luz, e o estouro sobe onde ELA mirou. O
 * 1º caso é o segredo, de ponta a ponta: com uma ficha escondida, uma parede ou uma porta secreta no caminho, ou sem nada,
 * a mensagem do mestre e cada chamada do desenho são as mesmas. O 2º, a força do "Clarão" e o movimento reduzido.
 */
import { expect, it } from 'vitest'
import { criarQuadroDoPalco } from '../../components/canhao/quadroDoPalco'
import type { MiraNaTela, TiroNaTela } from '../../lib/canhao/desenhoDoTiro'
import { createEmptyMap } from '../../lib/mapFactory'
import type { AcoesDoCanhao, TiroDaJogadora } from '../../net/canhaoNoHost'
import { createHostSession, type HostResult, type HostWorld } from '../../net/hostSession'
import { parseCanhaoHostMessage } from '../../net/protocoloDoCanhao'
import { bocaDoCanhao, frenteDaPeca, paradaDaBala, pegosPelasBalas, resolverCanhao, type ForcaDosEfeitos } from '../../regras/canhao'
import { paredesDoTiro } from '../../regras/paradaDoTiro'
import type { MapData, Prop, Token, Wall } from '../../types/map'

const G = 50
const ALVO = { x: 17 * G, y: 5 * G }
const ficha = (id: string, name: string, col: number): Token => ({ id, characterId: null, name, x: col * G, y: 5 * G, size: 1, image: null })
const parede: Wall = { id: 'w-meio', x1: 13 * G, y1: 0, x2: 13 * G, y2: 10 * G, blocksLight: true, blocksMove: true, door: null }
const COM_PORTA_SECRETA: Wall[] = [
  { ...parede, id: 'w-cima', y2: 4.5 * G }, { ...parede, id: 'w-porta', y1: 4.5 * G, y2: 5.5 * G, door: { open: false, locked: true, kind: 'normal', secret: true } }, { ...parede, id: 'w-baixo', y1: 5.5 * G },
]

/** Cada chamada e cada troca de cor que o desenho faz, na ordem. */
function contextoQueAnota() {
  const feito: string[] = []
  const alvo: Record<string, unknown> = { globalAlpha: 1 }
  const c = new Proxy(alvo, {
    get: (_, nome) => {
      if (nome === 'measureText') return () => ({ width: 10 })
      if (typeof nome === 'string' && nome in alvo) return alvo[nome]
      return (...args: unknown[]) => {
        feito.push(`${String(nome)} ${JSON.stringify(args)}`)
        return { addColorStop: (em: number, cor: string) => feito.push(`tinta ${em} ${cor}`) }
      }
    },
    set: (_, nome, valor) => { alvo[String(nome)] = valor; feito.push(`${String(nome)}=${typeof valor === 'object' ? 'tinta' : String(valor)}`); return true },
  })
  return { feito, c: c as unknown as CanvasRenderingContext2D /* o Proxy responde a tudo o que o desenho chama */ }
}

function atirarNoEscuro({ walls = [], tokens = [], efeitos, calmo = false }: { walls?: Wall[]; tokens?: Token[]; efeitos?: Partial<ForcaDosEfeitos>; calmo?: boolean } = {}) {
  const canhao: Prop = { id: 'p-canhao', src: '', x: 5 * G, y: 5 * G, width: 3 * G, height: 1.5 * G, rotation: 0, linkedMapPath: null, mobilia: 'canhaoDeMuralha', canhao: { modelo: 'muralha', lado: 'grupo', quem: 'todos', ...(efeitos === undefined ? {} : { efeitos }) } }
  const map: MapData = {
    ...createEmptyMap('m-patio', 'Patio', 30, 10, G),
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: 15 * G, cy: 5 * G, w: 30 * G - 20, h: 10 * G - 20 }, op: 'add', modifiers: {} }],
    walls, props: [canhao], tokens: [ficha('tok-bia', 'Bia', 3.5), ...tokens],
  }
  const relogio = { agora: 0 }
  const doMestre: TiroDaJogadora[] = []
  const acoes: AcoesDoCanhao = { mestreEstaCom: () => false, mudouQuemUsa: () => undefined, tiroDaJogadora: (t) => { doMestre.push(t) }, sorte: () => 0.5 }
  let n = 0
  const s = createHostSession({ code: 'CN12AB', visionRadius: 6 * G, now: () => relogio.agora, randomId: () => `id-${(n += 1)}`, canhao: acoes })
  const mundo: HostWorld = { open: { sceneId: 's-patio', name: 'Patio', map }, background: [] }
  const entrou = s.handleMessage('c-bia', { type: 'join', code: 'CN12AB', name: 'Bia' }, mundo).outbound[0]?.msg
  if (entrou?.type !== 'welcome') throw new Error('esperava welcome')
  const telas: HostResult[] = [s.assignToken(entrou.playerId, 'tok-bia'), s.broadcast(mundo)].filter((r) => r !== undefined)
  const dela = telas.flatMap((r) => r.outbound).flatMap(({ msg }) => (msg.type === 'snapshot' ? [msg.map] : [])).at(-1)
  if (dela === undefined) throw new Error('o mapa dela não chegou')
  s.handleMessage('c-bia', { type: 'canhao.pegar', propId: canhao.id }, mundo)
  relogio.agora = 3000
  const fio = JSON.stringify(s.handleMessage('c-bia', { type: 'canhao.atirar', propId: canhao.id, x: ALVO.x, y: ALVO.y, firmeza: 1 }, mundo).outbound.map((o) => o.msg))
  const lida = (JSON.parse(fio) as unknown[]).map((m) => parseCanhaoHostMessage(m)).find((m) => m?.type === 'canhao.tiro')
  const [solto] = doMestre
  if (lida?.type !== 'canhao.tiro' || solto === undefined) throw new Error('o tiro não chegou')

  // A mira dela, montada só com o mapa que a página recebeu.
  const resolvido = resolverCanhao({ modelo: 'muralha', lado: 'grupo', quem: 'todos' })
  const origem = bocaDoCanhao(canhao)
  const paredes = paredesDoTiro(dela, canhao)
  const mira: MiraNaTela = {
    canhao: resolvido, origem, boca: origem, frente: frenteDaPeca(canhao), paredes, ponto: ALVO, casas: (ALVO.x - origem.x) / G,
    cai: paradaDaBala(resolvido, origem, ALVO, paredes, G), firmeza: 1, recusa: null, entrada: 1, giro: 0, recolhida: {},
  }
  const tiro: TiroNaTela = { ...lida.tiro, inicio: 0 }
  const quadro = criarQuadroDoPalco()
  const { c, feito } = contextoQueAnota()
  const treme: unknown[] = []
  const desenho = Array.from({ length: Math.ceil((tiro.voo + 2.5) / 0.05) }, (_, i) => {
    feito.length = 0
    quadro.desenhar({ c, cam: { x: 0, y: 0, escala: 1 }, grid: G, agora: i * 50, tela: { largura: 1280, altura: 800 }, tiros: [tiro], mira, fichas: dela.tokens, pecas: dela.props, calmo, caixas: () => [], tremer: (t) => treme.push([i, t]) })
    return [...feito]
  })
  const naQueda = Math.ceil(tiro.voo / 0.05)
  /** O halo no ponto da mira: o raio e a tinta do miolo, a tantos quadros da queda. */
  const brilho = (depois: number) => {
    const q = desenho[naQueda + depois] ?? []
    const i = q.findIndex((x) => x.startsWith(`createRadialGradient [${ALVO.x},${ALVO.y},0,${ALVO.x},${ALVO.y},`))
    return i < 0 ? null : { raio: Number(q[i]?.split(',').at(-1)?.replace(']', '')), forca: Number(/([\d.]+)\)$/.exec(q[i + 1] ?? '')?.[1]) }
  }
  return { fio, desenho: JSON.stringify([desenho, treme]), brilho, caiu: (solto.tiro.quedas[0]?.x ?? 0) / G, pegos: pegosPelasBalas(solto.canhao, solto.tiro, map).map((a) => a.id), conhece: JSON.stringify(dela) }
}

it('com ficha escondida, parede ou porta secreta no escuro, ou sem nada, a mensagem e o desenho do baque são iguais', () => {
  const nada = atirarNoEscuro()
  const casos = { ficha: atirarNoEscuro({ tokens: [ficha('tok-orc', 'Orc', 17)] }), parede: atirarNoEscuro({ walls: [parede] }), secreta: atirarNoEscuro({ walls: COM_PORTA_SECRETA }) }
  // O controle: no mapa do mestre os quatro tiros terminam diferente, e ela não conhece nada disso.
  expect([nada.pegos, casos.ficha.pegos]).toEqual([[], ['tok-orc']])
  expect(nada.caiu).toBeGreaterThan(16)
  expect(casos.ficha.caiu).toBe(nada.caiu)
  for (const c of [casos.parede, casos.secreta]) expect(c.caiu).toBeLessThan(13)
  for (const c of Object.values(casos)) expect(c.conhece).not.toMatch(/Orc|w-meio|w-porta/)

  expect(nada.brilho(2)?.forca, 'o brilho acende onde ela mirou').toBeGreaterThan(0.2)
  for (const [nome, c] of Object.entries(casos)) {
    expect(c.fio, nome).toBe(nada.fio)
    expect(c.desenho === nada.desenho, `o desenho, ${nome}`).toBe(true)
  }
})

it('o brilho segue a força do "Clarão" e some desligado; com movimento reduzido é mais fraco; e acaba em 1,7 s, como a poeira da queda à vista', () => {
  const cheio = atirarNoEscuro()
  const forca = (t: ReturnType<typeof atirarNoEscuro>) => t.brilho(2)?.forca ?? 0
  expect(forca(atirarNoEscuro({ efeitos: { clarao: 0.5 } }))).toBeCloseTo(forca(cheio) / 2, 5)
  expect(atirarNoEscuro({ efeitos: { clarao: 0 } }).brilho(2)).toBeNull()
  const calmo = atirarNoEscuro({ calmo: true })
  expect(forca(calmo)).toBeGreaterThan(0)
  expect(forca(calmo)).toBeLessThan(forca(cheio) * 0.6)
  expect(cheio.brilho(34)).toBeNull()
})
