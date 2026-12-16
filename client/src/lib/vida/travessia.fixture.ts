/**
 * A TRAVESSIA DE PROVA (R5.3 da rotina de NPC, `docs/design/imersao/rotina/DESENHO.md` §5): a Ana sai do portão e quer
 * chegar ao Comando, com dois guardas em ronda no caminho (o "A travessia" do protótipo, `cenario.js` e `provas.js`).
 *
 * - O ROBÔ DA ANA joga como gente: só o que a tela dela mostraria, 250 ms atrasado, a mão que erra uma casa e a
 *   lembrança dos guardas por 7 s. Três jeitos de andar: com cuidado (desvia do olhar, recua, joga pedra), andando
 *   direto e correndo reto. O esconderijo fica FORA (goal de 15/12/2026).
 * - O ROBÔ DO MESTRE responde a cada alcance de 5 a 15 s depois, com "Prender a Ana".
 * - O mundo é a conta da mesa: `passoDasFichasComVida`, `olhosNaCena`, o passo que soa (`passosNaCena`), a pedra
 *   (`barulhoNaCena`), `guardasNaCena`, a borda (`depoisDosGuardas`) e o juiz de `regras/vida/juiz.ts`.
 * - Chegou: 6 s seguidos dentro do Comando sem a borda acesa e sem guarda com ela. Pega: só presa pelo mestre.
 *   Sem tempo: 4 minutos.
 */
import type { MapData, Token, Wall } from '../../types/map'
import type { DiaDaFicha, PontoDaRonda } from '../../types/mapa/diaDaFicha'
import type { FurtividadeDaCena } from '../../types/mapa/furtividade'
import { type Furtividade, folegoQueResta, furtividadeDe, pedraPode, proximaPedra, VOO_DA_PEDRA_MS } from '../../regras/vida/furtividade'
import { foiPega, juizDepois, novoJuiz } from '../../regras/vida/juiz'
import { casasQueContam } from '../../regras/vida/passo'
import { segmentsIntersect } from '../collision'
import { papelDaParede } from '../caminhamento/malha'
import { comPortasDoNpc, motorImediato, TiqueDosNpcs } from '../caminhamento/tiqueDosNpcs'
import { createEmptyMap } from '../mapFactory'
import { ficha, parede, porta, sala } from '../perigoPlanta.fixture'
import { barulhoNaCena, type OuvidosDoGuarda } from './barulho'
import { comFichasMovidas, type FichaComVida, passoDasFichasComVida } from './fichas'
import { depoisDosGuardas, FURTIVIDADE_DA_FICHA_ZERO, type FurtividadeDaFicha, guardaNaTelaDela, passosNaCena } from './furtividade'
import { comGiroDoOlhar, guardasNaCena, paradoDeProposito, prender, vistaDoJuiz } from './guarda'
import { type AndarDoJogador, olhosNaCena } from './olhosNaCena'
import { atravessou, PRESO_MS, sorteio } from './perseguicao.fixture'
import { salaOnde } from './sala'
import type { SuspeitaDeUm } from './suspeita'
import { type AvisosDaCena, avisosQueValem, SEM_AVISOS } from './tiro'
import type { Ponto } from './tipos'

export const GRID = 50
const COLUNAS = 30
const LINHAS = 33
const TIQUE_MS = 200
const AMOSTRA_MS = 100
const ATRASO_MS = 250
const ERRO_DE_MAO = 0.06
const LEMBRA_MS = 7000
const DENTRO_MS = 6000
export const LIMITE_MS = 240_000
/** O arrasto: a ficha corre até 14 casas/s (o protótipo); o fôlego é que segura. */
const ARRASTO = 14
/** Quantas casas cada arrasto do robô leva (o `rumo(10)` do "reto" e o `rumo(2)`/`rumo(6)` do "distraído", `robo.js`). */
const ARRASTO_CORRENDO_CASAS = 10
const ARRASTO_DIRETO_CASAS = { andando: 2, fugindo: 6 } as const
/** Casa (coluna, linha) para px, no centro da casa. */
const em = (cx: number, cy: number): Ponto => ({ x: (cx + 0.5) * GRID, y: (cy + 0.5) * GRID })
/** A Ana quer chegar aqui, dentro do Comando (o `META` do protótipo). */
const META: Ponto = em(15, 5)
/** Ela sai daqui, no fundo do pátio (o "por(m, 'ana', 9, 29)" do protótipo). */
const INICIO: Ponto = em(9, 29)

export type JeitoDoRobo = 'cuidado' | 'direto' | 'correndo'

const ronda = (pontos: readonly PontoDaRonda[]): DiaDaFicha => {
  const dia = { faz: 'ronda' as const, onde: { t: 'ronda' as const, pontos: [...pontos] } }
  return { dia, tarde: dia, noite: dia }
}
/** O sul, em radianos (o `S` do protótipo). */
const SUL = Math.PI / 2
/**
 * As rondas do protótipo (`cenario.js`): o Tomé no meio do pátio e o Bento na frente do Comando, com a espera e o
 * olhar de cada ponto (sem eles, 1,2 s olhando para onde chegou): o Bento fica 2 s na porta do Comando olhando para
 * o sul e passa direto (0 s) na volta por (10, 8) e (22, 11).
 */
export const RONDAS: Record<'tome' | 'bento', readonly PontoDaRonda[]> = {
  tome: [em(10, 14), em(10, 24), em(15, 25), em(19, 20), em(19, 15), em(15, 13)],
  bento: [{ ...em(15, 8), espera: 2, olha: SUL }, em(10, 8), em(3, 8), { ...em(10, 8), espera: 0 }, em(19, 9), em(22, 11), em(27, 11), { ...em(22, 11), espera: 0 }],
}

/** Uma sala fechada (as quatro paredes), em casas. */
function bloco(id: string, x0: number, y0: number, x1: number, y1: number): Wall[] {
  const [a, b, c, d] = [x0 * GRID, y0 * GRID, x1 * GRID, y1 * GRID]
  return [parede(`${id}-n`, a, b, c, b), parede(`${id}-s`, a, d, c, d), parede(`${id}-o`, a, b, a, d), parede(`${id}-l`, c, b, c, d)]
}

/**
 * O forte da travessia, nas casas do protótipo (`mapa.js`): o muro de 1 a 29 por 1 a 31, as casas em volta como blocos
 * fechados e o Comando (10 a 20 por 1 a 7) com a porta ao sul, na coluna 15, aberta.
 */
export function travessia(tokens: Token[], furtividade: FurtividadeDaCena): MapData {
  // A porta do Comando fica aberta: a jogadora não fecha a porta atrás de si sozinha (o andarilho do NPC fecharia).
  const aberta = porta(true)
  const walls: Wall[] = [
    ...bloco('muro', 1, 1, 29, 31),
    ...bloco('alojamento', 1, 1, 10, 8),
    ...bloco('oficina', 21, 1, 29, 10),
    ...bloco('cozinha', 1, 10, 8, 16),
    ...bloco('adega', 1, 16, 6, 20),
    ...bloco('moradia', 1, 22, 9, 31),
    ...bloco('armazem', 23, 12, 29, 18),
    ...bloco('escada', 24, 19, 29, 23),
    ...bloco('casa-da-guarda', 21, 24, 29, 31),
    parede('k-n', 10 * GRID, GRID, 20 * GRID, GRID),
    parede('k-o', 10 * GRID, GRID, 10 * GRID, 7 * GRID),
    parede('k-l', 20 * GRID, GRID, 20 * GRID, 7 * GRID),
    parede('k-s1', 10 * GRID, 7 * GRID, 15 * GRID, 7 * GRID),
    parede('p-comando', 15 * GRID, 7 * GRID, 16 * GRID, 7 * GRID, aberta),
    parede('k-s2', 16 * GRID, 7 * GRID, 20 * GRID, 7 * GRID),
  ]
  return {
    ...createEmptyMap('travessia', 'A travessia', COLUNAS, LINHAS, GRID),
    walls,
    regions: [sala('P', 'Pátio', GRID, GRID, 29 * GRID, 31 * GRID), sala('K', 'Comando', 10 * GRID, GRID, 20 * GRID, 7 * GRID, { parentId: 'P' })],
    tokens,
    vidaDaCena: { furtividade },
  }
}

function guarda(id: 'tome' | 'bento', i: number): Token {
  const p = RONDAS[id][i] ?? RONDAS[id][0]
  return { ...ficha(id, p.x, p.y), name: id === 'tome' ? 'Tomé' : 'Bento', vida: { jeito: 'guarda', dia: ronda(RONDAS[id]), sala: 'P' } }
}

/** A parede ou porta fechada barra o passo e o olhar agora. */
function barra(w: Wall): boolean {
  const papel = papelDaParede(w)
  return papel === 'parede' || ((papel === 'porta' || papel === 'trancada') && w.door?.open !== true)
}

function veReto(map: MapData, a: Ponto, b: Ponto): boolean {
  return !map.walls.some((w) => barra(w) && segmentsIntersect(a, b, { x: w.x1, y: w.y1 }, { x: w.x2, y: w.y2 }))
}

/** Só a parede (e a porta trancada) barra a ficha: a porta fechada ela abre. */
function passa(map: MapData, a: Ponto, b: Ponto): boolean {
  return !map.walls.some((w) => {
    const papel = papelDaParede(w)
    return (papel === 'parede' || papel === 'trancada') && segmentsIntersect(a, b, { x: w.x1, y: w.y1 }, { x: w.x2, y: w.y2 })
  })
}

const centro = (cx: number, cy: number): Ponto => ({ x: (cx + 0.5) * GRID, y: (cy + 0.5) * GRID })
const casaDe = (p: Ponto): { cx: number; cy: number } => ({ cx: Math.min(COLUNAS - 1, Math.max(0, Math.floor(p.x / GRID))), cy: Math.min(LINHAS - 1, Math.max(0, Math.floor(p.y / GRID))) })

/** O que a tela da Ana mostrou num instante (o robô lê 250 ms depois). */
interface Tela {
  t: number
  guardas: Array<{ id: string; x: number; y: number; ang: number; marca: boolean }>
  perseguida: boolean
}

interface Lembranca {
  x: number
  y: number
  ang: number
  anda: boolean
  t: number
  marca: boolean
}

export interface Partida {
  semente: number
  jeito: JeitoDoRobo
  fim: 'chegou' | 'pega' | 'tempo'
  t: number
  paredes: number
  presos: number
  /** Quantas vezes um guarda entrou em "corre" (perseguição). */
  corridas: number
  alcances: number
  pedras: number
  /** Onde a Ana acabou (px): para quem for entender um "sem tempo". */
  ondeAcabou: Ponto
  incidentes: string[]
}

/** Uma travessia inteira. `furtividade`: a da cena (padrão: ligada, com o fôlego "Sempre"). */
export function atravessar(semente: number, jeito: JeitoDoRobo, furtividade: FurtividadeDaCena = { ligada: true }): Partida {
  const sorte = sorteio(semente * 7919 + 13)
  const mestreSorte = sorteio(semente * 31 + 5)
  const f: Furtividade = furtividadeDe(furtividade)
  const motor = motorImediato()
  const ana: Token = { ...ficha('ana', INICIO.x, INICIO.y), name: 'Ana' }
  let map = travessia([guarda('tome', Math.floor(sorte() * RONDAS.tome.length)), guarda('bento', Math.floor(sorte() * RONDAS.bento.length)), ana], furtividade)
  let fichas = new Map<string, FichaComVida>()
  let suspeitas: ReadonlyMap<string, ReadonlyMap<string, SuspeitaDeUm>> = new Map()
  let avisos: AvisosDaCena = SEM_AVISOS
  let estados: ReadonlyMap<string, FurtividadeDaFicha> = new Map()
  // O que cada guarda ouviu fica de um tique ao outro (o `ouvidos` do `vidaStore`): o 2º passo de longe conta como claro.
  let ouvidos: ReadonlyMap<string, OuvidosDoGuarda> = new Map()
  let juiz = novoJuiz('ana')
  let ondaId = 1
  const r: Partida = { semente, jeito, fim: 'tempo', t: LIMITE_MS, paredes: 0, presos: 0, corridas: 0, alcances: 0, pedras: 0, ondeAcabou: { ...INICIO }, incidentes: [] }
  const andanca: Array<{ t: number; casas: number }> = []
  let anaNoTique: Ponto = { ...INICIO }
  const paradoDesde = new Map<string, number>()
  const ultimo = new Map<string, Ponto>()
  const presos = new Set<string>()
  const corria = new Set<string>()
  let decisao: { em: number; guarda: string } | null = null
  let dentroDesde: number | null = null
  const noAr: Array<{ em: number; alvo: Ponto }> = []
  // --- o robô
  const telas: Tela[] = []
  const memoria = new Map<string, Lembranca>()
  const erro = new Map<string, Ponto>()
  let correuEm = Number.NEGATIVE_INFINITY
  let prox = 300
  let destino: Ponto | null = null
  /** O que resta do arrasto de agora (casas): o anel e o "devagar" contam com ele (`casasQueContam`). */
  let arrastoResta = 0
  let velocidade = ARRASTO
  let parada = 0
  let pedraEm = 0
  let andarilho: ReturnType<TiqueDosNpcs['andar']> = null
  const pos = (id: string): Token => {
    const t = map.tokens.find((k) => k.id === id)
    if (t === undefined) throw new Error(`${id} sumiu do mapa`)
    return t
  }
  const casasEm = (t: number, janelaMs: number): number => andanca.reduce((s, p) => s + (t - p.t < janelaMs ? p.casas : 0), 0)

  // ------------------------------------------------------------------ a cabeça do robô com cuidado
  const perigoCache = new Map<number, number>()
  /** 0 = seguro, 1 = na borda do olhar, 3 = perto demais. Conta onde o guarda está e onde estará daqui a pouco. */
  const perigo = (x: number, y: number, t: number): number => {
    let k = 0
    for (const g of memoria.values()) {
      const velho = (t - g.t) / 1000
      for (const adiante of g.anda ? [0, 1.5, 3] : [0]) {
        const s0 = Math.min(6, adiante + (g.anda ? velho * 2 : 0)) * GRID
        const gx = g.x + Math.cos(g.ang) * s0
        const gy = g.y + Math.sin(g.ang) * s0
        const d = Math.hypot(x - gx, y - gy) / GRID
        if (d > 9.6) continue
        if (d < 1.8) {
          k = 3
          continue
        }
        let dif = Math.abs(Math.atan2(y - gy, x - gx) - g.ang) % (2 * Math.PI)
        if (dif > Math.PI) dif = 2 * Math.PI - dif
        if (dif < 0.92 && veReto(map, { x: gx, y: gy }, { x, y })) k = Math.max(k, d < 5.6 ? 3 : 1)
      }
    }
    return k
  }
  const perigoDaCasa = (cx: number, cy: number, t: number): number => {
    const chave = cy * COLUNAS + cx
    const guardado = perigoCache.get(chave)
    if (guardado !== undefined) return guardado
    const c = centro(cx, cy)
    const v = perigo(c.x, c.y, t)
    perigoCache.set(chave, v)
    return v
  }
  /**
   * O caminho que desvia do olhar de guarda: Dijkstra nas casas, com o custo do perigo. O custo é inteiro, então é um
   * balde por custo e o empate sai na ordem de chegada, como o `caminhoSeguro` do robô do protótipo
   * (`docs/design/imersao/rotina/robo.js`, linhas 100 a 113). O desempate antigo, pelo menor índice de casa, levava a
   * Ana colada à moradia, em cima da perna da ronda do Tomé (semente 102); o do protótipo vai pela coluna 15.
   */
  const caminhoSeguro = (de: Ponto, t: number): Ponto[] | null => {
    const n = COLUNAS * LINHAS
    const dist = new Float64Array(n).fill(Infinity)
    const pai = new Int32Array(n).fill(-1)
    const feito = new Uint8Array(n)
    const ini = casaDe(de)
    const fim = casaDe(META)
    const i0 = ini.cy * COLUNAS + ini.cx
    const iFim = fim.cy * COLUNAS + fim.cx
    dist[i0] = 0
    const baldes: number[][] = [[i0]]
    for (let k = 0; k < baldes.length && feito[iFim] === 0; k += 1) {
      for (const c of baldes[k] ?? []) {
        if (feito[c] === 1 || dist[c] !== k) continue
        feito[c] = 1
        if (c === iFim) break
        const cx = c % COLUNAS
        const cy = Math.floor(c / COLUNAS)
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
          const nx = cx + dx
          const ny = cy + dy
          if (nx < 0 || ny < 0 || nx >= COLUNAS || ny >= LINHAS) continue
          const v = ny * COLUNAS + nx
          if (feito[v] === 1 || !passa(map, centro(cx, cy), centro(nx, ny))) continue
          const longe = Math.hypot(nx - de.x / GRID, ny - de.y / GRID) >= 11
          const custo = k + 1 + (longe ? 0 : [0, 6, 0, 22][perigoDaCasa(nx, ny, t)] ?? 0)
          if (custo < (dist[v] ?? Infinity)) {
            dist[v] = custo
            pai[v] = c
            const balde = baldes[custo]
            if (balde === undefined) baldes[custo] = [v]
            else balde.push(v)
          }
        }
      }
    }
    if (!Number.isFinite(dist[iFim] ?? Infinity)) return null
    const pts: Ponto[] = []
    for (let c = iFim; c !== i0 && c !== -1; c = pai[c] ?? -1) pts.push(centro(c % COLUNAS, Math.floor(c / COLUNAS)))
    return pts.reverse()
  }
  const anda = (p: Ponto | null): void => {
    if (p === null) return
    const erra = sorte() < ERRO_DE_MAO
    const alvo = erra ? { x: p.x + (sorte() < 0.5 ? -GRID : GRID), y: p.y } : p
    const { cx, cy } = casaDe(alvo)
    destino = centro(cx, cy)
    // O arrasto do "com cuidado" vai até a casa escolhida: a falta é o caminho até ela.
    arrastoResta = Number.POSITIVE_INFINITY
  }
  const fugir = (eu: Ponto, gs: Lembranca[]): number => {
    let melhor: Ponto | null = null
    let mk = Number.NEGATIVE_INFINITY
    for (let i = 0; i < 40; i += 1) {
      const p = centro(Math.floor(eu.x / GRID + (sorte() * 2 - 1) * 6), Math.floor(eu.y / GRID + (sorte() * 2 - 1) * 6))
      if (p.x < 0 || p.y < 0 || p.x > COLUNAS * GRID || p.y > LINHAS * GRID || !passa(map, eu, p)) continue
      let k = -Math.hypot(p.x - eu.x, p.y - eu.y) / GRID * 0.35 - Math.hypot(p.x - META.x, p.y - META.y) / GRID * 0.15
      for (const g of gs) {
        k += Math.min(9, Math.hypot(g.x - p.x, g.y - p.y) / GRID) * 0.8 + (veReto(map, g, p) ? -7 : 4)
        if (Math.hypot(g.x - p.x, g.y - p.y) < Math.hypot(g.x - eu.x, g.y - eu.y) - 0.3 * GRID) k -= 5
      }
      if (k > mk) { mk = k; melhor = p }
    }
    velocidade = ARRASTO
    anda(melhor)
    return 600
  }
  const cuidadoso = (eu: Ponto, foge: boolean, t: number): number => {
    perigoCache.clear()
    const gs = [...memoria.values()]
    if (foge) return fugir(eu, gs)
    velocidade = ARRASTO
    const perto = gs.reduce((m, g) => Math.min(m, Math.hypot(g.x - eu.x, g.y - eu.y) / GRID), 99)
    const alerta = gs.some((g) => g.marca && Math.hypot(g.x - eu.x, g.y - eu.y) / GRID < 9)
    const aqui = perigo(eu.x, eu.y, t)
    if (aqui > 0) {
      // Guarda vindo: sai da linha do olhar, para a casa segura mais perto.
      const { cx, cy } = casaDe(eu)
      let q: Ponto | null = null
      let mq = Infinity
      for (let dy = -3; dy <= 3; dy += 1) for (let dx = -3; dx <= 3; dx += 1) {
        const x = cx + dx
        const y = cy + dy
        if (x < 0 || y < 0 || x >= COLUNAS || y >= LINHAS || perigoDaCasa(x, y, t) > 0) continue
        const c = centro(x, y)
        const d = Math.hypot(c.x - eu.x, c.y - eu.y)
        if (d < mq && passa(map, eu, c)) { mq = d; q = c }
      }
      if (q !== null && mq < 5.5 * GRID) { parada += 0.5; anda(q); return 500 }
    }
    const pts = caminhoSeguro(eu, t)
    if (pts === null || pts.length === 0) return 800
    const livre = (k: number) => pts.slice(0, k).every((p) => { const c = casaDe(p); return perigoDaCasa(c.cx, c.cy, t) === 0 })
    if (perto > 4.5 && livre(3)) { parada = 0; anda(pts[Math.min(1, pts.length - 1)] ?? null); return 900 }
    const p0 = pts[0]
    const c0 = p0 === undefined ? null : casaDe(p0)
    if (livre(1) || (c0 !== null && perigoDaCasa(c0.cx, c0.cy, t) === 1 && parada > 5)) { if (livre(1)) parada = Math.max(0, parada - 0.5); anda(p0 ?? null); return 1020 }
    parada += 0.6
    const g = gs.find((q) => Math.hypot(q.x - eu.x, q.y - eu.y) / GRID < 11)
    if (g !== undefined && parada > 3 && t >= pedraEm && !alerta && f.pedra.ligada) {
      // A isca: longe dela, perto do guarda, do lado oposto ao caminho.
      let melhor: Ponto | null = null
      let mk = Number.NEGATIVE_INFINITY
      for (let i = 0; i < 40; i += 1) {
        const p = centro(Math.floor(eu.x / GRID + (sorte() * 2 - 1) * 6), Math.floor(eu.y / GRID + (sorte() * 2 - 1) * 6))
        const dA = Math.hypot(p.x - eu.x, p.y - eu.y) / GRID
        const dG = Math.hypot(p.x - g.x, p.y - g.y) / GRID
        if (dA > 5.9 || dA < 3 || p.x < 0 || p.y < 0 || p.x > COLUNAS * GRID || p.y > LINHAS * GRID || !veReto(map, eu, p)) continue
        const k = dA * 1.2 - Math.abs(dG - 4) + Math.hypot(p.x - (p0?.x ?? eu.x), p.y - (p0?.y ?? eu.y)) / GRID
        if (k > mk) { mk = k; melhor = p }
      }
      const pode = melhor === null ? null : pedraPode(f, { distanciaCasas: Math.hypot(melhor.x - eu.x, melhor.y - eu.y) / GRID, linhaLivre: veReto(map, eu, melhor), agora: t, pedraEm })
      if (melhor !== null && pode?.ok === true) {
        pedraEm = proximaPedra(f, t)
        noAr.push({ em: t + VOO_DA_PEDRA_MS, alvo: melhor })
        r.pedras += 1
        parada = 0
        return 1000
      }
    }
    destino = null
    return 600
  }

  for (let t = AMOSTRA_MS; t <= LIMITE_MS; t += AMOSTRA_MS) {
    // --- a pedra que cai faz barulho (o mesmo do Ruído, com os NPCs ouvindo)
    for (const p of noAr.filter((q) => q.em <= t)) {
      const feito = barulhoNaCena({ map, origem: p.alvo, piso: 0, alcance: f.pedra.alcance, modo: 'ouvem', secretaSegura: true, deixado: false, custos: { porta: 4, parede: 8 }, fichas, ouvidos, figurantes: [], paradas: new Set(), pausado: false, jogadoresQueOuviram: ['ana'], sustoMs: 0, agora: t, sorte, ondaId, avisos })
      ondaId += 1
      fichas = feito.fichas
      ouvidos = feito.ouvidos
      avisos = feito.avisos
    }
    for (let i = noAr.length - 1; i >= 0; i -= 1) if ((noAr[i]?.em ?? 0) <= t) noAr.splice(i, 1)
    // --- o mundo, a cada 200 ms (a conta do `vidaStore`)
    if (t % TIQUE_MS === 0) {
      const antes = map
      const g0 = new Map(['tome', 'bento'].map((id) => [id, { x: pos(id).x, y: pos(id).y }]))
      const tique = passoDasFichasComVida({ sceneId: 'c', map, fichas, agora: t, dtMs: TIQUE_MS, sorte, motor, paradas: new Set(), periodo: 'dia' })
      map = comPortasDoNpc(comFichasMovidas(map, tique.movimentos.map((m) => ({ ...m, x: Math.round(m.x), y: Math.round(m.y) }))), tique.portas)
      for (const [id, de] of g0) {
        const para = pos(id)
        const w = atravessou(antes, map, de, para)
        if (w !== null) { r.paredes += 1; r.incidentes.push(`t=${t} ${id} atravessou ${w}`) }
      }
      const a = pos('ana')
      const andou = Math.hypot(a.x - anaNoTique.x, a.y - anaNoTique.y) / GRID
      anaNoTique = { x: a.x, y: a.y }
      // O passo conta o arrasto que ainda vai andar (o `passosEm` do protótipo), não só as casas andadas.
      const falta = destino === null ? 0 : Math.min(arrastoResta, Math.hypot(destino.x - a.x, destino.y - a.y) / GRID)
      const jogadores = new Map<string, AndarDoJogador>([['ana', { andouCasas: andou, casasEm3s: casasQueContam(casasEm(t, 3000), falta) }]])
      const olhos = olhosNaCena({ map, fichas: tique.fichas, suspeitas, ouvidos, jogadores, figurantes: [], agora: t, dtMs: TIQUE_MS, avisos, escuros: new Set() })
      const passos = passosNaCena({ map, f, andar: jogadores, estados, fichas: olhos.fichas, ouvidos, suspeitas: olhos.suspeitas, figurantes: [], paradas: new Set(), agora: t, sorte, ondaId, avisos: olhos.avisos })
      ondaId += passos.ondas
      ouvidos = passos.ouvidos
      const cabeca = guardasNaCena({ map, fichas: passos.fichas, suspeitas: passos.suspeitas, vendo: olhos.vendo, estranharam: olhos.estranharam, agora: t, avisos: passos.avisos, sorte })
      // O giro do olhar (`GUARDA.giroRadPorS`), como o `vidaStore`: o cone vira aos poucos a partir do tique anterior.
      fichas = comGiroDoOlhar(fichas, cabeca.fichas, TIQUE_MS)
      suspeitas = passos.suspeitas
      avisos = avisosQueValem(cabeca.avisos, t)
      estados = depoisDosGuardas({ map, f, fichas, eventos: cabeca.eventos, andar: jogadores, escuros: new Set(), estados: passos.estados, agora: t })
      for (const ev of cabeca.eventos) if (ev.tipo === 'alcancou') r.alcances += 1
      for (const [id, fc] of fichas) {
        if (fc.guarda?.fase === 'corre') { if (!corria.has(id)) { corria.add(id); r.corridas += 1 } } else corria.delete(id)
      }
      juiz = juizDepois(juiz, vistaDoJuiz(fichas, 'ana'), t)
      // O robô do mestre lê o cartão e prende de 5 a 15 s depois.
      const alcancou = [...fichas].find(([, fc]) => fc.guarda?.fase === 'alcancou' && fc.guarda.alvo === 'ana')
      if (alcancou !== undefined && decisao === null) decisao = { em: t + 5000 + mestreSorte() * 10_000, guarda: alcancou[0] }
      if (decisao !== null && t >= decisao.em) {
        if (fichas.get(decisao.guarda)?.guarda?.fase === 'alcancou') {
          fichas = prender(fichas, decisao.guarda, t)
          juiz = juizDepois(juiz, vistaDoJuiz(fichas, 'ana'), t)
        }
        decisao = null
      }
      if (foiPega(juiz)) { r.fim = 'pega'; r.t = t; break }
      // Guarda preso: 5 s sem sair do lugar sem estar parado de propósito.
      for (const id of ['tome', 'bento']) {
        const g = pos(id)
        const estado = fichas.get(id)
        const u = ultimo.get(id)
        ultimo.set(id, { x: g.x, y: g.y })
        if (u === undefined || u.x !== g.x || u.y !== g.y || estado === undefined || paradoDeProposito(estado, t)) { paradoDesde.set(id, t); presos.delete(id) }
        else if (!presos.has(id) && t - (paradoDesde.get(id) ?? t) > PRESO_MS) { presos.add(id); r.presos += 1; r.incidentes.push(`t=${t} ${id} preso em ${g.x},${g.y} (${estado.guarda?.fase ?? 'rotina'})`) }
      }
      // O juiz da chegada: 6 s seguidos no Comando, sem a borda acesa e sem guarda com ela.
      const comEla = [...fichas.values()].some((fc) => fc.guarda?.alvo === 'ana' && (fc.guarda.fase === 'alcancou' || fc.guarda.fase === 'prendeu' || fc.guarda.fase === 'conversa'))
      const fugindo = (estados.get('ana') ?? FURTIVIDADE_DA_FICHA_ZERO).perigoAte > t
      if (salaOnde(map, a, 0) !== 'K' || comEla || fugindo) dentroDesde = null
      else {
        dentroDesde ??= t
        if (t - dentroDesde >= DENTRO_MS) { r.fim = 'chegou'; r.t = t; break }
      }
    }
    // --- a tela da Ana agora; o robô lê a de 250 ms atrás
    const eu = pos('ana')
    const tela: Tela = { t, guardas: [], perseguida: (estados.get('ana') ?? FURTIVIDADE_DA_FICHA_ZERO).perigoAte > t }
    for (const id of ['tome', 'bento']) {
      const g = pos(id)
      if (guardaNaTelaDela(map, eu, g)) tela.guardas.push({ id, x: g.x, y: g.y, ang: fichas.get(id)?.ang ?? 0, marca: avisos.marcas.some((m) => m.tokenId === id && m.sinal === '!') })
    }
    telas.push(tela)
    while (telas.length > 1 && (telas[1]?.t ?? t) <= t - ATRASO_MS) telas.shift()
    const vista = telas[0] ?? tela
    for (const g of vista.guardas) {
      if (!erro.has(g.id) || sorte() < 0.2) erro.set(g.id, { x: (sorte() - 0.5) * 0.6 * GRID, y: (sorte() - 0.5) * 0.6 * GRID })
      const e = erro.get(g.id) ?? { x: 0, y: 0 }
      const antes = memoria.get(g.id)
      memoria.set(g.id, { x: g.x + e.x, y: g.y + e.y, ang: g.ang, anda: antes === undefined ? true : Math.hypot(g.x - antes.x, g.y - antes.y) > 0.02 * GRID, t, marca: g.marca })
    }
    for (const [k, g] of memoria) if (t - g.t > LEMBRA_MS) memoria.delete(k)
    if (vista.perseguida && vista.guardas.some((g) => g.marca)) correuEm = t
    const foge = vista.perseguida || t - correuEm < LEMBRA_MS
    const comEla = [...fichas.values()].some((fc) => fc.guarda?.alvo === 'ana' && (fc.guarda.fase === 'alcancou' || fc.guarda.fase === 'prendeu' || fc.guarda.fase === 'conversa'))
    if (comEla || eu.congelado === true) { destino = null; continue }
    if (t >= prox) {
      if (jeito === 'correndo') { velocidade = ARRASTO; destino = META; arrastoResta = ARRASTO_CORRENDO_CASAS; prox = t + 800 }
      else if (jeito === 'direto') { velocidade = foge ? 7.5 : 2; destino = META; arrastoResta = foge ? ARRASTO_DIRETO_CASAS.fugindo : ARRASTO_DIRETO_CASAS.andando; prox = t + (foge ? 800 : 1000) }
      else prox = t + cuidadoso(eu, foge, t)
    }
    if (destino === null) continue
    // O fôlego segura o arrasto: no máximo `casas` a cada `segundos`.
    const resta = folegoQueResta(f, casasEm(t, f.folego.segundos * 1000))
    const passoCasas = Math.min((velocidade * AMOSTRA_MS) / 1000, resta)
    if (passoCasas <= 1e-6) continue
    const mundo = new TiqueDosNpcs(motor, t)
    const foi = mundo.andar('robo:ana', 'c', map, 'ana', destino, andarilho?.andarilho, passoCasas * GRID)
    if (foi === null) continue
    andarilho = foi
    const antes = map
    const para = { x: Math.round(foi.para.x), y: Math.round(foi.para.y) }
    map = comPortasDoNpc(comFichasMovidas(map, [{ tokenId: 'ana', ...para }]), mundo.portas)
    const w = atravessou(antes, map, eu, para)
    if (w !== null) { r.paredes += 1; r.incidentes.push(`t=${t} Ana atravessou ${w}`) }
    const casas = Math.hypot(para.x - eu.x, para.y - eu.y) / GRID
    if (casas > 0) andanca.push({ t, casas })
    arrastoResta = Math.max(0, arrastoResta - casas)
    while (andanca.length > 0 && t - (andanca[0]?.t ?? t) >= 10_000) andanca.shift()
    if (foi.situacao === 'desistiu') destino = null
  }
  const fim = map.tokens.find((k) => k.id === 'ana')
  r.ondeAcabou = fim === undefined ? r.ondeAcabou : { x: fim.x, y: fim.y }
  return r
}
