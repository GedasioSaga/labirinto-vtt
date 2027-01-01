/** AS PLANTAS E AS PEDRAS POR FORMA E POR LUGAR: o que o mestre tira ou põe é só aquilo, fica quando a montanha é refeita, vai com ela, e chega inteiro a quem pinta. */
import { expect, it } from 'vitest'
import { createEmptyMap } from '../../../lib/mapFactory'
import { relevoDoMapa } from '../../../pixi/relevo/relevoDoMapa'
import { comOsPedacos, empacotar } from '../../../texturas/relevo/cenaAoFio'
import { caixaDoRelevo, oQueMudou, type RelevoParaPintar } from '../../../texturas/relevo/cenaDaPintura'
import { BLOCO_DE_ENFEITES, enfeitesDoBloco, plantaDaPeca, type Enfeite } from '../../../texturas/relevo/enfeites'
import type { MapData } from '../../../types/map'
import { comprimento, type Ponto } from '../../cidade/contas'
import { celula } from '../celulas'
import { mudarForma, porMontanha, type CenaDoRelevo, type FeitoNoRelevo } from '../gestos'
import { cenaDoRelevo, comOGestoNoRelevo } from '../noMapa'
import { PLANTAS } from '../plantasNaMalha'
import { porVulcao, VULCAO_NOVO } from '../vulcao'
import { mover } from './editar'
import { quadradosDoPincel } from './plantas'
import { carimbosNoPincel, limparEmVolta, ondeCabePlanta, passarPlantas, temOQueTirar } from './plantasNoMapa'

const G = 64
const [MONTANHA, VIZINHA]: readonly [Ponto, Ponto] = [[26, 30], [80, 30]]
const faz = (map: MapData, conta: (c: CenaDoRelevo) => FeitoNoRelevo): MapData => comOGestoNoRelevo(map, 0, conta(cenaDoRelevo(map, 0))).map
const comDuas = [MONTANHA, VIZINHA].reduce((m, [x, y]) => faz(m, (c) => porMontanha(c, { x, y, raio: 14, altura: 6, andares: 2, irregular: 0.3, escadas: false, semente: 5 })), createEmptyMap('m', 'M', 112, 64, G))

const cenaDe = (map: MapData): RelevoParaPintar => {
  const cena = relevoDoMapa(map, 0)
  if (cena === null) throw new Error('mapa sem relevo')
  return cena
}
const plantasDe = (cena: RelevoParaPintar): Enfeite[] => {
  const o: Enfeite[] = []
  for (let j = 0; j * BLOCO_DE_ENFEITES < cena.A / 2; j += 1) for (let i = 0; i * BLOCO_DE_ENFEITES < cena.L / 2; i += 1) o.push(...enfeitesDoBloco(cena, i, j))
  return o
}
const perto = ([x, y]: Ponto, raio: number) => (e: Enfeite): boolean => comprimento(e.x - x, e.y - y) < raio
const quadrado = ({ x, y }: Enfeite): number => celula(Math.floor(x), Math.floor(y))
const semNada = () => false

it('a forma sem plantas limpa só o que é dela; a árvore tirada não volta no sorteio e vai com a montanha; a posta nasce em chão plano; e o pintor recebe tudo', () => {
  const antes = cenaDe(comDuas)
  expect(antes.plantas).toBeUndefined()
  const [daqui, daVizinha] = [plantasDe(antes).filter(perto(MONTANHA, 26)), plantasDe(antes).filter(perto(VIZINHA, 26))]
  expect([daqui.length > 60, daVizinha.length > 60]).toEqual([true, true])

  // Nem no alto dela, nem no pé da pedra; e a vizinha fica igual.
  const limpa = limparEmVolta(comDuas, 0, '1').map
  const semPlantas = cenaDe(limpa)
  expect(plantasDe(semPlantas).filter(perto(MONTANHA, 26))).toEqual([])
  expect(plantasDe(semPlantas).filter(perto(VIZINHA, 26))).toEqual(daVizinha)
  const soArvores = cenaDe(faz(comDuas, (c) => mudarForma(c, '1', { plantas: { arvores: 0 } })))
  // No lugar da copa que saiu pode aparecer um tufo; o mato e as pedras de antes estão todos lá.
  expect(plantasDe(soArvores)).toEqual(expect.arrayContaining(plantasDe(antes).filter((e) => plantaDaPeca(e.nome) !== 'arvores')))
  expect(plantasDe(soArvores).filter(perto(MONTANHA, 26)).some((e) => plantaDaPeca(e.nome) === 'arvores')).toBe(false)

  // Uma árvore só, e as outras ficam onde estavam.
  const alvo = daqui.find((e) => plantaDaPeca(e.nome) === 'arvores')
  if (alvo === undefined) throw new Error('a montanha nasceu sem árvore')
  const tirar = (map: MapData, quadrados: ReadonlySet<number>, tamanho = 1): MapData => passarPlantas(map, 0, { quadrados, quais: PLANTAS, tira: true, tamanho, carimbos: new Set() }, semNada).map
  const semUma = tirar(comDuas, new Set([quadrado(alvo)]))
  expect(plantasDe(cenaDe(semUma))).toEqual(plantasDe(antes).filter((e) => quadrado(e) !== quadrado(alvo)))
  // Uma clareira em cima dela: outro sorteio não a enche, e a montanha que anda a leva.
  const clareira = tirar(comDuas, quadradosDoPincel([[24, 30], [28, 30]], 8), 8)
  const naClareira = perto([26, 30], 3.5)
  expect(plantasDe(antes).some(naClareira)).toBe(true)
  expect(plantasDe(cenaDe(faz(clareira, (c) => mudarForma(c, '1', { semente: 77 })))).filter(naClareira)).toEqual([])
  const levada = faz(clareira, (c) => mover(c, ['1'], 6, 12))
  expect(plantasDe(cenaDe(levada)).filter(perto([32, 42], 3.5))).toEqual([])
  expect(levada.alturas?.[0].plantasDaMao?.tira?.arvores?.i).toBe((clareira.alturas?.[0].plantasDaMao?.tira?.arvores?.i ?? 0) + 6)

  // Longe de toda pedra: uma por clique, no meio do nada.
  const longe = { quadrados: new Set([celula(54, 60)]), quais: ['arvores'], tira: false, tamanho: 1, carimbos: new Set<string>() } as const // `as const`: 'arvores' é uma das três
  const plantada = passarPlantas(comDuas, 0, longe, ondeCabePlanta(comDuas, 0, new Uint8Array(112 * 64 * 4))).map
  const nova = plantasDe(cenaDe(plantada)).filter(perto([54.5, 60.5], 1))
  expect(nova.map((e) => plantaDaPeca(e.nome))).toEqual(['arvores'])
  expect(caixaDoRelevo(cenaDe(plantada))?.[3]).toBeGreaterThan(caixaDoRelevo(antes)?.[3] ?? 0)

  // O que o pincel pôs nela e no chão em volta também sai com "Tirar tudo em volta"; a da vizinha e a de longe ficam.
  const plantar = (map: MapData, onde: readonly Ponto[]): MapData => passarPlantas(map, 0, { quadrados: new Set(onde.map(([x, y]) => celula(x, y))), quais: ['mato'], tira: false, tamanho: 1, carimbos: new Set() }, () => true).map
  const postas: readonly Ponto[] = [[26, 30], [26, 48], [80, 30], [54, 60]]
  const comPostas = plantar(limpa, postas)
  expect([temOQueTirar(limpa, 0, '1'), temOQueTirar(comPostas, 0, '1')]).toEqual([false, true])
  const limpaDeNovo = limparEmVolta(comPostas, 0, '1').map
  expect(limpaDeNovo.alturas?.[0].plantasDaMao).toEqual(plantar(comDuas, postas.slice(2)).alturas?.[0].plantasDaMao)
  expect(temOQueTirar(limpaDeNovo, 0, '1')).toBe(false)

  // Do jeito que vai ao pintor: só os blocos que mudaram, também quando a lista de plantas aparece e some.
  let naMao = comOsPedacos(null, empacotar(antes, oQueMudou({ ...antes, H: new Int8Array(antes.H.length) }, antes)?.blocos ?? []))
  let ultima = antes
  for (const proxima of [semPlantas, cenaDe(plantada), cenaDe(clareira), antes]) {
    const mudou = oQueMudou(ultima, proxima)
    expect(mudou?.blocos.length).toBeGreaterThan(0)
    naMao = comOsPedacos(naMao, empacotar(proxima, mudou?.blocos ?? []))
    expect(naMao.plantas ?? new Uint16Array(antes.H.length)).toEqual(proxima.plantas ?? new Uint16Array(antes.H.length))
    ultima = proxima
  }

  // As queimadas do vulcão são carimbos: o mesmo pincel as tira, e a trancada fica.
  let n = 0
  const comVulcao = porVulcao(createEmptyMap('v', 'V', 80, 80, G), 0, { ...VULCAO_NOVO, raio: 16, arvores: 1, pedras: 1 }, { lugar: [40, 40], semente: 3, novoId: () => `lava${n++}`, novoIdDoCarimbo: () => `c${n++}` }).map
  const [primeiro, ...outros] = comVulcao.carimbos ?? []
  expect(outros.length).toBeGreaterThan(3)
  const comTranca: MapData = { ...comVulcao, carimbos: [{ ...primeiro, locked: true }, ...outros] }
  expect(carimbosNoPincel(comTranca, 0, [primeiro.x / G, primeiro.y / G], 0.5, PLANTAS)).toEqual([])
  expect(carimbosNoPincel(comTranca, 0, [outros[0].x / G, outros[0].y / G], 0.5, PLANTAS).map((c) => c.id)).toContain(outros[0].id)
  expect(limparEmVolta(comTranca, 0, comTranca.alturas?.[0].formas.find((f) => f.tipo === 'montanha')?.id ?? '').map.carimbos).toEqual([{ ...primeiro, locked: true }])
})
