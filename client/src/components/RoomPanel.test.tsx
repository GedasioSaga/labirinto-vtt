import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import type { TunnelState } from '../net/hostBridge'
import type { PlayerInfo } from '../net/hostSession'
import { abrirFicha } from './grupoTeste'
import { TopoDaSala } from './livro/TopoDaSala'
import { gruposDeAtribuir } from './AtribuirToken'
import { FIREWALL_HINT, LASER_HINT, PLAN_HINT, RoomPanel, TUNNEL_WARNING, assignOptionLabel, assignableTokens, downloadLabel, playerStatusLabel, qrDataUrl, tokenDotColor } from './RoomPanel'

const noop = vi.fn()
const handlers = { onStart: noop, onStop: noop, onStartTunnel: noop, onStopTunnel: noop, onAssign: noop, onUnassign: noop, onKick: noop, onVisionRadiusChange: noop, onVisionFactorChange: noop, onRevealPlan: noop, onHidePlan: noop, clues: { rows: [], onCenter: noop, onToggle: noop } }
const TOKENS = [
  { id: 't1', name: 'Herói' },
  { id: 't2', name: 'Ladino' },
]
const ROOM = { code: 'AB12CD', urls: ['http://10.0.0.2:7777'], qrSvg: '<svg/>' }
const IDLE: TunnelState = { kind: 'idle' }

function player(overrides: Partial<PlayerInfo> = {}): PlayerInfo {
  return { clientId: 'c1', playerId: 'p1', name: 'Ana', status: 'waiting', connected: true, tokenIds: [], visionRadius: 700, visionFactor: 1, ...overrides }
}

/**
 * O pop "Convidar jogadores" do topo da Sala (livro da mesa, fatia 4): o
 * túnel, os endereços da rede local, o QR e a nota do firewall moram nele.
 */
function renderWithTunnel(tunnel: TunnelState): string {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  try {
    act(() => root.render(<TopoDaSala room={ROOM} players={[]} tunnel={tunnel} {...handlers} />))
    act(() => [...container.querySelectorAll('button')].find((b) => b.textContent === 'Convidar')?.click())
    const pop = document.querySelector('[role="dialog"][aria-label="Convidar jogadores"]')
    return `${container.innerHTML}${pop?.outerHTML ?? ''}`
  } finally {
    act(() => root.unmount())
    container.remove()
  }
}

describe('RoomPanel', () => {
  it('botão Laser aparece com a sala aberta (topo da Sala) e reflete o estado em aria-pressed', () => {
    const off = renderToStaticMarkup(<TopoDaSala room={ROOM} players={[]} tunnel={IDLE} {...handlers} onToggleLaser={noop} />)
    expect(off).toMatch(/<button[^>]*aria-pressed="false"[^>]*><svg.*?<\/svg>Laser<\/button>/)
    expect(off).toContain(LASER_HINT)
    const on = renderToStaticMarkup(<TopoDaSala room={ROOM} players={[]} tunnel={IDLE} {...handlers} laserOn onToggleLaser={noop} />)
    expect(on).toMatch(/<button[^>]*aria-pressed="true"[^>]*><svg.*?<\/svg>Laser<\/button>/)
    const closed = renderToStaticMarkup(<TopoDaSala room={null} players={[]} tunnel={IDLE} {...handlers} onToggleLaser={noop} />)
    expect(closed).not.toContain('Laser<')
  })

  it('B3: quem aguarda tem o raio de visão à vista com o valor efetivo; sem cena, nada de planta nem dica', () => {
    const html = renderToStaticMarkup(<RoomPanel room={ROOM} players={[player({ visionRadius: 350 })]} tokens={TOKENS} tunnel={IDLE} {...handlers} />)
    expect(html).toMatch(/<label class="lb-label" for="lb-room-vision-p1">Raio de visão<\/label>/)
    expect(html).toContain('350 px')
    expect(html).toMatch(/<input id="lb-room-vision-p1" class="lb-range" type="range" min="50" max="2000" step="50" value="350"\/>/)
    // Revelar planta e a dica moram na aba Visão de quem joga (RoomPanel.compacta.test.tsx): no cartão de quem chega, nada disso.
    expect(html).not.toContain('>Revelar planta</button>')
    expect(html).not.toContain(PLAN_HINT)
  })

  it('"Remover …" dá o nome da ficha que está numa cena de FUNDO (quem viajou), não o id', () => {
    // A ficha da Ana não está em cena nenhuma (dada e desfeita com Ctrl+Z): sem chip, e nunca o id no lugar do nome.
    const viajou = player({ status: 'playing', tokenIds: ['tok-cripta'] })
    Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
    const container = document.createElement('div')
    document.body.appendChild(container)
    const root = createRoot(container)
    try {
      act(() => root.render(<RoomPanel room={ROOM} players={[viajou]} tokens={TOKENS} tunnel={IDLE} {...handlers} />))
      expect(abrirFicha(container, 'Ana', 'ficha').innerHTML).not.toContain('tok-cripta')
      const todasAsCenas = [...TOKENS, { id: 'tok-cripta', name: 'Lanterna', sceneName: 'Cripta' }]
      act(() => root.render(<RoomPanel room={ROOM} players={[viajou]} tokens={todasAsCenas} tunnel={IDLE} {...handlers} />))
      const html = abrirFicha(container, 'Ana', 'ficha').innerHTML
      expect(html).toContain('Remover Lanterna')
      expect(html).not.toContain('tok-cripta<')
    } finally {
      act(() => root.unmount())
      container.remove()
    }
  })

  it('qrDataUrl codifica o SVG', () => {
    expect(qrDataUrl('<svg a="1"/>')).toBe('data:image/svg+xml;charset=utf-8,%3Csvg%20a%3D%221%22%2F%3E')
  })

  it('playerStatusLabel e assignableTokens', () => {
    expect(playerStatusLabel(player())).toBe('aguardando · conectado')
    expect(playerStatusLabel(player({ status: 'playing', connected: false }))).toBe('jogando · desconectado')
    expect(assignableTokens(TOKENS, player({ tokenIds: ['t1'] }))).toEqual([{ id: 't2', name: 'Ladino' }])
  })

  it('lista de atribuir mostra o nome de cada token, sem os já atribuídos', () => {
    const tokens = [...TOKENS, { id: 't3', name: 'Token 1' }]
    const grupos = gruposDeAtribuir(tokens, player({ tokenIds: ['t2'] }), new Map())
    expect(grupos.map((grupo) => grupo.linhas.map((linha) => ({ id: linha.token.id, nome: linha.nome })))).toEqual([
      [
        { id: 't1', nome: 'Herói' },
        { id: 't3', nome: 'Token 1' },
      ],
    ])
    // O campo do card abre a lista: fechado, é um botão com o nome "Atribuir token".
    const html = renderToStaticMarkup(<RoomPanel room={ROOM} players={[player({ tokenIds: ['t2'] })]} tokens={tokens} tunnel={IDLE} {...handlers} />)
    expect(html).toContain('aria-haspopup="dialog"')
    expect(assignOptionLabel({ id: 'x', name: 'Ladino' })).toBe('● Ladino')
  })

  it('tokenDotColor é estável por id e cai na paleta; ids diferentes podem ter cores diferentes', () => {
    expect(tokenDotColor('t1')).toBe(tokenDotColor('t1'))
    expect(tokenDotColor('t1')).toMatch(/^#[0-9a-f]{6}$/)
    const colors = new Set(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].map(tokenDotColor))
    expect(colors.size).toBeGreaterThan(1)
  })

  it('sem sala o topo mostra Abrir mesa online e a Rede (a dica do firewall no pop), e a página Grupo a mesa vazia', () => {
    const html = renderToStaticMarkup(<TopoDaSala room={null} players={[]} tunnel={IDLE} {...handlers} />)
    expect(html).toContain('Abrir mesa online')
    expect(html).toContain('Fechada')
    expect(html).not.toContain('Mais da mesa online')
    expect(html).not.toContain('Tornar pública')
    expect(html).toMatch(/aria-haspopup="dialog"[^>]*><svg.*?<\/svg>Rede<\/button>/)
    expect(renderToStaticMarkup(<RoomPanel room={null} players={[]} tokens={TOKENS} tunnel={IDLE} {...handlers} />)).toContain('A mesa está vazia')
  })

  it('com sala mostra código (topo), URLs e QR (Convidar) e jogadores (Grupo); Expulsar só para quem está conectado', () => {
    const players = [player(), player({ playerId: 'p2', clientId: null, name: 'Bia', connected: false, tokenIds: ['t2'] })]
    const topo = renderToStaticMarkup(<TopoDaSala room={ROOM} players={players} tunnel={IDLE} {...handlers} />)
    expect(topo).toContain('aria-label="Código da mesa online AB12CD. Clique para copiar"')
    expect(topo).toContain('aria-label="Mais da mesa online"')
    const convite = renderWithTunnel(IDLE)
    expect(convite).toContain('http://10.0.0.2:7777')
    expect(convite).toContain('alt="QR da mesa online"')
    const html = renderToStaticMarkup(<RoomPanel room={ROOM} players={players} tokens={TOKENS} tunnel={IDLE} {...handlers} />)
    // "Bia — aguardando · desconectado": o nome à vista, o status inteiro para o leitor de tela.
    expect(html).toMatch(/>Bia<\/strong><span class="lb-sr-only"> — aguardando · desconectado<\/span>/)
    // A linha fechada da Bia diz o personagem; o "Remover Ladino" mora na aba Ficha (RoomPanel.compacta.test.tsx).
    expect(html).toContain('>Ladino</span>')
    // Ana chega conectada (cartão aberto, com Expulsar); quem caiu (Bia) não tem conexão para derrubar.
    expect(html.split('>Expulsar</button>').length - 1).toBe(1)
  })

  it('idle: botão Tornar pública habilitado e a dica do firewall no pop Convidar', () => {
    const html = renderWithTunnel(IDLE)
    expect(html).toMatch(/<button type="button" class="gr-bt gr-bt--p gr-bt--largo">Tornar pública<\/button>/)
    expect(html).toContain(FIREWALL_HINT)
    expect(html).not.toContain('Link público')
  })

  it('downloading: porcentagem com role status e botão desabilitado', () => {
    expect(downloadLabel(0.426)).toBe('Baixando cloudflared 43%')
    const html = renderWithTunnel({ kind: 'downloading', progress: 0.43 })
    expect(html).toContain('<p class="gr-nota" role="status">Baixando cloudflared 43%</p>')
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>Tornar pública<\/button>/)
  })

  it('connecting: texto de conexão e botão desabilitado', () => {
    const html = renderWithTunnel({ kind: 'connecting' })
    expect(html).toContain('Conectando ao túnel…')
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>Tornar pública<\/button>/)
    expect(html).toMatch(/<button(?![^>]*disabled)[^>]*>Cancelar<\/button>/)
  })

  it('downloading: botão Cancelar habilitado para desistir do download', () => {
    const html = renderWithTunnel({ kind: 'downloading', progress: 0.1 })
    expect(html).toMatch(/<button(?![^>]*disabled)[^>]*>Cancelar<\/button>/)
  })

  it('idle e ready: sem botão Cancelar', () => {
    expect(renderWithTunnel({ kind: 'idle' })).not.toContain('>Cancelar<')
    expect(renderWithTunnel({ kind: 'ready', url: 'https://a-b.trycloudflare.com/player', qrSvg: '<svg/>' })).not.toContain('>Cancelar<')
  })

  it('error: mensagem acima do botão Tornar pública', () => {
    const html = renderWithTunnel({ kind: 'error', message: 'sem internet' })
    expect(html).toContain('role="alert">sem internet</p>')
    expect(html.indexOf('sem internet')).toBeLessThan(html.indexOf('Tornar pública'))
    expect(html).not.toMatch(/disabled=""[^>]*>Tornar pública/)
  })

  it('ready: link, QR público no lugar do da LAN, aviso, encerrar; código e URLs da LAN continuam', () => {
    const url = 'https://abc-def.trycloudflare.com'
    const html = renderWithTunnel({ kind: 'ready', url, qrSvg: '<svg id="pub"/>' })
    expect(html).toContain('Link público')
    expect(html).toContain(`<strong class="lb-room__link">${url}</strong>`)
    expect(html).toContain('alt="QR do link público"')
    expect(html).toContain(qrDataUrl('<svg id="pub"/>').replace(/&/g, '&amp;'))
    expect(html).not.toContain('alt="QR da mesa online"')
    expect(html).toContain(TUNNEL_WARNING)
    expect(html).toContain('Encerrar link público')
    expect(html).not.toContain('Tornar pública')
    expect(html).toContain('AB12CD')
    expect(html).toContain('http://10.0.0.2:7777')
  })
})
