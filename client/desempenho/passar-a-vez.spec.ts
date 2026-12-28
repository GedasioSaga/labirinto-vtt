/**
 * A TROCA DE VEZ NA TELA DO MESTRE (28/12/2026): 10 e 20 fichas na ordem, uma jogadora, cada NPC com três golpes (um de área) e uma
 * passiva, e três fichas com condição de prazo. Uma troca faz trabalho em dois momentos: no clique, e uns 80 ms depois (o espelho da
 * Mesa da batalha sai atrasado de propósito). A medida separa os dois e mede três telas, para achar a causa: a Mesa encostada sem
 * jogadora na sala, a mesma Mesa com a jogadora, e o "Jogar como jogador". Meta: nenhuma tarefa de 100 ms (o limite da mesa é 200 ms).
 *
 * Não é portão: só roda com `LAB_PASSAR_A_VEZ=1`. Da pasta client, pela fila do navegador, com o build feito com `VITE_LAB_SONDA=1`:
 *   LAB_PASSAR_A_VEZ=1 LAB_DES_DIST=<pasta do build> npx playwright test -c playwright.desempenho.config.ts passar-a-vez
 * `LAB_VEZ_SAIDA`: arquivo .jsonl com uma linha por cena e tela. `LAB_VEZ_PERFIL=1`: mais uma volta com o perfil de CPU.
 */
import { appendFileSync } from 'node:fs'
import { expect, test, type Browser, type BrowserContext, type Locator, type Page } from '@playwright/test'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from '../e2e/helpers/lanDeMentira'
import { brakka, comAs, comDano, passivaComGatilho, rosa, tecnica } from '../src/lib/laboratorio/personas.testkit'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import { VERSAO_DA_MIGRACAO_DA_MOCHILA } from '../src/lib/mochila/marcador'
import type { Personagem } from '../src/lib/personagem'
import type { MapData, Token } from '../src/types/map'
import { comecarPerfil, terminarPerfil } from './acoes/perfil.cjs'

const G = 64
const TELA = { width: 1600, height: 900 }
const CENA = 'scene_passar_a_vez'
const CHAVE_DO_MAPA = 'map_passar_a_vez'
const PASTA = `C:/appdata/maps/${CHAVE_DO_MAPA}`
const AVENTURA = 'TESTE-CLAUDE Passar a vez'
const ANA = { clientId: 'c-ana', nome: 'Ana', ficha: 'Ficha Ana' }
const FICHAS = [10, 20]
const VOLTAS = 2
/** O que separa as duas tarefas de uma troca: o espelho da Mesa sai 80 ms depois do clique (`batalhaJanela/mesa.ts`). */
const SEGUNDA_TAREFA_MS = 60
const META_MS = 100
const DIST = process.env.LAB_DES_DIST ?? ''
const SAIDA = process.env.LAB_VEZ_SAIDA ?? ''
const COM_PERFIL = process.env.LAB_VEZ_PERFIL === '1'

test.skip(process.env.LAB_PASSAR_A_VEZ !== '1', 'medida de bancada: LAB_PASSAR_A_VEZ=1 liga')
test.use({ trace: 'off', video: 'off', screenshot: 'off' })

/** Um NPC de mesa de verdade: três golpes (o segundo pega um quadrado de 3x3) e uma passiva que dispara sozinha. */
function npc(n: number): Personagem {
  const nome = `Guarda ${n}`
  const base: Personagem = { ...brakka.ficha, id: `pers_npc_${n}`, nome, tipo: 'npc' }
  return comAs(base, [
    tecnica('Onda de Choque', base, (golpe) => ({ ...golpe, custos: [], dano: comDano(golpe, 25) }), 'area'),
    tecnica('Corte Longo', base, (golpe) => ({ ...golpe, custos: [], alvo: { ...golpe.alvo, alcance: 6 }, dano: comDano(golpe, 35) })),
    passivaComGatilho('Fôlego', base, { quando: 'aoDerrubar', efeitos: [{ tipo: 'recuperar', recurso: 'hp', valor: 30, turnos: 1 }, { tipo: 'foraDaVez', acao: 'qualquer', deGraca: false }] }),
  ])
}

const jogadora: Personagem = { ...rosa.ficha, id: 'pers_ana', nome: ANA.ficha, tipo: 'jogador' }

function disco(fichas: number): Record<string, string> {
  const npcs = Array.from({ length: fichas - 1 }, (_, i) => npc(i + 1))
  const tokens = [jogadora, ...npcs].map(({ id, nome }, i): Token => ({ id: `tok-${id}`, characterId: id, name: nome, x: (4.5 + 2 * (i % 6)) * G, y: (4.5 + 2 * Math.floor(i / 6)) * G, size: 1, image: null, color: i === 0 ? '#3cff00' : '#c0392b' }))
  const mapa: MapData = {
    ...createEmptyMap(CHAVE_DO_MAPA, AVENTURA, 24, 18, G),
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: 12 * G, cy: 9 * G, w: 24 * G - 20, h: 18 * G - 20 }, op: 'add', modifiers: {} }],
    tokens,
  }
  const aventura = { version: 1, id: 'adv_passar_a_vez', name: AVENTURA, startSceneId: CENA, scenes: [{ id: CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens: [jogadora, ...npcs], mochilaMigrada: VERSAO_DA_MIGRACAO_DA_MOCHILA }
  return {
    [`${PASTA}/map.json`]: serializeMap(mapa),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/itens/itens.json': JSON.stringify({ version: 6, categorias: [], pastas: [], itens: [] }),
  }
}

interface JanelaDaMedida {
  __longas?: [number, number][]
  __clique?: number
  __labSonda?: { batalhaStore?: { getState: () => { cenas: Record<string, { turnos: { rodada: number; vez: unknown } } | undefined>; porSelo: (cena: string, tokenId: string, selo: { nome: string; turnos: number }) => boolean } } }
}

async function coletar(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const alvo = window as unknown as JanelaDaMedida // as: campos da medida pendurados no window
    const longas: [number, number][] = (alvo.__longas = [])
    new PerformanceObserver((lista) => {
      for (const e of lista.getEntries()) longas.push([e.startTime, e.duration])
    }).observe({ entryTypes: ['longtask'] })
    addEventListener('click', (e) => void (alvo.__clique = e.timeStamp), { capture: true })
  })
}

interface Troca {
  /** A tarefa do clique e a que vem depois dele, em ms; 0 = nenhuma passou de 50 ms (o piso do que o navegador conta). */
  primeira: number
  segunda: number
}

/** Quem está na vez, pela store: a troca que não andou não conta como medida. */
const vezDeAgora = (mestre: Page): Promise<string> =>
  mestre.evaluate((cena) => {
    const turnos = (window as unknown as JanelaDaMedida).__labSonda?.batalhaStore?.getState().cenas[cena]?.turnos // as: a sonda pendura no window
    return JSON.stringify([turnos?.rodada, turnos?.vez])
  }, CENA)

/** `trocas` cliques no Passar a vez de `onde`, com folga para as duas tarefas acabarem e a vez assentar (500 ms). */
async function passarAVez(mestre: Page, onde: Page | Locator, trocas: number): Promise<Troca[]> {
  const passar = onde.getByRole('button', { name: 'Passar a vez', exact: true }).filter({ visible: true }).first()
  const feitas: Troca[] = []
  for (let i = 0; i < trocas; i += 1) {
    await expect(passar).toBeEnabled()
    const antes = await vezDeAgora(mestre)
    // `evaluate`: no "Jogar como jogador" o menu da vez do NPC pode cobrir o botão da faixa.
    await passar.evaluate((botao) => botao instanceof HTMLElement && botao.click())
    await mestre.waitForTimeout(700)
    expect(await vezDeAgora(mestre), 'a vez andou').not.toBe(antes)
    feitas.push(
      await mestre.evaluate((corte) => {
        const { __longas: longas = [], __clique: clique = 0 } = window as unknown as JanelaDaMedida // as: campos da medida pendurados no window
        const maior = (ms: number[]) => Math.round(Math.max(0, ...ms))
        const doClique = longas.filter(([t, d]) => t + d >= clique)
        return { primeira: maior(doClique.filter(([t]) => t < clique + corte).map(([, d]) => d)), segunda: maior(doClique.filter(([t]) => t >= clique + corte).map(([, d]) => d)) }
      }, SEGUNDA_TAREFA_MS),
    )
  }
  return feitas
}

function resumo(trocas: readonly Troca[]) {
  const de = (ms: number[]) => {
    const emOrdem = ms.toSorted((a, b) => a - b)
    return { mediana: emOrdem[Math.floor(emOrdem.length / 2)] ?? 0, pior: emOrdem.at(-1) ?? 0 }
  }
  return { primeira: de(trocas.map((t) => t.primeira)), segunda: de(trocas.map((t) => t.segunda)), pior: Math.max(...trocas.map((t) => Math.max(t.primeira, t.segunda))) }
}

test.afterEach(fecharAsJogadoras)

/** A mesa aberta, com a jogadora dentro ou sem ela, e a batalha andando com as três condições de prazo. */
async function abrirABatalha(browser: Browser, baseURL: string, fichas: number, comJogadora: boolean): Promise<{ ctx: BrowserContext; mestre: Page; mesa: Locator }> {
  const ctx = await browser.newContext({ baseURL, viewport: TELA, deviceScaleFactor: 1 })
  const mestre = await ctx.newPage()
  await coletar(mestre)
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(fichas), aventura: AVENTURA, codigo: 'VEZ010', guardaAsGravacoes: true })
  if (comJogadora) {
    await jogadoraEntra(browser, baseURL, rede, { clientId: ANA.clientId, nome: ANA.nome, viewport: TELA, espera: 60_000 })
    await mestreAtribui(mestre, ANA.nome, ANA.ficha)
    await mestre.bringToFront()
  }
  const livro = mestre.getByRole('complementary', { name: 'Livro da mesa' })
  await livro.getByRole('tab', { name: 'Batalha' }).click()
  await livro.getByRole('button', { name: 'Iniciar batalha' }).click()
  await livro.getByRole('button', { name: new RegExp(`^Iniciar com ${fichas}`) }).click()
  const mesa = mestre.getByRole('complementary', { name: 'Mesa da batalha' })
  await expect(mesa).toBeVisible()
  // Longas o bastante para durarem a medida toda.
  await mestre.evaluate((cena) => {
    const loja = (window as unknown as JanelaDaMedida).__labSonda?.batalhaStore?.getState() // as: a sonda pendura no window
    if (loja === undefined) throw new Error('sem a sonda: faça o build com VITE_LAB_SONDA=1')
    ;['Vulnerável', 'Agarrado', 'Queimando'].forEach((nome, i) => loja.porSelo(cena, `tok-pers_npc_${i + 1}`, { nome, turnos: 60 }))
  }, CENA)
  await mestre.waitForTimeout(1_500)
  return { ctx, mestre, mesa }
}

for (const fichas of FICHAS) {
  test(`passar a vez com ${fichas} fichas e uma jogadora`, async ({ browser, baseURL }) => {
    if (baseURL === undefined) throw new Error('sem baseURL no playwright.desempenho.config')
    const telas: Record<string, ReturnType<typeof resumo>> = {}
    const medir = async (mestre: Page, onde: Page | Locator, tela: string) => {
      const trocas = await passarAVez(mestre, onde, fichas * VOLTAS)
      telas[tela] = resumo(trocas)
      console.log(`MEDIDA passar-a-vez ${fichas} fichas, ${tela}: ${JSON.stringify(telas[tela])}`)
      if (SAIDA !== '') appendFileSync(SAIDA, `${JSON.stringify({ fichas, tela, ...telas[tela], trocas })}\n`)
    }

    const sozinho = await abrirABatalha(browser, baseURL, fichas, false)
    await medir(sozinho.mestre, sozinho.mesa, 'mesa sem jogadora')
    await sozinho.ctx.close()

    const { ctx, mestre, mesa } = await abrirABatalha(browser, baseURL, fichas, true)
    await medir(mestre, mesa, 'mesa com jogadora')
    if (COM_PERFIL) {
      const cdp = await ctx.newCDPSession(mestre)
      await comecarPerfil(cdp)
      await passarAVez(mestre, mesa, fichas)
      console.log(`PERFIL passar-a-vez ${fichas} fichas: ${JSON.stringify(await terminarPerfil(cdp, DIST, `passar-a-vez-${fichas}`), null, 1)}`)
      await cdp.detach()
    }
    await mesa.getByRole('button', { name: 'Mais', exact: true }).click()
    await mesa.getByRole('menuitem', { name: 'Jogar como jogador' }).click()
    await expect(mesa).toBeHidden()
    await mestre.waitForTimeout(1_000)
    await medir(mestre, mestre, 'como jogador')

    await ctx.close()
    for (const [tela, { pior }] of Object.entries(telas)) expect.soft(pior, `${fichas} fichas, ${tela}: a pior tarefa de uma troca`).toBeLessThan(META_MS)
  })
}
