import type { GestoDoPreparo } from '../../regras/alquimia/tabela'
import type { DificuldadeAlquimia } from './tipos'

/**
 * SIM: os quatro gestos do preparo, em passo fixo de 1/120 s. Pura: sem tela, sem relógio, sem som. Mesma semente e mesma
 * entrada = mesmo preparo. O palco tem 960 x 600.
 *
 * Porte do protótipo que o dono jogou e aprovou (23/12/2026), com os mesmos números. O `ferver` ainda não tem receita: fica
 * pronto para a próxima linha da tabela.
 */

export const PASSO = 1 / 120

export const limitar = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v)
export const rampa = (v: number, a: number, b: number): number => limitar((v - a) / (b - a), 0, 1)

export type Sorteador = () => number

export function sorteador(semente: number): Sorteador {
  let a = semente >>> 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function sementeDoTexto(texto: string): number {
  let h = 2166136261
  for (const c of texto) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  return h >>> 0
}

// ─── Os números de cada dificuldade ─────────────────────────────────────────

interface NumerosDeMoer {
  tempo: number
  pedacos: number
  carocos: number
  moida: number
  racha: number
  amarga: number
  rola: number
  escorrega: number
}
interface NumerosDeExtrair {
  pingos: number
  pausa: number
  incha: number
  turvos: number
  boca: number
  espirra: number
  passo: number
  aperto: number
  turva: number
  folga: number
}
interface NumerosDeFerver {
  tempo: number
  ponto: number
  rajadas: number
  sopro: number
  aviso: number
  sobe: number
  derrama: number
}
interface NumerosDeMisturar {
  tempo: number
  despeja: number
  reacoes: number
  aviso: number
  chia: number
  talha: number
  grumo: number
  respinga: number
  fraco: number
  forte: number
  desmancha: number
}
export interface NumerosDaDificuldade {
  moer: NumerosDeMoer
  extrair: NumerosDeExtrair
  ferver: NumerosDeFerver
  misturar: NumerosDeMisturar
}

/**
 * É aqui que se ajusta depois de jogar; o resto do código não muda. Fácil é o de abertura: sobra tempo para ler, errar e
 * corrigir. No Normal e no Difícil, um caroço esmagado já estraga o pó.
 */
export const NUMEROS: Readonly<Record<DificuldadeAlquimia, NumerosDaDificuldade>> = {
  facil: {
    moer: { tempo: 26, pedacos: 5, carocos: 2, moida: 0.9, racha: 0.6, amarga: 0.13, rola: 1, escorrega: 2200 },
    extrair: { pingos: 15, pausa: 0.95, incha: 0.85, turvos: 0.35, boca: 42, espirra: 4, passo: 1100, aperto: 0.35, turva: 0.09, folga: 0.85 },
    ferver: { tempo: 20, ponto: 8, rajadas: 3, sopro: 2.2, aviso: 0.8, sobe: 3.6, derrama: 0.12 },
    misturar: { tempo: 32, despeja: 6, reacoes: 2, aviso: 0.8, chia: 1.2, talha: 0.16, grumo: 0.1, respinga: 0.12, fraco: 0.25, forte: 2.2, desmancha: 0.12 },
  },
  normal: {
    moer: { tempo: 18, pedacos: 6, carocos: 4, moida: 1, racha: 0.12, amarga: 0.4, rola: 0.5, escorrega: 1900 },
    extrair: { pingos: 16, pausa: 0.8, incha: 0.7, turvos: 0.42, boca: 38, espirra: 8, passo: 950, aperto: 0.22, turva: 0.1, folga: 0.9 },
    ferver: { tempo: 17, ponto: 8.8, rajadas: 4, sopro: 2.3, aviso: 0.6, sobe: 3.2, derrama: 0.16 },
    misturar: { tempo: 24, despeja: 6.6, reacoes: 2, aviso: 0.5, chia: 1.1, talha: 0.2, grumo: 0.12, respinga: 0.18, fraco: 0.35, forte: 1.8, desmancha: 0.07 },
  },
  dificil: {
    moer: { tempo: 14, pedacos: 7, carocos: 5, moida: 1, racha: 0.12, amarga: 0.4, rola: 0.3, escorrega: 1500 },
    extrair: { pingos: 26, pausa: 0.56, incha: 0.56, turvos: 0.5, boca: 34, espirra: 14, passo: 850, aperto: 0.1, turva: 0.12, folga: 0.92 },
    ferver: { tempo: 14, ponto: 9.6, rajadas: 5, sopro: 2.5, aviso: 0.4, sobe: 2.6, derrama: 0.22 },
    misturar: { tempo: 20, despeja: 7, reacoes: 3, aviso: 0.4, chia: 1.1, talha: 0.3, grumo: 0.26, respinga: 0.26, fraco: 0.45, forte: 1.5, desmancha: 0 },
  },
}

// ─── O que uma etapa é ──────────────────────────────────────────────────────

/** Onde está o ponteiro e se o botão está apertado. */
export interface Entrada {
  x: number
  y: number
  aperta: boolean
}

export type TipoDoEvento =
  | 'po' | 'racha' | 'quebrou'
  | 'soltou' | 'limpo' | 'turvo' | 'chao'
  | 'avisaFogo' | 'labareda' | 'derramou'
  | 'avisaChiado' | 'chiado' | 'assentou' | 'talha' | 'grumo' | 'respingo'

export interface EventoDaEtapa {
  tipo: TipoDoEvento
  x?: number
  y?: number
  turvo?: boolean
  /** Quantos pingos limpos seguidos (a nota sobe). */
  n?: number
}

/** O que toda etapa tem. `nota` é a de agora, de 0 a 1; `parada` = nada corre até ela apertar. */
interface BaseDaEtapa {
  t: number
  fim: boolean
  nota: number
  feito: number
  falhas: number
  eventos: EventoDaEtapa[]
  parada: boolean
}

export interface Pedaco {
  x: number
  y: number
  vx: number
  vy: number
  moida: number
  giro: number
  forma: number
}
export interface Caroco {
  x: number
  y: number
  vx: number
  vy: number
  racha: number
  quebrado: boolean
  giro: number
}
export interface EtapaDeMoer extends BaseDaEtapa {
  tipo: 'moer'
  numeros: NumerosDeMoer
  pecas: Pedaco[]
  carocos: Caroco[]
  mao: { x: number; y: number; vx: number; vy: number; baixo: number }
  esfrega: number
  /** Segundos com o pilão solto, parado em cima de um pedaço e esfregando o fundo vazio: viram a lição do fim. */
  solto: number
  parado: number
  vazio: number
}

export interface Pingo {
  nasce: number
  bico: number
  x: number
  y: number
  turvo: boolean
  fase: 'espera' | 'incha' | 'cai' | 'passou' | 'fora'
  cresce: number
  semente: number
}
export interface EtapaDeExtrair extends BaseDaEtapa {
  tipo: 'extrair'
  numeros: NumerosDeExtrair
  pingos: Pingo[]
  frasco: { x: number; vx: number }
  limpos: number
  pegos: number
  turvos: number
  perdidos: number
  seguidos: number
  incha: number
}

export interface EtapaDeFerver extends BaseDaEtapa {
  tipo: 'ferver'
  numeros: NumerosDeFerver
  balao: { y: number; vy: number }
  calor: number
  espuma: number
  ponto: number
  chama: number
  aviso: number
  rajadas: { de: number; ate: number; avisou: boolean }[]
  derramou: number
  derramando: number
}

export interface EtapaDeMisturar extends BaseDaEtapa {
  tipo: 'misturar'
  numeros: NumerosDeMisturar
  cheio: number
  giro: number
  fase: number
  ang: number | null
  vang: number
  reacoes: { em: number; fase: 'espera' | 'avisa' | 'chia' | 'foi'; t: number }[]
  chia: number
  avisa: number
  grumos: number
  perda: number
  talho: number
  rumo: number | null
  despeja: number
  colher: { x: number; y: number }
  liga: number
}

export type Etapa = EtapaDeMoer | EtapaDeExtrair | EtapaDeFerver | EtapaDeMisturar

const nova = (): BaseDaEtapa => ({ t: 0, fim: false, nota: 1, feito: 0, falhas: 0, eventos: [], parada: false })

// ─── Moer ───────────────────────────────────────────────────────────────────

export const PILAO = { x: 480, y: 316, raio: 196, mao: 34 } as const

function criarMoer(numeros: NumerosDeMoer, rng: Sorteador): EtapaDeMoer {
  const postos: { x: number; y: number }[] = []
  const lugar = (folga: number): { x: number; y: number } => {
    for (let i = 0; i < 200; i += 1) {
      const a = rng() * Math.PI * 2
      const d = Math.sqrt(rng()) * (PILAO.raio - 44)
      const x = PILAO.x + Math.cos(a) * d
      const y = PILAO.y + Math.sin(a) * d
      if (postos.every((p) => Math.hypot(p.x - x, p.y - y) > folga)) {
        postos.push({ x, y })
        return { x, y }
      }
    }
    const meio = { x: PILAO.x, y: PILAO.y }
    postos.push(meio)
    return { ...meio }
  }
  const pecas: Pedaco[] = []
  for (let i = 0; i < numeros.pedacos; i += 1) pecas.push({ ...lugar(62), vx: 0, vy: 0, moida: 0, giro: rng() * 6.28, forma: i })
  const carocos: Caroco[] = []
  for (let i = 0; i < numeros.carocos; i += 1) carocos.push({ ...lugar(58), vx: 0, vy: 0, racha: 0, quebrado: false, giro: rng() * 6.28 })
  return { ...nova(), tipo: 'moer', numeros, pecas, carocos, mao: { x: PILAO.x, y: PILAO.y - 230, vx: 0, vy: 0, baixo: 0 }, esfrega: 0, solto: 0, parado: 0, vazio: 0 }
}

function empurrar(p: { x: number; y: number; vx: number; vy: number }, dt: number, atrito: number): void {
  p.x += p.vx * dt
  p.y += p.vy * dt
  const f = Math.exp(-dt * atrito)
  p.vx *= f
  p.vy *= f
  const d = Math.hypot(p.x - PILAO.x, p.y - PILAO.y)
  const teto = PILAO.raio - 20
  if (d <= teto) return
  const nx = (p.x - PILAO.x) / d
  const ny = (p.y - PILAO.y) / d
  p.x = PILAO.x + nx * teto
  p.y = PILAO.y + ny * teto
  const v = p.vx * nx + p.vy * ny
  if (v > 0) {
    p.vx -= 1.4 * v * nx
    p.vy -= 1.4 * v * ny
  }
}

function passoMoer(e: EtapaDeMoer, ent: Entrada, dt: number): void {
  const n = e.numeros
  const m = e.mao
  const ax = m.x
  const ay = m.y
  const segue = 1 - Math.exp(-dt * 20)
  m.x += (ent.x - m.x) * segue
  m.y += (ent.y - m.y) * segue
  const fora = Math.hypot(m.x - PILAO.x, m.y - PILAO.y)
  const teto = PILAO.raio - 14
  if (ent.aperta && fora > teto) {
    m.x = PILAO.x + ((m.x - PILAO.x) / fora) * teto
    m.y = PILAO.y + ((m.y - PILAO.y) / fora) * teto
  }
  m.vx = (m.x - ax) / dt
  m.vy = (m.y - ay) / dt
  m.baixo += ((ent.aperta ? 1 : 0) - m.baixo) * (1 - Math.exp(-dt * 30))
  const vel = Math.hypot(m.vx, m.vy)
  const pisa = m.baixo > 0.6
  // Esfregar mói: parado não faz nada, rápido demais escorrega por cima.
  const esfrega = pisa ? rampa(vel, 50, 220) * (1 - 0.7 * rampa(vel, n.escorrega, n.escorrega * 1.6)) : 0
  e.esfrega = 0
  let encosta = false
  for (const p of e.pecas) {
    const d = Math.hypot(p.x - m.x, p.y - m.y)
    const toca = pisa && d < PILAO.mao + 22 * (1 - p.moida * 0.4)
    if (toca && p.moida < 1) {
      encosta = true
      p.moida = Math.min(1, p.moida + (dt / n.moida) * esfrega)
      e.esfrega = Math.max(e.esfrega, esfrega)
      p.vx += m.vx * dt * 1.6
      p.vy += m.vy * dt * 1.6
      if (p.moida >= 1) e.eventos.push({ tipo: 'po', x: p.x, y: p.y })
    }
    empurrar(p, dt, 7)
  }
  for (const c of e.carocos) {
    const cx = c.x - m.x
    const cy = c.y - m.y
    const d = Math.hypot(cx, cy) || 1
    if (!c.quebrado && pisa && d < PILAO.mao + 10) {
      const antes = c.racha
      c.racha += dt / n.racha
      // De raspão ele rola para fora; pego em cheio, racha.
      const forca = (d / (PILAO.mao + 10)) * 900 * n.rola
      c.vx += (cx / d) * forca * dt + m.vx * dt * 2
      c.vy += (cy / d) * forca * dt + m.vy * dt * 2
      if (antes < 0.3 && c.racha >= 0.3) e.eventos.push({ tipo: 'racha', x: c.x, y: c.y })
      if (c.racha >= 1) {
        c.quebrado = true
        e.eventos.push({ tipo: 'quebrou', x: c.x, y: c.y })
      }
    } else if (!c.quebrado) c.racha = Math.max(0, c.racha - dt * 0.35)
    c.giro += Math.hypot(c.vx, c.vy) * dt * 0.03
    empurrar(c, dt, 3.2)
  }
  if (!e.parada) {
    if (!pisa) e.solto += dt
    else if (!encosta) e.vazio += dt
    else if (esfrega < 0.25) e.parado += dt
  }
  const quebrados = e.carocos.filter((c) => c.quebrado).length
  const po = e.pecas.reduce((soma, p) => soma + p.moida, 0) / e.pecas.length
  if (po >= 1 || e.t >= n.tempo) e.fim = true
  // Enquanto mói, a nota fala dos caroços; no fim, também do que ficou por moer.
  e.feito = po
  e.falhas = quebrados
  e.nota = limitar((e.fim ? po : 1) - quebrados * n.amarga, 0, 1)
}

// ─── Extrair ────────────────────────────────────────────────────────────────

export const BICOS: readonly number[] = [310, 480, 650]
export const BICO_Y = 206
export const BOCA_Y = 430
export const QUEDA = Math.sqrt((2 * (BOCA_Y - BICO_Y)) / 2000)

function criarExtrair(numeros: NumerosDeExtrair, rng: Sorteador): EtapaDeExtrair {
  const pingos: Pingo[] = []
  let t = 0.5
  let bicoLimpo = 1
  let quandoLimpo = -9
  for (let i = 0; i < numeros.pingos; i += 1) {
    const turvo = i > 0 && rng() < numeros.turvos
    let bico = Math.floor(rng() * 3)
    if (!turvo) {
      // Um limpo sempre dá tempo de alcançar saindo do limpo de antes.
      const de = bicoLimpo
      const agora = t
      const desde = quandoLimpo
      const da = (b: number): boolean => Math.abs(BICOS[b] - BICOS[de]) / numeros.passo + numeros.aperto <= agora - desde
      if (!da(bico)) bico = [de, 1, 0, 2].find(da) ?? de
      bicoLimpo = bico
    }
    // O bico ainda está pingando o de antes: passa para o do lado (o turvo) ou espera.
    const ocupado = pingos.some((p) => p.bico === bico && t < p.nasce + numeros.incha + 0.1)
    if (ocupado) {
      if (turvo) bico = (bico + 1) % 3
      else t += 0.25
    }
    if (!turvo) quandoLimpo = t
    pingos.push({ nasce: t, bico, x: BICOS[bico], y: BICO_Y, turvo, fase: 'espera', cresce: 0, semente: rng() })
    t += numeros.pausa * (0.8 + rng() * 0.4)
  }
  return {
    ...nova(), tipo: 'extrair', numeros, pingos, frasco: { x: 480, vx: 0 },
    limpos: pingos.filter((p) => !p.turvo).length, pegos: 0, turvos: 0, perdidos: 0, seguidos: 0, incha: numeros.incha,
  }
}

function passoExtrair(e: EtapaDeExtrair, ent: Entrada, dt: number): void {
  const n = e.numeros
  const f = e.frasco
  const quer = limitar(ent.x, 220, 740)
  const antes = f.x
  f.x += limitar((quer - f.x) * (1 - Math.exp(-dt * 16)), -n.passo * dt, n.passo * dt)
  f.vx = (f.x - antes) / dt
  let resta = false
  for (const p of e.pingos) {
    if (p.fase === 'fora') continue
    resta = true
    if (e.t < p.nasce) continue
    const idade = e.t - p.nasce
    if (idade < n.incha) {
      p.fase = 'incha'
      p.cresce = idade / n.incha
      continue
    }
    if (p.fase === 'incha') {
      p.fase = 'cai'
      p.cresce = 1
      e.eventos.push({ tipo: 'soltou', x: p.x, turvo: p.turvo })
    }
    const q = idade - n.incha
    p.y = BICO_Y + 1000 * q * q
    if (p.fase === 'cai' && p.y >= BOCA_Y) {
      // O turvo é grosso e espirra: pega o frasco de mais longe.
      const dentro = Math.abs(p.x - f.x) <= n.boca + (p.turvo ? n.espirra : 0)
      p.fase = dentro ? 'fora' : 'passou'
      if (dentro && p.turvo) {
        e.turvos += 1
        e.seguidos = 0
        e.eventos.push({ tipo: 'turvo', x: p.x, y: BOCA_Y })
      } else if (dentro) {
        e.pegos += 1
        e.seguidos += 1
        e.eventos.push({ tipo: 'limpo', x: p.x, y: BOCA_Y, n: e.seguidos })
      } else if (!p.turvo) {
        e.perdidos += 1
        e.seguidos = 0
      }
    }
    if (p.fase === 'passou' && p.y >= 548) {
      p.fase = 'fora'
      e.eventos.push({ tipo: 'chao', x: p.x, y: 548, turvo: p.turvo })
    }
  }
  e.feito = limitar(e.pegos / (e.limpos * n.folga), 0, 1)
  // Enquanto ainda pinga, a nota fala do que já caiu; no fim, do total.
  const cairam = e.pegos + e.perdidos
  const ate = cairam === 0 ? 1 : Math.min(1, e.pegos / (cairam * n.folga))
  e.nota = limitar((resta ? ate : e.feito) - e.turvos * n.turva, 0, 1)
  e.falhas = e.turvos
  if (!resta) e.fim = true
}

// ─── Ferver ─────────────────────────────────────────────────────────────────

export const BALAO = { x: 480, longe: 176, perto: 372 } as const

function criarFerver(numeros: NumerosDeFerver, rng: Sorteador): EtapaDeFerver {
  const rajadas: EtapaDeFerver['rajadas'] = []
  let t = 3.2 + rng() * 0.8
  for (let i = 0; i < numeros.rajadas; i += 1) {
    const dura = 1.1 + rng() * 0.6
    rajadas.push({ de: t, ate: t + dura, avisou: false })
    t += dura + 1.5 + rng() * 1.3
  }
  return { ...nova(), tipo: 'ferver', numeros, balao: { y: BALAO.longe + 40, vy: 0 }, calor: 0.15, espuma: 0, ponto: 0, chama: 1, aviso: 0, rajadas, derramou: 0, derramando: 0 }
}

function passoFerver(e: EtapaDeFerver, ent: Entrada, dt: number): void {
  const n = e.numeros
  const b = e.balao
  const quer = limitar(ent.y, BALAO.longe, BALAO.perto)
  const antes = b.y
  b.y += limitar((quer - b.y) * (1 - Math.exp(-dt * 12)), -620 * dt, 620 * dt)
  b.vy = (b.y - antes) / dt
  let alvo = 1
  e.aviso = 0
  for (const r of e.rajadas) {
    if (e.t >= r.de - n.aviso && e.t < r.de) {
      e.aviso = 1 - (r.de - e.t) / n.aviso
      if (!r.avisou) {
        r.avisou = true
        e.eventos.push({ tipo: 'avisaFogo' })
      }
    }
    if (e.t >= r.de && e.t < r.ate) alvo = n.sopro
  }
  if (alvo > 1 && e.chama < 1.05) e.eventos.push({ tipo: 'labareda' })
  e.chama += (alvo - e.chama) * (1 - Math.exp(-dt * 9))
  const perto = (b.y - BALAO.longe) / (BALAO.perto - BALAO.longe)
  e.calor += (2.5 * e.chama * perto * perto - 0.9 * e.calor) * dt
  // Teto na subida: da metade do gargalo ao derrame há sempre tempo de ver e afastar.
  if (e.calor > 1.12) e.espuma += Math.min(1.15, (e.calor - 1.12) * n.sobe * (1 + e.espuma * 0.5 + e.ponto * 0.6)) * dt
  else e.espuma -= 0.5 * dt * (e.calor < 0.95 ? 1.5 : 1)
  e.espuma = Math.max(0, e.espuma)
  e.derramando = Math.max(0, e.derramando - dt)
  if (e.espuma >= 1) {
    e.derramou += 1
    e.espuma = 0.3
    e.calor = Math.min(e.calor, 1)
    e.derramando = 0.8
    e.eventos.push({ tipo: 'derramou', x: BALAO.x, y: b.y - 90 })
  }
  // Quanto mais perto de subir, mais depressa cozinha: a pressa é que derrama.
  e.ponto = Math.min(1, e.ponto + (dt / n.ponto) * rampa(e.calor, 0.75, 1.2))
  e.feito = e.ponto
  e.falhas = e.derramou
  if (e.ponto >= 1 || e.t >= n.tempo) e.fim = true
  e.nota = limitar((e.fim ? e.ponto : 1) - e.derramou * n.derrama, 0, 1)
}

// ─── Misturar ───────────────────────────────────────────────────────────────

export const TIGELA = { x: 480, y: 316, raio: 186 } as const

function criarMisturar(numeros: NumerosDeMisturar, rng: Sorteador): EtapaDeMisturar {
  const reacoes: EtapaDeMisturar['reacoes'] = []
  for (let i = 0; i < numeros.reacoes; i += 1) reacoes.push({ em: (i + 0.55 + rng() * 0.5) / (numeros.reacoes + 0.6), fase: 'espera', t: 0 })
  return {
    ...nova(), tipo: 'misturar', numeros, cheio: 0, giro: 0, fase: 0, ang: null, vang: 0, reacoes, chia: 0, avisa: 0,
    grumos: 0, perda: 0, talho: 0, rumo: null, despeja: 0, colher: { x: TIGELA.x, y: TIGELA.y - 90 }, liga: 0,
  }
}

/** A diferença entre dois ângulos, pelo lado curto. */
function voltaCurta(de: number, ate: number): number {
  let d = ate - de
  if (d > Math.PI) d -= Math.PI * 2
  if (d < -Math.PI) d += Math.PI * 2
  return d
}

/** A força da mão que gira: a volta em torno do centro ou, no círculo pequeno, a do rumo da mão. A maior das duas vale. */
function girar(e: EtapaDeMisturar, ent: Entrada, dt: number): void {
  const c = e.colher
  const segue = 1 - Math.exp(-dt * 26)
  const dx0 = ent.x - TIGELA.x
  const dy0 = ent.y - TIGELA.y
  const d0 = Math.hypot(dx0, dy0)
  const teto = TIGELA.raio - 34
  const qx = d0 > teto ? TIGELA.x + (dx0 / d0) * teto : ent.x
  const qy = d0 > teto ? TIGELA.y + (dy0 / d0) * teto : ent.y
  const cx0 = c.x
  const cy0 = c.y
  c.x += (qx - c.x) * segue
  c.y += (qy - c.y) * segue
  const rx = c.x - TIGELA.x
  const ry = c.y - TIGELA.y
  const d = Math.hypot(rx, ry)
  const ang = Math.atan2(ry, rx)
  let v = e.ang !== null && d > 24 ? voltaCurta(e.ang, ang) / dt : 0
  e.ang = d > 24 ? ang : null
  v *= rampa(d, 24, 70)
  // A volta também conta pelo rumo da mão: quem faz círculo pequeno, ou longe do centro, gira a tigela do mesmo jeito.
  const mx = c.x - cx0
  const my = c.y - cy0
  const corre = Math.hypot(mx, my) / dt
  const rumo = corre > 60 ? Math.atan2(my, mx) : null
  if (rumo !== null && e.rumo !== null) {
    const dr = voltaCurta(e.rumo, rumo)
    const vr = Math.abs(dr) < 0.4 ? (dr / dt) * rampa(corre, 60, 200) : 0
    if (Math.abs(vr) > Math.abs(v)) v = vr
  }
  e.rumo = rumo
  e.vang += (limitar(v, -30, 30) - e.vang) * (1 - Math.exp(-dt * 12))
  // Quanto mais cheia, mais grossa: a mesma mão gira menos.
  const grossa = 1 - 0.32 * e.cheio
  e.giro += ((e.vang / 7) * grossa - e.giro) * (1 - Math.exp(-dt * 2.4))
  e.fase += e.giro * 7 * dt
}

/** O chiado: avisa, chia e assenta, na altura sorteada da tigela. */
function reagir(e: EtapaDeMisturar, dt: number): void {
  const n = e.numeros
  e.avisa = 0
  e.chia = 0
  for (const r of e.reacoes) {
    if (r.fase === 'espera' && e.cheio >= r.em) {
      r.fase = 'avisa'
      r.t = 0
      e.eventos.push({ tipo: 'avisaChiado' })
    }
    if (r.fase === 'avisa') {
      r.t += dt
      e.avisa = Math.min(1, r.t / n.aviso)
      if (r.t >= n.aviso) {
        r.fase = 'chia'
        r.t = 0
        e.eventos.push({ tipo: 'chiado' })
      }
    } else if (r.fase === 'chia') {
      r.t += dt
      e.chia = 1
      if (r.t >= n.chia) {
        r.fase = 'foi'
        e.eventos.push({ tipo: 'assentou' })
      }
    }
  }
}

function passoMisturar(e: EtapaDeMisturar, ent: Entrada, dt: number): void {
  const n = e.numeros
  girar(e, ent, dt)
  const forca = Math.abs(e.giro)
  reagir(e, dt)
  e.despeja += ((ent.aperta && e.cheio < 1 ? 1 : 0) - e.despeja) * (1 - Math.exp(-dt * 18))
  if (e.despeja > 0.5) {
    e.cheio = Math.min(1, e.cheio + dt / n.despeja)
    if (forca < n.fraco) {
      const antes = Math.floor(e.grumos * 12)
      e.grumos += dt * n.grumo * (n.fraco + 0.9 - forca)
      if (Math.floor(e.grumos * 12) > antes) e.eventos.push({ tipo: 'grumo' })
    }
    if (e.chia > 0) {
      const antes = Math.floor(e.talho * 12)
      if (e.talho === 0) e.eventos.push({ tipo: 'talha' })
      e.talho += dt * n.talha
      if (Math.floor(e.talho * 12) > antes) e.eventos.push({ tipo: 'talha' })
    }
  } else if (forca >= n.fraco && e.grumos > 0) {
    // Bola pequena desmancha sozinha se a mão continua girando sem despejar.
    e.grumos = Math.max(0, e.grumos - dt * n.desmancha)
  }
  // Antes de despejar ainda não há o que respingar.
  if (forca > n.forte && e.cheio > 0.02) {
    const antes = Math.floor(e.perda * 14)
    e.perda += dt * n.respinga * (forca - n.forte + 0.5)
    if (Math.floor(e.perda * 14) > antes) e.eventos.push({ tipo: 'respingo' })
  }
  if (e.cheio >= 1 && forca >= n.fraco && e.chia === 0 && e.avisa === 0) e.liga += dt
  e.feito = e.cheio
  const erros = e.grumos + e.talho + e.perda
  e.falhas = erros
  e.nota = limitar(1 - erros, 0, 1)
  if (e.liga >= 0.9 || e.t >= n.tempo) {
    e.fim = true
    e.nota = limitar(e.cheio * (e.liga >= 0.9 ? 1 : 0.92) - erros, 0, 1)
  }
}

// ─── A etapa ────────────────────────────────────────────────────────────────

export function criarEtapa(gesto: GestoDoPreparo, dificuldade: DificuldadeAlquimia, semente: number): Etapa {
  const numeros = NUMEROS[dificuldade]
  const rng = sorteador(semente)
  switch (gesto) {
    case 'moer':
      return criarMoer(numeros.moer, rng)
    case 'extrair':
      return criarExtrair(numeros.extrair, rng)
    case 'ferver':
      return criarFerver(numeros.ferver, rng)
    case 'misturar':
      return criarMisturar(numeros.misturar, rng)
  }
}

/** Um passo de 1/120 s. Os eventos do passo ficam em `etapa.eventos` (quem chama esvazia). */
export function passo(etapa: Etapa, entrada: Entrada): void {
  if (etapa.fim) return
  // Etapa parada: a mão mexe à vontade, e nada corre até ela apertar.
  if (etapa.parada && entrada.aperta) etapa.parada = false
  if (!etapa.parada) etapa.t += PASSO
  switch (etapa.tipo) {
    case 'moer':
      return passoMoer(etapa, entrada, PASSO)
    case 'extrair':
      return passoExtrair(etapa, entrada, PASSO)
    case 'ferver':
      return passoFerver(etapa, entrada, PASSO)
    case 'misturar':
      return passoMisturar(etapa, entrada, PASSO)
  }
}
