// SOM DO YOUTUBE NA SALA (pedido do dono, 23/12/2026: "colocar os meus efeitos sonoros do youtube e salvar"): só com
// cliques e arrasto. O mestre escolhe um som do YouTube da página Sons no "Som da sala" da Forja e outro no da Taverna;
// a Bia, com a Lara na Forja, toca a faixinha e ouve; sai, fecha a porta e ouve mais baixo; vai à Taverna e só o vídeo
// da Taverna toca (o da Forja desce até o silêncio e para antes). O vídeo que o dono não deixa tocar fora do YouTube
// deixa a sala muda, e o mestre lê o motivo. O mestre salva, sai, abre de novo, e a escolha está lá.
//
// COMO PROVA: a LAN de mentira (helpers/lanDeMentira.ts) e um player do YouTube de mentira, como em
// task-sons-youtube.spec.ts: o iframe de youtube-nocookie.com é servido pelo `page.route`, fala o mesmo protocolo de
// mensagens e conta cada comando que recebeu. Nada sai para o YouTube de verdade.
// MEDIR NÃO É OUVIR: a prova lê o vídeo e o volume pedidos ao player, nunca o som da caixa.
//
// COMO RODAR: LAB_PORTA=<porta> LAB_REUSA_SERVIDOR=1 LAB_NAVEGADOR=<chrome.exe> npx playwright test e2e/som-do-youtube-na-sala-jornada.spec.ts --workers=1
// Fotos: LAB_PRINTS=<pasta fora do repositório>
import { expect, test, type Page } from '@playwright/test'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import { bibliotecaDeSonsVazia, comEfeitoNovo, ehVideoDoYoutube, serializarBiblioteca } from '../src/lib/sons/biblioteca'
import type { MapData, Region, Token, Wall } from '../src/types/map'
import { esconderColunaDireita } from './helpers/colunaDireita'
import { fotoEm, naTela } from './helpers/corNaTela'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'
import { escolherNoArquivo } from './helpers/livroDoMestre'
import { pickTool } from './helpers/tools'

test.use({ trace: 'off', video: 'off', screenshot: 'only-on-failure' })

const AVENTURA = 'TESTE-CLAUDE Som do YouTube'
const PASTA = 'C:/appdata/maps/map_yt'
const G = 50
const TELA = { width: 1280, height: 800 }
const ESPERA = 10_000
const PRINTS = process.env.LAB_PRINTS ?? ''
const HOST_DO_PLAYER = 'https://www.youtube-nocookie.com'
/** A troca de um vídeo pelo outro: a descida, o pedido e a subida. */
const ASSENTAR_MS = 1_500

const FORJA = { nome: 'Forja quente', video: 'forja000001' }
const TAVERNA = { nome: 'Taverna cheia', video: 'taverna0001' }
/** O player de mentira responde 150 (o dono não deixa incorporar) a quem começa assim. */
const BLOQUEADO = { nome: 'Canção proibida', video: 'erro150abcd' }

/** O protocolo do embed, com um vídeo que não acaba durante o teste. */
const PLAYER_DE_MENTIRA = `<!doctype html><meta charset="utf-8"><title>player</title><script>
const origem = new URLSearchParams(location.search).get('origin');
let canal = null;
const mandar = (m) => parent.postMessage(JSON.stringify(Object.assign({ id: canal, channel: 'widget' }, m)), origem);
const tocar = () => {
  mandar({ event: 'onStateChange', info: 1 });
  mandar({ event: 'infoDelivery', info: { playerState: 1, duration: 600 } });
};
addEventListener('message', (e) => {
  if (e.origin !== origem || typeof e.data !== 'string') return;
  const m = JSON.parse(e.data);
  if (m.event === 'listening') { if (canal === null) { canal = m.id; mandar({ event: 'onReady' }); } return; }
  if (m.event !== 'command') return;
  mandar({ event: 'contou', info: { func: m.func, args: m.args } });
  if (m.func === 'loadVideoById') { if (String(m.args[0].videoId).indexOf('erro150') === 0) mandar({ event: 'onError', info: 150 }); else tocar(); }
  if (m.func === 'playVideo') tocar();
  if (m.func === 'pauseVideo') mandar({ event: 'onStateChange', info: 2 });
});
</script>`

declare global {
  interface Window {
    /** O que o app pediu ao player: cada linha diz o vídeo, o volume e se toca. */
    __doYoutube?: { video: string | null; volume: number; pedidos: string[] }
  }
}

/** Antes de abrir a página: o player de mentira no lugar do YouTube, e o resto do Google barrado. */
async function youtubeDeMentira(page: Page): Promise<void> {
  await page.route(/^https?:[/][/][^/]*(youtube|ytimg|google|gstatic)[^/]*[/]/, (rota) => rota.abort())
  await page.route(`${HOST_DO_PLAYER}/embed/**`, (rota) => rota.fulfill({ status: 200, contentType: 'text/html', body: PLAYER_DE_MENTIRA }))
  await page.addInitScript((host) => {
    const agora: NonNullable<Window['__doYoutube']> = { video: null, volume: 0, pedidos: [] }
    window.__doYoutube = agora
    window.addEventListener('message', (evento) => {
      if (evento.origin !== host || typeof evento.data !== 'string') return
      const dado: unknown = JSON.parse(evento.data)
      if (typeof dado !== 'object' || dado === null || Reflect.get(dado, 'event') !== 'contou') return
      const { func, args }: { func: string; args: unknown[] } = Reflect.get(dado, 'info')
      if (func === 'setVolume') agora.volume = Number(args[0])
      if (func === 'pauseVideo') {
        agora.pedidos.push(`para ${agora.video} em ${agora.volume}`)
        agora.video = null
      }
      if (func === 'loadVideoById') {
        const pedido = args[0]
        agora.video = typeof pedido === 'object' && pedido !== null ? String(Reflect.get(pedido, 'videoId')) : null
        agora.pedidos.push(`toca ${agora.video}`)
      }
    })
  }, HOST_DO_PLAYER)
}

const noPlayer = (page: Page) => page.evaluate(() => window.__doYoutube ?? { video: null, volume: 0, pedidos: [] })
const videoDela = (page: Page) => async () => (await noPlayer(page)).video
const playersNaPagina = (page: Page) => page.locator('iframe[title="Som do YouTube"]')

function biblioteca(): string {
  let atual = bibliotecaDeSonsVazia()
  for (const { nome, video } of [FORJA, TAVERNA, BLOQUEADO]) {
    if (!ehVideoDoYoutube(video)) throw new Error(`${video} não é id de vídeo`)
    const passo = comEfeitoNovo(atual, { nome, fonte: { tipo: 'youtube', video }, loop: true }, `som_${video}`)
    if (passo === null) throw new Error(`${nome} não entrou na biblioteca`)
    atual = passo.biblioteca
  }
  return serializarBiblioteca(atual)
}

interface Ponto {
  x: number
  y: number
}

const X_DA_FORJA = 6 * G
const X_DA_TAVERNA = 14 * G
const LINHA_DAS_PORTAS = 4.5 * G
const NA_FORJA: Ponto = { x: 3.5 * G, y: LINHA_DAS_PORTAS }
const FORA_DA_FORJA: Ponto = { x: 7.5 * G, y: LINHA_DAS_PORTAS }
const JUNTO_DA_TAVERNA: Ponto = { x: 12.5 * G, y: LINHA_DAS_PORTAS }
const NA_TAVERNA: Ponto = { x: 17.5 * G, y: LINHA_DAS_PORTAS }

const sala = (id: string, nome: string, x1: number, x2: number): Region => ({
  id,
  tag: 'sala',
  fillColor: '#5a4a3a',
  fillPattern: 'solid',
  data: {},
  room: { shape: 'rect', name: nome },
  points: [{ x: x1, y: 0 }, { x: x2, y: 0 }, { x: x2, y: 10 * G }, { x: x1, y: 10 * G }],
})

/** A parede de cima a baixo com a porta aberta no meio. */
const paredeComPorta = (id: string, x: number): Wall[] => {
  const trecho = (parte: string, y1: number, y2: number, door: Wall['door']): Wall => ({ id: `${id}-${parte}`, x1: x, y1, x2: x, y2, blocksLight: true, blocksMove: true, door })
  return [trecho('cima', 0, 4 * G, null), trecho('porta', 4 * G, 5 * G, { open: true, locked: false, kind: 'normal' }), trecho('baixo', 5 * G, 10 * G, null)]
}

function disco(): Record<string, string> {
  const lara: Token = { id: 'tok-lara', characterId: null, name: 'Lara', ...NA_FORJA, size: 1, image: null, color: '#3cff00' }
  const mapa: MapData = {
    ...createEmptyMap('map_yt', AVENTURA, 20, 10, G),
    regions: [sala('r-forja', 'Forja', 0, X_DA_FORJA), sala('r-corredor', 'Corredor', X_DA_FORJA, X_DA_TAVERNA), sala('r-taverna', 'Taverna', X_DA_TAVERNA, 20 * G)],
    walls: [...paredeComPorta('w-forja', X_DA_FORJA), ...paredeComPorta('w-taverna', X_DA_TAVERNA)],
    tokens: [lara],
  }
  const aventura = { version: 1, id: 'adv_yt', name: AVENTURA, startSceneId: 'scene_yt', scenes: [{ id: 'scene_yt', name: AVENTURA, file: 'map.json' }] }
  return {
    [`${PASTA}/map.json`]: serializeMap(mapa),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/sons/sons.json': biblioteca(),
  }
}

/** O clique na sala, num canto vazio dela, e a ficha "Som da sala" aberta. */
async function abrirSomDaSala(mestre: Page, x: number, nome: string): Promise<void> {
  const p = await naTela(mestre, x, 8 * G)
  await mestre.mouse.click(p.x, p.y)
  await expect(mestre.getByRole('textbox', { name: 'Nome', exact: true })).toHaveValue(nome)
  const ficha = mestre.getByRole('button', { name: /^Som da sala/ })
  await expect(ficha).toBeVisible()
  if ((await ficha.getAttribute('aria-expanded')) !== 'true') await ficha.click()
}

/** Escolhe um som do YouTube na lista "Qual som", pelo nome que ele tem na página Sons. */
async function escolherSom(mestre: Page, { nome }: { nome: string }): Promise<void> {
  const fazSom = mestre.getByRole('checkbox', { name: 'Faz som', exact: true })
  if (!(await fazSom.isChecked())) await fazSom.check()
  await mestre.getByLabel('Qual som').selectOption({ label: `${nome} (YouTube)` })
}

/** A Bia arrasta a Lara. */
async function andar(jogadora: Page, de: Ponto, ate: Ponto): Promise<void> {
  const a = await naTela(jogadora, de.x, de.y)
  const b = await naTela(jogadora, ate.x, ate.y)
  await jogadora.mouse.move(a.x, a.y)
  await jogadora.mouse.down()
  await jogadora.mouse.move(b.x, b.y, { steps: 16 })
  await jogadora.waitForTimeout(200)
  await jogadora.mouse.up()
}

test.afterEach(async () => {
  await fecharAsJogadoras()
})

test('Som do YouTube na sala: o mestre escolhe e salva, a Bia ouve um por vez, e atrás da porta mais baixo', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(240_000)
  mestre.setDefaultTimeout(15_000)
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  await youtubeDeMentira(mestre)
  // Um binário qualquer: só com ele o disco de mentira responde o tamanho da biblioteca de sons (`stat`).
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(), binarios: { 'C:/appdata/midia/vazio.bin': [0] }, aventura: AVENTURA, codigo: 'SOM0YT', guardaAsGravacoes: true })
  const jogadora = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-bia', nome: 'Bia', viewport: TELA, espera: ESPERA, antesDeAbrir: youtubeDeMentira })
  jogadora.setDefaultTimeout(15_000)
  await expect.poll(() => mestre.locator('#lb-rail-panel-room').innerText(), { timeout: ESPERA }).toContain('Bia')
  await mestreAtribui(mestre, 'Bia', 'Lara')
  await expect(jogadora.locator('.pp-sons-porta'), 'antes de o mestre ligar, nada chega').toHaveAttribute('data-sons', '0', { timeout: ESPERA })

  // 1) O mestre escolhe os sons das duas salas na lista "Qual som", e ouve um deles neste computador.
  await esconderColunaDireita(mestre)
  await pickTool(mestre, 'Selecionar')
  await abrirSomDaSala(mestre, 2 * G, 'Forja')
  await escolherSom(mestre, FORJA)
  await expect(mestre.getByText('Som do YouTube: atrás da porta ele só fica mais baixo, sem abafar.')).toBeVisible()
  await mestre.getByRole('button', { name: 'Ouvir', exact: true }).click()
  await expect.poll(videoDela(mestre), { timeout: ESPERA, message: 'o "Ouvir" toca o vídeo no computador do mestre' }).toBe(FORJA.video)
  await fotoEm(PRINTS, mestre, '1-mestre-escolhe-o-som-da-forja')
  await mestre.getByRole('button', { name: 'Parar', exact: true }).click()
  await abrirSomDaSala(mestre, 18 * G, 'Taverna')
  await escolherSom(mestre, TAVERNA)

  // 2) A Bia, com a Lara na Forja: a faixinha pede o toque, e só depois dele o vídeo da Forja toca.
  const faixa = jogadora.getByRole('button', { name: 'Toque para ouvir' })
  await expect(faixa).toBeVisible({ timeout: ESPERA })
  expect((await noPlayer(jogadora)).pedidos, 'nada do YouTube antes do toque').toEqual([])
  await faixa.click()
  await expect(faixa).toBeHidden()
  await expect.poll(videoDela(jogadora), { timeout: ESPERA }).toBe(FORJA.video)
  await jogadora.waitForTimeout(ASSENTAR_MS)
  const dentro = (await noPlayer(jogadora)).volume
  expect(dentro, 'na sala, o som inteiro').toBeGreaterThan(5)

  // 3) Ela sai da Forja e fecha a porta: o mesmo vídeo, mais baixo; a tela não promete "abafado".
  await jogadora.getByRole('button', { name: 'Fechar painel' }).click()
  await andar(jogadora, NA_FORJA, FORA_DA_FORJA)
  await jogadora.waitForTimeout(ASSENTAR_MS)
  const portaAberta = (await noPlayer(jogadora)).volume
  const porta = await naTela(jogadora, X_DA_FORJA, LINHA_DAS_PORTAS)
  await jogadora.mouse.click(porta.x, porta.y)
  await expect.poll(async () => (await noPlayer(jogadora)).volume, { timeout: ESPERA, message: 'com a porta fechada, mais baixo' }).toBeLessThan(portaAberta)
  await jogadora.waitForTimeout(ASSENTAR_MS)
  const portaFechada = await noPlayer(jogadora)
  expect(portaFechada.video).toBe(FORJA.video)
  expect(portaFechada.volume).toBeGreaterThan(0)
  await expect(jogadora.locator('.pp-sons-porta__som')).toHaveAttribute('data-abafado', 'nao')
  await fotoEm(PRINTS, jogadora, '2-bia-atras-da-porta-fechada')

  // 4) Na Taverna, só o vídeo dela: o da Forja desceu até o silêncio e parou antes de o outro abrir.
  await andar(jogadora, FORA_DA_FORJA, JUNTO_DA_TAVERNA)
  await jogadora.waitForTimeout(ASSENTAR_MS)
  await andar(jogadora, JUNTO_DA_TAVERNA, NA_TAVERNA)
  await expect.poll(videoDela(jogadora), { timeout: ESPERA }).toBe(TAVERNA.video)
  await jogadora.waitForTimeout(ASSENTAR_MS)
  const naTaverna = await noPlayer(jogadora)
  expect(naTaverna.pedidos, 'uma troca só, sem os dois juntos').toEqual([`toca ${FORJA.video}`, `para ${FORJA.video} em 0`, `toca ${TAVERNA.video}`])
  expect(naTaverna.volume).toBeGreaterThan(5)
  await expect(playersNaPagina(jogadora), 'um player só na página dela').toHaveCount(1)
  await expect(jogadora.locator('.pp-sons-porta')).toHaveAttribute('data-sons', '1')

  // 5) O vídeo que não deixa tocar fora do YouTube: a sala cala e o mestre lê o motivo ao lado de "Qual som".
  await escolherSom(mestre, BLOQUEADO)
  await expect(mestre.getByText('Não tocou na tela de Bia: este vídeo não deixa tocar fora do YouTube. Escolha outro.').first()).toBeVisible({ timeout: ESPERA })
  await fotoEm(PRINTS, mestre, '3-mestre-le-por-que-nao-tocou')
  await escolherSom(mestre, TAVERNA)
  await expect.poll(videoDela(jogadora), { timeout: ESPERA, message: 'com o vídeo bom de volta, a sala toca de novo' }).toBe(TAVERNA.video)

  // 6) Salva, sai e abre de novo: a escolha está lá, na sala dela.
  await escolherNoArquivo(mestre, 'Voltar ao início')
  await mestre.getByRole('alertdialog').getByRole('button', { name: 'Salvar e sair' }).click()
  await mestre.getByRole('button', { name: /Carregar Mapa existente/ }).click()
  await mestre.getByRole('button', { name: new RegExp(AVENTURA) }).click()
  await mestre.waitForSelector('canvas[data-camera]')
  await esconderColunaDireita(mestre)
  await pickTool(mestre, 'Selecionar')
  await abrirSomDaSala(mestre, 2 * G, 'Forja')
  await expect(mestre.getByLabel('Qual som').locator('option:checked')).toHaveText(`${FORJA.nome} (YouTube)`)
  await abrirSomDaSala(mestre, 18 * G, 'Taverna')
  await expect(mestre.getByLabel('Qual som').locator('option:checked')).toHaveText(`${TAVERNA.nome} (YouTube)`)
  await fotoEm(PRINTS, mestre, '4-mestre-reabriu-e-a-escolha-ficou')
})
