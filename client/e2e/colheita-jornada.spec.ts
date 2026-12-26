// O QUE SE COLHE AQUI (ideia 5 do dono, 25/12/2026), do começo ao fim, só por cliques, com o mestre e duas jogadoras pela
// LAN de mentira (helpers/lanDeMentira.ts).
//
// O QUE PROVA:
//   1. Sem lista, a horta é enfeite: nenhum "Colher" para ninguém. O mestre põe três flores e uma liana desconhecida do Acervo.
//   2. A Bia, encostada, lê "Colher"; o Caio abre o mesmo objeto pelo toque nele. Ela pega a flor, e a lista dele muda na hora.
//   3. As duas clicam no mesmo instante no que resta: uma leva, a outra lê que acabou e quando volta. Nada dobra nem some.
//   4. O Ctrl+Z do mestre não repõe nem duplica o que saiu. No dia seguinte a horta dá de novo.
//   5. O nome da liana não passa no socket de nenhuma das duas até o mestre clicar em Revelar.
//   6. A mesa de alquimia prepara um frasco com a flor colhida.
// COMO RODAR: npx playwright test e2e/colheita-jornada.spec.ts --workers=1 --trace=off
// Fotos (só layout, dados inventados): COLHEITA_FOTOS=<pasta fora do repositório>
import { expect, test, type Locator, type Page } from '@playwright/test'
import { itemParaDar } from '../src/lib/itemParaDar'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import { MINIGAME_ALQUIMIA_NOVO } from '../src/minigames/alquimia/tipos'
import { GESTOS } from '../src/minigames/alquimia/textos'
import { novoDesafio } from '../src/lib/desafios'
import { ITENS_DE_FABRICA } from '../src/regras/alquimia/itens'
import type { MapData, Prop, Token } from '../src/types/map'
import { fotoEm, naTela } from './helpers/corNaTela'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'
import { abrirPaginaDoLivro } from './helpers/livroDoMestre'
import { pickTool } from './helpers/tools'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })
test.afterEach(async () => { await fecharAsJogadoras() })

const AVENTURA = 'TESTE Colheita'
const FOTOS = process.env.COLHEITA_FOTOS ?? ''
const G = 64
const ESPERA = 30_000
const HORTA = { x: 7.5 * G, y: 3 * G }
const MESA = { x: 5.4 * G, y: 3 * G }
const doAcervo = (id: string) => {
  const item = ITENS_DE_FABRICA.find((um) => um.id === id)
  if (item === undefined) throw new Error(`sem ${id} no Acervo de fábrica`)
  return item
}
const FLOR = doAcervo('alq_flor_vitalis')
const LIANA = doAcervo('alq_liana_da_neblina')

const atributos = { forca: 30, agilidade: 30, percepcao: 20, resistencia: 30, intuicao: 10, espirito: 10, carisma: 10, determinacao: 20 }
const pessoa = (id: string, nome: string) => ({ id, tipo: 'jogador', nome, atributos, recursos: { hp: 80, sp: 50 }, maximos: { hp: 400, sp: 50 }, mochila: [{ ...itemParaDar(doAcervo('alq_agua'), []), id: `${id}-agua`, quantidade: 3 }] })

function disco(): Record<string, string> {
  const ficha = (id: string, characterId: string, name: string, x: number, color: string): Token => ({ id, characterId, name, x: x * G, y: 4.2 * G, size: 1, image: null, color })
  const movel = (id: string, mobilia: Prop['mobilia'], onde: { x: number; y: number }): Prop => ({ id, src: '', ...onde, width: 2 * G, height: G, rotation: 0, linkedMapPath: null, mobilia })
  const mapa: MapData = {
    ...createEmptyMap('map_colhe', AVENTURA, 14, 8, G),
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: 7 * G, cy: 4 * G, w: 14 * G, h: 8 * G }, op: 'add', modifiers: {} }],
    tokens: [ficha('tok-lara', 'p-lara', 'Lara', 6.2, '#3c8cff'), ficha('tok-teo', 'p-teo', 'Teo', 8, '#e0a030')],
    props: [movel('horta', 'horta', HORTA), movel('mesa', 'mesaDeAlquimia', MESA)],
    // O mestre já deixou a mesa ligada, com o frasco pronto sem jogar o preparo: aqui a prova é o que se colheu.
    desafios: [{ ...novoDesafio('d-mesa', 'alquimia', { tipo: 'objeto', propId: 'mesa' }), minigame: { ...MINIGAME_ALQUIMIA_NOVO, jogarOPreparo: false } }],
  }
  const aventura = {
    version: 1, id: 'adv_colhe', name: AVENTURA, startSceneId: 's1', scenes: [{ id: 's1', name: 'Quintal', file: 'map.json' }], sistemaDeRpg: 'one-piece',
    agenda: { agora: { dia: 3, apito: 'aurora' }, eventos: [] }, personagens: [pessoa('p-lara', 'Lara'), pessoa('p-teo', 'Teo')],
  }
  return {
    'C:/appdata/maps/map_colhe/map.json': serializeMap(mapa),
    'C:/appdata/maps/map_colhe/adventure.json': JSON.stringify(aventura),
    'C:/appdata/itens/itens.json': JSON.stringify({ version: 1, categorias: [], itens: [] }),
  }
}

/** Só lê, na máquina do mestre: o que cada mochila tem, pelo nome. */
const mochilas = (mestre: Page): Promise<Record<string, Record<string, number>>> => mestre.evaluate(async () => {
  const achar = (caminho: string) => performance.getEntriesByType('resource').map((r) => r.name).find((n) => new URL(n).pathname === caminho) ?? caminho
  const { useAdventureStore } = await import(/* @vite-ignore */ achar('/src/stores/adventureStore.ts'))
  const pessoas: { nome: string; mochila?: { nome: string; quantidade?: number }[] }[] = useAdventureStore.getState().adventure?.personagens ?? []
  return Object.fromEntries(pessoas.map(({ nome, mochila }) => [nome, Object.fromEntries((mochila ?? []).map((vaga) => [vaga.nome, vaga.quantidade ?? 1]))]))
})

async function tocaNaHorta(pagina: Page): Promise<void> {
  const p = await naTela(pagina, HORTA.x, HORTA.y)
  await pagina.mouse.click(p.x, p.y)
}

async function nasDuasTelas(pagina: Page, nome: string): Promise<void> {
  const antes = pagina.viewportSize()
  if (FOTOS === '' || antes === null) return
  for (const [largura, altura] of [[1280, 800], [1920, 1080]] as const) {
    await pagina.setViewportSize({ width: largura, height: altura })
    await pagina.waitForTimeout(700)
    await fotoEm(FOTOS, pagina, `${nome}-${largura}`)
  }
  await pagina.setViewportSize(antes)
  await pagina.waitForTimeout(400)
}

test('o mestre monta a lista, as duas colhem, acaba, volta no dia seguinte, e a flor vira frasco na mesa', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(420_000)
  if (baseURL === undefined) throw new Error('sem baseURL')
  mestre.setDefaultTimeout(20_000)
  mestre.setDefaultNavigationTimeout(90_000)
  const erros: string[] = []
  mestre.on('pageerror', (e) => erros.push(`mestre ${e.message.slice(0, 300)}`))
  await mestre.setViewportSize({ width: 1500, height: 900 })
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(), aventura: AVENTURA, codigo: 'COLHE1', guardaAsGravacoes: true })

  const recebido: Record<'bia' | 'caio', string[]> = { bia: [], caio: [] }
  const entra = async (quem: 'bia' | 'caio', nome: string, ficha: string): Promise<Page> => {
    const pagina = await jogadoraEntra(browser, baseURL, rede, { clientId: `c-${quem}`, nome, viewport: { width: 1280, height: 800 }, espera: ESPERA })
    pagina.setDefaultTimeout(20_000)
    pagina.on('pageerror', (e) => erros.push(`${quem} ${e.message.slice(0, 300)}`))
    const ws = rede.sockets.get(`c-${quem}`)
    if (ws === undefined) throw new Error('sem socket')
    const manda = ws.send.bind(ws)
    ws.send = (texto) => { recebido[quem].push(typeof texto === 'string' ? texto : texto.toString('utf8')); manda(texto) }
    await mestreAtribui(mestre, nome, ficha)
    await expect(pagina.locator('canvas[data-camera]').first()).toBeVisible({ timeout: ESPERA })
    return pagina
  }
  const bia = await entra('bia', 'Bia', 'Lara')
  const caio = await entra('caio', 'Caio', 'Teo')
  await bia.waitForTimeout(2500)
  const colherDa = (pagina: Page): Locator => pagina.getByRole('button', { name: 'Colher', exact: true })
  const cartaoDa = (pagina: Page): Locator => pagina.getByRole('region', { name: /^O que se colhe/ })

  // 1. Sem lista: enfeite. O mestre monta a lista pela ficha do objeto.
  await expect(colherDa(bia), 'sem lista, nada a colher').toHaveCount(0)
  await pickTool(mestre, 'Selecionar')
  await tocaNaHorta(mestre)
  const cabeca = mestre.getByRole('button', { name: /^O que se colhe aqui/ })
  await expect(cabeca).toBeVisible()
  await expect(cabeca).toContainText('Só enfeite')
  const porItem = mestre.getByRole('button', { name: 'Item do acervo' })
  if (!(await porItem.isVisible())) await cabeca.click()
  await porItem.scrollIntoViewIfNeeded()
  await nasDuasTelas(mestre, 'mestre-1-vazio')
  await porItem.click()
  const busca = mestre.getByRole('searchbox', { name: 'Procurar no acervo' })
  await busca.fill(FLOR.nome)
  for (let i = 0; i < 3; i += 1) await busca.press('Enter')
  await busca.fill(LIANA.nome)
  await busca.press('Enter')
  await busca.press('Escape')
  await expect(mestre.getByRole('textbox', { name: `Quantidade de ${FLOR.nome}` })).toHaveValue('3')
  await mestre.getByRole('button', { name: `Esconder dos jogadores o nome de ${LIANA.nome}` }).click()
  await expect(mestre.getByText('de novo a cada dia do mapa')).toBeVisible()
  await expect(mestre.getByText('Hoje é o dia 3')).toBeVisible()
  await nasDuasTelas(mestre, 'mestre-2-lista')

  // 2. A Bia abre pelo botão, o Caio pelo toque no objeto. O que ela pega some da lista dele.
  await bia.bringToFront()
  await expect(colherDa(bia)).toBeVisible({ timeout: ESPERA })
  await nasDuasTelas(bia, 'bia-1-encostada')
  await colherDa(bia).click()
  await expect(cartaoDa(bia)).toContainText(FLOR.nome)
  await expect(cartaoDa(bia)).toContainText('Item desconhecido')
  await nasDuasTelas(bia, 'bia-2-cartao')
  await caio.bringToFront()
  await tocaNaHorta(caio)
  await expect(cartaoDa(caio)).toContainText(FLOR.nome)
  await bia.bringToFront()
  await cartaoDa(bia).getByRole('button', { name: `Pegar ${FLOR.nome}` }).click()
  await expect(bia.getByText(`Foi para a mochila: 3 ${FLOR.nome}.`)).toBeVisible()
  await expect(cartaoDa(caio)).not.toContainText(FLOR.nome)
  await expect(cartaoDa(caio)).toContainText('Item desconhecido')

  // 3. As duas no mesmo instante no que resta: uma leva, e as duas leem que acabou.
  // O mouse das duas já está apertado no botão: soltar é o mesmo instante, e o `click()` esperaria um botão que a outra fez sumir.
  const aperta = async (pagina: Page): Promise<void> => {
    await cartaoDa(pagina).getByRole('button', { name: 'Colher', exact: true }).hover()
    await pagina.mouse.down()
  }
  await aperta(bia)
  await aperta(caio)
  await Promise.all([bia.mouse.up(), caio.mouse.up()])
  for (const pagina of [bia, caio]) await expect(cartaoDa(pagina)).toContainText('Volta a dar amanhã.')
  const escondidos = async (): Promise<number> => Object.values(await mochilas(mestre)).reduce((soma, vagas) => soma + (vagas['Item desconhecido'] ?? 0), 0)
  await expect.poll(escondidos, { message: 'o desconhecido foi para uma só' }).toBe(1)
  expect((await mochilas(mestre)).Lara).toMatchObject({ [FLOR.nome]: 3 })
  await nasDuasTelas(bia, 'bia-3-acabou')
  await mestre.bringToFront()
  await expect(mestre.getByText(/O grupo já levou/)).toBeVisible()
  await nasDuasTelas(mestre, 'mestre-3-ja-levaram')

  // 4. O Ctrl+Z do mestre desfaz a edição dele, e não o que elas levaram.
  const antes = await mochilas(mestre)
  await mestre.locator('.lb-editor__canvas canvas').first().hover()
  await mestre.keyboard.press('Control+z')
  await mestre.waitForTimeout(600)
  expect(await mochilas(mestre), 'nenhum item dobrou nem voltou').toEqual(antes)
  await expect(mestre.getByText(/O grupo já levou/), 'e a horta segue colhida').toBeVisible()
  await mestre.keyboard.press('Control+y')
  await expect(mestre.getByRole('button', { name: `Esconder dos jogadores o nome de ${LIANA.nome}` })).toHaveAttribute('aria-pressed', 'true')

  // 5. O dia vira na Agenda, e a horta dá de novo.
  await abrirPaginaDoLivro(mestre, 'Aventura')
  const amanha = mestre.getByRole('button', { name: 'Próximo dia' })
  if (!(await amanha.isVisible())) await mestre.getByRole('button', { name: /^Agenda/ }).first().click()
  await amanha.click()
  await caio.bringToFront()
  await cartaoDa(caio).getByRole('button', { name: 'Fechar' }).click()
  await colherDa(caio).click()
  await cartaoDa(caio).getByRole('button', { name: 'Colher tudo' }).click()
  await expect(cartaoDa(caio)).toContainText('Volta a dar amanhã.')
  await expect.poll(async () => (await mochilas(mestre)).Teo?.[FLOR.nome] ?? 0).toBe(3)
  expect(await escondidos()).toBe(2)

  // O segredo: até aqui o nome da liana não passou no fio de nenhuma das duas.
  for (const quem of ['bia', 'caio'] as const) {
    expect(recebido[quem].length).toBeGreaterThan(3)
    expect(recebido[quem].filter((texto) => texto.includes(LIANA.nome) || texto.includes(LIANA.id)), `nada da liana para ${quem}`).toEqual([])
  }

  // 6. O mestre revela na mochila do Teo, e o nome chega.
  await mestre.bringToFront()
  await pickTool(mestre, 'Selecionar')
  const teo = await naTela(mestre, 8 * G, 4.2 * G)
  await mestre.mouse.click(teo.x, teo.y)
  await mestre.getByRole('button', { name: /^Personagem/ }).click()
  await mestre.getByRole('button', { name: 'Abrir ficha' }).click()
  const fichaDoTeo = mestre.getByRole('dialog').filter({ hasText: 'Teo' }).last()
  await fichaDoTeo.getByRole('tab', { name: /^(Mochila e equipamento|Itens)/ }).click()
  await fichaDoTeo.getByRole('button', { name: new RegExp(`^${LIANA.nome}`) }).first().click()
  const revelar = fichaDoTeo.getByRole('button', { name: 'Revelar', exact: true })
  await expect(revelar).toBeVisible()
  await nasDuasTelas(mestre, 'mestre-4-revelar')
  await revelar.click()
  await expect.poll(async () => (await mochilas(mestre)).Teo?.[LIANA.nome] ?? 0).toBeGreaterThan(0)
  await expect.poll(() => recebido.caio.some((texto) => texto.includes(LIANA.nome)), { timeout: ESPERA }).toBe(true)

  // 7. A Bia prepara na mesa com a flor que colheu.
  await bia.bringToFront()
  await cartaoDa(bia).getByRole('button', { name: 'Fechar' }).click()
  // Em 1280 o painel aberto cobre a mesa.
  await bia.getByRole('button', { name: 'Fechar painel' }).click()
  await bia.waitForTimeout(600)
  const mesa = await naTela(bia, MESA.x, MESA.y)
  await bia.mouse.click(mesa.x, mesa.y)
  await bia.getByRole('button', { name: 'Usar a mesa' }).click()
  const bancada = bia.getByRole('dialog', { name: 'Mesa de alquimia' })
  const naMochila = bancada.getByRole('region', { name: 'Mochila' })
  await naMochila.getByRole('button', { name: new RegExp(`^${FLOR.nome}`) }).click()
  await naMochila.getByRole('button', { name: /^Água/ }).click()
  await bancada.getByRole('group', { name: `Como trabalhar ${FLOR.nome}` }).getByRole('button', { name: GESTOS.extrair.nome, exact: true }).click()
  await bancada.getByRole('button', { name: 'Preparar', exact: true }).click()
  await expect(bancada.locator('.alq-resultado')).toContainText('Fórmula de Recuperação', { timeout: ESPERA })
  await fotoEm(FOTOS, bia, 'bia-4-frasco')
  await expect.poll(async () => (await mochilas(mestre)).Lara?.[FLOR.nome]).toBe(2)
  expect(erros, 'nenhum erro nas páginas').toEqual([])
})
