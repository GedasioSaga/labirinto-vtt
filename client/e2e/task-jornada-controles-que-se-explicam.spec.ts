// CONTROLES QUE SE EXPLICAM (24/12/2026): o controle que não vale agora diz ali o motivo e mostra o que resolve.
// Um teste por controle, só de cliques, com o app inteiro do mestre a 1280x720 e uma jogadora na mesa:
// 1) SONS: a sala fechada, a tela em que o som não tocou (com quem, até ela clicar) e o Repetir trocado no meio do som.
// 2) SOL: escolher um período no botão Luz prende a cena; ele e o Período do Grupo dizem isso e a soltam ali.
// 3) TOKEN DE JOGADOR sem ficha: o botão direito diz o que falta embaixo dos itens apagados e liga a ficha ali.
// 4) GUARDA E ALARME com a Furtividade desligada: os dois dizem que só valem com ela e a ligam ali; o "Tocar agora" toca.
//
// COMO PROVA: a LAN de mentira (helpers/lanDeMentira.ts); o áudio sai do disco de mentira do mestre e do `/sons/<id>` da
// sala. Nenhum setState nem store direto.
//
// COMO RODAR: cd client; npx playwright test e2e/task-jornada-controles-que-se-explicam.spec.ts
// Fotos: LAB_PRINTS=<pasta>.
import { test, expect, type Locator, type Page } from '@playwright/test'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import { bibliotecaDeSonsVazia, comEfeitoNovo, serializarBiblioteca } from '../src/lib/sons/biblioteca'
import type { MapData, Token } from '../src/types/map'
import { naTela } from './helpers/corNaTela'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui, type RedeDeMentira } from './helpers/lanDeMentira'
import { abrirPaginaDoLivro } from './helpers/livroDoMestre'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const CODIGO = 'CTRL01'
const ANA = 'Ana'
const CLIENTE_DA_ANA = 'c-ana'
const AVENTURA = 'TESTE-CLAUDE Controles'
const ID_CENA = 'scene_controles'
const CHAVE_DO_MAPA = 'map_controles'
const PASTA = `C:/appdata/maps/${CHAVE_DO_MAPA}`
const GRADE = 50
const LARGURA = 14 * GRADE
const ALTURA = 10 * GRADE
const TELA = { width: 1280, height: 720 }
const ESPERA = 10_000
const PRINTS = process.env.LAB_PRINTS ?? ''
/** A chave da mídia que o servidor da sala manda no primeiro frame (`midia.chave`). */
const CHAVE_DA_MIDIA = 'ab'.repeat(32)
const CHUVA = 'Chuva'

/** O token que a Ana vai controlar, ainda sem ficha ligada. */
const LARA: Token = { id: 'tok-lara', characterId: null, name: 'Lara', x: 4 * GRADE + GRADE / 2, y: 5 * GRADE + GRADE / 2, size: 1, image: null, color: '#3cff00' }

/** Um guarda de posto e um baú que o mestre vai marcar como alarme, longe dos livros. */
const POSTO = { x: 8 * GRADE + GRADE / 2, y: 2 * GRADE + GRADE / 2 }
const BAU = { x: 2 * GRADE + GRADE / 2, y: 7 * GRADE + GRADE / 2 }
const fica = { faz: 'fica' as const, onde: { t: 'ponto' as const, ...POSTO } }
const RUI: Token = { id: 'tok-rui', characterId: null, name: 'Guarda Rui', ...POSTO, size: 1, image: null, color: '#aa3333', npc: true, vida: { jeito: 'guarda', dia: { dia: fica, tarde: fica, noite: fica } } }

/** Um seno de 440 Hz, 1 s, 8 kHz, 16 bits, mono (sem os tipos do Node, como os outros specs). */
function wavDeSeno(): Uint8Array {
  const taxa = 8000
  const bytes = new Uint8Array(44 + taxa * 2)
  const vista = new DataView(bytes.buffer)
  const texto = (pos: number, valor: string) => [...valor].forEach((letra, i) => vista.setUint8(pos + i, letra.charCodeAt(0)))
  texto(0, 'RIFF')
  vista.setUint32(4, 36 + taxa * 2, true)
  texto(8, 'WAVEfmt ')
  vista.setUint32(16, 16, true)
  vista.setUint16(20, 1, true)
  vista.setUint16(22, 1, true)
  vista.setUint32(24, taxa, true)
  vista.setUint32(28, taxa * 2, true)
  vista.setUint16(32, 2, true)
  vista.setUint16(34, 16, true)
  texto(36, 'data')
  vista.setUint32(40, taxa * 2, true)
  for (let i = 0; i < taxa; i++) vista.setInt16(44 + i * 2, Math.round(Math.sin((2 * Math.PI * 440 * i) / taxa) * 8_000), true)
  return bytes
}

const WAV = wavDeSeno()
const WAV_B64 = btoa(Array.from(WAV, (byte) => String.fromCharCode(byte)).join(''))

/** O id do áudio guardado (`<sha256>.wav`), como o app dá a quem importa. */
async function idDoAudio(): Promise<string> {
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', WAV))
  return `${Array.from(hash, (byte) => byte.toString(16).padStart(2, '0')).join('')}.wav`
}

function mapa(mais: Partial<MapData> = {}): MapData {
  return {
    ...createEmptyMap(CHAVE_DO_MAPA, AVENTURA, 14, 10, GRADE),
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: LARGURA / 2, cy: ALTURA / 2, w: LARGURA, h: ALTURA }, op: 'add', modifiers: {} }],
    tokens: [LARA],
    ...mais,
  }
}

function disco(idDaChuva: string, mapaDaCena: MapData): Record<string, string> {
  const atributos = { forca: 30, agilidade: 30, percepcao: 20, resistencia: 30, intuicao: 10, espirito: 10, carisma: 10, determinacao: 20 }
  const personagens = [{ id: 'p-lara', tipo: 'jogador', nome: 'Lara Vento', atributos, recursos: { hp: 80, sp: 50 }, maximos: { hp: 100, sp: 50 } }]
  const aventura = { version: 1, id: 'adv_controles', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens }
  const chuva = comEfeitoNovo(bibliotecaDeSonsVazia(), { nome: CHUVA, fonte: { tipo: 'arquivo', ref: `midia:${idDaChuva}`, bytes: WAV.length }, loop: true }, 'som_chuva')
  if (chuva === null) throw new Error('a biblioteca de sons não montou')
  return {
    [`${PASTA}/map.json`]: serializeMap(mapaDaCena),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/itens/itens.json': JSON.stringify({ version: 1, categorias: [], itens: [] }),
    'C:/appdata/sons/sons.json': serializarBiblioteca(chuva.biblioteca),
  }
}

async function abrirAMesa(mestre: Page, mapaDaCena: MapData = mapa()): Promise<RedeDeMentira> {
  mestre.setDefaultTimeout(15_000)
  mestre.setDefaultNavigationTimeout(180_000)
  await mestre.setViewportSize(TELA)
  const id = await idDoAudio()
  return mestreAbreAMesa(mestre, { arquivos: disco(id, mapaDaCena), binarios: { [`C:/appdata/midia/${id}`]: Array.from(WAV) }, aventura: AVENTURA, codigo: CODIGO, guardaAsGravacoes: false })
}

/** A Ana entra com o `/sons/<id>` do servidor da sala (só com a chave no cabeçalho) e ganha a Lara. */
async function aAnaEntra(mestre: Page, rede: RedeDeMentira, browser: Parameters<typeof jogadoraEntra>[0], baseURL: string | undefined): Promise<Page> {
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  const ana = await jogadoraEntra(browser, baseURL, rede, {
    clientId: CLIENTE_DA_ANA,
    nome: ANA,
    viewport: TELA,
    espera: ESPERA,
    antesDeAbrir: (page) =>
      page.route((url) => /^\/sons\/[0-9a-f]{64}\.\w+$/.test(url.pathname), (rota) =>
        rota.request().headers()['x-labirinto-chave'] === CHAVE_DA_MIDIA ? rota.fulfill({ status: 200, contentType: 'audio/wav', body: Buffer.from(WAV_B64, 'base64') }) : rota.fulfill({ status: 404 }),
      ),
  })
  ana.setDefaultTimeout(15_000)
  rede.sockets.get(CLIENTE_DA_ANA)?.send(JSON.stringify({ type: 'midia.chave', chave: CHAVE_DA_MIDIA }))
  await mestreAtribui(mestre, ANA, LARA.name)
  return ana
}

const paginaDaMesa = (mestre: Page, nome: string): Promise<void> => mestre.getByRole('complementary', { name: 'Livro da mesa' }).getByRole('tab', { name: nome, exact: true }).click()

async function foto(alvo: Page, nome: string): Promise<void> {
  if (PRINTS !== '') await alvo.screenshot({ path: `${PRINTS}/${nome}.png` })
}

/** O texto cabe na página do livro: nada passa da borda dela nem é cortado. */
async function cabeNaPagina(texto: Locator): Promise<void> {
  const sobra = await texto.evaluate((el) => {
    const folha = el.closest('[role="tabpanel"], .lb-panel') ?? document.body
    return { corte: el.scrollWidth - el.clientWidth, passa: el.getBoundingClientRect().right - folha.getBoundingClientRect().right }
  })
  expect(sobra.corte, 'o texto não pode ser cortado').toBeLessThanOrEqual(0)
  expect(sobra.passa, 'o texto não pode passar da página').toBeLessThanOrEqual(0)
}

test.afterEach(async () => {
  await fecharAsJogadoras()
})

test('Sons: a sala fechada, quem não ouviu e o Repetir no meio do som se dizem ali', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(240_000)
  const rede = await abrirAMesa(mestre)

  // A sala fechada: a página Sons diz que só o mestre ouve, com o botão que a abre.
  await mestre.getByRole('button', { name: 'Mais da mesa online' }).click()
  await mestre.getByRole('menuitem', { name: 'Fechar mesa online…' }).click()
  await mestre.getByRole('alertdialog', { name: 'Fechar a mesa online?' }).getByRole('button', { name: 'Fechar mesa online', exact: true }).click()
  await paginaDaMesa(mestre, 'Sons')
  const sons = mestre.getByRole('region', { name: 'Sons', exact: true })
  const fechada = sons.getByText('Sala fechada: só você ouve.')
  await expect(fechada).toBeVisible()
  await cabeNaPagina(fechada)
  await foto(mestre, '1-sons-sala-fechada')
  await sons.getByRole('button', { name: 'Abrir mesa online' }).click()
  await expect(fechada, 'aberta a sala, o aviso sai').toHaveCount(0)

  // A Ana entrou e ainda não clicou na tela do jogo: o navegador dela segura o som, e a linha diz quem e por quê.
  const ana = await aAnaEntra(mestre, rede, browser, baseURL)
  await paginaDaMesa(mestre, 'Sons')
  await sons.getByRole('button', { name: new RegExp(`^${CHUVA}`) }).click()
  const linha = sons.getByRole('listitem').filter({ hasText: CHUVA })
  const naoTocou = linha.getByText('Não tocou para 1. Ana: falta um clique na tela do jogo.')
  await expect(naoTocou).toBeVisible({ timeout: ESPERA })
  await cabeNaPagina(naoTocou)
  await foto(mestre, '1-sons-nao-tocou')
  await foto(ana, '1-sons-tela-da-ana')
  await ana.getByRole('button', { name: 'Toque para ouvir' }).click()
  await expect(naoTocou, 'ela clicou e o som começou: o aviso sai').toHaveCount(0, { timeout: ESPERA })

  // O Repetir trocado com o som soando só vale no próximo toque.
  await linha.getByRole('button', { name: `Repetir ${CHUVA} até parar` }).click()
  await expect(linha.getByText('Repetir desligado: vale no próximo toque.')).toBeVisible()
  await foto(mestre, '1-sons-repetir')
})

test('Sol: escolher um período prende a cena, e o botão Luz e o Grupo dizem isso e a soltam ali', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(240_000)
  const rede = await abrirAMesa(mestre)
  const ana = await aAnaEntra(mestre, rede, browser, baseURL)
  const elaVe = (periodo: 'dia' | 'tarde' | 'noite'): Promise<void> => expect(ana.locator('.pp-estado')).toHaveAttribute('data-periodo', periodo, { timeout: ESPERA })
  await elaVe('dia')

  // A cena interior: o balão avisa antes de prender; solta, ela volta a ficar de dia.
  const botaoLuz = mestre.getByRole('button', { name: 'Luz', exact: true })
  const sol = mestre.getByRole('dialog', { name: 'Luz da cena' })
  await botaoLuz.click()
  await expect(sol.getByText('Esta cena é interior: fica de dia até você escolher um aqui.')).toBeVisible()
  expect((await sol.boundingBox())?.y ?? -1, 'o balão começa dentro da janela').toBeGreaterThanOrEqual(0)
  await sol.getByRole('radio', { name: 'Noite' }).click()
  const presaDentro = sol.getByText('Esta cena está presa: fica sempre à noite. É interior: solta, volta a ficar de dia.')
  await expect(presaDentro).toBeVisible()
  await elaVe('noite')
  await cabeNaPagina(presaDentro)
  await foto(mestre, '2-sol-interior-presa')
  await sol.getByRole('button', { name: 'Seguir o Período' }).click()
  await expect(presaDentro, 'solta, o aviso sai').toHaveCount(0)
  await expect(sol.getByRole('radio', { name: 'Dia' }), 'o foco fica na escolha').toBeFocused()
  await elaVe('dia')

  // A externa presa à tarde: a Noite do Grupo não chega à Ana, o Grupo diz por quê, e soltar ali a faz chegar.
  await paginaDaMesa(mestre, 'Grupo')
  const grupo = mestre.locator('#lb-rail-panel-room')
  await grupo.getByRole('checkbox', { name: 'Cena externa' }).check()
  await botaoLuz.click()
  await expect(sol.getByText('Esta cena segue o Período do Grupo até você escolher um aqui.')).toBeVisible()
  await sol.getByRole('radio', { name: 'Tarde' }).click()
  await mestre.keyboard.press('Escape')
  await grupo.getByRole('radiogroup', { name: 'Período' }).getByRole('radio', { name: 'Noite' }).click()
  const presaFora = grupo.getByText('Esta cena está presa: fica sempre à tarde e não segue o Período do Grupo.')
  await expect(presaFora).toBeVisible()
  await elaVe('tarde')
  await cabeNaPagina(presaFora)
  await foto(mestre, '2-grupo-presa')
  await foto(ana, '2-tela-da-ana-presa')
  await grupo.getByRole('button', { name: 'Seguir o Período' }).click()
  await expect(presaFora).toHaveCount(0)
  await elaVe('noite')

  // Um lugar só: o "Período fixo" saiu do Ambiente da página Cena.
  await abrirPaginaDoLivro(mestre, 'Cena')
  await mestre.getByRole('button', { name: /^Ambiente da cena/ }).click()
  await expect(mestre.getByRole('radiogroup', { name: 'Ajustar' })).toBeVisible()
  await expect(mestre.getByRole('radiogroup', { name: 'Período fixo' })).toHaveCount(0)
  await foto(mestre, '2-ambiente-da-cena')
})

test('Token de jogador sem ficha: o botão direito diz o que falta e liga a ficha ali', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(240_000)
  const rede = await abrirAMesa(mestre)
  const ana = await aAnaEntra(mestre, rede, browser, baseURL)
  const menu = mestre.getByRole('menu', { name: `Token: ${LARA.name}` })
  const botaoDireito = async (): Promise<void> => {
    const { x, y } = await naTela(mestre, LARA.x, LARA.y)
    await mestre.mouse.click(x, y, { button: 'right' })
    await expect(menu).toBeVisible()
  }

  await botaoDireito()
  const motivo = menu.getByText('Ligue uma ficha primeiro, em Ligar ficha.')
  await expect(motivo, 'o motivo aparece uma vez para os três').toHaveCount(1)
  for (const item of ['Vida', 'Condições', 'Abrir ficha']) await expect(menu.getByRole('menuitem', { name: item })).toHaveAttribute('aria-disabled', 'true')
  await cabeNaPagina(motivo)
  const caixa = await menu.boundingBox()
  expect((caixa?.y ?? -1) >= 0 && (caixa?.y ?? 0) + (caixa?.height ?? 0) <= TELA.height, 'o menu cabe na altura da tela').toBe(true)
  await foto(mestre, '3-menu-sem-ficha')

  await menu.getByRole('menuitem', { name: 'Ligar ficha' }).click()
  await foto(mestre, '3-menu-ligar-ficha')
  await mestre.getByRole('menu', { name: 'Ligar ficha ao token' }).getByRole('menuitem', { name: /Lara Vento/ }).click()
  await expect(menu).toHaveCount(0)

  await botaoDireito()
  await expect(motivo, 'com ficha, o aviso sai').toHaveCount(0)
  await expect(menu.getByRole('menuitem', { name: 'Vida' })).toContainText('80/100')
  await expect(menu.getByRole('menuitem', { name: 'Abrir ficha' })).toHaveAttribute('aria-disabled', 'false')
  await expect(menu).toHaveCSS('opacity', '1')
  await foto(mestre, '3-menu-com-ficha')
  await foto(ana, '3-tela-da-ana')
})

test('Guarda e alarme: com a Furtividade desligada, os dois dizem que só valem com ela e a ligam ali', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(240_000)
  const bau = { id: 'bau', src: '', ...BAU, width: GRADE, height: GRADE, linkedMapPath: null, mobilia: 'bau' as const }
  const rede = await abrirAMesa(mestre, mapa({ tokens: [LARA, RUI], props: [bau] }))
  const ana = await aAnaEntra(mestre, rede, browser, baseURL)
  const livro = mestre.getByRole('complementary', { name: 'Livro do mestre' })
  const clicar = async (onde: { x: number; y: number }): Promise<void> => {
    const { x, y } = await naTela(mestre, onde.x, onde.y)
    await mestre.mouse.click(x, y)
  }

  // O guarda: a escolha dele não vale sem a Furtividade; "Só me avisa" é o que a regra já faz, e o aviso sai.
  await clicar(POSTO)
  await livro.getByRole('button', { name: /^O dia dele/ }).click()
  const aoFlagrar = livro.getByRole('radiogroup', { name: 'Ao flagrar' })
  const doGuarda = livro.getByText('Só vale com a Furtividade ligada. Sem ela, este guarda só avisa você.')
  await expect(doGuarda).toBeVisible()
  await aoFlagrar.getByRole('radio', { name: 'Só me avisa' }).click()
  await expect(doGuarda).toHaveCount(0)
  await aoFlagrar.getByRole('radio', { name: 'Vai ao alarme' }).click()
  await expect(doGuarda).toBeVisible()
  await expect(livro.getByText(/O alarme chega depois/)).toHaveCount(0)
  await cabeNaPagina(doGuarda)
  await foto(mestre, '4-guarda')

  // O alarme: para os guardas, o mesmo; o "Tocar agora" toca sem ela.
  await clicar(BAU)
  await livro.getByRole('button', { name: /^Alarme/ }).click()
  await livro.getByRole('checkbox', { name: 'Este é um alarme' }).check()
  const doAlarme = livro.getByText('Para os guardas, só vale com a Furtividade ligada. O Tocar agora funciona sem ela.')
  await expect(doAlarme).toBeVisible()
  await livro.getByRole('button', { name: 'Tocar agora' }).scrollIntoViewIfNeeded()
  await cabeNaPagina(livro.getByRole('button', { name: 'Ligar a Furtividade' }))
  await foto(mestre, '4-alarme')
  await livro.getByRole('button', { name: 'Tocar agora' }).click()
  await expect(mestre.getByRole('region', { name: 'Guardas' }).getByText('Você tocou o alarme.')).toBeVisible({ timeout: ESPERA })
  await livro.getByRole('button', { name: 'Ligar a Furtividade' }).click()
  await expect(doAlarme, 'ligada, o aviso sai').toHaveCount(0)
  await expect(livro.getByRole('checkbox', { name: 'Este é um alarme' }), 'o foco volta à chave do alarme').toBeFocused()

  // É a mesma chave da página Cena, e a Ana não lê nada do alarme.
  await abrirPaginaDoLivro(mestre, 'Cena')
  await expect(livro.getByRole('checkbox', { name: 'Furtividade', exact: true })).toBeChecked()
  await expect(ana.getByText(/alarme/i)).toHaveCount(0)
  await foto(mestre, '4-furtividade-ligada')
})
