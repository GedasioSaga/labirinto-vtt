// E2E do balão dos atalhos só com ícone da barra do jogador (T2 (c) do PLANO dos itens, 04/12/2026).
//
// O QUE PROVA: entre 700 e 899 px os atalhos da barra do jogador ficam só com o ícone (T1), também fora da
// batalha, e o mouse em cima de um deles mostra o balão com o nome (T2, `3df418ff2`). Desde a F5 (`de7b32b2f`) o
// balão cresce para a esquerda, da borda direita do botão, e ninguém o tinha visto na tela. Aqui, a 768 x 1024
// com o mouse, fora da batalha e na batalha (a barra da batalha ganhou a mesma âncora nessa faixa): cada balão
// aparece com o nome, fica inteiro dentro da tela e não cobre nenhum outro botão.
//
// COMO PROVA: `player.html` inteiro no Chromium de verdade, com o host feito pelo próprio teste no WebSocket
// roteado (como task-hud-do-jogador-sem-sobreposicao.spec.ts). A jogadora entra por cliques e o mouse passa por
// cima de cada atalho; a batalha chega pela rede, do host. Nenhum setState nem store. O balão é um pseudo-elemento
// (`::after`), que não tem localizador: a caixa dele é lida do estilo calculado, só para medir.
import { test, expect, type Locator, type Page, type WebSocketRoute } from '@playwright/test'
import { createExploration, encodeExploration } from '../src/lib/exploration'
import { addToken, createEmptyMap } from '../src/lib/mapFactory'
import type { MapData, RegionPoint } from '../src/types/map'

// Disco apertado nesta máquina: sem trace e sem vídeo. O screenshot de falha fica.
test.use({ trace: 'off', video: 'off', viewport: { width: 768, height: 1024 }, hasTouch: false, isMobile: false })

const PRINTS = '../docs/qualidade-de-vida/depois'
const LADO = 1000
const VISAO_TODA: RegionPoint[][] = [
  [
    { x: 0, y: 0 },
    { x: LADO, y: 0 },
    { x: LADO, y: LADO },
    { x: 0, y: LADO },
  ],
]
/**
 * Os atalhos que o recorte acende, na ordem da barra, com o nome que o balão diz. 04/12/2026: o "Inventário (I)"
 * saiu da barra (pedido do dono); a tecla I e o expandir moram no "Inventário" do painel.
 */
const DICAS_FORA = ['Centralizar em mim', 'Documentos (D)', 'Ficha de personagem']
const DICAS_NA_BATALHA = ['Centralizar em mim', 'Documentos (D)', 'Ficha de personagem']
/** A batalha mais curta que o jogador aceita: rodada 1, sem vez e sem cartas (como playerConnection.recusaDaBatalha.test.ts). */
const BATALHA_VAZIA = { rodada: 1, turno: { n: 0, m: 0 }, vez: null, proxima: null, minhaVez: false, vezForaDaVista: false, cartas: [], registro: [], regras: null }

function mapaDoJogador(): MapData {
  return addToken(createEmptyMap('m1', 'Salão', 20, 20, 50), { id: 'ficha-ana', characterId: null, name: 'Ana', x: 225, y: 225, size: 1, image: null })
}

/** O host de mentira: a cada `join` responde com a sessão, o recorte da cena e a ficha de personagem (acende o atalho "Ficha"). */
class HostDeMentira {
  private socket: WebSocketRoute | null = null

  ligar(ws: WebSocketRoute): void {
    this.socket = ws
    ws.onMessage((bruto) => {
      const msg: unknown = JSON.parse(typeof bruto === 'string' ? bruto : bruto.toString('utf8'))
      if (typeof msg !== 'object' || msg === null || !('type' in msg) || msg.type !== 'join') return
      const map = mapaDoJogador()
      this.mandar({ type: 'welcome', playerId: 'p-ana', resumeToken: 'tok-ana', name: 'Ana' })
      this.mandar({ type: 'snapshot', rev: 1, map, vision: VISAO_TODA, explored: encodeExploration(createExploration(map)), ownTokens: ['ficha-ana'], concealed: [], sceneName: 'Casa do porto' })
      this.mandar({ type: 'personagens', personagens: [], tokens: [{ tokenId: 'ficha-ana', nome: 'Ana', personagemId: null }] })
    })
  }

  mandar(msg: object): void {
    if (this.socket === null) throw new Error('nenhum jogador conectado')
    this.socket.send(JSON.stringify(msg))
  }
}

async function jogadoraEntra(page: Page): Promise<HostDeMentira> {
  const host = new HostDeMentira()
  await page.routeWebSocket(
    (url) => url.pathname === '/ws',
    (ws) => host.ligar(ws),
  )
  await page.goto('/player.html')
  await page.getByLabel('Código da mesa online').fill('BALAO1')
  await page.getByLabel('Seu nome').fill('Ana')
  await page.getByRole('button', { name: 'Entrar' }).click()
  await expect(page.getByRole('group', { name: 'Zoom do mapa' })).toBeVisible()
  return host
}

interface Balao {
  /** O `content` calculado: o nome entre aspas. */
  texto: string
  opacidade: number
  esquerda: number
  direita: number
  topo: number
  base: number
  /** Os controles à vista que a caixa do balão cruza, e o que não deu para medir. */
  problemas: string[]
}

/**
 * A caixa do balão de um atalho e o que ela cruza. O balão é posicionado (`position: absolute`), então o estilo
 * calculado dá os deslocamentos usados em px: a caixa vai de `left` a `largura - right`, por dentro da borda do
 * botão. Os controles: botões, abas e campos à vista, fora o próprio atalho.
 */
async function balaoDe(botao: Locator): Promise<Balao> {
  return botao.evaluate((el) => {
    const estilo = getComputedStyle(el, '::after')
    const r = el.getBoundingClientRect()
    const x0 = r.left + el.clientLeft
    const y0 = r.top + el.clientTop
    const px = (valor: string): number => Number.parseFloat(valor)
    const caixa = {
      esquerda: x0 + px(estilo.left),
      direita: x0 + el.clientWidth - px(estilo.right),
      topo: y0 + px(estilo.top),
      base: y0 + el.clientHeight - px(estilo.bottom),
    }
    const problemas: string[] = []
    // `auto` no estilo calculado (sem o valor usado) vira NaN: melhor reprovar que passar sem medir.
    if (Object.values(caixa).some((n) => Number.isNaN(n))) {
      problemas.push(`sem caixa medida: left ${estilo.left}, right ${estilo.right}, top ${estilo.top}, bottom ${estilo.bottom}`)
    }
    for (const outro of Array.from(document.querySelectorAll<HTMLElement>('button, [role="tab"], a[href], input, select, textarea'))) {
      if (outro === el || el.contains(outro) || !outro.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue
      const o = outro.getBoundingClientRect()
      // O que é só do leitor de tela é um recorte de 1 px: não é alvo de ninguém.
      if (o.width < 2 || o.height < 2) continue
      const cruzaDeLado = Math.min(caixa.direita, o.right) - Math.max(caixa.esquerda, o.left)
      const cruzaDeAlto = Math.min(caixa.base, o.bottom) - Math.max(caixa.topo, o.top)
      if (cruzaDeLado > 0.5 && cruzaDeAlto > 0.5) {
        const nome = (outro.getAttribute('aria-label') ?? outro.textContent ?? '').trim().slice(0, 32)
        problemas.push(`cobre ${outro.tagName.toLowerCase()} "${nome}" (${Math.round(o.left)}..${Math.round(o.right)} x ${Math.round(o.top)}..${Math.round(o.bottom)})`)
      }
    }
    return { texto: estilo.content, opacidade: Number(estilo.opacity), ...caixa, problemas }
  })
}

/** O mouse em cima de cada atalho só com ícone, na ordem da barra; devolve tudo o que saiu da tela ou cobriu outro controle. */
async function passarPorCadaAtalho(page: Page, dicas: readonly string[], print: string): Promise<string[]> {
  const atalhos = page.locator('.pp-bar > button[data-dica]')
  await expect(atalhos).toHaveCount(dicas.length)
  const achados: string[] = []
  for (const [i, dica] of dicas.entries()) {
    const atalho = atalhos.nth(i)
    await expect(atalho).toHaveAttribute('data-dica', dica)
    await atalho.hover()
    // Chega depois da espera do tema (320 ms) e de 125 ms de entrada; aberto o primeiro, os vizinhos abrem na hora.
    await expect.poll(async () => (await balaoDe(atalho)).opacidade, { message: `o balão de "${dica}" deveria aparecer com o mouse em cima` }).toBe(1)
    const balao = await balaoDe(atalho)
    expect(balao.texto, `o balão de "${dica}" diz o nome`).toBe(`"${dica}"`)
    const tela = page.viewportSize()
    if (tela === null) throw new Error('a página sem viewport')
    const caixa = `${Math.round(balao.esquerda)}..${Math.round(balao.direita)} x ${Math.round(balao.topo)}..${Math.round(balao.base)}`
    if (balao.esquerda < 0 || balao.topo < 0 || balao.direita > tela.width || balao.base > tela.height) {
      achados.push(`"${dica}": o balão sai da tela (${caixa}, tela ${tela.width} x ${tela.height})`)
    }
    for (const problema of balao.problemas) achados.push(`"${dica}": o balão (${caixa}) ${problema}`)
    if (i === 0) await page.screenshot({ path: `${PRINTS}/${print}.png` })
  }
  return achados
}

/** A batalha chega do host, como na mesa: a barra vira a da batalha. */
async function batalhaComeca(page: Page, host: HostDeMentira): Promise<void> {
  host.mandar({ type: 'batalha.estado', estado: BATALHA_VAZIA })
  await expect(page.locator('.pp-bar')).toHaveClass(/pp-bar--batalha/)
}

test.describe('balão dos atalhos só com ícone, a 768 px com o mouse', () => {
  test('fora da batalha: cada balão aparece inteiro na tela e não cobre outro botão', async ({ page }) => {
    await jogadoraEntra(page)
    await expect(page.locator('.pp-bar')).not.toHaveClass(/pp-bar--batalha/)
    const achados = await passarPorCadaAtalho(page, DICAS_FORA, 'barra-balao-01-fora-da-batalha-768')
    expect(achados, 'balões fora da tela ou por cima de outro botão').toEqual([])
  })

  test('na batalha: o mesmo, com o "Centralizar em mim"', async ({ page }) => {
    await batalhaComeca(page, await jogadoraEntra(page))
    const achados = await passarPorCadaAtalho(page, DICAS_NA_BATALHA, 'barra-balao-02-na-batalha-768')
    expect(achados, 'balões fora da tela ou por cima de outro botão').toEqual([])
  })
})

// A barra da batalha fica só com o ícone também acima de 899 px, com o balão de base (que cresce para a direita).
// Com o painel aberto, embaixo dela estão as mesmas abas.
test.describe('balão da barra da batalha, a 1280 px com o mouse', () => {
  test.use({ viewport: { width: 1280, height: 800 } })

  test('cada balão aparece inteiro na tela e não cobre outro botão', async ({ page }) => {
    await batalhaComeca(page, await jogadoraEntra(page))
    const achados = await passarPorCadaAtalho(page, DICAS_NA_BATALHA, 'barra-balao-03-na-batalha-1280')
    expect(achados, 'balões fora da tela ou por cima de outro botão').toEqual([])
  })
})
