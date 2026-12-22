// IMPORTAR MAPA PRONTO (item 27, 22/12/2026), só com cliques. O mestre, com a mesa aberta, importa um .dd2vtt pelo menu
// Arquivo, põe a ficha da Ana e a entrega. Ela vê a imagem do mapa no salão azul onde está e preto no resto; abre a porta que
// veio no arquivo e vê o chão laranja do outro lado. Depois o mestre tira a imagem dos jogadores na página Cena, e o azul some.
//
// COMO PROVA: a LAN de mentira (helpers/lanDeMentira.ts): o mestre é o app inteiro em modo Tauri, a jogadora é o `player.html`
// inteiro. O arquivo é feito aqui, no formato público do Universal VTT. Nenhum setState: a cor lida é a do print de cada tela.
//
// COMO RODAR: LAB_PORTA=<porta> LAB_REUSA_SERVIDOR=1 LAB_NAVEGADOR=<chrome.exe> npx playwright test e2e/task-jornada-importar-mapa.spec.ts --workers=1
// Prints: LAB_PRINTS=<pasta>.
import { expect, test, type Page } from '@playwright/test'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import { coresNoChao, type Cor, fotoEm, naTela } from './helpers/corNaTela'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'
import { abrirPaginaDoLivro, escolherNoArquivo } from './helpers/livroDoMestre'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const CODIGO = 'MAPA27'
const AVENTURA = 'TESTE-CLAUDE Importar mapa'
const PASTA = 'C:/appdata/maps/map_antes'
const ARQUIVO = 'C:/baixados/Casa das duas salas.dd2vtt'
const CASA = 40
/** Ímpares: a ficha nasce no meio da vista, e ele cai dentro de uma casa, nunca na divisa de duas. */
const COLUNAS = 21
const LINHAS = 13
const ESPERA = 20_000
const PRINTS = process.env.LAB_PRINTS ?? ''

const noMeioDaCasa = (c: number, l: number): { x: number; y: number } => ({ x: (c + 0.5) * CASA, y: (l + 0.5) * CASA })
/** Encostada na porta, do lado azul. */
const ANA = noMeioDaCasa(12, 5)
/** Perto dela: o painel da jogadora cobre o lado esquerdo do mapa. */
const SALAO_AZUL = noMeioDaCasa(10, 6)
const SALA_LARANJA = noMeioDaCasa(16, 5)
const COLUNA_DA_PORTA = 13
/** Do lado de lá e na ponta de cima: o meio dela está debaixo da ficha encostada, e o toque pegaria a ficha. */
const PORTA = { x: (COLUNA_DA_PORTA + 0.2) * CASA, y: 5.15 * CASA }

/** Um salão azul e uma sala laranja, com a porta no meio da parede que os separa. */
async function mapaPronto(page: Page): Promise<string> {
  const imagem = await page.evaluate(({ casa, colunas, linhas, divisa }) => {
    const tela = document.createElement('canvas')
    tela.width = colunas * casa
    tela.height = linhas * casa
    const g = tela.getContext('2d')
    if (g === null) throw new Error('sem canvas 2d')
    g.fillStyle = '#2f62b8'
    g.fillRect(0, 0, divisa * casa, tela.height)
    g.fillStyle = '#d9782a'
    g.fillRect(divisa * casa, 0, tela.width, tela.height)
    return tela.toDataURL('image/png').split(',')[1] ?? ''
  }, { casa: CASA, colunas: COLUNAS, linhas: LINHAS, divisa: COLUNA_DA_PORTA })
  const p = (x: number, y: number) => ({ x, y })
  const d = COLUNA_DA_PORTA
  return JSON.stringify({
    format: 0.3,
    resolution: { map_origin: p(0, 0), map_size: p(COLUNAS, LINHAS), pixels_per_grid: CASA },
    line_of_sight: [[p(0, 0), p(COLUNAS, 0), p(COLUNAS, LINHAS), p(0, LINHAS), p(0, 0)], [p(d, 0), p(d, 5)], [p(d, 6), p(d, LINHAS)]],
    objects_line_of_sight: [],
    portals: [{ position: p(d, 5.5), bounds: [p(d, 5), p(d, 6)], rotation: 1.57, closed: true, freestanding: false }],
    lights: [{ position: p(4, 9), range: 3, intensity: 1, color: 'ffffd9a0', shadows: true }],
    environment: { baked_lighting: false, ambient_light: 'ffffffff' },
    image: imagem,
  })
}

/** Por cima do Tauri de mentira: o seletor devolve o arquivo, e a imagem gravada abre de volta (o disco dele só guarda texto). */
async function porOArquivoNoDisco(mestre: Page, conteudo: string): Promise<void> {
  await mestre.addInitScript(({ arquivo, conteudo }) => {
    type Invocar = (cmd: string, args?: unknown, opcoes?: { headers?: Record<string, string> }) => Promise<unknown>
    interface PonteTauri { invoke: Invocar; convertFileSrc: (caminho: string) => string }
    const gravados = new Map<string, string>()
    let ponte: PonteTauri | undefined
    Object.defineProperty(window, '__TAURI_INTERNALS__', {
      configurable: true,
      get: () => ponte,
      set: (nova: PonteTauri) => {
        const { invoke, convertFileSrc } = nova
        nova.convertFileSrc = (caminho) => gravados.get(caminho) ?? convertFileSrc(caminho)
        nova.invoke = async (cmd, args, opcoes) => {
          const caminho = typeof args === 'object' && args !== null ? String(Reflect.get(args, 'path')) : ''
          if (cmd === 'plugin:dialog|open') return arquivo
          if (cmd === 'plugin:fs|write_file' && args instanceof Uint8Array) {
            let letras = ''
            for (const byte of args) letras += String.fromCharCode(byte)
            const destino = decodeURIComponent(opcoes?.headers?.path ?? '')
            gravados.set(destino, `data:image/${destino.slice(destino.lastIndexOf('.') + 1)};base64,${btoa(letras)}`)
            return null
          }
          if (cmd === 'plugin:fs|exists' && gravados.has(caminho)) return true
          if (caminho !== arquivo) return invoke(cmd, args, opcoes)
          const bytes = new TextEncoder().encode(conteudo)
          if (cmd === 'plugin:fs|read_text_file') return bytes.buffer
          if (cmd === 'plugin:fs|stat') return { isFile: true, isDirectory: false, isSymlink: false, size: bytes.length, mtime: null, atime: null, birthtime: null, readonly: false }
          return invoke(cmd, args, opcoes)
        }
        ponte = nova
      },
    })
  }, { arquivo: ARQUIVO, conteudo })
}

/** O botão "+ Token" põe a ficha na casa do meio da vista; o mestre a arrasta até o lugar. */
async function porFicha(mestre: Page, nome: string, ate: { x: number; y: number }): Promise<void> {
  await mestre.getByRole('button', { name: 'Adicionar token' }).click()
  const campo = mestre.getByLabel('Nome do novo token')
  await campo.pressSequentially(nome, { delay: 15 })
  await mestre.getByRole('button', { name: 'Adicionar', exact: true }).click()
  const caixa = await mestre.locator('canvas[data-camera]').first().boundingBox()
  if (caixa === null) throw new Error('sem mapa na tela')
  const [origem, umaCasa] = [await naTela(mestre, 0, 0), await naTela(mestre, CASA, 0)]
  const casaNoMeio = (meio: number, zero: number): number => Math.floor((meio - zero) / (umaCasa.x - origem.x))
  const nasceu = noMeioDaCasa(casaNoMeio(caixa.x + caixa.width / 2, origem.x), casaNoMeio(caixa.y + caixa.height / 2, origem.y))
  const [de, para] = [await naTela(mestre, nasceu.x, nasceu.y), await naTela(mestre, ate.x, ate.y)]
  await mestre.mouse.move(de.x, de.y)
  await mestre.mouse.down()
  await mestre.mouse.move(para.x, para.y, { steps: 12 })
  await mestre.mouse.up()
}

const ehAzul = ([r, , b]: Cor): boolean => b > r + 40
const ehLaranja = ([r, , b]: Cor): boolean => r > b + 40
const ehPreto = ([r, g, b]: Cor): boolean => Math.max(r, g, b) < 40

async function cores(page: Page): Promise<{ salao: Cor; sala: Cor }> {
  const [salao, sala] = await coresNoChao(page, [SALAO_AZUL, SALA_LARANJA])
  if (salao === undefined || sala === undefined) throw new Error('sem cor lida')
  return { salao, sala }
}

test.afterEach(fecharAsJogadoras)

test('o mapa importado aparece para a jogadora só no que ela conhece, a porta dele abre, e o mestre tira a imagem', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(180_000)
  await porOArquivoNoDisco(mestre, await mapaPronto(mestre))
  const rede = await mestreAbreAMesa(mestre, {
    aventura: AVENTURA,
    codigo: CODIGO,
    guardaAsGravacoes: true,
    arquivos: {
      [`${PASTA}/map.json`]: serializeMap(createEmptyMap('map_antes', AVENTURA, 10, 10, 50)),
      [`${PASTA}/adventure.json`]: JSON.stringify({ version: 1, id: 'adv_antes', name: AVENTURA, startSceneId: 's1', scenes: [{ id: 's1', name: 'Antes', file: 'map.json' }] }),
    },
  })

  await escolherNoArquivo(mestre, 'Importar mapa pronto (.dd2vtt, .uvtt)…')
  await expect(mestre.getByText('Mapa importado: 21 × 13 casas, 6 paredes, 1 porta, 1 luz.')).toBeVisible({ timeout: ESPERA })
  await expect.poll(async () => { const c = await cores(mestre); return [ehAzul(c.salao), ehLaranja(c.sala)] }, { timeout: ESPERA }).toEqual([true, true])

  await porFicha(mestre, 'Lia', ANA)
  await fotoEm(PRINTS, mestre, 'mestre-importou')

  const ana = await jogadoraEntra(browser, baseURL ?? '', rede, { clientId: 'c-ana', nome: 'Ana', viewport: { width: 1280, height: 800 }, espera: ESPERA })
  await mestreAtribui(mestre, 'Ana', 'Lia')
  await expect(ana.locator('canvas[data-camera]').first()).toBeVisible({ timeout: ESPERA })
  await expect.poll(async () => { const c = await cores(ana); return [ehAzul(c.salao), ehPreto(c.sala)] }, { timeout: ESPERA, message: 'ela vê o salão pintado e preto além da porta' }).toEqual([true, true])
  await fotoEm(PRINTS, ana, 'ana-porta-fechada')

  const porta = await naTela(ana, PORTA.x, PORTA.y)
  await ana.mouse.click(porta.x, porta.y)
  await expect.poll(async () => ehLaranja((await cores(ana)).sala), { timeout: ESPERA, message: 'a porta que veio no arquivo abre, e ela vê a sala laranja' }).toBe(true)
  await fotoEm(PRINTS, ana, 'ana-porta-aberta')

  await abrirPaginaDoLivro(mestre, 'Cena')
  const chave = mestre.getByRole('checkbox', { name: 'Os jogadores veem a imagem' })
  await expect(chave).toBeChecked()
  await chave.click()
  await expect.poll(async () => { const c = await cores(ana); return [ehAzul(c.salao), ehLaranja(c.sala)] }, { timeout: ESPERA, message: 'sem a imagem ela volta à cor do mapa' }).toEqual([false, false])
})
