/**
 * A PERSEGUIÇÃO DE PROVA (R4.1 e R4.2 da rotina de NPC): um forte de 4 salas com portas (uma trancada) e paredes no
 * meio, o Tomé na ronda e a Cris jogada por um robô que joga como gente (250 ms de atraso, erro de mão), e o robô do
 * mestre, que responde ao alcance de 5 a 15 s depois. Roda a mesma conta da mesa: `passoDasFichasComVida`,
 * `olhosNaCena`, `guardasNaCena` e o juiz de `regras/vida/juiz.ts`. Sem tela: o gráfico é a amostra a cada 0,1 s.
 */
import type { MapData, Token, Wall } from '../../types/map'
import type { DiaDaFicha } from '../../types/mapa/diaDaFicha'
import { type JuizDaFicha, juizDepois, novoJuiz } from '../../regras/vida/juiz'
import { segmentsIntersect } from '../collision'
import { papelDaParede } from '../caminhamento/malha'
import { comPortasDoNpc, motorImediato, TiqueDosNpcs } from '../caminhamento/tiqueDosNpcs'
import { createEmptyMap } from '../mapFactory'
import { ficha, parede, porta, sala } from '../perigoPlanta.fixture'
import { comFichasMovidas, type FichaComVida, passoDasFichasComVida } from './fichas'
import { comGiroDoOlhar, type FaseDoGuarda, deixarPassar, GUARDA, guardasNaCena, paradoDeProposito, prender, soltar, vistaDoJuiz } from './guarda'
import { type AndarDoJogador, olhosNaCena } from './olhosNaCena'
import type { SuspeitaDeUm } from './suspeita'
import { type AvisosDaCena, avisosQueValem, SEM_AVISOS } from './tiro'
import type { Ponto } from './tipos'

export const GRID = 50
const TIQUE_MS = 200
const AMOSTRA_MS = 100
/** O robô anda a isto (casas/s), metade das sementes de cada jeito: correndo (menos que o guarda correndo, 4) e andando. */
const VELOCIDADES_DA_CRIS = [3, 2] as const
/** O robô decide de novo a cada isto (o `pensar` do protótipo). */
const PENSA_A_CADA_MS = 800
const ATRASO_MS = 250
const ERRO_DE_MAO = 0.06
/** Preso: tantos ms sem sair do lugar, sem estar parado de propósito. */
export const PRESO_MS = 5000

export const RONDA: readonly Ponto[] = [
  { x: 100, y: 75 },
  { x: 500, y: 75 },
  { x: 500, y: 275 },
  { x: 100, y: 275 },
]
const DIA: DiaDaFicha = {
  dia: { faz: 'ronda', onde: { t: 'ronda', pontos: [...RONDA] } },
  tarde: { faz: 'ronda', onde: { t: 'ronda', pontos: [...RONDA] } },
  noite: { faz: 'ronda', onde: { t: 'ronda', pontos: [...RONDA] } },
}
/** Para onde a Cris foge: um canto de cada sala longe da guarita. */
const FUGAS: readonly Ponto[] = [
  { x: 75, y: 625 },
  { x: 525, y: 625 },
  { x: 1125, y: 75 },
  { x: 875, y: 625 },
  { x: 1125, y: 625 },
]

/** Um forte: Guarita (A), Pátio (B), Depósito (C) e Cozinha (D); a porta C-D é trancada. */
export function forte(tokens: Token[]): MapData {
  const fechada = porta(false)
  const walls: Wall[] = [
    parede('n', 0, 0, 1200, 0),
    parede('s', 0, 700, 1200, 700),
    parede('o', 0, 0, 0, 700),
    parede('l', 1200, 0, 1200, 700),
    parede('v1', 600, 0, 600, 150),
    parede('p-ac', 600, 150, 600, 200, fechada),
    parede('v2', 600, 200, 600, 500),
    parede('p-bd', 600, 500, 600, 550, fechada),
    parede('v3', 600, 550, 600, 700),
    parede('h1', 0, 350, 250, 350),
    parede('p-ab', 250, 350, 300, 350, fechada),
    parede('h2', 300, 350, 850, 350),
    parede('p-cd', 850, 350, 900, 350, { ...fechada, locked: true }),
    parede('h3', 900, 350, 1200, 350),
    // As paredes do meio: o pilar da guarita e o muro do pátio (dá onde se esconder).
    parede('pilar', 300, 125, 300, 225),
    parede('muro', 150, 500, 400, 500),
  ]
  return {
    ...createEmptyMap('forte', 'Forte', 24, 14, GRID),
    walls,
    regions: [sala('A', 'Guarita', 0, 0, 600, 350), sala('B', 'Pátio', 0, 350, 600, 700), sala('C', 'Depósito', 600, 0, 1200, 350), sala('D', 'Cozinha', 600, 350, 1200, 700)],
    tokens,
    // R5.1: a perseguição só existe com a Furtividade ligada (desligada, o guarda só avisa).
    vidaDaCena: { furtividade: { ligada: true } },
    // R4.3: o sino da guarita, um alarme pendurado perto da porta do depósito.
    props: [{ id: 'sino', src: '', x: 525, y: 175, width: 50, height: 50, linkedMapPath: null, alarme: { alcance: 40 } }],
  }
}

export function tome(x = RONDA[0].x, y = RONDA[0].y, aoFlagrar?: 'alarme'): Token {
  return { ...ficha('tome', x, y), name: 'Tomé', vida: { jeito: 'guarda', dia: DIA, sala: 'A', ...(aoFlagrar === undefined ? {} : { aoFlagrar }) } }
}

/** Uma semente fixa (mulberry32): a mesma semente, a mesma partida. */
export function sorteio(semente: number): () => number {
  let a = semente >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** O centro da casa de `p`, dentro do forte (a mão do jogador solta a ficha numa casa). */
function naCasa(p: Ponto): Ponto {
  const casa = (v: number, max: number) => (Math.min(Math.max(Math.floor(v / GRID), 0), max - 1) + 0.5) * GRID
  return { x: casa(p.x, 24), y: casa(p.y, 14) }
}

/** A parede ou porta fechada barra o passo agora. */
function barra(w: Wall): boolean {
  const papel = papelDaParede(w)
  return papel === 'parede' || ((papel === 'porta' || papel === 'trancada') && w.door?.open !== true)
}

/** O passo de `de` a `para` atravessou alguma parede que barrava antes e depois dele? */
export function atravessou(antes: MapData, depois: MapData, de: Ponto, para: Ponto): string | null {
  if (de.x === para.x && de.y === para.y) return null
  const fechadaDepois = new Set(depois.walls.filter(barra).map((w) => w.id))
  return antes.walls.find((w) => barra(w) && fechadaDepois.has(w.id) && segmentsIntersect(de, para, { x: w.x1, y: w.y1 }, { x: w.x2, y: w.y2 }))?.id ?? null
}

export interface Amostra {
  t: number
  gx: number
  gy: number
  fase: FaseDoGuarda | 'rotina'
  cx: number
  cy: number
  suspeita: number
}

export interface Perseguicao {
  semente: number
  /** Houve flagra (a perseguição começou). */
  comecou: boolean
  paredes: number
  presos: number
  /** O Tomé voltou à ronda (sem estado de guarda e pisando um ponto dela) depois da perseguição. */
  voltouAoPosto: boolean
  alcances: number
  juiz: JuizDaFicha
  /** A maior velocidade (casas/s) medida em cada fase, de um tique ao outro. */
  maiorVelocidade: Map<string, number>
  /** A menor duração (ms) parado no "flagrou". */
  flagrouParadoMs: number[]
  amostras: Amostra[]
  /** O que deu errado, para quem for consertar: parede atravessada e guarda preso, com o instante e o lugar. */
  incidentes: string[]
  /** R4.3: a semente joga com "Vai ao alarme", e quantas vezes o Tomé tocou o sino. */
  alarme: boolean
  toques: number
}

/** Uma perseguição inteira, da ronda à volta ao posto. Para em 200 s de relógio. */
export function perseguir(semente: number, { mestre = semente % 2 === 0 ? 'escapar' : 'prender', grafico = false, alarme = Math.floor(semente / 4) % 2 === 1 }: { mestre?: 'escapar' | 'prender'; grafico?: boolean; alarme?: boolean } = {}): Perseguicao {
  const sorte = sorteio(semente)
  const velocidadeDaCris = VELOCIDADES_DA_CRIS[Math.floor(semente / 2) % 2] ?? 3
  const motor = motorImediato()
  const inicio = { x: 100 + Math.floor(sorte() * 8) * GRID + 25, y: 125 + Math.floor(sorte() * 4) * GRID }
  const fuga = FUGAS[Math.floor(sorte() * FUGAS.length)] ?? FUGAS[0]
  let map = forte([tome(RONDA[0].x, RONDA[0].y, alarme ? 'alarme' : undefined), { ...ficha('cris', inicio.x, inicio.y), name: 'Cris' }])
  let tocandoAte = 0
  let fichas = new Map<string, FichaComVida>()
  let suspeitas: ReadonlyMap<string, ReadonlyMap<string, SuspeitaDeUm>> = new Map()
  let avisos: AvisosDaCena = SEM_AVISOS
  let juiz = novoJuiz('cris')
  const r: Perseguicao = { semente, comecou: false, paredes: 0, presos: 0, voltouAoPosto: false, alcances: 0, juiz, maiorVelocidade: new Map(), flagrouParadoMs: [], amostras: [], incidentes: [], alarme, toques: 0 }
  const vistas: Array<{ t: number; guarda: Ponto; viuMarca: boolean }> = []
  let fugindo = false
  let destino: Ponto | null = null
  let rastro: Ponto = { x: RONDA[0].x, y: RONDA[0].y }
  let frente: Ponto = { x: 1, y: 0 }
  let pensaEm = 0
  let andarilhoDaCris: ReturnType<TiqueDosNpcs['andar']> = null
  const andanca: Array<{ t: number; casas: number }> = []
  let criaNoTique = { x: inicio.x, y: inicio.y }
  let decisao: { em: number; guarda: string } | null = null
  let soltarEm: number | null = null
  let paradoDesde = 0
  let ultimo = { x: 0, y: 0 }
  let preso = false
  let comecouEm = Infinity
  let voltouEm: number | null = null
  let flagrouDesde: number | null = null
  const pos = (id: string): Token => {
    const t = map.tokens.find((k) => k.id === id)
    if (t === undefined) throw new Error(`${id} sumiu do mapa`)
    return t
  }
  for (let t = AMOSTRA_MS; t <= 200_000; t += AMOSTRA_MS) {
    // --- o mundo, a cada 200 ms: o passo, os olhos e a cabeça dos guardas, como no `vidaStore`.
    if (t % TIQUE_MS === 0) {
      const antes = map
      const g0 = pos('tome')
      const faseAntes = fichas.get('tome')?.guarda?.fase ?? 'rotina'
      const paradas = new Set<string>()
      const tique = passoDasFichasComVida({ sceneId: 'c', map, fichas, agora: t, dtMs: TIQUE_MS, sorte, motor, paradas, periodo: 'dia' })
      const movimentos = tique.movimentos.map((m) => ({ ...m, x: Math.round(m.x), y: Math.round(m.y) }))
      map = comPortasDoNpc(comFichasMovidas(map, movimentos), tique.portas)
      const g1 = pos('tome')
      const parede = atravessou(antes, map, g0, g1)
      if (parede !== null) {
        r.paredes += 1
        r.incidentes.push(`t=${t} Tomé atravessou ${parede} de ${g0.x},${g0.y} a ${g1.x},${g1.y} (${faseAntes})`)
      }
      const velocidade = Math.hypot(g1.x - g0.x, g1.y - g0.y) / GRID / (TIQUE_MS / 1000)
      r.maiorVelocidade.set(faseAntes, Math.max(r.maiorVelocidade.get(faseAntes) ?? 0, velocidade))
      const cris = pos('cris')
      const andou = Math.hypot(cris.x - criaNoTique.x, cris.y - criaNoTique.y) / GRID
      criaNoTique = { x: cris.x, y: cris.y }
      if (andou > 0) andanca.push({ t, casas: andou })
      while (andanca.length > 0 && t - (andanca[0]?.t ?? t) >= 3000) andanca.shift()
      const jogadores = new Map<string, AndarDoJogador>([['cris', { andouCasas: andou, casasEm3s: andanca.reduce((s, p) => s + p.casas, 0) }]])
      const olhos = olhosNaCena({ map, fichas: tique.fichas, suspeitas, ouvidos: new Map(), jogadores, figurantes: [], agora: t, dtMs: TIQUE_MS, avisos })
      const cabeca = guardasNaCena({ map, fichas: olhos.fichas, suspeitas: olhos.suspeitas, vendo: olhos.vendo, estranharam: olhos.estranharam, agora: t, avisos: olhos.avisos, sorte, alarmes: { cortadas: new Set(), tocando: t < tocandoAte } })
      // O giro do olhar (`GUARDA.giroRadPorS`), como o `vidaStore`.
      fichas = comGiroDoOlhar(fichas, cabeca.fichas, TIQUE_MS)
      suspeitas = olhos.suspeitas
      avisos = avisosQueValem(cabeca.avisos, t)
      for (const ev of cabeca.eventos) {
        if (ev.tipo === 'flagrou' && !r.comecou) {
          r.comecou = true
          comecouEm = t
        }
        if (ev.tipo === 'alcancou') r.alcances += 1
        if (ev.tipo === 'tocou') {
          r.toques += 1
          tocandoAte = t + 8000
        }
      }
      juiz = juizDepois(juiz, vistaDoJuiz(fichas, 'cris'), t)
      // O robô do mestre lê o cartão e responde de 5 a 15 s depois.
      const alcancou = [...fichas].find(([, f]) => f.guarda?.fase === 'alcancou' && f.guarda.alvo === 'cris')
      if (alcancou !== undefined && decisao === null) decisao = { em: t + 5000 + sorte() * 10_000, guarda: alcancou[0] }
      if (decisao !== null && t >= decisao.em) {
        if (fichas.get(decisao.guarda)?.guarda?.fase === 'alcancou') {
          if (mestre === 'prender') {
            fichas = prender(fichas, decisao.guarda, t)
            map = { ...map, tokens: map.tokens.map((k) => (k.id === 'cris' ? { ...k, congelado: true } : k)) }
            soltarEm = t + 5000
          } else fichas = deixarPassar(fichas, decisao.guarda, t)
          juiz = juizDepois(juiz, vistaDoJuiz(fichas, 'cris'), t)
        }
        decisao = null
      }
      if (soltarEm !== null && t >= soltarEm) {
        fichas = soltar(fichas, 'cris', t)
        map = { ...map, tokens: map.tokens.map((k) => (k.id === 'cris' ? { ...k, congelado: false } : k)) }
        soltarEm = null
      }
      // Preso: sem sair do lugar por 5 s, sem estar parado de propósito.
      const estado = fichas.get('tome')
      const moveu = g1.x !== ultimo.x || g1.y !== ultimo.y
      ultimo = { x: g1.x, y: g1.y }
      if (moveu || estado === undefined || paradoDeProposito(estado, t)) {
        paradoDesde = t
        preso = false
      } else if (!preso && t - paradoDesde > PRESO_MS) {
        preso = true
        r.presos += 1
        r.incidentes.push(`t=${t} Tomé preso em ${g1.x},${g1.y} (${estado.guarda?.fase ?? 'rotina'}, trecho ${estado.andarilho?.fim?.tipo ?? '-'} ${JSON.stringify(estado.andarilho?.fim ?? null).slice(0, 120)}, destino ${JSON.stringify(estado.andarilho?.destino ?? null)}, aguardando ${String(estado.andarilho?.aguardando)}, espera ${(estado.andarilho?.esperaAte ?? 0) - t}, falhas ${estado.andarilho?.falhas ?? -1}, nivel ${estado.andarilho?.nivel ?? -1}, pontos ${JSON.stringify(estado.andarilho?.pontos?.slice(0, 2) ?? null)}, marco ${JSON.stringify(estado.andarilho?.marco ?? null)}, cris ${pos('cris').x},${pos('cris').y}, portas ${map.walls.filter((w) => w.door !== null).map((w) => w.id + (w.door?.open === true ? '+' : '-')).join(' ')})`)
      }
      const fase = estado?.guarda?.fase
      if (fase === 'flagrou' && flagrouDesde === null) flagrouDesde = t
      if (fase !== 'flagrou' && flagrouDesde !== null) {
        r.flagrouParadoMs.push(t - flagrouDesde)
        flagrouDesde = null
      }
      // De volta ao posto: depois da perseguição, sem estado de guarda e pisando um ponto da ronda.
      if (r.comecou && estado?.guarda === undefined && RONDA.some((p) => Math.hypot(p.x - g1.x, p.y - g1.y) < GRID * 0.5)) voltouEm ??= t
      if (voltouEm !== null && t - voltouEm >= 3000) {
        r.voltouAoPosto = true
        break
      }
      if (t - comecouEm > 150_000) break
      if (!r.comecou && t > 90_000) break
    }
    // --- a Cris, a cada 100 ms: só o que a tela dela mostraria, 250 ms atrasado.
    const g = pos('tome')
    const cris = pos('cris')
    const linhaLivre = !map.walls.some((w) => barra(w) && segmentsIntersect(cris, g, { x: w.x1, y: w.y1 }, { x: w.x2, y: w.y2 }))
    vistas.push({ t, guarda: { x: g.x, y: g.y }, viuMarca: linhaLivre && avisos.marcas.some((m) => m.tokenId === 'tome' && m.sinal === '!') })
    while (vistas.length > 1 && (vistas[1]?.t ?? t) <= t - ATRASO_MS) vistas.shift()
    const visto = vistas[0]
    if (visto?.viuMarca === true) fugindo = true
    const comEla = [...fichas.values()].some((f) => f.guarda?.alvo === 'cris' && (f.guarda.fase === 'alcancou' || f.guarda.fase === 'prendeu' || f.guarda.fase === 'conversa'))
    if (!comEla && cris.congelado !== true) {
      if (t >= pensaEm) {
        pensaEm = t + PENSA_A_CADA_MS
        // Antes do flagra ela cruza o caminho do guarda: vai para 2,5 casas à frente de onde ele anda (o que a tela dela
        // mostrou 250 ms atrás); depois, foge para o canto sorteado.
        const ve = visto?.guarda ?? g
        const rumo = { x: ve.x - rastro.x, y: ve.y - rastro.y }
        const d = Math.hypot(rumo.x, rumo.y)
        if (d > GRID * 0.2) rastro = { x: ve.x, y: ve.y }
        if (d > GRID * 0.2) frente = { x: rumo.x / d, y: rumo.y / d }
        const certo = fugindo ? fuga : { x: ve.x + frente.x * 2.5 * GRID, y: ve.y + frente.y * 2.5 * GRID }
        const erra = sorte() < ERRO_DE_MAO
        // A mão põe a ficha numa casa (o centro dela), dentro do forte.
        destino = naCasa(erra ? { x: certo.x + (sorte() < 0.5 ? -GRID : GRID), y: certo.y } : certo)
      }
      if (destino !== null) {
        const mundo = new TiqueDosNpcs(motor, t)
        const andou = mundo.andar('robo:cris', 'c', map, 'cris', destino, andarilhoDaCris?.andarilho, (GRID * (fugindo ? velocidadeDaCris : VELOCIDADES_DA_CRIS[0]) * AMOSTRA_MS) / 1000)
        if (andou !== null) {
          andarilhoDaCris = andou
          const antes = map
          const para = { x: Math.round(andou.para.x), y: Math.round(andou.para.y) }
          map = comPortasDoNpc(comFichasMovidas(map, [{ tokenId: 'cris', ...para }]), mundo.portas)
          const parede = atravessou(antes, map, cris, para)
          if (parede !== null) {
            r.paredes += 1
            r.incidentes.push(`t=${t} Cris atravessou ${parede} de ${cris.x},${cris.y} a ${para.x},${para.y}`)
          }
          // A mão erra uma casa sem caminho: a pessoa olha de novo e vai para onde queria.
          if (andou.situacao === 'desistiu') destino = fugindo ? fuga : g
        }
      }
    }
    if (grafico) {
      const f = fichas.get('tome')
      r.amostras.push({ t, gx: g.x, gy: g.y, fase: f?.guarda?.fase ?? 'rotina', cx: cris.x, cy: cris.y, suspeita: Math.round(suspeitas.get('tome')?.get('cris')?.valor ?? 0) })
    }
  }
  r.juiz = juiz
  return r
}

/** O gráfico do movimento sem tela: CSV (t, posições, fase, suspeita) e um SVG das duas trilhas por cima do forte. */
export function graficoDoMovimento(p: Perseguicao): { csv: string; svg: string } {
  const csv = ['t_s,tome_x,tome_y,fase,cris_x,cris_y,suspeita', ...p.amostras.map((a) => `${(a.t / 1000).toFixed(1)},${a.gx},${a.gy},${a.fase},${a.cx},${a.cy},${a.suspeita}`)].join('\n')
  const cor: Record<string, string> = { rotina: '#6b7a8f', estranhou: '#d9a441', vaiVer: '#d9a441', flagrou: '#c0392b', corre: '#c0392b', procura: '#8e5bb5', alcancou: '#111', prendeu: '#111', volta: '#2e8b57' }
  const paredes = forte([]).walls.map((w) => `<line x1="${w.x1}" y1="${w.y1}" x2="${w.x2}" y2="${w.y2}" stroke="${w.door === null ? '#333' : '#b08040'}" stroke-width="6"/>`).join('')
  const pontos = p.amostras.map((a) => `<circle cx="${a.gx}" cy="${a.gy}" r="3" fill="${cor[a.fase] ?? '#999'}"/>`).join('')
  const cris = `<polyline fill="none" stroke="#3a7bd5" stroke-width="2" points="${p.amostras.map((a) => `${a.cx},${a.cy}`).join(' ')}"/>`
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-10 -10 1220 760" width="1220" height="760"><rect x="0" y="0" width="1200" height="700" fill="#f4efe6"/>${paredes}${cris}${pontos}<text x="0" y="740" font-size="18">Semente ${p.semente}: Tomé (pontos, cor = fase: cinza rotina, amarelo estranhou/vai ver, vermelho flagrou/corre, roxo procura, preto alcançou/prendeu, verde volta) e Cris (linha azul), a cada 0,1 s</text></svg>`
  return { csv, svg }
}

export { GUARDA }
