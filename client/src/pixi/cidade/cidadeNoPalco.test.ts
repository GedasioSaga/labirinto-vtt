/**
 * OS AZULEJOS DA CIDADE NA ORDEM QUE VIEREM: quem pinta responde fora de ordem, e no meio a cidade muda, a cena troca e a câmera anda e muda de
 * zoom. Quando tudo chega, o palco mostra o mesmo que mostraria a quem abrisse a cena agora; e nunca o pedaço de outra cena.
 */
import { Container, Sprite } from 'pixi.js'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { mulberry32 } from '../../lib/dados3d/acaso'
import type { MaosDaCidade, PedidoDeAzulejo } from '../../texturas/cidade/azulejosNoWorker'
import type { AzulejoPintado } from '../../texturas/cidade/azulejos.worker'
import { ladoEmCasas, type CenaDoPintor } from '../../texturas/cidade/pintor'
import type { CidadeParaDesenhar } from './cenaDaCidade'
import { criarCidadeNoPalco, type CidadeNoPalco } from './cidadeNoPalco'

/** Quem pinta, de mentira: a cena vale para os pedidos feitos depois dela, e cada pedido espera o teste mandar responder. */
interface MaosDeMentira extends MaosDaCidade {
  readonly noAr: (() => void)[]
  /** Tudo o que já lhe pediram, na ordem. */
  readonly pedidos: PedidoDeAzulejo[]
}
const NO_AR = 6
const abertas: MaosDeMentira[] = []
/** O que está pintado em cada azulejo: as casas que caem nele. */
const pintura = new WeakMap<object, string>()

function pintar({ casas }: CenaDoPintor, { andar, nivel, i, j }: PedidoDeAzulejo): Uint8Array | null {
  const l = ladoEmCasas(nivel)
  const dele = andar === 'rua' ? [] : casas.filter(([x, y]) => Math.floor(x / l) === i && Math.floor(y / l) === j)
  if (dele.length === 0) return null
  const pixels = new Uint8Array(4)
  pintura.set(pixels, dele.map((c) => c.join()).sort().join(' '))
  return pixels
}

vi.mock('../../texturas/cidade/azulejosNoWorker', () => ({
  abrirMaosDaCidade(aoChegar: (azulejo: AzulejoPintado) => void): MaosDaCidade {
    let cena: { readonly versao: number; readonly cena: CenaDoPintor } | null = null
    const noAr: (() => void)[] = []
    const pedidos: PedidoDeAzulejo[] = []
    const maos: MaosDeMentira = {
      noAr,
      pedidos,
      trocarCena: (versao, nova) => { cena = { versao, cena: nova } },
      repartir: (fila) => fila.slice(0, NO_AR - noAr.length).map((p) => {
        const pedida = cena
        if (pedida === null) throw new Error('pediu azulejo sem cena')
        pedidos.push(p)
        noAr.push(() => aoChegar({ chave: p.chave, versao: pedida.versao, pixels: pintar(pedida.cena, p) }))
        return p
      }),
      destruir: () => { noAr.length = 0 },
    }
    abertas.push(maos)
    return maos
  },
}))

const GRADE = 50
/** Até onde as cidades do teste vão, em casas. */
const LADO = 200

const andaresDe = ({ ruas, quintal, telhados }: CidadeNoPalco): Container[] => [ruas, quintal, telhados]
function spritesDe(no: Container): Sprite[] {
  return no.children.flatMap((filho) => (!filho.visible ? [] : filho instanceof Sprite ? [filho] : filho instanceof Container ? spritesDe(filho) : []))
}
/** O que se vê: em que andar, onde, de que tamanho, com que força e com que casas. A roda da onda não é pintura e não conta. */
const aMostra = (palco: CidadeNoPalco): string[] => andaresDe(palco).flatMap((no, andar) => spritesDe(no).flatMap((s) => {
  const { frame, source } = s.texture
  const casas = pintura.get(source.resource as object) // as object: o recurso é o Uint8Array de `pintar`
  return casas === undefined ? [] : [[andar, s.x, s.y, s.scale.x, s.alpha, frame.x, frame.y, frame.width, casas].join('|')]
})).sort()

beforeEach(() => { vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance', 'setTimeout', 'clearTimeout'] }) })
afterEach(() => { vi.useRealTimers() })

/** Uma sessão inteira com esta semente; devolve o que ficou à mostra e o que devia estar. */
function sessao(semente: number): { readonly ficou: readonly string[]; readonly devia: readonly string[]; readonly deOutraCena: readonly string[] } {
  const sorte = mulberry32(semente)
  const ate = (n: number): number => Math.floor(sorte() * n)
  const deOutraCena: string[] = []
  let cena = 0
  // A tinta diz de que cena é a casa.
  const casa = (x: number, y: number): CidadeParaDesenhar['casas'][number] => [Math.round(x * 100) / 100, Math.round(y * 100) / 100, 0, ate(3), 0, cena]
  const casas = (n: number, [x0, y0, lado]: readonly [number, number, number]): CidadeParaDesenhar['casas'][number][] => Array.from({ length: n }, () => casa(x0 + sorte() * lado, y0 + sorte() * lado))
  const novaCidade = (): CidadeParaDesenhar => ({ grade: GRADE, casas: casas(30 + ate(40), [ate(60), ate(60), 60 + ate(80)]), quintal: [], ruas: [] })
  const novaVista = () => {
    const [w, x, y] = [[18, 38, 80, 160][ate(4)] ?? 38, ate(LADO), ate(LADO)]
    return { minX: (x - w / 2) * GRADE, minY: (y - w * 0.28) * GRADE, maxX: (x + w / 2) * GRADE, maxY: (y + w * 0.28) * GRADE }
  }
  let cidade = novaCidade()
  let vista = novaVista()
  const palco = criarCidadeNoPalco()
  const daqui = abertas.length
  const responder = (quantas: number): void => {
    for (let k = 0; k < quantas; k += 1) {
      const noAr = abertas[daqui]?.noAr ?? []
      if (noAr.length > 0) noAr.splice(ate(noAr.length), 1)[0]?.()
    }
  }
  const passar = (ms: number): void => {
    vi.advanceTimersByTime(ms)
    deOutraCena.push(...aMostra(palco).filter((s) => (s.split('|').at(-1) ?? '').split(' ').some((c) => c.split(',').at(-1) !== String(cena))))
  }
  palco.atualizar(cidade, 'cena-0')
  palco.ajustarAVista(vista)
  const gestos: readonly (() => void)[] = [
    // Um pedaço da cidade é refeito, com ou sem a onda do gesto.
    () => {
      const [x, y, lado] = [ate(LADO), ate(LADO), 20 + ate(60)]
      const ficam = cidade.casas.filter(([a, b]) => a < x || a > x + lado || b < y || b > y + lado)
      cidade = { ...cidade, casas: [...ficam, ...casas(ate(12), [x, y, lado])] }
      palco.atualizar(cidade, `cena-${cena}`, sorte() < 0.3 ? { onda: { x, y, dura: 540 } } : {})
    },
    () => { cidade = novaCidade(); palco.atualizar(cidade, `cena-${cena}`) },
    () => { cena += 1; cidade = novaCidade(); palco.atualizar(cidade, `cena-${cena}`) },
    () => { vista = novaVista(); palco.ajustarAVista(vista) },
    // O zoom no mesmo lugar: é nele que um nível empresta do outro.
    () => { const [cx, cy, k] = [(vista.minX + vista.maxX) / 2, (vista.minY + vista.maxY) / 2, sorte() < 0.5 ? 0.25 : 1]; const w = (vista.maxX - vista.minX) * k; vista = { minX: cx - w, minY: cy - w * 0.56, maxX: cx + w, maxY: cy + w * 0.56 }; palco.ajustarAVista(vista) },
  ]
  for (let k = 0; k < 40; k += 1) {
    if (sorte() < 0.45) gestos[[0, 0, 1, 2, 3, 4, 4, 4][ate(8)] ?? 0]?.()
    responder(ate(5))
    passar(16 * ate(6))
  }
  const assentar = (qual: CidadeNoPalco, responderTudo: () => void): void => {
    for (let k = 0; k < 400 && (k < 60 || qual.conta().faltam > 0); k += 1) {
      responderTudo()
      vi.advanceTimersByTime(20)
    }
    expect(qual.conta().faltam, `semente ${semente}`).toBe(0)
    vi.advanceTimersByTime(3000)
  }
  assentar(palco, () => responder(NO_AR))
  const ficou = aMostra(palco)
  palco.destruir()

  const [deAgora, asDeAgora] = [criarCidadeNoPalco({ semMovimento: () => true }), abertas.length]
  deAgora.ajustarAVista(vista)
  deAgora.atualizar(cidade, `cena-${cena}`)
  assentar(deAgora, () => { for (const resposta of abertas[asDeAgora]?.noAr.splice(0) ?? []) resposta() })
  const devia = aMostra(deAgora)
  deAgora.destruir()
  return { ficou, devia, deOutraCena }
}

it('com as respostas fora de ordem, a cidade mudando, a cena trocando e o zoom no meio, fica à mostra só a cidade de agora', () => {
  const erradas = Array.from({ length: 150 }, (_, k) => k + 1).flatMap((semente) => {
    const { ficou, devia, deOutraCena } = sessao(semente)
    const sobra = ficou.filter((s) => !devia.includes(s))
    const falta = devia.filter((s) => !ficou.includes(s))
    return sobra.length + falta.length + deOutraCena.length === 0 ? [] : [{ semente, sobra: sobra.length, falta: falta.length, deOutraCena: deOutraCena.length }]
  })
  expect(erradas).toEqual([])
})

it('a cidade se pinta do meio da vista para fora, e em cada lugar o telhado vem antes do chão', () => {
  const [largura, altura] = [160, 90]
  const casas = [[2, 2], [158, 2], [2, 88], [158, 88], [80, 45]].map(([x, y]): CidadeParaDesenhar['casas'][number] => [x, y, 0, 0, 0, 0])
  const palco = criarCidadeNoPalco({ semMovimento: () => true })
  palco.ajustarAVista({ minX: 0, minY: 0, maxX: largura * GRADE, maxY: altura * GRADE })
  palco.atualizar({ grade: GRADE, casas, quintal: [], ruas: [] }, 'cena')
  const maos = abertas.at(-1)
  for (let k = 0; k < 400 && palco.conta().faltam > 0; k += 1) {
    maos?.noAr.shift()?.()
    vi.advanceTimersByTime(20)
  }
  const pedidos = maos?.pedidos ?? []
  const longe = ({ nivel, i, j }: PedidoDeAzulejo): number => Math.hypot((i + 0.5) * ladoEmCasas(nivel) - largura / 2, (j + 0.5) * ladoEmCasas(nivel) - altura / 2)
  const telhados = pedidos.filter((p) => p.andar === 'telhado').map(longe)
  expect(telhados.length).toBeGreaterThan(12)
  expect(telhados).toEqual([...telhados].sort((a, b) => a - b))
  const vez = new Map(pedidos.map((p, k) => [p.chave, k]))
  expect(pedidos.filter((p) => p.andar !== 'telhado' && (vez.get(p.chave) ?? 0) < (vez.get(p.chave.replace(p.andar, 'telhado')) ?? 0))).toEqual([])
  palco.destruir()
})
