// CONTROLES QUE SE EXPLICAM (24/12/2026): o controle que não vale agora diz ali o motivo e mostra o que resolve.
// Um teste por controle, só de cliques, com o app inteiro do mestre a 1280x720 e uma jogadora na mesa:
// 1) SONS: a sala fechada, a tela em que o som não tocou (com quem, até ela clicar) e o Repetir trocado no meio do som.
// 2) SOL: escolher um período no botão Luz prende a cena; ele e o Período do Grupo dizem isso e a soltam ali.
// 3) TOKEN DE JOGADOR sem ficha: o botão direito diz o que falta embaixo dos itens apagados e liga a ficha ali.
// 4) GUARDA E ALARME com a Furtividade desligada: os dois dizem que só valem com ela e a ligam ali; o "Tocar agora" toca.
// 5) PORTA: aberta, "Jogador pode espiar" diz por que está parado; trancada, "Abre por" diz quem abre de verdade.
// 6) ENVIAR PARA CENA: o mesmo nome na Ficha, no Grupo e no botão direito, e a Ficha manda também o token da jogadora.
// 7) GRADE: "Mostrar grade" abre a janela do mapa, com o resto parado enquanto ela está escondida, e a tela da Ana diz isso.
// 8) BARRA A PASSAGEM: à vista na ficha do objeto, no botão direito e na seleção de vários; o móvel nasce sem barrar.
// 9) VER COMO É: as 6 fechaduras e os 6 jogos fecham com Esc no meio e no fim, sem botão morto; "Testar sozinho" abre no jogo.
//
// COMO PROVA: a LAN de mentira (helpers/lanDeMentira.ts); o áudio sai do disco de mentira do mestre e do `/sons/<id>` da
// sala. Nenhum setState nem store direto.
//
// COMO RODAR: cd client; npx playwright test e2e/task-jornada-controles-que-se-explicam.spec.ts
// Fotos: LAB_PRINTS=<pasta>. Em 1920x1080: LAB_TELA=cheia.
import { test, expect, type Locator, type Page } from '@playwright/test'
import { novoDesafio } from '../src/lib/desafios'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import { bibliotecaDeSonsVazia, comEfeitoNovo, serializarBiblioteca } from '../src/lib/sons/biblioteca'
import type { MapData, Token } from '../src/types/map'
import { naTela } from './helpers/corNaTela'
import { folhaDeContato } from './helpers/folhaDeContato'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui, type RedeDeMentira } from './helpers/lanDeMentira'
import { abrirPaginaDoLivro } from './helpers/livroDoMestre'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const CODIGO = 'CTRL01'
const ANA = 'Ana'
const CLIENTE_DA_ANA = 'c-ana'
const AVENTURA = 'TESTE-CLAUDE Controles'
const ID_CENA = 'scene_controles'
const ID_CRIPTA = 'scene_cripta'
const CRIPTA = 'Cripta'
const CHAVE_DO_MAPA = 'map_controles'
const PASTA = `C:/appdata/maps/${CHAVE_DO_MAPA}`
const GRADE = 50
const LARGURA = 14 * GRADE
const ALTURA = 10 * GRADE
/** A janela pequena é a que aperta; `LAB_TELA=cheia` confere em 1920x1080. */
const TELA = process.env.LAB_TELA === 'cheia' ? { width: 1920, height: 1080 } : { width: 1280, height: 720 }
const ESPERA = 10_000
const PRINTS = process.env.LAB_PRINTS ?? ''
/** A chave da mídia que o servidor da sala manda no primeiro frame (`midia.chave`). */
const CHAVE_DA_MIDIA = 'ab'.repeat(32)
const CHUVA = 'Chuva'
/** O efeito curto, sem repetir. */
const SINO = 'Sino'

/** O token que a Ana vai controlar, ainda sem ficha ligada. */
const LARA: Token = { id: 'tok-lara', characterId: null, name: 'Lara', x: 4 * GRADE + GRADE / 2, y: 5 * GRADE + GRADE / 2, size: 1, image: null, color: '#3cff00' }

/** Um guarda de posto e um baú que o mestre vai marcar como alarme, longe dos livros. */
const NINA: Token = { ...LARA, id: 'tok-nina', name: 'Nina', x: 7 * GRADE + GRADE / 2, color: '#ff3cf0' }
const POSTO = { x: 8 * GRADE + GRADE / 2, y: 2 * GRADE + GRADE / 2 }
const BAU = { x: 2 * GRADE + GRADE / 2, y: 7 * GRADE + GRADE / 2 }
const fica = { faz: 'fica' as const, onde: { t: 'ponto' as const, ...POSTO } }
const RUI: Token = { id: 'tok-rui', characterId: null, name: 'Guarda Rui', ...POSTO, size: 1, image: null, color: '#aa3333', npc: true, vida: { jeito: 'guarda', dia: { dia: fica, tarde: fica, noite: fica } } }

/** Onde se chega na Cripta: um pino, e não o centro, para a escolha da Chegada contar. */
const ALCAPAO = { x: 3 * GRADE + GRADE / 2, y: 3 * GRADE + GRADE / 2 }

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

/** A outra cena da aventura, com o pino em que se chega. */
function aCripta(): MapData {
  return {
    ...createEmptyMap('map_cripta', CRIPTA, 14, 10, GRADE),
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: LARGURA / 2, cy: ALTURA / 2, w: LARGURA, h: ALTURA }, op: 'add', modifiers: {} }],
    pins: [{ id: 'pin-alcapao', ...ALCAPAO, kind: 'viagem', description: 'Alçapão', image: null }],
  }
}

function disco(idDaChuva: string, mapaDaCena: MapData, comCripta: boolean): Record<string, string> {
  const atributos = { forca: 30, agilidade: 30, percepcao: 20, resistencia: 30, intuicao: 10, espirito: 10, carisma: 10, determinacao: 20 }
  const personagens = [{ id: 'p-lara', tipo: 'jogador', nome: 'Lara Vento', atributos, recursos: { hp: 80, sp: 50 }, maximos: { hp: 100, sp: 50 } }]
  const aventura = { version: 1, id: 'adv_controles', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }, ...(comCripta ? [{ id: ID_CRIPTA, name: CRIPTA, file: `scenes/${ID_CRIPTA}/map.json` }] : [])], sistemaDeRpg: 'one-piece', personagens }
  const chuva = comEfeitoNovo(bibliotecaDeSonsVazia(), { nome: CHUVA, fonte: { tipo: 'arquivo', ref: `midia:${idDaChuva}`, bytes: WAV.length }, loop: true }, 'som_chuva')
  if (chuva === null) throw new Error('a biblioteca de sons não montou')
  const sino = comEfeitoNovo(chuva.biblioteca, { nome: SINO, fonte: { tipo: 'arquivo', ref: `midia:${idDaChuva}`, bytes: WAV.length }, loop: false }, 'som_sino')
  if (sino === null) throw new Error('a biblioteca de sons não montou')
  return {
    [`${PASTA}/map.json`]: serializeMap(mapaDaCena),
    ...(comCripta ? { [`${PASTA}/scenes/${ID_CRIPTA}/map.json`]: serializeMap(aCripta()) } : {}),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/itens/itens.json': JSON.stringify({ version: 1, categorias: [], itens: [] }),
    'C:/appdata/sons/sons.json': serializarBiblioteca(sino.biblioteca),
  }
}

async function abrirAMesa(mestre: Page, mapaDaCena: MapData = mapa(), comCripta = false): Promise<RedeDeMentira> {
  mestre.setDefaultTimeout(15_000)
  mestre.setDefaultNavigationTimeout(180_000)
  await mestre.setViewportSize(TELA)
  const id = await idDoAudio()
  return mestreAbreAMesa(mestre, { arquivos: disco(id, mapaDaCena, comCripta), binarios: { [`C:/appdata/midia/${id}`]: Array.from(WAV) }, aventura: AVENTURA, codigo: CODIGO, guardaAsGravacoes: false })
}

/** A Ana entra com o `/sons/<id>` do servidor da sala (só com a chave no cabeçalho) e ganha a Lara. */
async function aAnaEntra(mestre: Page, rede: RedeDeMentira, browser: Parameters<typeof jogadoraEntra>[0], baseURL: string | undefined): Promise<Page> {
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  const ana = await jogadoraEntra(browser, baseURL, rede, {
    clientId: CLIENTE_DA_ANA,
    nome: ANA,
    viewport: TELA,
    espera: ESPERA,
    antesDeAbrir: async (page) => {
      await page.route((url) => /^\/sons\/[0-9a-f]{64}\.\w+$/.test(url.pathname), (rota) =>
        rota.request().headers()['x-labirinto-chave'] === CHAVE_DA_MIDIA ? rota.fulfill({ status: 200, contentType: 'audio/wav', body: Buffer.from(WAV_B64, 'base64') }) : rota.fulfill({ status: 404 }),
      )
    },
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

const livroDoMestre = (mestre: Page): Locator => mestre.getByRole('complementary', { name: 'Livro do mestre' })

async function clicarNoMapa(mestre: Page, onde: { x: number; y: number }, opcoes: Parameters<Page['mouse']['click']>[2] = {}): Promise<void> {
  const { x, y } = await naTela(mestre, onde.x, onde.y)
  await mestre.mouse.click(x, y, opcoes)
}

/** Mundo para a tela da jogadora, pela câmera que o canvas dela publica (`data-camera`). */
async function naTelaDaAna(ana: Page, p: { x: number; y: number }): Promise<{ x: number; y: number }> {
  const canvas = ana.locator('canvas[data-camera]').first()
  const caixa = await canvas.boundingBox()
  const [x = 0, y = 0, escala = 1] = (await canvas.getAttribute('data-camera'))?.split(' ').map(Number) ?? []
  return { x: (caixa?.x ?? 0) + p.x * escala + x, y: (caixa?.y ?? 0) + p.y * escala + y }
}

/** O gesto da jogadora: aperta na ficha, arrasta em passos e solta no destino. */
async function aAnaArrasta(ana: Page, de: { x: number; y: number }, para: { x: number; y: number }): Promise<void> {
  const a = await naTelaDaAna(ana, de)
  const b = await naTelaDaAna(ana, para)
  await ana.mouse.move(a.x, a.y)
  await ana.mouse.down()
  await ana.mouse.move(b.x, b.y, { steps: 12 })
  await ana.waitForTimeout(150)
  await ana.mouse.up()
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

/** O Fogo é 3D: com a placa de vídeo, como na máquina de verdade; sem ela a página para por minutos. */
test.use({
  launchOptions: [
    async ({ launchOptions }, usar) => usar({ ...launchOptions, args: [...(launchOptions.args ?? []), '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] }),
    { scope: 'worker' },
  ],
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
  // O som curto diz o mesmo; no clique dela, os dois avisos saem.
  await sons.getByRole('button', { name: new RegExp(`^${SINO}`) }).click()
  const doSino = sons.getByRole('listitem').filter({ hasText: SINO }).getByText('Não tocou para 1. Ana: falta um clique na tela do jogo.')
  await expect(doSino).toBeVisible({ timeout: ESPERA })
  await foto(mestre, '1-sons-curto')
  await ana.getByRole('button', { name: 'Toque para ouvir' }).click()
  await expect(doSino, 'ela clicou: o aviso do som curto sai junto, sem esperar').toHaveCount(0, { timeout: 3_000 })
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
  // Nenhum botão do canto (os Dados) tapa as chaves do balão.
  await sol.getByRole('checkbox', { name: 'Brilho em volta da chama' }).click({ trial: true })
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
  await livro.getByRole('button', { name: /^Anda e vigia/ }).click()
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
  const guardas = mestre.getByRole('region', { name: 'Guardas' })
  await expect(guardas.getByText('Você tocou o alarme.')).toBeVisible({ timeout: ESPERA })
  // O cartão fica no mapa, ao lado do livro: as abas seguem clicáveis.
  for (const aba of await livro.getByRole('tab').all()) await aba.click({ trial: true })
  const caixaDoCartao = await guardas.boundingBox()
  const caixaDaMesa = await mestre.getByRole('complementary', { name: 'Livro da mesa' }).boundingBox()
  expect((caixaDoCartao?.x ?? 0) + (caixaDoCartao?.width ?? Infinity), 'o cartão cabe entre os dois livros').toBeLessThanOrEqual(caixaDaMesa?.x ?? 0)
  await foto(mestre, '4-cartao-dos-guardas')
  await livro.getByRole('button', { name: 'Ligar a Furtividade' }).click()
  await expect(doAlarme, 'ligada, o aviso sai').toHaveCount(0)
  await expect(livro.getByRole('checkbox', { name: 'Este é um alarme' }), 'o foco volta à chave do alarme').toBeFocused()

  // É a mesma chave da página Cena, e a Ana não lê nada do alarme.
  await abrirPaginaDoLivro(mestre, 'Cena')
  await expect(livro.getByRole('checkbox', { name: 'Furtividade', exact: true })).toBeChecked()
  await expect(ana.getByText(/alarme/i)).toHaveCount(0)
  await foto(mestre, '4-furtividade-ligada')
})

test('Porta: aberta, espiar diz por que está parado; trancada, "Abre por" diz quem abre de verdade', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(240_000)
  const porta = { id: 'porta', x1: 275, y1: 250, x2: 275, y2: 300, blocksLight: true, blocksMove: true, door: { open: true, locked: false, kind: 'normal' as const } }
  const rede = await abrirAMesa(mestre, mapa({ walls: [porta] }))
  const ana = await aAnaEntra(mestre, rede, browser, baseURL)
  const livro = livroDoMestre(mestre)
  const espiarDela = ana.getByRole('button', { name: 'Espiar pela porta' })

  // Aberta: a chave de espiar não faz nada, diz por quê, e o botão fecha a porta: aí a Ana pode espiar.
  await clicarNoMapa(mestre, { x: 275, y: 275 })
  const espiar = livro.getByRole('checkbox', { name: 'Jogador pode espiar' })
  const aberta = livro.getByText('Espiar vale com a porta fechada. Aberta, o jogador já vê o outro lado.')
  await expect(espiar).toBeDisabled()
  await expect(aberta).toBeVisible()
  await expect(espiarDela).toHaveCount(0)
  await cabeNaPagina(aberta)
  await foto(mestre, '5-porta-aberta')
  // O botão direito diz o mesmo.
  await clicarNoMapa(mestre, { x: 275, y: 275 }, { button: 'right' })
  const menuDaPorta = mestre.getByRole('menu', { name: 'Porta' })
  await expect(menuDaPorta.getByRole('menuitem', { name: 'Não deixar espiar' })).toHaveAttribute('aria-disabled', 'true')
  await expect(menuDaPorta.getByText('Só com a porta fechada: aberta, o jogador já vê o outro lado.')).toBeVisible()
  await foto(mestre, '5-porta-aberta-menu')
  await mestre.keyboard.press('Escape')
  await livro.getByRole('button', { name: 'Fechar a porta' }).click()
  await expect(aberta, 'fechada, o aviso sai').toHaveCount(0)
  await expect(espiar).toBeEnabled()
  await expect(espiarDela).toBeVisible({ timeout: ESPERA })

  // Trancada: a nota acompanha o resumo ("Só o mestre"), e destrancar ali devolve o "Abre por".
  const quemAbre = livro.getByRole('button', { name: /^Quem abre/ })
  await quemAbre.click()
  const qualquerUm = livro.getByText('Qualquer jogador encostado abre.')
  await expect(qualquerUm).toBeVisible()
  await livro.getByRole('checkbox', { name: 'Trancada' }).check()
  const trancada = livro.getByText('Trancada: só você abre. O lado só vale com ela destrancada.')
  await expect(trancada).toBeVisible()
  await expect(qualquerUm).toHaveCount(0)
  await expect(quemAbre).toContainText('Só o mestre')
  await cabeNaPagina(trancada)
  await trancada.scrollIntoViewIfNeeded()
  await foto(mestre, '5-porta-trancada')
  await foto(ana, '5-tela-da-ana')
  await livro.getByRole('button', { name: 'Destrancar', exact: true }).click()
  await expect(trancada).toHaveCount(0)
  await expect(qualquerUm).toBeVisible()
  await expect(quemAbre).toContainText('Os dois lados')
})

/** O aviso está por cima de tudo no lugar dele, sem receber o clique nem o foco. */
async function porCimaDoJogo(aviso: Locator): Promise<void> {
  await expect(aviso).toBeVisible({ timeout: ESPERA })
  await expect(aviso).toHaveCSS('pointer-events', 'none')
  const acima = await aviso.evaluate((el) => {
    const { left, top, width, height } = el.getBoundingClientRect()
    // Sem clique, o `elementFromPoint` não o acha: só nesta leitura ele volta a receber.
    if (el instanceof HTMLElement) el.style.pointerEvents = 'auto'
    const achado = document.elementFromPoint(left + width / 2, top + height / 2)
    if (el instanceof HTMLElement) el.style.pointerEvents = ''
    return { noAlto: achado === el, comFoco: el.contains(document.activeElement) }
  })
  expect(acima, 'nada cobre o aviso, e ele não tira o foco do jogo').toEqual({ noAlto: true, comFoco: false })
}

/** Sai da pesca como quem joga: Esc pausa (só com a linha na água), "Sair da pesca", e "Fechar" no cesto. */
async function sairDaPesca(page: Page): Promise<void> {
  const tela = page.locator('.lb-pesca')
  await expect(async () => {
    const botao = tela.getByRole('button', { name: /^(Sair da pesca|Fechar|Próximo lance|Ver o cesto)$/ }).first()
    if (await botao.isVisible()) await botao.click({ timeout: 1_000 })
    else if ((await tela.count()) > 0) await page.keyboard.press('Escape')
    expect(await tela.count()).toBe(0)
  }).toPass({ timeout: 45_000, intervals: [700] })
}

test('Enviar para cena: o mesmo nome nos três lugares, e a Ficha manda também o token da jogadora', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(300_000)
  const poco = { x: 4 * GRADE + GRADE / 2, y: 4 * GRADE + GRADE / 2 }
  const mesaDasDamas = { x: 5 * GRADE + GRADE / 2, y: 6 * GRADE + GRADE / 2 }
  const novo = novoDesafio('d-pesca', 'pesca', { tipo: 'ponto', ...poco })
  if (novo.minigame.jogo !== 'pesca') throw new Error('o desafio novo não é de pesca')
  const pesca = { ...novo, nome: 'Poço', nomeProprio: true as const, minigame: { ...novo.minigame, entrada: 'pino' as const } }
  const mesa = { id: 'mesa', src: '', ...mesaDasDamas, width: 2 * GRADE, height: GRADE, linkedMapPath: null, mobilia: 'mesaDeJogo' as const }
  const rede = await abrirAMesa(mestre, mapa({ tokens: [LARA, NINA], desafios: [pesca], props: [mesa] }), true)
  const ana = await aAnaEntra(mestre, rede, browser, baseURL)
  const livro = livroDoMestre(mestre)
  const grupo = mestre.locator('#lb-rail-panel-room')
  const naCena = (cena: string): Locator => grupo.getByRole('region', { name: cena, exact: true }).getByText(ANA, { exact: true })

  // O Grupo e o botão direito dizem o mesmo nome.
  await paginaDaMesa(mestre, 'Grupo')
  const enviarNoGrupo = grupo.getByRole('button', { name: 'Enviar para cena', exact: true })
  if (!(await enviarNoGrupo.isVisible())) {
    // O cartão dela pode já estar aberto: o clique no nome fecharia.
    const acoes = grupo.getByRole('radio', { name: 'Ações', exact: true })
    if (!(await acoes.isVisible())) await grupo.getByRole('button', { name: new RegExp(`${ANA} —`) }).click()
    await acoes.click()
  }
  await expect(enviarNoGrupo).toBeVisible()
  await foto(mestre, '6-enviar-no-grupo')
  await clicarNoMapa(mestre, LARA, { button: 'right' })
  await expect(mestre.getByRole('menuitem', { name: 'Enviar para cena' })).toBeVisible()
  await mestre.keyboard.press('Escape')

  // A Ficha manda o token da Ana, com a chegada escolhida: a tela dela troca de cena.
  await clicarNoMapa(mestre, LARA)
  await livro.getByRole('button', { name: /^Enviar para cena/ }).click()
  const envio = livro.getByRole('form', { name: `Enviar ${LARA.name} para outra cena` })
  await envio.getByLabel('Destino').selectOption({ label: CRIPTA })
  await envio.getByLabel('Chegada').selectOption({ label: 'Alçapão' })
  await envio.scrollIntoViewIfNeeded()
  await foto(mestre, '6-enviar-na-ficha')
  await envio.getByRole('button', { name: 'Enviar', exact: true }).click()
  await expect(ana.getByText('O mestre levou você para outro lugar').first()).toBeVisible({ timeout: ESPERA })
  await expect(naCena(CRIPTA)).toBeVisible({ timeout: ESPERA })
  await foto(mestre, '6-enviada')
  await foto(ana, '6-tela-da-ana')

  // Um Ctrl+Z traz a jogadora de volta; o Ctrl+Y a leva outra vez.
  await mestre.keyboard.press('Control+z')
  await expect(naCena(AVENTURA)).toBeVisible({ timeout: ESPERA })
  await mestre.keyboard.press('Control+y')
  await expect(naCena(CRIPTA)).toBeVisible({ timeout: ESPERA })
  await mestre.keyboard.press('Control+z')
  await expect(naCena(AVENTURA)).toBeVisible({ timeout: ESPERA })

  // No meio da pesca, o mestre lê isso antes: Esperar não manda ninguém; Enviar mesmo assim, o aviso dela fica por cima do jogo.
  const pergunta = mestre.getByRole('alertdialog', { name: 'Ana está pescando' })
  const pelaCripta = async (): Promise<void> => {
    await clicarNoMapa(mestre, LARA, { button: 'right' })
    await mestre.getByRole('menuitem', { name: 'Enviar para cena' }).click()
    await mestre.getByRole('menuitem', { name: new RegExp(CRIPTA) }).click()
  }
  const levada = ana.getByText('O mestre levou você para outro lugar').first()
  await expect(levada, 'o aviso da primeira viagem já venceu').toHaveCount(0, { timeout: 90_000 })
  const noPoco = await naTelaDaAna(ana, poco)
  await ana.mouse.click(noPoco.x, noPoco.y)
  await ana.getByRole('button', { name: 'Pescar', exact: true }).click()
  await ana.getByRole('button', { name: 'Ir pescar' }).click()
  await expect(ana.locator('.lb-pesca .pz-campo')).toBeVisible({ timeout: ESPERA })
  await pelaCripta()
  await expect(pergunta).toBeVisible()
  await expect(pergunta.getByRole('button', { name: 'Esperar' })).toBeFocused()
  await foto(mestre, '6-ana-esta-pescando')
  await pergunta.getByRole('button', { name: 'Esperar' }).click()
  await expect(pergunta).toHaveCount(0)
  await expect(naCena(AVENTURA)).toBeVisible()
  await pelaCripta()
  await pergunta.getByRole('button', { name: 'Enviar mesmo assim' }).click()
  await expect(naCena(CRIPTA)).toBeVisible({ timeout: ESPERA })
  await porCimaDoJogo(levada)
  await expect(ana.locator('.lb-pesca .pz-campo'), 'o jogo dela segue').toBeVisible()
  await foto(ana, '6-aviso-na-pesca')

  // Nas Damas com a Bia, o mesmo.
  await mestre.keyboard.press('Control+z')
  await expect(naCena(AVENTURA)).toBeVisible({ timeout: ESPERA })
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  const bia = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-bia', nome: 'Bia', viewport: TELA, espera: ESPERA })
  await mestreAtribui(mestre, 'Bia', NINA.name)
  await sairDaPesca(ana)
  await expect(levada).toHaveCount(0, { timeout: 90_000 })
  const naMesa = await naTelaDaAna(ana, mesaDasDamas)
  await ana.mouse.click(naMesa.x, naMesa.y)
  const convite = ana.getByRole('dialog', { name: 'Jogar nesta mesa' })
  await convite.getByRole('radio', { name: 'Damas' }).click()
  await convite.getByRole('checkbox', { name: 'Bia' }).click()
  await convite.getByRole('button', { name: 'Desafiar' }).click()
  await bia.getByRole('dialog', { name: /te desafia para Damas/ }).getByRole('button', { name: 'Aceitar' }).click()
  await expect(ana.locator('section.jm-janela')).toBeVisible({ timeout: ESPERA })
  await pelaCripta()
  await mestre.getByRole('alertdialog', { name: 'Ana está jogando Damas' }).getByRole('button', { name: 'Enviar mesmo assim' }).click()
  await porCimaDoJogo(levada)
  await foto(ana, '6-aviso-nas-damas')
})

test('Grade: "Mostrar grade" abre a janela do mapa e o resto fica parado sem ela; a tela da Ana diz isso', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(240_000)
  const rede = await abrirAMesa(mestre, mapa({ showGrid: false }))
  const ana = await aAnaEntra(mestre, rede, browser, baseURL)
  const doMestre = ana.getByText('O mestre desligou a grade neste mapa.')
  const gradeDela = ana.getByRole('checkbox', { name: 'Grade', exact: true })

  await expect(gradeDela).toBeDisabled()
  await expect(doMestre).toBeVisible()
  await doMestre.scrollIntoViewIfNeeded()
  // O mapa dela sai do carregando antes da foto.
  await expect(ana.locator('canvas[data-camera]').first()).toBeVisible()
  await ana.waitForTimeout(2_000)
  await foto(ana, '7-grade-tela-da-ana')

  await mestre.getByRole('button', { name: 'Configurações do mapa' }).click()
  const janela = mestre.getByRole('dialog', { name: 'Configurações do mapa' })
  const mostrar = janela.getByRole('checkbox', { name: 'Mostrar grade' })
  const motivo = janela.getByText('Grade escondida. Ligue "Mostrar grade" para mudar a cor, a opacidade, a espessura e o estilo.')
  await expect(mostrar).not.toBeChecked()
  await expect(motivo).toBeVisible()
  await expect(janela.getByLabel('Opacidade')).toBeDisabled()
  await expect(janela.getByRole('radio', { name: 'Tracejada' })).toBeDisabled()
  // Parado e com cara de parado: os quatro ajustes apagados.
  const apagados = janela.locator('.lb-regua-da-chave[data-apagada]')
  await expect(apagados).toHaveCount(4)
  for (const ajuste of await apagados.all()) await expect(ajuste).toHaveCSS('opacity', '0.5')
  await foto(mestre, '7-grade-escondida')
  await mostrar.check()
  await expect(motivo, 'à mostra, o aviso sai').toHaveCount(0)
  await expect(apagados).toHaveCount(0)
  await janela.getByRole('radio', { name: 'Tracejada' }).click()
  await expect(janela.getByRole('radio', { name: 'Tracejada' })).toHaveAttribute('aria-checked', 'true')
  await foto(mestre, '7-grade-a-mostra')
  await expect(gradeDela).toBeEnabled({ timeout: ESPERA })
  await expect(doMestre).toHaveCount(0)
  await mestre.keyboard.press('Escape')

  // Um lugar só: ela saiu das Camadas da página Cena.
  await abrirPaginaDoLivro(mestre, 'Cena')
  await expect(livroDoMestre(mestre).getByRole('checkbox', { name: 'Grudar Token no centro' })).toBeVisible()
  await expect(livroDoMestre(mestre).getByRole('checkbox', { name: 'Mostrar grade' })).toHaveCount(0)
})

test('Barra a passagem: à vista na ficha, no botão direito e em vários; o móvel nasce sem barrar', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(240_000)
  const casa = (coluna: number, linha: number): { x: number; y: number } => ({ x: coluna * GRADE + GRADE / 2, y: linha * GRADE + GRADE / 2 })
  const PERTO = casa(5, 5)
  const LONGE = casa(9, 5)
  const objeto = (id: string, mobilia: 'mesa' | 'tapete', onde: { x: number; y: number }) => ({ id, src: '', ...onde, width: GRADE, height: GRADE, linkedMapPath: null, mobilia })
  const rede = await abrirAMesa(mestre, mapa({ props: [objeto('mesa-perto', 'mesa', PERTO), objeto('mesa-longe', 'mesa', LONGE), objeto('tapete', 'tapete', casa(2, 8))] }))
  const ana = await aAnaEntra(mestre, rede, browser, baseURL)
  const livro = livroDoMestre(mestre)
  const naFicha = livro.getByRole('checkbox', { name: 'Barra a passagem' })

  // O móvel grande nasce sem barrar, com a chave à vista, fora de qualquer pasta.
  await mestre.getByRole('toolbar', { name: 'Ferramentas do mapa' }).getByRole('button', { name: 'Objeto', exact: true }).click()
  await livro.getByRole('radio', { name: 'Móvel', exact: true }).click()
  await livro.getByRole('searchbox', { name: 'Procurar objeto' }).fill('Carroça')
  await livro.getByRole('radio', { name: 'Carroça', exact: true }).click()
  await clicarNoMapa(mestre, casa(7, 2))
  await expect(livro.getByRole('button', { name: 'Desfazer' }), 'a carroça entrou no mapa').toBeEnabled()
  await mestre.keyboard.press('Escape')
  await clicarNoMapa(mestre, casa(7, 2))
  await expect(naFicha).toBeVisible()
  await expect(naFicha, 'a carroça nova nasce sem barrar').not.toBeChecked()
  await foto(mestre, '8-carroca-nova')

  // O tapete não pode barrar, e diz por quê.
  await clicarNoMapa(mestre, casa(2, 8))
  await expect(naFicha).toBeDisabled()
  const doTapete = livro.getByText('Fica no chão: a ficha pisa em cima dele.')
  await expect(doTapete).toBeVisible()
  await cabeNaPagina(doTapete)
  await foto(mestre, '8-tapete')

  // Pelo botão direito, a mesa na frente da Ana passa a barrar: ela bate; na Ficha, a mesma chave.
  await clicarNoMapa(mestre, PERTO, { button: 'right' })
  const noMenu = mestre.getByRole('menuitemcheckbox', { name: 'Barra a passagem' })
  await expect(noMenu).toHaveAttribute('aria-checked', 'false')
  await foto(mestre, '8-menu')
  await noMenu.click()
  await clicarNoMapa(mestre, PERTO)
  await expect(naFicha).toBeChecked()
  await aAnaArrasta(ana, LARA, casa(7, 5))
  await expect(ana.getByText('Objeto no caminho').first()).toBeVisible({ timeout: ESPERA })
  await foto(ana, '8-tela-da-ana')

  // Em vários de uma vez: a chave diz em quantos vale, liga as duas, e desliga as duas.
  await mestre.keyboard.down('Shift')
  await clicarNoMapa(mestre, LONGE)
  await mestre.keyboard.up('Shift')
  const varios = livro.getByRole('region', { name: 'Mudar vários' })
  const emTodos = varios.getByRole('checkbox', { name: /^Barra a passagem/ })
  await expect(varios.getByText('1 de 2')).toBeVisible()
  await emTodos.click()
  await expect(emTodos).toBeChecked()
  await emTodos.scrollIntoViewIfNeeded()
  await foto(mestre, '8-varios')
  await emTodos.click()
  await expect(emTodos).not.toBeChecked()
  await aAnaArrasta(ana, LARA, casa(7, 5))
  await clicarNoMapa(mestre, casa(7, 5), { button: 'right' })
  await expect(mestre.getByRole('menu', { name: `Token: ${LARA.name}` }), 'sem barrar, ela atravessou a mesa').toBeVisible({ timeout: ESPERA })
})

/** Espera a demonstração acabar (até 15 s, com folga para a máquina cheia), com a folha de contato quando há pasta de fotos. */
async function verAteOFim(page: Page, janela: Locator, nome: string): Promise<void> {
  const deNovo = janela.getByRole('button', { name: 'Ver de novo' })
  if (PRINTS !== '') await folhaDeContato(page, janela, `${PRINTS}/9-folha-${nome}.png`, () => deNovo.isVisible())
  await expect(deNovo, `${nome}: o exemplo tem de acabar sozinho`).toBeVisible({ timeout: 60_000 })
}

/** Esc fecha a demonstração já andando (o jogo não pode ter roubado o foco); depois abre de novo. */
async function escNoMeio(page: Page, janela: Locator, abrir: () => Promise<void>): Promise<void> {
  await page.waitForTimeout(3_000)
  await expect(janela.getByRole('button', { name: 'Ver de novo' }), 'ainda no meio').toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(janela, 'Esc no meio fecha').toHaveCount(0, { timeout: 2_000 })
  await abrir()
  await expect(janela).toBeVisible()
}

test('Ver como é, nas fechaduras: o mestre vê cada uma na ficha da porta, e a Ana vê a dela sem gastar tentativa', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(420_000)
  const fechadura = { tipo: 'cofre' as const, dificuldade: 'normal' as const }
  const porta = { id: 'porta', x1: 275, y1: 250, x2: 275, y2: 300, blocksLight: true, blocksMove: true, door: { open: false, locked: true, kind: 'normal' as const, fechadura } }
  const rede = await abrirAMesa(mestre, mapa({ walls: [porta] }))
  const ana = await aAnaEntra(mestre, rede, browser, baseURL)

  // A Ana: antes do primeiro gesto o botão está lá; o exemplo termina, e a porta segue trancada e a tentativa, inteira.
  await ana.getByRole('button', { name: 'Tentar abrir' }).click()
  const moldura = ana.locator('.fch-moldura')
  await moldura.getByRole('button', { name: 'Ver como é' }).click()
  await expect(moldura).toContainText('só um exemplo, não conta tentativa')
  await foto(ana, '9-fechadura-na-tela-da-ana')
  await expect(moldura.getByText('É assim que abre')).toBeVisible({ timeout: 30_000 })
  await moldura.getByRole('button', { name: 'Voltar ao jogo' }).click()
  await expect(moldura.getByRole('button', { name: 'Ver como é' }), 'nada foi gasto: o jogo de verdade nem começou').toBeVisible()
  await ana.keyboard.press('Escape')

  // O mestre: na ficha da porta, ao lado do "Testar a fechadura", para cada tipo.
  await clicarNoMapa(mestre, { x: 275, y: 275 })
  const livro = livroDoMestre(mestre)
  const ficha = livro.getByRole('button', { name: /^Fechadura/ })
  if ((await ficha.getAttribute('aria-expanded')) === 'false') await ficha.click()
  const tipo = livro.getByLabel('Fechadura', { exact: true })
  const nomes = (await tipo.locator('option').allInnerTexts()).filter((nome) => nome !== 'Sem fechadura')
  expect(nomes.length).toBeGreaterThan(4)
  for (const nome of nomes) {
    await tipo.selectOption({ label: nome })
    await livro.getByRole('button', { name: 'Ver como é' }).click()
    const janela = mestre.getByRole('dialog', { name: 'Ver como é' })
    await expect(janela).toBeVisible()
    await escNoMeio(mestre, janela, () => livro.getByRole('button', { name: 'Ver como é' }).click())
    await verAteOFim(mestre, janela, nome.toLocaleLowerCase('pt-BR').replace(/[^a-z]+/g, '-'))
    await mestre.keyboard.press('Escape')
    await expect(janela).toHaveCount(0)
  }
})

test('Ver como é, nos jogos: a Ana vê antes de pescar; o mestre vê na ficha de cada jogo, com o "Testar sozinho" ou por que não dá', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(720_000)
  const selo = { x: 5 * GRADE + GRADE / 2, y: 5 * GRADE + GRADE / 2 }
  const jogos = [
    { jogo: 'pesca', nome: 'Poço do exemplo' },
    { jogo: 'tiro', nome: 'Barraca do exemplo' },
    { jogo: 'danca', nome: 'Baile do exemplo' },
    { jogo: 'alavanca', nome: 'Ponte do exemplo' },
    { jogo: 'bolha', nome: 'Clareira do exemplo' },
    { jogo: 'fogo', nome: 'Mata do exemplo' },
  ] as const
  const desafios = jogos.map(({ jogo, nome }, i) => {
    const novo = novoDesafio(`d-${jogo}`, jogo, jogo === 'pesca' ? { tipo: 'ponto', ...selo } : { tipo: 'ponto', x: selo.x + i * GRADE, y: GRADE / 2 })
    return { ...novo, nome, nomeProprio: true as const, minigame: novo.minigame.jogo === 'pesca' ? { ...novo.minigame, entrada: 'pino' as const } : novo.minigame }
  })
  const rede = await abrirAMesa(mestre, mapa({ desafios }))
  const ana = await aAnaEntra(mestre, rede, browser, baseURL)

  // A Ana: no convite, antes de pescar. Fechar no meio volta ao convite, com os lances inteiros.
  const noSelo = await naTelaDaAna(ana, selo)
  await ana.mouse.click(noSelo.x, noSelo.y)
  await ana.getByRole('button', { name: 'Pescar', exact: true }).click()
  const convite = ana.locator('.lb-pesca')
  await convite.getByRole('button', { name: 'Ver como é' }).click()
  const exemplo = ana.getByRole('dialog', { name: 'Ver como é' })
  await expect(exemplo).toContainText('Só um exemplo: não conta tentativa nem prêmio.')
  await expect(exemplo.locator('.lb-pesca')).toBeVisible({ timeout: 45_000 })
  await ana.waitForTimeout(2_500)
  await foto(ana, '9-pesca-na-tela-da-ana')
  await ana.keyboard.press('Escape')
  await expect(exemplo).toHaveCount(0)
  await expect(convite.getByRole('button', { name: 'Ir pescar' })).toBeVisible()

  // O mestre: na ficha de cada jogo da página Jogos.
  await mestre.evaluate(() => {
    const janela = window as unknown as { conferencias: number }
    janela.conferencias = 0
    window.addEventListener('message', (e: MessageEvent<unknown>) => {
      const recado = typeof e.data === 'string' ? e.data : (JSON.stringify(e.data) ?? '')
      if (recado.includes('"fogo"') && recado.includes('"hash"')) janela.conferencias += 1
    })
  })
  const livro = livroDoMestre(mestre)
  for (const { jogo, nome } of jogos) {
    await livro.getByRole('tab', { name: 'Jogos', exact: true }).click()
    // Da ficha de um jogo para a lista: o "Jogos" do alto da ficha (a aba já está na página).
    const paraALista = livro.getByRole('button', { name: /(^|para )Jogos$/ })
    if (await paraALista.isVisible()) await paraALista.click()
    await livro.getByRole('button', { name: new RegExp(nome) }).first().click()
    const ver = livro.getByRole('button', { name: 'Ver como é' })
    await ver.scrollIntoViewIfNeeded()
    if (jogo === 'alavanca' || jogo === 'bolha' || jogo === 'fogo') await expect(livro.getByText('Testar sozinho ainda não dá neste jogo')).toBeVisible()
    else await expect(livro.getByRole('button', { name: 'Testar sozinho' })).toBeEnabled()
    if (jogo === 'pesca') {
      const noSeloDela = livro.getByRole('radio', { name: 'O jogador começa no selo' })
      await cabeNaPagina(noSeloDela.locator('span'))
      await cabeNaPagina(noSeloDela)
      await foto(mestre, '9-como-comeca')
      await ver.scrollIntoViewIfNeeded()
    }
    await foto(mestre, `9-ficha-${jogo}`)
    await ver.click()
    const janela = mestre.getByRole('dialog', { name: 'Ver como é' })
    // A Bolha e o Fogo só pegavam o foco depois de carregar o jogo.
    if (jogo === 'bolha' || jogo === 'fogo') await mestre.waitForTimeout(12_000)
    await escNoMeio(mestre, janela, () => ver.click())
    await verAteOFim(mestre, janela, jogo)
    // Nenhum botão do jogo que não faz nada: só os da janela, fora o campo da pesca e as setas da dança, que são o jogo.
    await expect(janela.locator('.vce-palco button:not(.pz-campo, .dz-pad):visible')).toHaveCount(0)
    await expect(janela.getByRole('button', { name: 'Fechar' })).toHaveCount(1)
    // O Fogo confere a partida a cada 50 passos (5 s): sem isto, um exemplo que acabasse ainda carregando passaria.
    if (jogo === 'fogo') expect(await mestre.evaluate(() => (window as unknown as { conferencias: number }).conferencias), 'o Fogo jogou, não só carregou').toBeGreaterThan(0)
    await mestre.keyboard.press('Escape')
    await expect(janela, 'Esc no fim fecha').toHaveCount(0, { timeout: 2_000 })
    await foto(mestre, `9-depois-${jogo}`)
  }

  // "Testar sozinho": um clique e o jogo está na janela da Visão de jogador, sem chamar ninguém. A janela do desktop vira popup.
  await mestre.evaluate(() => {
    const tauri = Reflect.get(window, '__TAURI_INTERNALS__') as { invoke: (comando: string, args?: Record<string, unknown>) => Promise<unknown> }
    const antes = tauri.invoke
    tauri.invoke = async (comando, args) => {
      // A janela já aberta: o Rust a traz para a frente e responde que existe.
      if (comando === 'mostrar_visao_jogador') return true
      if (comando !== 'abrir_visao_jogador') return antes(comando, args)
      return window.open(`/visao-jogador.html?sessao=${encodeURIComponent(String(args?.sessao ?? ''))}`, 'visao', 'popup,width=1100,height=720') !== null
    }
  })
  let visao: Page | null = null
  for (const { jogo, nome } of jogos.slice(0, 3)) {
    await livro.getByRole('tab', { name: 'Jogos', exact: true }).click()
    const paraALista = livro.getByRole('button', { name: /(^|para )Jogos$/ })
    if (await paraALista.isVisible()) await paraALista.click()
    await livro.getByRole('button', { name: new RegExp(nome) }).first().click()
    if (visao === null) {
      const popup = mestre.context().waitForEvent('page')
      await livro.getByRole('button', { name: 'Testar sozinho' }).click()
      visao = await popup
    } else await livro.getByRole('button', { name: 'Testar sozinho' }).click()
    await expect(visao.locator(`.lb-${jogo}`), `${jogo}: o jogo abre sozinho na janela`).toBeVisible({ timeout: 45_000 })
    if (PRINTS !== '') await visao.screenshot({ path: `${PRINTS}/9-testar-sozinho-${jogo}.png` })
    // Sai deste jogo antes do próximo, como quem testa um depois do outro com a janela aberta.
    if (jogo === 'pesca') {
      await visao.getByRole('button', { name: 'Ir pescar' }).click()
      await sairDaPesca(visao)
    } else if (jogo === 'tiro') await visao.getByRole('button', { name: 'Agora não' }).click()
  }
})
