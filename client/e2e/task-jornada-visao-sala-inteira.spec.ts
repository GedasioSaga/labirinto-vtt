// JORNADA DE USUÁRIO — "que estranho, o jogador consegue ver o bloco da
// esquerda mas não o da direita".
//
// Escrita para SAIR VERMELHA no código de hoje. Nenhum arquivo de produção é
// tocado por ela.
//
// A DOR (print do usuário): duas salas do MESMO tamanho, uma de cada lado de um
// corredor, olhadas do mesmo jeito. Na tela do jogador uma aparece inteira e a
// outra sai mordida, com a borda em degraus. É a memória: o que o jogador já
// viu não é guardado pelo contorno do que ele viu, e sim por CÉLULAS
// (`lib/exploration.ts:41-51`, célula = max(8, grade/4) = 16 px de mundo aqui),
// marcadas só quando a célula cabe INTEIRA dentro do anel de visão
// (`markRings`, `lib/exploration.ts:184-228`). Na hora de desenhar, a memória
// vira RETÂNGULO de célula (`player/PlayerView.tsx:305-346`, `knownMask.rect`),
// não o contorno da sala nem o contorno da visão. Resultado: some uma faixa de
// até uma célula em toda a volta do que foi visto, e a borda vira escadinha.
//
// O CONTRATO QUE ESTA JORNADA COBRA: o que o jogador VIU fica lembrado
// INTEIRO, com a mesma borda. E duas salas olhadas do mesmo jeito aparecem
// igualmente completas na tela dele.
//
// COMO A PROVA É FEITA — SÓ PIXEL DA TELA DO JOGADOR. Foto do `<canvas>` do
// player, decodificada no próprio navegador, e conta de pixel aceso dentro do
// retângulo de cada sala. `mapStore`, `PlayerMemory` e `data-explored-cells`
// não são lidos em lugar nenhum: são números que o app escreve sobre si mesmo,
// não o que o olho do jogador vê. A régua de mundo→tela é a câmera que o
// próprio canvas publica (`data-camera`), e a foto a confere a cada passo: o
// token azul tem de aparecer onde ela diz (`andarAte`), senão o teste para. O
// jogador desliga "Câmera segue minha ficha" e afasta o mapa antes de andar:
// com a câmera parada, as três fotos medem o mesmo retângulo da tela.
//
// POR QUE A COMPARAÇÃO É JUSTA. O raio de visão é encolhido para 250 px pelo
// próprio controle do mestre ("Raio de visão", RoomPanel.tsx), então de fora
// cada sala aparece por um pedaço só — e esse pedaço é fotografado NO MOMENTO
// em que o jogador está mais perto dela do que jamais estará. Tudo o que ele vê
// daquela sala em qualquer outro instante da jornada cabe dentro dessa foto
// (mesma coluna, mais longe = menos visão). Logo, a memória do fim não pode ser
// MAIOR que a foto ao vivo; o teste cobra que ela também não seja menor.
//
// GESTO REAL em todo passo: o mestre desenha as salas com
// move → down → vários move → PAUSA → up; o jogador anda arrastando o próprio
// token no canvas dele, e a tela dele é que diz se o token chegou. Nada de
// `dispatchEvent`, nada de escrever na store de ninguém. O mapa que o jogador
// recebe vem do caminho de produção inteiro: editor → `net/hostBridge.ts`
// (sessão real do mestre, névoa real de `lib/fogFilter.ts`) → WebSocket →
// `player/main.tsx`.
//
// CONTROLES POSITIVOS (todo teto numérico tem um):
//  a. pedaço do mapa onde o token nunca chegou perto → a régua devolve ~0%
//     aceso. Se devolvesse número alto, ela estaria contando fundo/moldura e
//     nenhum teto daqui valeria nada;
//  b. as duas fotos ao vivo têm de cair entre 25% e 90% do recorte: nem
//     saturada (aí qualquer memória passaria) nem vazia (aí não haveria o que
//     lembrar);
//  c. a mesma régua de escadinha roda na foto AO VIVO da mesma sala: a borda da
//     visão é o teto contra o qual a borda da memória é cobrada;
//  d. os recortes medidos não podem encostar no painel do jogador, que flutua
//     sobre o canvas — senão pixel de interface entraria na conta.
import { test, expect, type Page, type WebSocketRoute } from '@playwright/test'
import { enterEditor } from './helpers/enterEditor'
import { installTauriFsStub } from './helpers/tauriFsStub'

// Disco da máquina apertado: nada de trace nem vídeo por causa desta jornada.
test.use({ trace: 'off', video: 'off' })

const CODE = 'SALAS1'
/** Viewport do playwright.config.ts. */
const VIEW = { width: 1280, height: 800 }
/** Raio que o mestre escolhe no painel Jogo (VISION_RADIUS_MIN 50 + 4 passos de 50). */
const RAIO = 250

/**
 * Geometria, em px do canvas do EDITOR — que, com a câmera 1:1 do Ctrl+0, é px
 * de mundo. As duas salas têm exatamente 320 x 256 (cantos em múltiplos de 64: o
 * encaixe não mexe), uma de cada lado do corredor. Tudo cabe entre o livro do
 * mestre (até x~330) e a lombada do livro da mesa (x~1216), abaixo do nome do
 * mapa (y~58) e acima da barra de ferramentas (y~690). Na tela do jogador, o
 * painel flutua sobre o canvas (o controle positivo (d) confere).
 */
const SALA_E = { x0: 384, y0: 64, x1: 704, y1: 320 }
const SALA_D = { x0: 832, y0: 64, x1: 1152, y1: 320 }
/** Onde o token novo nasce: o centro da área livre do editor a 100%. */
const BERCO = { x: 672, y: 416 }
/** Para onde o mestre leva o token antes de abrir a mesa: a mais de 250 px das duas salas. */
const PARTIDA = { x: 800, y: 608 }
/**
 * Aproximação máxima de cada sala: é daqui que sai a foto "ao vivo" dela. O
 * jogador só entra com o token na PARTIDA, então nenhum quadro anterior mostrou
 * mais da sala do que estas fotos.
 */
const PERTO_E = { x: (SALA_E.x0 + SALA_E.x1) / 2, y: 416 }
const PERTO_D = { x: (SALA_D.x0 + SALA_D.x1) / 2, y: 416 }
/** Fundo do corredor: a mais de 250 px das duas salas, então as duas viram memória pura. */
const LONGE_E = { x: PERTO_E.x, y: 736 }
const LONGE_D = { x: PERTO_D.x, y: 736 }
/** Canto do mapa onde o token nunca chegou perto. */
const NUNCA_VISTO = { x0: 640, y0: 1010, x1: 760, y1: 1160 }
/** Escala máxima da tela do jogador para as duas salas e o canto escuro caberem juntos, fora do painel. */
const ESCALA_AFASTADA = 0.6
/** Distância entre o painel do jogador e a sala da esquerda, em px de CSS. */
const FOLGA_DO_PAINEL = 30

/** Margem para dentro das paredes, para o recorte não medir a própria linha da parede. */
const RECUO = 10
/** Luminância mínima para o pixel contar como "conhecido". Névoa fechada é preto puro (alfa 1). */
const LIMIAR_DE_LUZ = 10
/** Salto de borda, em px de CSS, que já é degrau de célula e não curva de visão. */
const SALTO_DE_DEGRAU = 4
/** O Pixi pinta no rAF seguinte; o snapshot ainda faz a volta pela rede falsa. */
const PINTURA_MS = 400
/** Um humano não solta o botão no mesmo quadro do último movimento. */
const PAUSA_ANTES_DE_SOLTAR_MS = 120

type Retangulo = { x0: number; y0: number; x1: number; y1: number }
type Ponto = { x: number; y: number }

/** Régua mundo→tela: a câmera publicada pelo canvas. */
interface Regua {
  origem: Ponto
  escala: number
}

interface Medida {
  /** Fração de pixels acesos (conhecidos) dentro do recorte, de 0 a 1. */
  aceso: number
  /** Colunas em que a borda de cima do aceso salta 4 px de CSS ou mais: a escadinha. */
  degraus: number
  /** Maior salto da borda de cima entre colunas vizinhas, em px de CSS. */
  maiorSalto: number
}

/** O que `locator.screenshot()` devolve — sem @types/node no tsconfig dos e2e. */
type Foto = Awaited<ReturnType<ReturnType<Page['locator']>['screenshot']>>

/** O canvas do MAPA: o dado 3D tem canvas só dele. */
function canvasDoMapa(page: Page) {
  return page.locator('canvas[data-camera]').first()
}

async function caixaDoCanvas(page: Page) {
  const box = await canvasDoMapa(page).boundingBox()
  if (!box) throw new Error('canvas sem bounding box')
  return box
}

async function fotografar(page: Page): Promise<string> {
  const foto: Foto = await canvasDoMapa(page).screenshot()
  return foto.toString('base64')
}

/** Caixa do painel flutuante do jogador, em px de CSS dentro do canvas. */
async function caixaDoPainel(page: Page): Promise<Retangulo> {
  const painel = await page.getByRole('complementary', { name: 'Painel do jogador' }).boundingBox()
  const canvas = await caixaDoCanvas(page)
  if (!painel) throw new Error('painel do jogador sem bounding box')
  return {
    x0: painel.x - canvas.x,
    y0: painel.y - canvas.y,
    x1: painel.x - canvas.x + painel.width,
    y1: painel.y - canvas.y + painel.height,
  }
}

function cruza(a: Retangulo, b: Retangulo): boolean {
  return a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1
}

/**
 * Lê da foto o centro do token azul do próprio jogador.
 *
 * Token: 0x3b82f6 (`OWN_TOKEN_COLOR`). Pixel dentro da caixa do painel é
 * ignorado: o rádio "Heroi" do painel é do mesmo azul e puxaria o centro.
 */
async function lerToken(page: Page, b64: string, painel: Retangulo): Promise<Ponto | null> {
  const box = await caixaDoCanvas(page)
  return page.evaluate(
    async ({ foto, painel: semPainel, larguraCss }) => {
      const blob = await (await fetch(`data:image/png;base64,${foto}`)).blob()
      const bmp = await createImageBitmap(blob)
      const canvas2d = document.createElement('canvas')
      canvas2d.width = bmp.width
      canvas2d.height = bmp.height
      const ctx = canvas2d.getContext('2d')
      if (!ctx) throw new Error('sem contexto 2d para ler a foto')
      ctx.drawImage(bmp, 0, 0)
      const { data, width, height } = ctx.getImageData(0, 0, bmp.width, bmp.height)
      const escalaFoto = bmp.width / larguraCss

      let somaX = 0
      let somaY = 0
      let n = 0
      for (let y = 0; y < height; y += 1) {
        const yCss = y / escalaFoto
        for (let x = 0; x < width; x += 1) {
          const xCss = x / escalaFoto
          if (xCss >= semPainel.x0 && xCss <= semPainel.x1 && yCss >= semPainel.y0 && yCss <= semPainel.y1) continue
          const i = (y * width + x) * 4
          const r = data[i]
          const g = data[i + 1]
          const b = data[i + 2]
          if (b > 170 && b - r > 60 && b - g > 40) {
            somaX += x
            somaY += y
            n += 1
          }
        }
      }

      return n === 0 ? null : { x: somaX / n / escalaFoto, y: somaY / n / escalaFoto }
    },
    { foto: b64, painel, larguraCss: box.width },
  )
}

/** A régua de agora: espera a câmera parar (o zoom é animado) e lê origem e escala dela. */
async function reguaDe(page: Page): Promise<Regua> {
  let camera = ''
  await expect
    .poll(
      async () => {
        const agora = (await canvasDoMapa(page).getAttribute('data-camera')) ?? ''
        const parada = agora !== '' && agora === camera
        camera = agora
        return parada
      },
      { intervals: [300], timeout: 10_000, message: 'a câmera do mapa não parou' },
    )
    .toBe(true)
  const [x, y, escala] = camera.split(' ').map(Number)
  return { origem: { x, y }, escala }
}

/** O jogador afasta o mapa no botão "−" até as duas salas e o canto escuro caberem na tela. */
async function afastarOMapa(page: Page): Promise<void> {
  for (let toque = 0; toque < 6 && (await reguaDe(page)).escala > ESCALA_AFASTADA; toque += 1) {
    await page.getByRole('button', { name: 'Afastar', exact: true }).click()
  }
  expect((await reguaDe(page)).escala, 'o botão "Afastar" deveria diminuir o mapa do jogador').toBeLessThanOrEqual(ESCALA_AFASTADA)
}

/** O jogador puxa o mapa para a direita, pelo chão escuro, até a sala da esquerda sair de trás do painel. */
async function puxarOMapaParaForaDoPainel(page: Page, painel: Retangulo): Promise<void> {
  const box = await caixaDoCanvas(page)
  const regua = await reguaDe(page)
  const falta = painel.x1 + FOLGA_DO_PAINEL - paraTela(regua, { x: SALA_E.x0, y: SALA_E.y0 }).x
  if (falta <= 0) return
  const pega = paraTela(regua, { x: (NUNCA_VISTO.x0 + NUNCA_VISTO.x1) / 2, y: (NUNCA_VISTO.y0 + NUNCA_VISTO.y1) / 2 })
  await arrastar(page, { x: box.x + pega.x, y: box.y + pega.y }, { x: box.x + pega.x + falta, y: box.y + pega.y })
}

function paraTela(regua: Regua, p: Ponto): Ponto {
  return { x: regua.origem.x + p.x * regua.escala, y: regua.origem.y + p.y * regua.escala }
}

function recorteNaTela(regua: Regua, r: Retangulo, recuo = 0): Retangulo {
  const a = paraTela(regua, { x: r.x0 + recuo, y: r.y0 + recuo })
  const b = paraTela(regua, { x: r.x1 - recuo, y: r.y1 - recuo })
  return { x0: a.x, y0: a.y, x1: b.x, y1: b.y }
}

/**
 * Régua de pixel: dentro de cada recorte conta o que está aceso e mede a borda
 * DE CIMA do aceso, coluna a coluna. Borda de visão é curva e anda de 1 px por
 * coluna; borda de célula anda em degraus de 16 px de mundo. Nenhum estado do
 * app entra nesta conta — só a imagem que o jogador vê.
 */
async function medir(page: Page, b64: string, recortes: Retangulo[]): Promise<Medida[]> {
  const box = await caixaDoCanvas(page)
  return page.evaluate(
    async ({ foto, recortes: rects, larguraCss, limiar, saltoDeDegrau }) => {
      const blob = await (await fetch(`data:image/png;base64,${foto}`)).blob()
      const bmp = await createImageBitmap(blob)
      const canvas2d = document.createElement('canvas')
      canvas2d.width = bmp.width
      canvas2d.height = bmp.height
      const ctx = canvas2d.getContext('2d')
      if (!ctx) throw new Error('sem contexto 2d para ler a foto')
      ctx.drawImage(bmp, 0, 0)
      const { data, width, height } = ctx.getImageData(0, 0, bmp.width, bmp.height)
      const escalaFoto = bmp.width / larguraCss
      const luz = (px: number, py: number): number => {
        if (px < 0 || px >= width || py < 0 || py >= height) return 0
        const i = (py * width + px) * 4
        return 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]
      }
      return rects.map((r) => {
        const px0 = Math.round(r.x0 * escalaFoto)
        const px1 = Math.round(r.x1 * escalaFoto)
        const py0 = Math.round(r.y0 * escalaFoto)
        const py1 = Math.round(r.y1 * escalaFoto)
        let acesos = 0
        let total = 0
        let degraus = 0
        let maiorSalto = 0
        let anterior: number | null = null
        for (let px = px0; px < px1; px += 1) {
          let borda: number | null = null
          for (let py = py0; py < py1; py += 1) {
            total += 1
            if (luz(px, py) > limiar) {
              acesos += 1
              if (borda === null) borda = py
            }
          }
          if (borda === null) {
            anterior = null
            continue
          }
          if (anterior !== null) {
            const salto = Math.abs(borda - anterior) / escalaFoto
            if (salto > maiorSalto) maiorSalto = salto
            if (salto >= saltoDeDegrau) degraus += 1
          }
          anterior = borda
        }
        return { aceso: total === 0 ? 0 : acesos / total, degraus, maiorSalto: Math.round(maiorSalto * 10) / 10 }
      })
    },
    { foto: b64, recortes, larguraCss: box.width, limiar: LIMIAR_DE_LUZ, saltoDeDegrau: SALTO_DE_DEGRAU },
  )
}

/** Arrasto de ponteiro de verdade, com pausa antes de soltar. */
async function arrastar(page: Page, de: Ponto, ate: Ponto, passos = 14): Promise<void> {
  await page.mouse.move(de.x, de.y)
  await page.mouse.down()
  await page.mouse.move(ate.x, ate.y, { steps: passos })
  await page.waitForTimeout(PAUSA_ANTES_DE_SOLTAR_MS)
  await page.mouse.up()
  await page.waitForTimeout(PINTURA_MS)
}

/** Onde a foto mostra o token do jogador e qual é a régua mundo→tela. */
async function olhar(page: Page, painel: Retangulo): Promise<{ regua: Regua; token: Ponto }> {
  const regua = await reguaDe(page)
  const token = await lerToken(page, await fotografar(page), painel)
  if (token === null) throw new Error('o token azul do jogador não está desenhado na tela dele')
  return { regua, token }
}

/** O jogador arrasta o PRÓPRIO token até o destino; a tela dele confirma que o token chegou. */
async function andarAte(page: Page, painel: Retangulo, destino: Ponto, onde: string): Promise<void> {
  const box = await caixaDoCanvas(page)
  const antes = await olhar(page, painel)
  const alvo = paraTela(antes.regua, destino)
  await arrastar(page, { x: box.x + antes.token.x, y: box.y + antes.token.y }, { x: box.x + alvo.x, y: box.y + alvo.y })
  await expect
    .poll(
      async () => {
        const agora = await olhar(page, painel)
        const mira = paraTela(agora.regua, destino)
        return Math.round(Math.hypot(agora.token.x - mira.x, agora.token.y - mira.y))
      },
      { timeout: 20_000, message: `o token do jogador não chegou em ${onde} pelo arrasto` },
    )
    .toBeLessThan(12)
  await page.waitForTimeout(PINTURA_MS)
}

type EventoTauri = { event: string; id: number; payload: unknown }
type HandlerTauri = (evento: EventoTauri) => void
type JanelaDoMestre = {
  isTauri: boolean
  __emitTauri: (event: string, payload: unknown) => void
  __jornadaNetSend: (payload: { clientId: string; msg: unknown }) => void
  __TAURI_INTERNALS__: {
    invoke: (cmd: string, args?: unknown, options?: { headers?: Record<string, string> }) => Promise<unknown>
    transformCallback: (cb: HandlerTauri) => number
  }
}

/**
 * Transporte do mestre (`net_*` / `net:*`) falsificado por cima do stub de
 * Tauri, como em `task-jornada-entrada-jogador.spec.ts`. O que corre por dentro
 * — sessão do mestre, recorte de névoa, memória do jogador — é o código de
 * produção; só o cano entre as duas abas é do teste.
 */
async function mestreNoTauri(page: Page, aoEnviar: (msg: unknown) => void): Promise<void> {
  await installTauriFsStub(page)
  await page.exposeFunction('__jornadaNetSend', (payload: { clientId: string; msg: unknown }) => aoEnviar(payload.msg))
  await page.addInitScript((codigo: string) => {
    const alvo = window as unknown as JanelaDoMestre
    const internals = alvo.__TAURI_INTERNALS__
    const base = internals.invoke.bind(internals)
    const callbacks = new Map<number, HandlerTauri>()
    const ouvintes = new Map<number, { event: string; handler: HandlerTauri }>()
    let proximoId = 1
    alvo.isTauri = true // sem isto o App fica no modo navegador, sem as abas Mapa | Jogo
    alvo.__emitTauri = (event, payload) => {
      for (const [id, ouvinte] of ouvintes) if (ouvinte.event === event) ouvinte.handler({ event, id, payload })
    }
    internals.transformCallback = (cb: HandlerTauri) => {
      const id = proximoId
      proximoId += 1
      callbacks.set(id, cb)
      return id
    }
    internals.invoke = async (cmd, args, options) => {
      const a = (args ?? {}) as Record<string, unknown>
      switch (cmd) {
        case 'net_start_room':
          return { code: codigo, urls: ['http://192.168.0.7:1420/player.html'], qrSvg: '<svg xmlns="http://www.w3.org/2000/svg"></svg>' }
        case 'net_send':
          alvo.__jornadaNetSend({ clientId: String(a.clientId), msg: a.msg })
          return null
        case 'net_kick':
        case 'net_stop_room':
          return null
        case 'plugin:event|listen': {
          const id = Number(a.handler)
          const cb = callbacks.get(id)
          if (cb) ouvintes.set(id, { event: String(a.event), handler: cb })
          return id
        }
        case 'plugin:event|unlisten':
          ouvintes.delete(Number(a.eventId))
          return null
        default:
          return base(cmd, args, options)
      }
    }
  }, CODE)
}

async function ferramenta(page: Page, label: string): Promise<void> {
  await page.getByRole('button', { name: label, exact: true }).click()
}

function botaoDeSelecao(page: Page) {
  return page.getByRole('button', { name: /Apagar|Nada selecionado/ })
}

test('duas salas olhadas do mesmo jeito: o que o jogador viu tem de ficar lembrado inteiro, com a mesma borda', async ({
  page,
  context,
}) => {
  // Duas abas com Pixi/WebGL, mapa 1920x1280 e leitura de foto pixel a pixel.
  test.setTimeout(240_000)
  // Só a página do JOGADOR: é a tela medida. Exceção do lado do mestre vem do
  // cano falso de Tauri deste teste (unlisten), não do app.
  const errosDoJogador: string[] = []

  let socket: WebSocketRoute | null = null
  await mestreNoTauri(page, (msg) => {
    if (socket !== null) socket.send(JSON.stringify(msg))
  })
  await enterEditor(page)
  // O editor abre com o mapa inteiro encaixado: Ctrl+0 volta à câmera 1:1 desta geometria.
  await page.keyboard.press('Control+0')
  await expect(page.getByRole('button', { name: 'Zoom: 100%', exact: true })).toBeVisible()
  const box = await caixaDoCanvas(page)
  const noCanvas = (p: Ponto): Ponto => ({ x: box.x + p.x, y: box.y + p.y })
  const fotos = `${test.info().project.outputDir}/visao-sala-inteira`

  // 1. O mestre desenha as DUAS salas, do mesmo tamanho, uma de cada lado do corredor.
  await ferramenta(page, 'Sala')
  await arrastar(page, noCanvas({ x: SALA_E.x0, y: SALA_E.y0 }), noCanvas({ x: SALA_E.x1, y: SALA_E.y1 }))
  await ferramenta(page, 'Sala')
  await arrastar(page, noCanvas({ x: SALA_D.x0, y: SALA_D.y0 }), noCanvas({ x: SALA_D.x1, y: SALA_D.y1 }))

  // 2. Abre o lado de baixo de cada sala (é por ali que o jogador olha):
  //    a borracha apaga a parede de baixo com um clique em cima dela.
  await ferramenta(page, 'Borracha')
  await page.mouse.click(box.x + (SALA_E.x0 + SALA_E.x1) / 2, box.y + SALA_E.y1)
  await page.mouse.click(box.x + (SALA_D.x0 + SALA_D.x1) / 2, box.y + SALA_D.y1)
  await ferramenta(page, 'Selecionar')
  for (const sala of [SALA_E, SALA_D]) {
    await page.mouse.click(box.x + (sala.x0 + sala.x1) / 2, box.y + sala.y1)
    await expect(botaoDeSelecao(page), 'a borracha tinha de ter tirado a parede de baixo da sala').not.toHaveText(
      'Apagar parede selecionada',
    )
  }
  await page.screenshot({ path: `${fotos}/0-mapa-do-mestre.png` })

  // 3. O token do jogador, criado pelo painel Seleção, nasce no centro da área visível; o mestre o leva para o corredor.
  await page.getByRole('button', { name: 'Adicionar token' }).click()
  await page.getByLabel('Nome do novo token').fill('Heroi')
  await page.getByRole('button', { name: 'Adicionar', exact: true }).click()
  // E7 (decisão 15 do mestre, 12/11/2026): o token novo nasce sem seleção; o formulário fecha e o "+ Token" volta.
  // Que o Heroi nasceu, prova a escolha do personagem mais abaixo.
  await expect(page.getByRole('button', { name: 'Adicionar token' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Apagar token selecionado' })).toHaveCount(0)
  await page.waitForTimeout(PINTURA_MS)
  await arrastar(page, noCanvas(BERCO), noCanvas(PARTIDA))
  // Solta a ficha: com ela escolhida, as setas do "Raio de visão" (passo 6) também a empurram uma casa por toque.
  await page.keyboard.press('Escape')
  await expect(page.getByText('Nada selecionado', { exact: true }), 'Esc deveria soltar a ficha do jogador').toBeVisible()

  // 4. O mestre abre a sala.
  await page.getByRole('tab', { name: 'Grupo' }).click()
  await page.getByRole('button', { name: 'Abrir mesa online' }).click()
  await expect(page.getByRole('button', { name: new RegExp(`^Código da mesa online ${CODE}`) })).toBeVisible()

  // 5. O jogador entra pela página dele, em outra aba.
  const playerPage = await context.newPage()
  playerPage.on('pageerror', (e) => errosDoJogador.push(e.message))
  await playerPage.setViewportSize(VIEW)
  await playerPage.routeWebSocket(
    (url) => url.pathname === '/ws',
    (ws) => {
      socket = ws
      page
        .evaluate(() => (window as unknown as JanelaDoMestre).__emitTauri('net:peer', { clientId: '7', event: 'connected', name: 'Ana' }))
        .catch(() => {})
      ws.onMessage((raw) => {
        const texto = typeof raw === 'string' ? raw : raw.toString('utf8')
        page
          .evaluate(
            (t: string) => (window as unknown as JanelaDoMestre).__emitTauri('net:message', { clientId: '7', msg: JSON.parse(t) }),
            texto,
          )
          .catch(() => {})
      })
    },
  )
  await playerPage.goto('/player.html')
  await playerPage.getByLabel('Código da mesa online').fill(CODE)
  await playerPage.getByLabel('Seu nome').fill('Ana')
  await playerPage.getByRole('button', { name: 'Entrar' }).click()
  await expect(playerPage.getByRole('status')).toHaveText(/Aguardando o mestre/)

  // 6. O mestre encolhe a lanterna dela para 250 px pelo controle que existe na
  //    tela dele (RoomPanel: "Raio de visão") e SÓ ENTÃO dá o personagem: assim
  //    nenhum quadro é visto com o raio padrão de 700 px, e a memória inteira da
  //    jornada nasce da mesma lanterna.
  const raio = page.getByLabel('Raio de visão')
  await raio.click()
  await raio.press('Home')
  for (let passo = 0; passo < 4; passo += 1) await raio.press('ArrowRight')
  await expect(page.getByText(`${RAIO} px`), 'o mestre não conseguiu deixar a lanterna do jogador em 250 px').toBeVisible()
  await page.getByRole('button', { name: 'Atribuir Heroi' }).click({ timeout: 10_000 })

  await expect(canvasDoMapa(playerPage)).toBeVisible({ timeout: 15_000 })
  // O jogador desliga os nomes no painel dele: rótulo branco dentro da sala
  // mancharia a conta de pixel aceso. E solta a câmera da ficha, para o mapa ficar parado.
  await playerPage.getByLabel('Nomes', { exact: true }).uncheck()
  await playerPage.getByLabel('Câmera segue minha ficha').uncheck()
  await afastarOMapa(playerPage)
  const painel = await caixaDoPainel(playerPage)
  await puxarOMapaParaForaDoPainel(playerPage, painel)
  await playerPage.waitForTimeout(PINTURA_MS)
  const naPartida = await olhar(playerPage, painel)
  const partida = paraTela(naPartida.regua, PARTIDA)
  expect(
    Math.round(Math.hypot(naPartida.token.x - partida.x, naPartida.token.y - partida.y)),
    'o jogador deveria entrar com o token no corredor, longe das duas salas: outro ponto de partida já teria mostrado uma delas',
  ).toBeLessThan(12)

  // 7. Ele desce o corredor, atravessa e sobe encostando na sala da DIREITA:
  //    aqui está a aproximação máxima dela, e é esta a foto do que ele viu.
  await andarAte(playerPage, painel, LONGE_E, 'o fundo do corredor')
  await andarAte(playerPage, painel, LONGE_D, 'o fundo do corredor do lado direito')
  await andarAte(playerPage, painel, PERTO_D, 'encostado na sala da direita')
  const noLugar = await olhar(playerPage, painel)
  const recorteE = recorteNaTela(noLugar.regua, SALA_E, RECUO)
  const recorteD = recorteNaTela(noLugar.regua, SALA_D, RECUO)
  const recorteEscuro = recorteNaTela(noLugar.regua, NUNCA_VISTO)
  // Controle positivo (d): interface flutuante não pode entrar em recorte nenhum.
  for (const [nome, recorte] of [
    ['sala da esquerda', recorteE],
    ['sala da direita', recorteD],
    ['canto nunca visto', recorteEscuro],
  ] as const) {
    expect(cruza(recorte, painel), `o recorte da ${nome} encosta no painel do jogador: a conta contaria pixel de interface`).toBe(false)
  }
  const [direitaAoVivo] = await medir(playerPage, await fotografar(playerPage), [recorteD])
  await playerPage.screenshot({ path: `${fotos}/1-vendo-a-direita.png` })

  // 8. Volta e sobe encostando na sala da ESQUERDA: aproximação máxima dela.
  await andarAte(playerPage, painel, LONGE_D, 'o fundo do corredor de novo')
  await andarAte(playerPage, painel, LONGE_E, 'o fundo do corredor do lado esquerdo')
  await andarAte(playerPage, painel, PERTO_E, 'encostado na sala da esquerda')
  const [esquerdaAoVivo] = await medir(playerPage, await fotografar(playerPage), [recorteE])
  await playerPage.screenshot({ path: `${fotos}/2-vendo-a-esquerda.png` })

  // 9. Ele se afasta das duas. Agora as duas salas na tela dele são memória pura.
  await andarAte(playerPage, painel, LONGE_E, 'o fundo do corredor, longe das duas salas')
  const foto = await fotografar(playerPage)
  await playerPage.screenshot({ path: `${fotos}/3-longe-das-duas.png` })
  const [esquerdaLembrada, direitaLembrada, escuro] = await medir(playerPage, foto, [recorteE, recorteD, recorteEscuro])

  const pct = (n: number) => `${(n * 100).toFixed(1)}%`

  // Controle positivo (a): onde ninguém pisou, a régua devolve ~0.
  expect(Number(escuro.aceso.toFixed(3)), 'controle: canto nunca visitado tinha de estar apagado').toBeLessThan(0.02)
  // Controle positivo (b): as duas fotos ao vivo mostram um pedaço de cada sala — nem tudo, nem nada.
  for (const [nome, vivo] of [
    ['esquerda', esquerdaAoVivo],
    ['direita', direitaAoVivo],
  ] as const) {
    expect(
      Number(vivo.aceso.toFixed(3)),
      `controle: a foto ao vivo da sala da ${nome} (${pct(vivo.aceso)}) precisa mostrar um pedaço de sala, nem saturada nem vazia`,
    ).toBeGreaterThan(0.25)
    expect(Number(vivo.aceso.toFixed(3)), `controle: a foto ao vivo da sala da ${nome} está saturada`).toBeLessThan(0.9)
  }
  // Premissa da comparação entre as duas: ele olhou as duas do mesmo jeito.
  expect(
    Number(Math.abs(esquerdaAoVivo.aceso - direitaAoVivo.aceso).toFixed(3)),
    `premissa: as duas salas foram olhadas do mesmo jeito — ao vivo deram ${pct(esquerdaAoVivo.aceso)} e ${pct(direitaAoVivo.aceso)}`,
  ).toBeLessThanOrEqual(0.05)

  // A DOR, medida. As três cobranças são `soft` de propósito: uma rodada só
  // mostra os três números, em vez de parar na primeira. O teste continua
  // vermelho — `expect.soft` reprova o teste no fim.
  // 1) o que ele viu tem de continuar lá.
  for (const [nome, vivo, lembrada] of [
    ['esquerda', esquerdaAoVivo, esquerdaLembrada],
    ['direita', direitaAoVivo, direitaLembrada],
  ] as const) {
    expect
      .soft(
        Number((vivo.aceso - lembrada.aceso).toFixed(3)),
        `a sala da ${nome} encolheu ao virar memória: o jogador viu ${pct(vivo.aceso)} do recorte e a tela lembra ${pct(lembrada.aceso)}`,
      )
      .toBeLessThanOrEqual(0.03)
  }

  // 2) a borda da memória não pode ser escadinha: a borda da MESMA sala vista ao
  //    vivo, medida pela MESMA régua, é o teto (controle positivo (c)).
  for (const [nome, vivo, lembrada] of [
    ['esquerda', esquerdaAoVivo, esquerdaLembrada],
    ['direita', direitaAoVivo, direitaLembrada],
  ] as const) {
    expect
      .soft(
        lembrada.degraus,
        `a borda da memória da sala da ${nome} saiu em escadinha — ${lembrada.degraus} degraus (maior salto ${lembrada.maiorSalto} px) contra ${vivo.degraus} degraus (maior salto ${vivo.maiorSalto} px) da mesma borda vista ao vivo`,
      )
      .toBeLessThanOrEqual(vivo.degraus)
  }

  // 3) e as duas salas, olhadas do mesmo jeito, têm de aparecer igualmente completas.
  expect
    .soft(
      Number(Math.abs(esquerdaLembrada.aceso - direitaLembrada.aceso).toFixed(3)),
      `duas salas iguais, completudes diferentes na tela do jogador — esquerda ${pct(esquerdaLembrada.aceso)} contra direita ${pct(direitaLembrada.aceso)}`,
    )
    .toBeLessThanOrEqual(0.03)

  expect(errosDoJogador, 'exceção na página do jogador derruba o render e falsifica a foto').toEqual([])
})
