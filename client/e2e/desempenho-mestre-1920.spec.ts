import { test, type CDPSession, type Page } from '@playwright/test'
import { mkdirSync, writeFileSync } from 'node:fs'
import { AVENTURA_DA_ROTINA, CENA_A, CENA_B, discoDaRotina } from '../desempenho/mapaDaRotina'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'

/**
 * O MESTRE A 1920x1080 COM A ROTINA LIGADA (dívida do item 7, 16/12/2026): a mesma mesa da medida da inundação
 * (`desempenho/mapaDaRotina.ts`, 1 cena, 80 de gente, 30 fichas com vida, a Ana no pátio), sem água. Mede o p95 do
 * quadro e a maior tarefa longa do mestre a 1920 e a 1280 e da Ana a 1920, e grava um perfil de CPU do mestre (as
 * funções que mais gastam). Só roda com PROVA_MESTRE_1920=1; a saída vai para PROVA_SAIDA (fora do repo).
 *
 * PROVA_CENAS=2 (B32, 29/12/2026): uma segunda cena igual, aberta uma vez e deixada viva por trás. A Ana e o mestre ficam na
 * primeira: o que a outra custa às duas telas é o que se mede.
 */
test.use({ trace: 'off', video: 'off', viewport: { width: 1920, height: 1080 } })

const TELA_GRANDE = { width: 1920, height: 1080 }
const TELA_MEDIA = { width: 1280, height: 800 }
const JANELA_MS = 8_000
const JANELAS = 3
/** Intervalo entre quadros acima de 1,5 quadro conta como perdido (o p95 pula de 16,9 para 33 ms com 5% deles). */
const PERDIDO_MS = 25
const QUANTAS_FUNCOES = 40

type Medida = { p95: number; p99: number; mediana: number; quadros: number; perdidos: number; tarefaMaisLonga: number; longas: number[] }

async function ligarOMedidor(pagina: Page): Promise<void> {
  await pagina.evaluate(() => {
    const w = window as unknown as { __medidor?: { quadros: number[]; longas: number[]; ligado: boolean } }
    const m = { quadros: [] as number[], longas: [] as number[], ligado: true }
    w.__medidor = m
    new PerformanceObserver((lista) => {
      for (const e of lista.getEntries()) if (m.ligado) m.longas.push(e.duration)
    }).observe({ type: 'longtask', buffered: false })
    let antes = performance.now()
    const quadro = (agora: number): void => {
      if (!m.ligado) return
      m.quadros.push(agora - antes)
      antes = agora
      requestAnimationFrame(quadro)
    }
    requestAnimationFrame(quadro)
  })
}

async function lerOMedidor(pagina: Page): Promise<Medida> {
  return pagina.evaluate((perdido) => {
    const w = window as unknown as { __medidor?: { quadros: number[]; longas: number[]; ligado: boolean } }
    const m = w.__medidor
    if (m === undefined) throw new Error('medidor desligado')
    m.ligado = false
    const q = m.quadros.slice(1).sort((a, b) => a - b)
    const em = (f: number): number => Math.round((q[Math.min(q.length - 1, Math.floor(q.length * f))] ?? 0) * 10) / 10
    return { p95: em(0.95), p99: em(0.99), mediana: em(0.5), quadros: q.length, perdidos: q.filter((ms) => ms > perdido).length, tarefaMaisLonga: Math.round(Math.max(0, ...m.longas)), longas: m.longas.map((d) => Math.round(d)) }
  }, PERDIDO_MS)
}

type NoDoPerfil = { id: number; callFrame: { functionName: string; url: string; lineNumber: number }; children?: number[] }
type Perfil = { nodes: NoDoPerfil[]; samples: number[]; timeDeltas: number[]; startTime: number; endTime: number }

/** O tempo próprio (self) e o total (com os filhos) de cada função, em ms, das amostras do perfil. */
function resumirPerfil(perfil: Perfil): { totalMs: number; proprio: Array<{ fn: string; ms: number }>; total: Array<{ fn: string; ms: number }> } {
  const porId = new Map(perfil.nodes.map((n) => [n.id, n]))
  const pai = new Map<number, number>()
  for (const n of perfil.nodes) for (const f of n.children ?? []) pai.set(f, n.id)
  const nome = (n: NoDoPerfil): string => {
    const arq = n.callFrame.url.replace(/^.*\/src\//, 'src/').replace(/\?.*$/, '')
    return `${n.callFrame.functionName || '(anon)'} ${arq}:${n.callFrame.lineNumber + 1}`
  }
  const proprio = new Map<string, number>()
  const total = new Map<string, number>()
  perfil.samples.forEach((id, i) => {
    const ms = (perfil.timeDeltas[i + 1] ?? 0) / 1000
    const n = porId.get(id)
    if (n === undefined) return
    proprio.set(nome(n), (proprio.get(nome(n)) ?? 0) + ms)
    const vistos = new Set<string>()
    for (let atual: number | undefined = id; atual !== undefined; atual = pai.get(atual)) {
      const no = porId.get(atual)
      if (no === undefined) break
      const k = nome(no)
      if (vistos.has(k)) continue
      vistos.add(k)
      total.set(k, (total.get(k) ?? 0) + ms)
    }
  })
  const topo = (m: Map<string, number>): Array<{ fn: string; ms: number }> => [...m].sort((a, b) => b[1] - a[1]).slice(0, QUANTAS_FUNCOES).map(([fn, ms]) => ({ fn, ms: Math.round(ms) }))
  return { totalMs: Math.round((perfil.endTime - perfil.startTime) / 1000), proprio: topo(proprio), total: topo(total) }
}

async function medirJanela(mestre: Page, ana: Page, cdp: CDPSession | null): Promise<{ mestre: Medida; jogadora: Medida; perfil?: ReturnType<typeof resumirPerfil> }> {
  if (cdp !== null) {
    await cdp.send('Profiler.enable')
    await cdp.send('Profiler.setSamplingInterval', { interval: 250 })
    await cdp.send('Profiler.start')
  }
  await Promise.all([ligarOMedidor(mestre), ligarOMedidor(ana)])
  await mestre.waitForTimeout(JANELA_MS)
  const [doMestre, daAna] = await Promise.all([lerOMedidor(mestre), lerOMedidor(ana)])
  if (cdp === null) return { mestre: doMestre, jogadora: daAna }
  const { profile } = (await cdp.send('Profiler.stop')) as { profile: Perfil }
  const saida = process.env.PROVA_SAIDA
  if (saida !== undefined) writeFileSync(`${saida}/mestre.cpuprofile`, JSON.stringify(profile))
  return { mestre: doMestre, jogadora: daAna, perfil: resumirPerfil(profile) }
}

/** A janela com a sonda do Vite de desenvolvimento (`src/lib/sondaDeDesempenho.ts`). */
type JanelaComSonda = Window & {
  __labSonda?: {
    adventureStore?: { getState(): { switchScene(id: string): unknown } }
    vidaStore?: { getState(): { gente: ReadonlyMap<string, unknown> } }
  }
}

/** Abre a cena B e volta: daí em diante a vida dela anda por trás da A. */
async function deixarASegundaCenaViva(mestre: Page): Promise<void> {
  for (const id of [CENA_B, CENA_A]) {
    await mestre.evaluate((cena) => (window as JanelaComSonda).__labSonda?.adventureStore?.getState().switchScene(cena), id)
    await mestre.waitForTimeout(3_000)
  }
  const comGente = await mestre.evaluate(() => [...((window as JanelaComSonda).__labSonda?.vidaStore?.getState().gente.keys() ?? [])])
  if (!comGente.includes(CENA_B)) throw new Error(`a cena B não ficou viva: ${comGente.join(', ')}`)
}

test.afterEach(async () => {
  await fecharAsJogadoras()
})

test('o mestre a 1920 com a rotina ligada: p95 do quadro, tarefa longa e perfil', async ({ page: mestre, browser, baseURL }) => {
  test.skip(process.env.PROVA_MESTRE_1920 !== '1', 'só a medida do mestre a 1920 (PROVA_MESTRE_1920=1)')
  test.setTimeout(480_000)
  mestre.setDefaultTimeout(15_000)
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  const saida = process.env.PROVA_SAIDA ?? `${process.env.TEMP ?? '.'}/medida-mestre-1920`
  mkdirSync(saida, { recursive: true })
  await mestre.setViewportSize(TELA_GRANDE)
  const cenas = process.env.PROVA_CENAS === '2' ? 2 : 1
  const { arquivos } = discoDaRotina(cenas)
  const rede = await mestreAbreAMesa(mestre, { arquivos, aventura: AVENTURA_DA_ROTINA, codigo: 'ROTI01', guardaAsGravacoes: false })
  const ana = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-ana', nome: 'Ana', viewport: TELA_GRANDE, espera: 10_000 })
  await mestreAtribui(mestre, 'Ana', 'Ficha Ana')
  if (cenas === 2) await deixarASegundaCenaViva(mestre)
  await mestre.waitForTimeout(3_000)
  const cdp = process.env.PROVA_SEM_PERFIL === '1' ? null : await mestre.context().newCDPSession(mestre)
  const janelas: Array<{ nome: string; mestre: Medida; jogadora: Medida }> = []
  const perfis: Array<ReturnType<typeof resumirPerfil>> = []
  for (let i = 1; i <= JANELAS; i += 1) {
    // O perfil só na última janela de cada tela: o perfilador pesa um pouco e as outras janelas medem limpas.
    const r = await medirJanela(mestre, ana, i === JANELAS ? cdp : null)
    janelas.push({ nome: `1920, janela ${i}${i === JANELAS && cdp !== null ? ' (com perfil)' : ''}`, mestre: r.mestre, jogadora: r.jogadora })
    if (r.perfil !== undefined) perfis.push(r.perfil)
  }
  await mestre.setViewportSize(TELA_MEDIA)
  await mestre.waitForTimeout(2_000)
  for (let i = 1; i <= 2; i += 1) {
    const r = await medirJanela(mestre, ana, null)
    janelas.push({ nome: `1280, janela ${i}`, mestre: r.mestre, jogadora: r.jogadora })
  }
  const resumo = janelas.map((j) => `${j.nome}: mestre p95 ${j.mestre.p95} ms (p99 ${j.mestre.p99}, mediana ${j.mestre.mediana}, ${j.mestre.perdidos}/${j.mestre.quadros} perdidos, maior tarefa ${j.mestre.tarefaMaisLonga} ms) | Ana p95 ${j.jogadora.p95} ms (${j.jogadora.perdidos}/${j.jogadora.quadros}, maior ${j.jogadora.tarefaMaisLonga} ms)`)
  console.log(resumo.join('\n'))
  writeFileSync(`${saida}/medida.json`, JSON.stringify({ quando: new Date().toISOString(), cenas, janelaMs: JANELA_MS, janelas, perfis }, null, 2))
})
