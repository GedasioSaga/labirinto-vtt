import { test, type Page } from '@playwright/test'

/**
 * O PRIMEIRO PASSO DOS PREPAROS (C4 da fila dos dados 3D, 07/12/2026): o app abre em '/' e o menu inicial tem de
 * mostrar "Carregar Mapa existente". Quatro jornadas caíram ali (dados-3d (4b) e (5), migracao-armas e
 * migracao-habilidades-m1), esperando 10 a 15 s pelo botão depois de o goto já ter voltado, e nenhuma deixou mais que
 * a linha do timeout: sem print (a jornada dos dados desliga o screenshot) e sem o snapshot da página (o error-context
 * sai sem ele quando a página está vazia ou não responde). 75 preparos seguidos não repetiram a queda (PLANO dos dados
 * 3D, C4). Por isso a queda agora traz o laudo: o print (se a página ainda responde) e o diário da página desde o goto
 * (navegações, load, erros, avisos do console, pedidos que falharam e respostas 4xx/5xx), anexados ao teste e escritos
 * na própria mensagem do erro. Não espera mais nem tenta de novo: o erro continua sendo o mesmo vermelho.
 */
export async function abrirOMenuInicial(page: Page, endereco = '/'): Promise<void> {
  const diario = ouvirAPagina(page)
  await page.goto(endereco)
  try {
    // `waitFor` e não `expect`: espera o mesmo tempo que o clique de antes esperava (o `setDefaultTimeout` da jornada),
    // e não os 5 s do expect, que deixariam o preparo mais apertado que antes.
    await page.getByRole('button', { name: /Carregar Mapa existente/ }).waitFor({ state: 'visible' })
  } catch (erro) {
    const print = await page.screenshot({ timeout: 5_000 }).catch(() => null)
    if (print !== null) await test.info().attach('menu-inicial-sem-botao', { body: print, contentType: 'image/png' })
    const laudo = `${print === null ? 'a página nem respondeu ao print' : 'print anexado'}; url ${page.url()}\n${diario.join('\n')}`
    await test.info().attach('menu-inicial-diario-da-pagina', { body: laudo, contentType: 'text/plain' })
    throw new Error(`o menu inicial não mostrou "Carregar Mapa existente" depois do goto('${endereco}'): ${laudo}`, { cause: erro })
  }
}

/** O que a página disse desde o goto, com o tempo de cada linha. Fica ouvindo enquanto a página viver. */
function ouvirAPagina(page: Page): string[] {
  const t0 = Date.now()
  const diario: string[] = []
  const anotar = (texto: string): void => {
    diario.push(`${Date.now() - t0} ms ${texto}`)
  }
  page.on('pageerror', (e) => anotar(`erro: ${e.message}`))
  page.on('console', (m) => {
    const texto = m.text()
    if (m.type() === 'error' || m.type() === 'warning' || texto.startsWith('[vite]')) anotar(`console.${m.type()}: ${texto.slice(0, 300)}`)
  })
  page.on('crash', () => anotar('a página caiu (crash)'))
  page.on('requestfailed', (r) => anotar(`pedido falhou: ${r.url()} ${r.failure()?.errorText ?? ''}`))
  page.on('response', (r) => {
    if (r.status() >= 400) anotar(`http ${r.status()}: ${r.url()}`)
  })
  page.on('load', () => anotar('load'))
  page.on('framenavigated', (f) => {
    if (f === page.mainFrame()) anotar(`navegou: ${f.url()}`)
  })
  return diario
}
