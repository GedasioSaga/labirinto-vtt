// A ABA POPULAÇÃO (Cidade viva, parte 2, B3; plano docs/planos/cidade-viva/PARTE-2-ZONAS-POPULACAO-CONTINENTE.md).
// Só com cliques e teclas: o mestre abre o Livro do mestre, confere a ordem dos marcadores (Ficha, Cena, Aventura,
// Acervo, DOCS, População, Roteiro; o Jogos de sempre fica entre Acervo e DOCS e não entra na conta), abre a aba
// População, cria a cidade "Vila do Vau", cria a zona "Porto" de uso Porto e padrão Pobre, e clica em Salvar.
//
// COMO PROVA: o app inteiro do mestre em modo Tauri de mentira (helpers/mestreDeMentira.ts). O que o app GRAVA no disco
// de mentira é anotado por um gravador que embrulha o `invoke` assim que o helper o instala (o helper guarda os arquivos
// numa variável fechada): a prova é o `adventure.json` que o Salvar escreveu, com a cidade e a zona. Nada é escrito por
// código na store; o único `evaluate` lê o que foi gravado.
//
// VERMELHA ANTES (19/12/2026): o marcador População não existe.
//
// COMO RODAR (de client/): npx playwright test e2e/task-jornada-aba-populacao.spec.ts
import { test, expect, type Page } from '@playwright/test'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import { livroDoMestre } from './helpers/livroDoMestre'
import { abrirAventuraDeMentira } from './helpers/mestreDeMentira'

test.use({ trace: 'off', video: 'off' })

const AVENTURA = 'TESTE-CLAUDE Campanha da cidade'
const CHAVE_DO_MAPA = 'map_populacao'
const PASTA = `C:/appdata/maps/${CHAVE_DO_MAPA}`
const ID_CENA = 'scene_populacao'
/** A ordem pedida pelo plano (o rótulo real do Prelúdio é "Roteiro"). */
const ORDEM = ['Ficha', 'Cena', 'Aventura', 'Acervo', 'DOCS', 'População', 'Roteiro']

function disco(): Record<string, string> {
  const aventura = { version: 1, id: 'adv_populacao', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens: [] }
  return {
    [`${PASTA}/map.json`]: serializeMap(createEmptyMap(CHAVE_DO_MAPA, AVENTURA, 10, 8, 50)),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/itens/itens.json': JSON.stringify({ version: 1, categorias: [], itens: [] }),
  }
}

type Gravados = { caminho: string; texto: string }[]

/**
 * Anota cada `write_text_file` do app em `window.__gravados`. Roda antes do script do helper: a propriedade
 * `__TAURI_INTERNALS__` vira um par get/set, e o set embrulha o `invoke` que o helper põe. Liga também a chave do
 * Prelúdio neste navegador, para o marcador Roteiro aparecer na conta da ordem.
 */
async function gravadorDoDisco(page: Page): Promise<void> {
  await page.addInitScript(() => {
    window.localStorage.setItem('lb-preparo:neste-pc', '1')
    type Invoke = (cmd: string, args?: unknown, options?: { headers?: Record<string, string> }) => Promise<unknown>
    const janela = window as unknown as { __gravados: Gravados; __TAURI_INTERNALS__?: { invoke: Invoke } }
    const gravados: Gravados = []
    janela.__gravados = gravados
    let internos: { invoke: Invoke } | undefined
    Object.defineProperty(window, '__TAURI_INTERNALS__', {
      configurable: true,
      get: () => internos,
      set: (valor: { invoke: Invoke }) => {
        const original = valor.invoke
        valor.invoke = async (cmd, args, options) => {
          if (cmd === 'plugin:fs|write_text_file' && args instanceof Uint8Array) {
            gravados.push({ caminho: decodeURIComponent(options?.headers?.path ?? ''), texto: new TextDecoder().decode(args) })
          }
          return original(cmd, args, options)
        }
        internos = valor
      },
    })
  })
}

/** O último `adventure.json` gravado (direto ou pelo `.tmp` da gravação segura), lido do gravador. */
async function aventuraGravada(page: Page): Promise<unknown> {
  const gravados = await page.evaluate(() => (window as unknown as { __gravados: Gravados }).__gravados.slice())
  const [ultimo] = gravados.filter((g) => /adventure\.json/.test(g.caminho)).slice(-1)
  return ultimo === undefined ? null : JSON.parse(ultimo.texto)
}

test('Aba População: a ordem dos marcadores, uma cidade, a zona Porto pobre e o arquivo gravado com as duas', async ({ page }) => {
  await gravadorDoDisco(page)
  await abrirAventuraDeMentira(page, disco(), AVENTURA, 'POP001')
  const livro = livroDoMestre(page)

  // A ordem: os marcadores pedidos aparecem nesta sequência (o Jogos, que o plano não cita, fica de fora da conta).
  const nomes = await livro.getByRole('tab').evaluateAll((abas) => abas.map((aba) => aba.querySelector('span')?.textContent ?? ''))
  expect(nomes.filter((nome) => ORDEM.includes(nome)), `marcadores do livro: ${nomes.join(', ')}`).toEqual(ORDEM)

  await livro.getByRole('tab', { name: 'População', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'População', exact: true })).toBeVisible()

  // A cidade: o formulário pede o nome e cria com 5.000 moradores de fábrica.
  await page.getByRole('button', { name: 'Nova cidade', exact: true }).click()
  const cidadeNova = page.getByRole('form', { name: 'Cidade nova', exact: true })
  await cidadeNova.getByRole('textbox', { name: 'Nome', exact: true }).fill('Vila do Vau')
  await cidadeNova.getByRole('button', { name: 'Criar cidade', exact: true }).click()
  await expect(page.getByText('5.000 moradores', { exact: true }).first()).toBeVisible()

  // A zona: nome, uso Porto, padrão Pobre.
  const zonaNova = page.getByRole('form', { name: 'Zona nova', exact: true })
  await zonaNova.getByRole('textbox', { name: 'Nome', exact: true }).fill('Porto')
  await zonaNova.getByRole('combobox', { name: 'Uso', exact: true }).selectOption({ label: 'Porto' })
  await zonaNova.getByRole('radiogroup', { name: 'Padrão', exact: true }).getByRole('radio', { name: 'Pobre', exact: true }).click()
  await zonaNova.getByRole('button', { name: 'Criar zona', exact: true }).click()
  await expect(page.getByRole('listitem').filter({ hasText: 'Porto · pobre' })).toBeVisible()

  await livro.getByRole('button', { name: 'Salvar', exact: true }).click()
  await expect.poll(async () => JSON.stringify(await aventuraGravada(page)), { message: 'o Salvar não gravou a cidade no adventure.json' }).toContain('Vila do Vau')

  const gravada = (await aventuraGravada(page)) as { populacao?: { sessao: number; cidades: { nome: string; moradores: number; zonas: { nome: string; uso: string; padrao: string }[] }[] } }
  const cidades = gravada.populacao?.cidades ?? []
  expect(cidades.map((c) => c.nome)).toEqual(['Vila do Vau'])
  expect(cidades[0]?.moradores).toBe(5000)
  expect(cidades[0]?.zonas.map((z) => ({ nome: z.nome, uso: z.uso, padrao: z.padrao }))).toEqual([{ nome: 'Porto', uso: 'porto', padrao: 'pobre' }])
})
