// IMPORTAR MAPA PRONTO (item 27, 22/12/2026), só com cliques. O mestre, com a mesa aberta, importa um .dd2vtt pelo menu
// Arquivo, põe a ficha da Ana e a entrega. Ela vê a imagem do mapa no salão azul onde está e preto no resto; abre a porta que
// veio no arquivo e vê o chão laranja do outro lado. Depois o mestre tira a imagem dos jogadores na página Cena, e o azul some.
// O segundo teste é o da PORTA SECRETA DESENHADA NA ARTE: os bytes de cada folha que sai do mestre são abertos, e a cor da porta
// some deles (reta e na diagonal, também depois de recarregar a página) até o mestre revelar a passagem.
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

const noMeioDaCasa = (c: number, l: number, casa = CASA): { x: number; y: number } => ({ x: (c + 0.5) * casa, y: (l + 0.5) * casa })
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
async function porFicha(mestre: Page, nome: string, ate: { x: number; y: number }, casa = CASA): Promise<void> {
  await mestre.getByRole('button', { name: 'Adicionar token' }).click()
  const campo = mestre.getByLabel('Nome do novo token')
  await campo.pressSequentially(nome, { delay: 15 })
  await mestre.getByRole('button', { name: 'Adicionar', exact: true }).click()
  const caixa = await mestre.locator('canvas[data-camera]').first().boundingBox()
  if (caixa === null) throw new Error('sem mapa na tela')
  const [origem, umaCasa] = [await naTela(mestre, 0, 0), await naTela(mestre, casa, 0)]
  const casaNoMeio = (meio: number, zero: number): number => Math.floor((meio - zero) / (umaCasa.x - origem.x))
  const nasceu = noMeioDaCasa(casaNoMeio(caixa.x + caixa.width / 2, origem.x), casaNoMeio(caixa.y + caixa.height / 2, origem.y), casa)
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

/* A PORTA SECRETA DESENHADA NA ARTE (23/12/2026): o mapa dela, em casas. */
const CASA_DA_ARTE = 64
const TAMANHO_DA_ARTE = { colunas: 20, linhas: 13 }
type Reta = readonly [x1: number, y1: number, x2: number, y2: number]
const PAREDES_DA_ARTE: readonly Reta[] = [[1, 1, 19, 1], [19, 1, 19, 12], [19, 12, 1, 12], [1, 12, 1, 1], [12, 1, 12, 12], [1, 6, 9, 12]]
/** Na parede reta; no meio da que corre 4 casas para o lado e 3 para baixo; e encostada na quina, onde não há parede para copiar. */
const NA_RETA: Reta = [12, 6, 12, 7]
const NA_DIAGONAL: Reta = [4.6, 8.7, 5.4, 9.3]
const NA_QUINA: Reta = [1, 1, 2, 1]
const PORTAS_DA_ARTE = [NA_RETA, NA_DIAGONAL, NA_QUINA]
/** Px da cor da porta nas casas em volta dela: menos que isto não é porta. */
const PORTA_A_VISTA = 60

/** Salão de tábua, adega de pedra, paredes de tijolo e portas de um laranja que não existe em mais nada. */
async function mapaComPortasNaArte(page: Page): Promise<string> {
  const imagem = await page.evaluate(({ casa, tamanho, paredes, portas }) => {
    let semente = 7
    const sorte = (): number => { semente = (semente * 1103515245 + 12345) % 2147483648; return semente / 2147483648 }
    const tela = document.createElement('canvas')
    tela.width = tamanho.colunas * casa
    tela.height = tamanho.linhas * casa
    const g = tela.getContext('2d')
    if (g === null) throw new Error('sem canvas 2d')
    g.scale(casa, casa)
    const piso = (x1: number, x2: number, fila: number, comprido: number, [r, v, a]: readonly [number, number, number]): void => {
      for (let y = 0; y < tamanho.linhas; y += fila) {
        for (let x = x1 - sorte() * comprido; x < x2;) {
          const [de, ate, tom] = [Math.max(x1, x), Math.min(x2, x + comprido * (0.7 + sorte() * 0.6)), sorte() * 18 - 9]
          g.fillStyle = `rgb(${r + tom},${v + tom},${a + tom})`
          g.fillRect(de, y, ate - de, fila)
          g.strokeStyle = 'rgba(30,20,12,.5)'
          g.lineWidth = 0.025
          g.strokeRect(de, y, ate - de, fila)
          x = ate === x2 ? x2 : ate
        }
      }
    }
    piso(0, 12, 0.25, 2.2, [141, 103, 66])
    piso(12, tamanho.colunas, 0.5, 0.7, [112, 121, 131])
    g.fillStyle = '#4f2f14'
    g.fillRect(10.4, 3.2, 1.2, 0.9)
    g.beginPath()
    g.arc(11.5, 9.6, 0.36, 0, 7)
    g.fill()
    const naLinha = ([x1, y1, x2, y2]: readonly [number, number, number, number], desenhar: (comprimento: number) => void): void => {
      g.save()
      g.translate(x1, y1)
      g.rotate(Math.atan2(y2 - y1, x2 - x1))
      desenhar(Math.hypot(x2 - x1, y2 - y1))
      g.restore()
    }
    for (const parede of paredes) {
      naLinha(parede, (comprimento) => {
        g.fillStyle = '#2a221c'
        g.fillRect(-0.12, -0.12, comprimento + 0.24, 0.24)
        for (let x = 0; x < comprimento - 0.2; x += 0.3) {
          const tom = sorte() * 14
          g.fillStyle = `rgb(${88 + tom},${70 + tom},${60 + tom})`
          g.fillRect(x + 0.02, -0.08, 0.25, 0.16)
        }
      })
    }
    for (const porta of portas) {
      naLinha(porta, (largura) => {
        g.fillStyle = '#d8d2c4'
        g.fillRect(-0.12, -0.18, largura + 0.24, 0.36)
        g.fillStyle = '#ff7a00'
        g.fillRect(0, -0.13, largura, 0.26)
      })
    }
    return tela.toDataURL('image/png').split(',')[1] ?? ''
  }, { casa: CASA_DA_ARTE, tamanho: TAMANHO_DA_ARTE, paredes: PAREDES_DA_ARTE, portas: PORTAS_DA_ARTE })
  const p = (x: number, y: number) => ({ x, y })
  return JSON.stringify({
    format: 0.3,
    resolution: { map_origin: p(0, 0), map_size: p(TAMANHO_DA_ARTE.colunas, TAMANHO_DA_ARTE.linhas), pixels_per_grid: CASA_DA_ARTE },
    line_of_sight: PAREDES_DA_ARTE.map(([x1, y1, x2, y2]) => [p(x1, y1), p(x2, y2)]),
    objects_line_of_sight: [],
    portals: PORTAS_DA_ARTE.map(([x1, y1, x2, y2]) => ({ position: p((x1 + x2) / 2, (y1 + y2) / 2), bounds: [p(x1, y1), p(x2, y2)], rotation: 0, closed: true, freestanding: false })),
    lights: [],
    environment: { baked_lighting: false, ambient_light: 'ffffffff' },
    image: imagem,
  })
}

/** Guarda cada folha da imagem que sai do mestre. */
const grampearAImagem = (mestre: Page): Promise<void> => mestre.evaluate(() => {
  const mandar = window.__apParaJogador
  const folhas: string[] = []
  Reflect.set(window, '__folhas', folhas)
  window.__apParaJogador = (clientId, texto) => {
    if (texto.includes('fundo.pedacos')) folhas.push(texto)
    mandar?.(clientId, texto)
  }
})
const quantasFolhas = (mestre: Page): Promise<number> => mestre.evaluate(() => (Reflect.get(window, '__folhas') as string[]).length) // as: o grampo acima guarda textos

interface PortaNoFio {
  /** Px da porta em todas as folhas desde a primeira pedida. */
  readonly mandados: number
  /** Px da porta na imagem que ficou com ela: a casa que volta troca a de antes. */
  readonly naTela: number
  readonly casas: number
}

/** Abre os bytes das folhas mandadas a partir da `desde` e conta a cor da porta nas casas em volta de cada uma. */
const portasNoFio = (mestre: Page, desde: number): Promise<PortaNoFio[]> => mestre.evaluate(async ({ desde, portas }) => {
  const textos = (Reflect.get(window, '__folhas') as string[]).slice(desde) // as: o grampo guarda textos
  const vistas = portas.map(() => ({ mandados: 0, casas: new Map<string, number>() }))
  for (const texto of textos) {
    const { lado, colunas, casas, folha }: { lado: number; colunas: number; casas: [number, number, number][]; folha: string } = JSON.parse(texto)
    if (casas.length === 0) continue
    const imagem = new Image()
    imagem.src = folha
    await imagem.decode()
    const tela = document.createElement('canvas')
    tela.width = imagem.width
    tela.height = imagem.height
    const g = tela.getContext('2d', { willReadFrequently: true })
    if (g === null) throw new Error('sem canvas 2d')
    g.drawImage(imagem, 0, 0)
    casas.forEach(([c, l], i) => {
      const px = g.getImageData((i % colunas) * lado, Math.floor(i / colunas) * lado, lado, lado).data
      let daPorta = 0
      for (let k = 0; k < px.length; k += 4) if (px[k] > 170 && px[k + 1] > 60 && px[k + 1] < 165 && px[k + 2] < 80) daPorta += 1
      portas.forEach(([x1, y1, x2, y2], n) => {
        const perto = c + 1 >= Math.min(x1, x2) - 0.5 && c <= Math.max(x1, x2) + 0.5 && l + 1 >= Math.min(y1, y2) - 0.5 && l <= Math.max(y1, y2) + 0.5
        if (!perto) return
        vistas[n].mandados += daPorta
        vistas[n].casas.set(`${c},${l}`, daPorta)
      })
    })
  }
  return vistas.map(({ mandados, casas }) => ({ mandados, naTela: [...casas.values()].reduce((soma, n) => soma + n, 0), casas: casas.size }))
}, { desde, portas: PORTAS_DA_ARTE })

/** Clica na porta no mapa do mestre: a ficha dela abre. */
async function escolherPorta(mestre: Page, [x1, y1, x2, y2]: Reta): Promise<void> {
  const { x, y } = await naTela(mestre, ((x1 + x2) / 2) * CASA_DA_ARTE, ((y1 + y2) / 2) * CASA_DA_ARTE)
  await mestre.mouse.click(x, y)
  await expect(mestre.getByRole('checkbox', { name: 'Secreta' })).toBeVisible({ timeout: ESPERA })
}

/** O painel dela cobre a parte do mapa em que fica a parede na diagonal. */
async function recolherOPainel(ana: Page): Promise<void> {
  await ana.getByRole('button', { name: 'Fechar painel' }).click()
  await expect(ana.getByRole('button', { name: 'Fechar painel' })).toBeHidden()
}

test('a porta secreta desenhada na arte sai dos bytes da imagem da jogadora até o mestre revelar', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(240_000)
  await porOArquivoNoDisco(mestre, await mapaComPortasNaArte(mestre))
  const rede = await mestreAbreAMesa(mestre, {
    aventura: AVENTURA,
    codigo: CODIGO,
    guardaAsGravacoes: true,
    arquivos: {
      [`${PASTA}/map.json`]: serializeMap(createEmptyMap('map_antes', AVENTURA, 10, 10, 50)),
      [`${PASTA}/adventure.json`]: JSON.stringify({ version: 1, id: 'adv_antes', name: AVENTURA, startSceneId: 's1', scenes: [{ id: 's1', name: 'Antes', file: 'map.json' }] }),
    },
  })
  await grampearAImagem(mestre)
  await escolherNoArquivo(mestre, 'Importar mapa pronto (.dd2vtt, .uvtt)…')
  await expect(mestre.getByText('Mapa importado: 20 × 13 casas')).toBeVisible({ timeout: ESPERA })
  await porFicha(mestre, 'Lia', noMeioDaCasa(8, 5, CASA_DA_ARTE), CASA_DA_ARTE)
  const ana = await jogadoraEntra(browser, baseURL ?? '', rede, { clientId: 'c-ana', nome: 'Ana', viewport: { width: 1280, height: 800 }, espera: ESPERA })
  await mestreAtribui(mestre, 'Ana', 'Lia')

  // Portas comuns: a arte delas chega inteira. Sem isto, contar zero depois não provaria nada.
  const aVista = async (desde: number): Promise<boolean[]> => (await portasNoFio(mestre, desde)).map(({ naTela }) => naTela > PORTA_A_VISTA)
  await expect.poll(() => aVista(0), { timeout: ESPERA }).toEqual([true, true, true])
  await recolherOPainel(ana)
  await fotoEm(PRINTS, ana, 'porta-antes')

  // Ela já viu as duas: a casa que já foi tem de voltar sem a porta.
  const avisoDaImagem = mestre.getByText(/a imagem do mapa ainda mostra esta porta/i)
  for (const porta of [NA_RETA, NA_DIAGONAL]) {
    await escolherPorta(mestre, porta)
    await mestre.getByRole('checkbox', { name: 'Secreta' }).click()
    await expect(mestre.getByRole('button', { name: 'Revelar passagem' })).toBeVisible()
    // A promessa só aparece depois que a ficha abriu a imagem e não achou folha desenhada para fora da parede.
    await expect(mestre.getByText(/^Os jogadores veem parede no lugar da porta até você revelar\./)).toBeVisible()
    await expect(avisoDaImagem).toBeHidden()
  }
  const naTelaDela = async (desde: number): Promise<number[]> => (await portasNoFio(mestre, desde)).map(({ naTela }) => naTela).slice(0, 2)
  await expect.poll(() => naTelaDela(0), { timeout: ESPERA, message: 'as duas portas somem da imagem que ela já tinha' }).toEqual([0, 0])
  await fotoEm(PRINTS, ana, 'porta-escondida')

  // A página recarregada recebe tudo de novo, e nenhuma folha traz a porta.
  const antesDoF5 = await quantasFolhas(mestre)
  await ana.goto('about:blank')
  // O socket dela caiu: no app de verdade quem avisa o mestre é o Rust.
  await mestre.evaluate(() => window.__apEmitirTauri?.('net:peer', { clientId: 'c-ana', event: 'disconnected' }))
  await ana.goto('/player.html')
  await expect.poll(async () => (await portasNoFio(mestre, antesDoF5)).every(({ casas }) => casas > 0), { timeout: ESPERA }).toBe(true)
  await expect(ana.locator('canvas[data-camera]').first()).toBeVisible({ timeout: ESPERA })
  await expect.poll(async () => (await portasNoFio(mestre, antesDoF5))[2].naTela, { timeout: ESPERA }).toBeGreaterThan(PORTA_A_VISTA)
  expect((await portasNoFio(mestre, antesDoF5)).slice(0, 2).map(({ mandados }) => mandados)).toEqual([0, 0])

  // Na quina não há parede para copiar: a ficha diz ao mestre que a imagem ainda mostra a porta.
  await escolherPorta(mestre, NA_QUINA)
  await expect(avisoDaImagem).toBeHidden()
  await mestre.getByRole('checkbox', { name: 'Secreta' }).click()
  await expect(avisoDaImagem).toBeVisible()
  await fotoEm(PRINTS, mestre, 'porta-aviso')

  await escolherPorta(mestre, NA_RETA)
  await mestre.getByRole('button', { name: 'Revelar passagem' }).click()
  await expect.poll(() => aVista(0), { timeout: ESPERA, message: 'só a porta revelada volta com o desenho de verdade' }).toEqual([true, false, true])
  await recolherOPainel(ana)
  await fotoEm(PRINTS, ana, 'porta-revelada')
})
