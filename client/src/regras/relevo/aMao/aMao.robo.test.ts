import { beforeEach, describe, expect, it } from 'vitest'
import { createEmptyMap } from '../../../lib/mapFactory'
import { deserializeMap, serializeMap } from '../../../lib/mapFile'
import { useMapStore } from '../../../stores/mapStore'
import type { MapData } from '../../../types/map'
import type { FormaDoRelevo, MontanhaDoRelevo } from '../../../types/mapa/relevo'
import { sorte, type Ponto } from '../../cidade/contas'
import { lerMancha } from '../celulas'
import { porMontanha, porPenhasco, passarPincel, porLago, porRio, mudarForma, soltarForma, type AguaDoGesto, type CenaDoRelevo, type FeitoNoRelevo } from '../gestos'
import { malhaDoPiso } from '../malha'
import { emContorno } from '../montanha'
import { alturasDoAndar, cenaDoRelevo, comOGestoNoRelevo, comORelevoSeguido } from '../noMapa'
import { estaTrancada, partesNoAndar } from '../partesDoVulcao'
import { mudarVulcao, porVulcao, VULCAO_NOVO, vulcaoAoSorteio } from '../vulcao'
import { alturaDoAndar, andarEmCima, andaresDa, tirarAndar, voltarAoSorteio } from './andares'
import { caixaDaForma, linhaDaForma, voltasDaForma } from './contorno'
import { copiar } from './copiar'
import { quadradosDoPincel } from './plantas'
import { limparEmVolta, passarPlantas, temPlantas } from './plantasNoMapa'
import { porPenhascoNaArea } from './porForma'
import { apagar, comLinha, comVoltas, esticadaDe, giroEmVolta, meioDaForma, mover, moverAParte, somarOuTirar, trancar, transformar } from './editar'

/** O robô que mexe em tudo à mão: cada edição cai num lugar sorteado de semente fixa, e o desfazer tem de voltar por onde veio. */
const SEMENTES = 60
const [LOTES, POR_LOTE] = [5, 40]
const agua = (id: string): AguaDoGesto => ({ id, cara: { cor: '#3aa0a0' } })
const nova = (semente: number): MapData => {
  const s = (n: number): number => sorte(semente, n, 88)
  const vazio = createEmptyMap('amao', 'À mão', 64, 48, 64)
  return comOGestoNoRelevo(vazio, 0, porMontanha(cenaDoRelevo(vazio, 0), { x: 26 + s(1) * 10, y: 22 + s(2) * 6, raio: 9 + s(3) * 12, altura: 2 + Math.floor(s(4) * 14), andares: 1 + Math.floor(s(5) * 4), irregular: s(6), beira: (['rochosa', 'aPique', 'emDegraus'] as const)[semente % 3], semente })).map
}

const daCena = (map: MapData): { H: Int8Array; face: Uint8Array; escadas: unknown } => {
  const { piso, medida } = cenaDoRelevo(map, 0)
  const M = malhaDoPiso(piso, medida)
  return { H: M.H, face: M.face, escadas: M.passagens }
}

const mapaCheio = (): MapData => {
  const gestos: ((c: CenaDoRelevo) => FeitoNoRelevo)[] = [
    (c) => porMontanha(c, { x: 24, y: 26, raio: 18, altura: 9, andares: 3, semente: 7 }),
    (c) => porPenhasco(c, [[60, 8], [72, 10], [86, 8]], { altura: 5 }),
    (c) => passarPincel(c, [[8, 58], [20, 58]], { tamanho: 6, sobe: 2 }),
    (c) => porLago(c, [[50, 60], [58, 60]], { tamanho: 6, agua: agua('lago') }),
    (c) => porRio(c, [[4, 26], [24, 30], [46, 30]], { largura: 2, agua: agua('rio') }),
  ]
  const comEles = gestos.reduce((m, g) => comOGestoNoRelevo(m, 0, g(cenaDoRelevo(m, 0))).map, createEmptyMap('amao', 'À mão', 120, 80, 64))
  let k = 0
  return porVulcao(comEles, 0, { ...VULCAO_NOVO, raio: 15 }, { lugar: [92, 50], semente: 3, novoId: () => `lava${k++}`, novoIdDoCarimbo: () => `pedra${k++}` }).map
}

beforeEach(() => useMapStore.setState({ map: mapaCheio(), past: [], future: [], pisoAtivo: 0 }))

const agora = (): MapData => useMapStore.getState().map
const formas = (): readonly FormaDoRelevo[] => alturasDoAndar(agora(), 0)?.formas ?? []

/** Uma edição sorteada, como a mão faria: puxar um ponto, somar, tirar, mexer num andar, levar, girar, esticar, copiar, trancar, apagar, tirar e pôr plantas e sortear de novo. */
function editar(vez: number): void {
  const s = (n: number): number => sorte(vez, n, 4051)
  const lista = formas()
  const f = lista[Math.floor(s(1) * lista.length)]
  const andar = f.tipo === 'montanha' ? Math.floor(s(2) * andaresDa(f).length) : null
  const parte = f.tipo === 'montanha' && f.vulcao !== undefined && s(3) > 0.7 ? 'cratera' : andar
  const [cx, cy] = meioDaForma(f)
  const passo: Ponto = [(s(4) - 0.5) * 16, (s(5) - 0.5) * 16]
  const fazer = (conta: (c: CenaDoRelevo) => FeitoNoRelevo): void => void useMapStore.getState().noRelevo((map, piso) => comOGestoNoRelevo(map, piso, conta(cenaDoRelevo(map, piso))))
  const linha = linhaDaForma(f)
  const [volta = []] = voltasDaForma(f, parte) ?? []
  const puxada = (pontos: readonly Ponto[]): Ponto[] => {
    const k = Math.floor(s(6) * pontos.length)
    return pontos.map(([x, y], n): Ponto => (n === k ? [x + passo[0] / 2, y + passo[1] / 2] : [x, y]))
  }
  const gestos: readonly (() => void)[] = [
    () => fazer((c) => (linha === null ? comVoltas(c, f.id, parte, [puxada(volta)]) : comLinha(c, f.id, puxada(linha)))),
    () => fazer((c) => somarOuTirar(c, f.id, parte, { tipo: 'pincel', traco: [[cx, cy], [cx + passo[0], cy + passo[1]]], tamanho: 3 + s(7) * 5 }, s(8) > 0.5)),
    () => fazer((c) => mover(c, [f.id], ...passo)),
    () => fazer((c) => moverAParte(c, f.id, parte, passo[0] / 4, passo[1] / 4)),
    () => fazer((c) => transformar(c, f.id, giroEmVolta([cx, cy], s(7) * 6))),
    () => fazer((c) => transformar(c, f.id, esticadaDe([cx, cy], 0.7 + s(7) * 0.7, 0.7 + s(8) * 0.7))),
    () => fazer((c) => alturaDoAndar(c, f.id, andar ?? 0, 1 + Math.floor(s(7) * 14))),
    () => fazer((c) => (s(8) > 0.4 ? andarEmCima(c, f.id) : tirarAndar(c, f.id, andar ?? 0))),
    () => void useMapStore.getState().noRelevo((map, piso) => comOGestoNoRelevo(map, piso, copiar(map, piso, [f.id], () => `copia${vez}-${Math.floor(sorte(vez, map.aguas?.length ?? 0) * 1e9)}-${(map.aguas ?? []).length}-${contador++}`))),
    () => fazer((c) => trancar(c, [f.id], s(8) > 0.5)),
    () => fazer((c) => apagar(c, [f.id])),
    () => void useMapStore.getState().noRelevo((map, piso) => passarPlantas(map, piso, { quadrados: quadradosDoPincel([[cx, cy], [cx + passo[0], cy + passo[1]]], 1 + s(7) * 6), quais: s(2) > 0.5 ? ['arvores'] : ['arvores', 'mato', 'pedras'], tira: s(8) > 0.5, tamanho: 1 + s(7) * 6, carimbos: new Set() }, () => true)),
    () => void useMapStore.getState().noRelevo((map, piso) => (s(8) > 0.5 ? limparEmVolta(map, piso, f.id) : comOGestoNoRelevo(map, piso, mudarForma(cenaDoRelevo(map, piso), f.id, temPlantas(f) ? { plantas: { arvores: s(7) } } : {})))),
    () => void useMapStore.getState().noRelevo((map, piso) => (f.tipo === 'montanha' && f.vulcao !== undefined ? mudarVulcao(map, piso, f.id, { semente: vez }, () => `lava${vez}-${contador++}`) : comOGestoNoRelevo(map, piso, mudarForma(cenaDoRelevo(map, piso), f.id, f.tipo === 'montanha' ? { semente: vez } : {})))),
  ]
  gestos[Math.floor(s(9) * gestos.length)]()
}
let contador = 0

/** O desenho da forma, sem o cadeado. O lago conta pelo que o mestre pintou: a montanha que passa por cima cobre parte dele, e isso não é mudá-lo. */
const comoFicou = (f: FormaDoRelevo | undefined): unknown => ({ ...f, trancada: true, ...(f?.tipo === 'lago' ? { celulas: f.pintado ?? f.celulas, pintado: null } : {}) })
const daMao = (f: FormaDoRelevo): unknown => (f.tipo === 'montanha' ? (f.andaresDaMao ?? []).filter((a) => a.daMao === true) : null)

describe('editar o relevo à mão', () => {
  it(`em ${SEMENTES} montanhas do sorteio, o primeiro toque vira contorno sem mudar altura, pedra nem escada`, () => {
    for (let semente = 1; semente <= SEMENTES; semente += 1) {
      const antes = nova(semente)
      const [andar] = antes.alturas ?? []
      const depois: MapData = { ...antes, alturas: [{ ...andar, formas: andar.formas.map((f) => (f.tipo === 'montanha' ? emContorno(f) : f)) }] }
      expect(depois.alturas?.[0].formas[0], `semente ${semente}`).toHaveProperty('andaresDaMao')
      expect(daCena(depois), `semente ${semente}`).toEqual(daCena(antes))
      if (semente % 20 === 0) expect(deserializeMap(serializeMap(depois)).alturas).toEqual(depois.alturas)
    }
  }, 120_000)

  it(`${LOTES * POR_LOTE} edições sorteadas: a trancada e o que é da mão não mudam sozinhos, a água vai com a forma, e desfazer tudo volta ao começo`, () => {
    let [mudaram, vez] = [0, 0]
    for (let lote = 0; lote < LOTES; lote += 1) {
      useMapStore.setState({ past: [], future: [] })
      const comeco = agora()
      for (let k = 0; k < POR_LOTE; k += 1) {
        const [antes, passos] = [agora(), useMapStore.getState().past.length]
        vez += 1
        editar(vez)
        const depois = agora()
        if (depois === antes) continue
        mudaram += 1
        expect(useMapStore.getState().past.length, `edição ${vez}: um passo por gesto`).toBe(passos + 1)
        const [era, ficou] = [antes, depois].map((m) => alturasDoAndar(m, 0))
        for (const f of era?.formas ?? []) {
          const nova = ficou?.formas.find((v) => v.id === f.id)
          // Trancar e destrancar é a única mudança que uma trancada aceita.
          if (era !== undefined && estaTrancada(era, f.id)) expect(comoFicou(nova), `edição ${vez}: a trancada`).toEqual(comoFicou(f))
        }
        const lagosERios = (ficou?.formas ?? []).flatMap((f) => (f.tipo === 'rio' || f.tipo === 'lago' ? [f.agua] : []))
        expect(new Set((depois.aguas ?? []).map((a) => a.id)), `edição ${vez}: a água de cada forma`).toEqual(new Set(lagosERios))
        for (const f of ficou?.formas ?? []) {
          if (f.tipo !== 'lago') continue
          const daAgua = Math.min(...(depois.aguas?.find((a) => a.id === f.agua)?.pontos ?? []).map((p) => p.x / 64))
          expect(Math.abs(daAgua - f.celulas.i / 2), `edição ${vez}: a água no lugar do lago`).toBeLessThan(1.5)
        }
        for (const f of ficou?.formas ?? []) if (f.tipo === 'montanha') expect(andaresDa(f).every((a, n, l) => n === 0 || a.altura > l[n - 1].altura), `edição ${vez}: andares em ordem`).toBe(true)
      }
      const fim = agora()
      expect(deserializeMap(serializeMap(fim)).alturas).toEqual(fim.alturas)
      while (useMapStore.getState().past.length > 0) useMapStore.getState().undo()
      expect(agora()).toEqual(comeco)
      while (useMapStore.getState().future.length > 0) useMapStore.getState().redo()
      expect(agora()).toEqual(fim)
    }
    // Uma parte cai em forma trancada, em rio que não tem andar ou num topo pequeno demais.
    expect(mudaram).toBeGreaterThan(80)

    // O sorteio novo troca só o andar em que ele não mexeu.
    useMapStore.setState({ map: mapaCheio(), past: [], future: [] })
    const montanha = (): MontanhaDoRelevo => {
      const [f] = formas()
      if (f.tipo !== 'montanha') throw new Error('a primeira é a montanha')
      return f
    }
    const fazer = (conta: (c: CenaDoRelevo) => FeitoNoRelevo): void => void useMapStore.getState().noRelevo((map, piso) => comOGestoNoRelevo(map, piso, conta(cenaDoRelevo(map, piso))))
    fazer((c) => somarOuTirar(c, montanha().id, 1, { tipo: 'pincel', traco: [[24, 26], [24, 12]], tamanho: 5 }, false))
    const [pe, meio] = [andaresDa(montanha())[0].voltas, daMao(montanha())]
    fazer((c) => mudarForma(c, montanha().id, { semente: 99 }))
    expect(daMao(montanha())).toEqual(meio)
    expect(andaresDa(montanha())[0].voltas).not.toEqual(pe)
  }, 240_000)

  it(`em ${SEMENTES} montanhas do sorteio, pôr um andar em cima põe: no topo estreito ele se abre ou o andar sai mais baixo, e o recado diz`, () => {
    const recados = Array.from({ length: SEMENTES }, (_, semente) => {
      const cena = cenaDoRelevo(nova(semente), 0)
      const [antes] = cena.piso.formas
      const feito = andarEmCima(cena, antes.id)
      const [depois] = feito.piso.formas
      if (antes.tipo !== 'montanha' || depois.tipo !== 'montanha') throw new Error('só há montanha')
      const [eram, sao] = [andaresDa(antes), andaresDa(depois)]
      expect(sao.length, `montanha ${semente}: ${feito.avisos.join(' ')}`).toBe(eram.length + 1)
      expect(sao.every((a, n) => n === 0 || a.altura > sao[n - 1].altura), `montanha ${semente}: andares em ordem`).toBe(true)
      return feito.avisos.join(' ')
    })
    expect(recados.some((r) => r.includes('se abriu'))).toBe(true)
    expect(recados.some((r) => r.includes('mais baixo'))).toBe(true)
  })

  it('a forma de 900 quadrados guarda o contorno ao salvar, e a que passaria do que o mapa guarda não cresce: o recado diz', () => {
    const vazio = createEmptyMap('comprido', 'Comprido', 1000, 60, 64)
    const comprida = (ate: number): FeitoNoRelevo => porPenhascoNaArea(cenaDoRelevo(vazio, 0), { tipo: 'contorno', voltas: [[[40, 20], [ate, 20], [ate, 40], [40, 40]]] }, { altura: 4 })
    const { map } = comOGestoNoRelevo(vazio, 0, comprida(940))
    expect(map.alturas?.[0].formas[0]).toHaveProperty('area')
    expect(deserializeMap(serializeMap(map)).alturas).toEqual(map.alturas)

    const cena = cenaDoRelevo(map, 0)
    const esticada = transformar(cena, '1', esticadaDe([40, 20], 5, 1))
    expect([esticada.piso === cena.piso, esticada.avisos.join(' ')]).toEqual([true, expect.stringContaining('grande demais')])
    expect([comprida(6000).id, comprida(6000).avisos.join(' ')]).toEqual([null, expect.stringContaining('grande demais')])
  })

  it('o vulcão esticado anda inteiro, e a parte trancada fica: nem o sorteio, nem mover ou apagar o vulcão, nem a ferramenta Água a tiram do lugar', () => {
    let n = 0
    const noMeio = porVulcao(createEmptyMap('v', 'V', 160, 130, 64), 0, { ...VULCAO_NOVO, raio: 15 }, { lugar: [80, 64], semente: 3, novoId: () => `lava${n++}`, novoIdDoCarimbo: () => `pedra${n++}` }).map
    useMapStore.setState({ map: noMeio, past: [], future: [] })
    const { noRelevo, mudarAgua, apagarAgua } = useMapStore.getState()
    const fazer = (conta: (c: CenaDoRelevo) => FeitoNoRelevo): string => noRelevo((map, piso) => comOGestoNoRelevo(map, piso, conta(cenaDoRelevo(map, piso))))?.avisos.join(' ') ?? 'a camada segurou'
    const vulcao = (): MontanhaDoRelevo => {
      const f = formas().find((v) => v.tipo === 'montanha')
      if (f?.tipo !== 'montanha') throw new Error('o vulcão saiu')
      return f
    }
    const partes = (): FormaDoRelevo[] => partesNoAndar({ formas: [...formas()] }, vulcao())
    const cinza = (): number[] => partes().flatMap((f) => (f.tipo === 'tinta' ? lerMancha(f.celulas) ?? [] : []))
    const rios = () => partes().flatMap((f) => (f.tipo === 'rio' ? [f] : []))

    fazer((c) => transformar(c, vulcao().id, esticadaDe(meioDaForma(vulcao()), 1.4, 1)))
    fazer((c) => transformar(c, vulcao().id, giroEmVolta(meioDaForma(vulcao()), 0.5)))
    expect(vulcao().raio).toBeCloseTo(15 * Math.sqrt(1.4), 1)
    const [eraCinza, eramRios] = [cinza(), rios().map((r) => r.linha)]
    expect([eraCinza.length > 1000, eramRios.length > 0]).toEqual([true, true])
    fazer((c) => mover(c, [vulcao().id], 1, 0))
    // Um quadrado são duas células para o lado.
    expect(cinza()).toEqual(eraCinza.map((q) => q + 2))
    expect(rios().map((r) => r.linha)).toEqual(eramRios.map((linha) => linha.map(([x, y]) => [expect.closeTo(x + 1, 3), y])))

    // O vulcão esticado que volta ao sorteio refaz a cinza redonda em volta dele: em duas réguas iguais, e não na oval que a mão deixou.
    const aoSorteio = vulcaoAoSorteio(agora(), 0, vulcao().id, () => `volta${n++}`)
    const redonda = cenaDoRelevo(aoSorteio.map, 0).piso
    const [dele, tinta] = [redonda.formas.find((f) => f.id === vulcao().id), redonda.formas.find((f) => f.tipo === 'tinta')]
    expect(dele?.tipo === 'montanha' && [dele.raio, dele.andaresDaMao, dele.vulcao?.partesDaMao]).toEqual([vulcao().raio, undefined, undefined])
    expect(tinta?.tipo === 'tinta' ? lerMancha(tinta.celulas) : null).not.toEqual(cinza())

    // A montanha comum esticada volta ao sorteio do tamanho em que está.
    const largura = (f: FormaDoRelevo): number => caixaDaForma(f)[2] - caixaDaForma(f)[0]
    const comum = cenaDoRelevo(nova(4), 0)
    const maior = transformar(comum, '1', esticadaDe(meioDaForma(comum.piso.formas[0]), 1.5, 1.5))
    const [sorteada] = voltarAoSorteio({ ...comum, piso: maior.piso }, '1').piso.formas
    expect(Math.abs(largura(sorteada) / largura(maior.piso.formas[0]) - 1)).toBeLessThan(0.1)

    // Só um rio trancado, com a água dele.
    const [rio] = rios()
    fazer((c) => trancar(c, [rio.id], true))
    const trancado = (): unknown => [formas().find((f) => f.id === rio.id), agora().aguas?.find((a) => a.id === rio.agua)?.pontos]
    const era = trancado()
    useMapStore.getState().noRelevo((map, piso) => mudarVulcao(map, piso, vulcao().id, { semente: 77, vulcao: { rios: 1, larguraDoRio: 3 } }, () => `outra${n++}`))
    expect([trancado(), rios().length]).toEqual([era, 1])
    const passos = useMapStore.getState().past.length
    expect(fazer((c) => mover(c, [vulcao().id], 4, 0))).toContain('trancada')
    expect(fazer((c) => apagar(c, [vulcao().id]))).toContain('trancada')
    expect(fazer((c) => soltarForma(c, rio.id))).toContain('trancada')
    mudarAgua(rio.agua, { largura: 4 })
    mudarAgua(rio.agua, { pontos: [...(agora().aguas?.find((a) => a.id === rio.agua)?.pontos ?? [])] }, 'mao')
    apagarAgua(rio.agua)
    expect([trancado(), useMapStore.getState().past.length]).toEqual([era, passos])
    // O arrasto do conjunto e o que mais mexer na água por fora: ela volta ao lugar, com a cor nova.
    const arrastada = { ...agora(), aguas: agora().aguas?.map((a) => (a.id === rio.agua ? { ...a, cor: '#123456', pontos: a.pontos.map((p) => ({ x: p.x + 640, y: p.y })) } : a)) }
    const seguida = comORelevoSeguido(agora(), arrastada)
    expect([seguida.alturas, seguida.aguas?.find((a) => a.id === rio.agua)]).toEqual([agora().alturas, { ...agora().aguas?.find((a) => a.id === rio.agua), cor: '#123456' }])
    mudarAgua(rio.agua, { cor: '#123456' })
    expect(agora().aguas?.find((a) => a.id === rio.agua)?.cor).toBe('#123456')

    // Com o vulcão trancado, destrancar a parte que está na mão solta o vulcão.
    fazer((c) => trancar(c, [vulcao().id], true))
    fazer((c) => trancar(c, [rio.id], false))
    expect(formas().some((f) => f.trancada === true)).toBe(false)
  })
})
