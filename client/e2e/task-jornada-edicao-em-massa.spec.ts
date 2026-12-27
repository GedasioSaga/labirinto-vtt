// MUDAR VÁRIOS DE UMA VEZ (22/12/2026, item 26), só por gesto: o mestre laça seis cadeiras, troca a madeira, aumenta e trava
// todas, e a jogadora recebe a mesma mudança pelo fio (a LAN de mentira, helpers/lanDeMentira.ts).
//
// O QUE PROVA:
//   1. O laço abre "Mudar vários"; a madeira e o tamanho pegam nas seis e no baú de fora não.
//   2. O cadeado desliga a cor e o tamanho na tela e NÃO chega à jogadora: é trava de edição do mestre.
//   3. Três mudanças, três Ctrl+Z: as seis voltam ao que eram, na tela dos dois. Depois do Enter no tamanho o Ctrl+Z já é do mapa.
//   4. A luz, a parede e a escada travadas em lote têm volta: com a seleção largada e o laço passando por cima delas, o
//      "Destravar tudo neste piso" solta as três. Uma a uma, o clique também as alcança, e o interruptor da ficha solta.
//
// COMO RODAR: npx playwright test e2e/task-jornada-edicao-em-massa.spec.ts --workers=1 --trace=off --reporter=line
// Fotos (só layout, dados inventados): MASSA_PROVAS=<pasta fora do repositório>
import { expect, test, type Page } from '@playwright/test'
import { ficha, torre } from '../src/lib/__fixtures__/hazardTower'
import { serializeMap } from '../src/lib/mapFile'
import type { Light, Prop, Stair, Wall } from '../src/types/map'
import { esconderColunaDireita } from './helpers/colunaDireita'
import { fotoEm, naTela } from './helpers/corNaTela'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const LARA = 'Lara'
const AVENTURA = 'TESTE-CLAUDE Mudar varios'
const PASTA = 'C:/appdata/maps/map_mudar_varios'
const TELA = { width: 1366, height: 768 }
const ESPERA = 10_000
const PROVAS = process.env.MASSA_PROVAS ?? ''
const LADO = 40
/** A cor que o móvel de nogueira grava: o tom oficial do material (`texturas/meioTermo/materiais.ts`). */
const NOGUEIRA = '#5f4532'

const movel = (id: string, mobilia: Prop['mobilia'], x: number, y: number): Prop => ({ id, src: '', x, y, width: LADO, height: LADO, linkedMapPath: null, mobilia })
const CADEIRAS = [620, 700, 780].flatMap((x, coluna) => [130, 210].map((y, linha) => movel(`cadeira-${coluna}-${linha}`, 'cadeira', x, y)))
const BAU = movel('bau-de-fora', 'bau', 920, 330)
// Os três que, travados, o laço pula: a volta é o clique em cada um ou o "Destravar tudo".
const LUZ: Light = { id: 'luz', x: 110, y: 130, radius: 60, color: '#ffcc88', intensity: 0.8 }
const PAREDE: Wall = { id: 'parede-solta', x1: 220, y1: 80, x2: 220, y2: 200, blocksLight: true, blocksMove: true, door: null }
const ESCADA: Stair = { id: 'escada', shape: 'straight', direction: 'up', segments: [{ x1: 340, y1: 90, x2: 340, y2: 190 }], stepWidth: 40 }

function disco(): Record<string, string> {
  const sala = torre({ tokens: [ficha('lara', 700, 320, { name: LARA })] }, 'map_mudar_varios')
  const mapa = { ...sala, name: AVENTURA, props: [...CADEIRAS, BAU], lights: [LUZ], walls: [...sala.walls, PAREDE], stairs: [ESCADA] }
  const aventura = { version: 1, id: 'adv_mudar_varios', name: AVENTURA, startSceneId: 'cena', scenes: [{ id: 'cena', name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens: [] }
  return {
    [`${PASTA}/map.json`]: serializeMap(mapa),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/itens/itens.json': JSON.stringify({ version: 1, categorias: [], itens: [] }),
  }
}

/** O objeto de id `id` dentro de uma mensagem do fio, onde quer que ele venha (vista inteira ou só o que mudou). */
function acharNoFio(valor: unknown, id: string): object | null {
  if (typeof valor !== 'object' || valor === null) return null
  if (Reflect.get(valor, 'id') === id && Reflect.get(valor, 'width') !== undefined) return valor
  for (const filho of Object.values(valor)) {
    const achado = acharNoFio(filho, id)
    if (achado !== null) return achado
  }
  return null
}

/** Ctrl+arrastar: o laço abre em cima da sala, e da esquerda para a direita só leva o que cabe inteiro nele. */
async function lacar(page: Page, de: { x: number; y: number }, para: { x: number; y: number }): Promise<void> {
  const a = await naTela(page, de.x, de.y)
  const b = await naTela(page, para.x, para.y)
  await page.mouse.move(a.x, a.y)
  await page.keyboard.down('Control')
  await page.mouse.down()
  for (let i = 1; i <= 8; i += 1) await page.mouse.move(a.x + ((b.x - a.x) * i) / 8, a.y + ((b.y - a.y) * i) / 8)
  await page.mouse.up()
  await page.keyboard.up('Control')
}

const lacarOsTres = (page: Page): Promise<void> => lacar(page, { x: 30, y: 40 }, { x: 420, y: 240 })

test.afterEach(async () => {
  await fecharAsJogadoras()
})

test('o mestre muda a madeira, o tamanho e o cadeado de seis cadeiras, e três Ctrl+Z devolvem tudo', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(240_000)
  mestre.setDefaultTimeout(15_000)
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  await mestre.setViewportSize(TELA)
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(), aventura: AVENTURA, codigo: 'MASSA1', guardaAsGravacoes: false })
  const lara = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-lara', nome: LARA, viewport: TELA, espera: ESPERA })

  // O que chega à jogadora: a última forma de cada móvel, e se algum cadeado passou.
  const fio = rede.sockets.get('c-lara')
  if (fio === undefined) throw new Error('a jogadora entrou sem fio')
  const noFio = new Map<string, object>()
  let cadeadoNoFio = false
  const mandar = fio.send.bind(fio)
  fio.send = (texto) => {
    const mensagem: unknown = JSON.parse(String(texto))
    for (const { id } of [...CADEIRAS, BAU]) {
      const achado = acharNoFio(mensagem, id)
      if (achado !== null) noFio.set(id, achado)
      if (achado !== null && Reflect.has(achado, 'locked')) cadeadoNoFio = true
    }
    mandar(texto)
  }
  const larguras = (): unknown[] => CADEIRAS.map(({ id }) => Reflect.get(noFio.get(id) ?? {}, 'width'))
  const madeiras = (): unknown[] => CADEIRAS.map(({ id }) => Reflect.get(noFio.get(id) ?? {}, 'mobiliaCor'))
  const comoEstao = (): string => JSON.stringify(CADEIRAS.map(({ id }) => noFio.get(id) ?? null))

  await mestreAtribui(mestre, LARA, LARA)
  await esconderColunaDireita(mestre)
  await expect.poll(larguras, { timeout: ESPERA, message: 'a jogadora deveria ver as seis cadeiras' }).toEqual(CADEIRAS.map(() => LADO))
  const deFabrica = comoEstao()

  await mestre.getByRole('button', { name: 'Selecionar', exact: true }).click()
  await lacar(mestre, { x: 580, y: 90 }, { x: 820, y: 250 })
  await expect(mestre.getByText('6 itens selecionados: 6 objetos.'), 'o laço deveria levar só as seis cadeiras').toBeVisible()
  const painel = mestre.getByRole('region', { name: 'Mudar vários' })
  await expect(painel).toBeVisible()
  await fotoEm(PROVAS, mestre, '1-mestre-antes')
  await fotoEm(PROVAS, lara, '1-jogadora-antes')

  // 1. A madeira e o tamanho, nas seis.
  await painel.getByRole('radio', { name: 'Nogueira' }).click()
  await expect(painel.getByRole('radio', { name: 'Nogueira' })).toHaveAttribute('aria-checked', 'true')
  await expect.poll(madeiras, { timeout: ESPERA, message: 'a madeira nova deveria chegar nas seis' }).toEqual(CADEIRAS.map(() => NOGUEIRA))
  const tamanho = painel.getByRole('textbox', { name: 'Tamanho' })
  await tamanho.fill('150')
  await tamanho.press('Enter')
  await expect(tamanho).toHaveValue('100')
  await expect.poll(larguras, { timeout: ESPERA, message: 'o tamanho novo deveria chegar nas seis' }).toEqual(CADEIRAS.map(() => LADO * 1.5))
  expect(Reflect.get(noFio.get(BAU.id) ?? {}, 'width'), 'o baú de fora do laço fica como estava').toBe(LADO)
  // O Enter solta o campo: o Ctrl+Z seguinte é do mapa, sem clicar fora antes.
  await mestre.keyboard.press('Control+z')
  await expect.poll(larguras, { timeout: ESPERA, message: 'o Ctrl+Z logo depois do Enter deveria desfazer o tamanho' }).toEqual(CADEIRAS.map(() => LADO))
  await mestre.keyboard.press('Control+y')
  await expect.poll(larguras, { timeout: ESPERA, message: 'o Ctrl+Y deveria refazer o tamanho' }).toEqual(CADEIRAS.map(() => LADO * 1.5))

  // 2. O cadeado: trava as seis, desliga a cor e o tamanho, e não vai para a jogadora.
  const travados = painel.getByText(/^Travados/)
  await expect(travados).toHaveText('Travados 0 de 6')
  await travados.click()
  await expect(travados).toHaveText('Travados 6 de 6')
  await expect(painel.getByRole('checkbox', { name: /^Travados/ })).toBeChecked()
  await expect(painel.getByRole('button', { name: '+10%' })).toBeDisabled()
  await expect(painel.getByRole('radio', { name: 'Nogueira' })).toBeDisabled()
  await mestre.waitForTimeout(1500)
  await fotoEm(PROVAS, mestre, '2-mestre-depois')
  await fotoEm(PROVAS, lara, '2-jogadora-depois')
  expect(cadeadoNoFio, 'o cadeado do mestre não vai para a jogadora').toBe(false)

  // 3. Três mudanças, três Ctrl+Z.
  for (let passo = 0; passo < 3; passo += 1) await mestre.keyboard.press('Control+z')
  await expect.poll(comoEstao, { timeout: ESPERA, message: 'as seis deveriam voltar ao que eram' }).toBe(deFabrica)

  // 4. A luz, a parede e a escada: trava as três, larga a seleção, e o caminho de volta por gesto.
  await lacarOsTres(mestre)
  await expect(mestre.getByText('3 itens selecionados: 1 parede, 1 luz, 1 escada.')).toBeVisible()
  await painel.getByText(/^Travados/).click()
  await expect(painel.getByRole('checkbox', { name: /^Travados/ })).toBeChecked()
  await mestre.keyboard.press('Escape')
  await expect(painel).toBeHidden()
  await lacarOsTres(mestre)
  await expect(painel, 'o laço pula o que está travado').toBeHidden()
  await lacar(mestre, { x: 580, y: 90 }, { x: 820, y: 250 })
  await painel.getByRole('button', { name: /^Destravar tudo .*\(3\)$/ }).click()
  await expect(mestre.getByText('3 itens destravados — Ctrl+Z desfaz')).toBeVisible()
  await fotoEm(PROVAS, mestre, '4-mestre-destravou')
  await lacarOsTres(mestre)
  await expect(painel.getByText(/^Travados/)).toHaveText('Travados 0 de 3')

  // 5. Uma a uma, com um clique: a travada é escolhida, e o "Travar no lugar" da ficha a solta.
  await painel.getByText(/^Travados/).click()
  const cadeado = mestre.getByRole('region', { name: 'Cadeado' })
  for (const [nome, x, y] of [['luz', LUZ.x, LUZ.y], ['parede', PAREDE.x1, 110], ['escada', 340, 110]] as const) {
    await mestre.keyboard.press('Escape')
    const ponto = await naTela(mestre, x, y)
    await mestre.mouse.click(ponto.x, ponto.y)
    const interruptor = cadeado.getByRole('checkbox')
    await expect(interruptor, `a ${nome} travada deveria ser escolhida pelo clique`).toBeChecked()
    await cadeado.getByText('Travar no lugar').click()
    await expect(interruptor).not.toBeChecked()
  }
})
