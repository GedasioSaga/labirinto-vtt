import type { GestoDoPreparo } from '../../regras/alquimia/tabela'
import type { DificuldadeAlquimia } from './tipos'
import {
  BALAO, BICO_Y, criarEtapa, limitar, PASSO, passo, PILAO, QUEDA, TIGELA,
  type Caroco, type Entrada, type Etapa, type EtapaDeExtrair, type EtapaDeFerver, type EtapaDeMisturar, type EtapaDeMoer, type Pedaco, type Pingo,
} from './sim'

/**
 * GUIA: a mão do "Ver como é". Joga a etapa de verdade, na simulação de verdade e com os números da dificuldade da mesa, por um
 * caminho certo: vê tudo na hora, não treme e para um instante quando mostra uma coisa nova. Não é vídeo: mudou a regra ou o
 * número, a demonstração muda junto. Porte do protótipo aprovado pelo dono (23/12/2026).
 */

/** A coisa de que a frase fala: ganha um aro na tela. */
export interface AlvoDoGuia {
  x: number
  y: number
  r: number
}

export interface FalaDoGuia {
  texto: string
  x: number
  y: number
  ate: number
}

/** O que a mão lembra de um passo para o outro. */
interface MemoriaDaMao {
  alvo: Pedaco | null
  chegou: boolean
  feitos: number
  fase: number
  /** Há quantos segundos a mão espera em cima do lugar de clicar. */
  ha: number
  x: number
  giro: { ang: number; vel: number; raio: number }
}

export interface Guia {
  t: number
  /** Quanto falta para a cena andar de novo: a pausa de ler. */
  espera: number
  mao: Entrada
  disse: Set<string>
  fala: FalaDoGuia | null
  alvo: AlvoDoGuia | null
  /** Ensaio, sem ninguém olhando: não espera a leitura. */
  seco: boolean
  memoria: MemoriaDaMao
}

const LONGE = 9000

export function criarGuia(seco = false): Guia {
  return {
    t: 0, espera: 0, mao: { x: 560, y: 560, aperta: false }, disse: new Set(), fala: null, alvo: null, seco,
    memoria: { alvo: null, chegou: false, feitos: -1, fase: 0, ha: 0, x: 480, giro: { ang: 1.2, vel: 6.4, raio: 60 } },
  }
}

/** Uma frase por gesto, uma vez só, na hora do gesto. `espera` é quanto a cena para, em segundos, para dar tempo de ler. */
function diz(g: Guia, chave: string, texto: string, onde: { x: number; y: number }, espera: number, alvo: AlvoDoGuia | null = null): void {
  if (g.disse.has(chave)) return
  g.disse.add(chave)
  g.espera = espera
  g.alvo = alvo
  g.fala = { texto, x: limitar(onde.x, 170, 790), y: limitar(onde.y, 62, 540), ate: g.t + espera + 1.5 }
}

/** Leva a mão até lá, sem passar da velocidade. Devolve quanto faltava. */
function vai(g: Guia, x: number, y: number, vel: number): number {
  const dx = x - g.mao.x
  const dy = y - g.mao.y
  const d = Math.hypot(dx, dy) || 1
  const k = Math.min(1, (vel * PASSO) / d, 1 - Math.exp(-PASSO * 16))
  g.mao.x += dx * k
  g.mao.y += dy * k
  return d
}

const distancia = (a: { x: number; y: number }, b: { x: number; y: number }): number => Math.hypot(a.x - b.x, a.y - b.y)

function maisPerto<T extends { x: number; y: number }>(lista: readonly T[], de: { x: number; y: number }): T | null {
  return lista.reduce<T | null>((melhor, este) => (melhor === null || distancia(este, de) < distancia(melhor, de) ? este : melhor), null)
}

function moer(g: Guia, e: EtapaDeMoer): void {
  const m = g.memoria
  const inteiros = e.pecas.filter((p) => p.moida < 1)
  const carocos = e.carocos.filter((c) => !c.quebrado)
  if (m.alvo === null || m.alvo.moida >= 1) {
    m.alvo = maisPerto(inteiros, g.mao)
    m.chegou = false
    m.feitos += 1
  }
  const p = m.alvo
  if (p === null) {
    g.mao.aperta = false
    return
  }
  const doLado: Pick<Caroco, 'x' | 'y'> = maisPerto(carocos, p) ?? { x: LONGE, y: LONGE }
  const longe = distancia(doLado, p)
  const rumo = Math.atan2(doLado.y - p.y, doLado.x - p.x)
  // Com caroço do lado, esfrega de través e um pouco para longe dele.
  const recua = limitar(66 - longe, 0, 38)
  const bx = p.x - Math.cos(rumo) * recua
  const by = p.y - Math.sin(rumo) * recua
  const lado = longe > 200 ? 0.35 : rumo + Math.PI / 2
  if (!m.chegou) {
    g.mao.aperta = false
    const perto = maisPerto(carocos, g.mao)
    if (m.feitos === 1 && perto !== null) diz(g, 'caroco', 'este é o caroço, desvie', { x: perto.x, y: perto.y - 46 }, 1.5, { x: perto.x, y: perto.y, r: 32 })
    if (m.feitos === 2) diz(g, 'solte', 'solte para passar por cima', { x: PILAO.x, y: 80 }, 1.1)
    if (g.espera > 0) return
    if (vai(g, bx, by, 520) < 9) {
      m.chegou = true
      m.fase = 0
      g.mao.aperta = true
      diz(g, 'segure', 'segure e esfregue', { x: PILAO.x, y: 80 }, 1.3)
    }
    return
  }
  m.fase += PASSO * 12
  g.mao.aperta = true
  vai(g, bx + Math.cos(lado) * Math.sin(m.fase) * 30, by + Math.sin(lado) * Math.sin(m.fase) * 30, 900)
  if (carocos.some((c) => distancia(c, e.mao) < PILAO.mao + 11)) g.mao.aperta = false
}

/** Leva a mão ao lugar de clicar e, depois de um instante, clica. */
function clicaParaComecar(g: Guia, y: number, vel: number): boolean {
  g.memoria.ha += PASSO
  vai(g, 480, y, vel)
  g.mao.aperta = g.memoria.ha > 0.8
  return g.mao.aperta
}

function extrair(g: Guia, e: EtapaDeExtrair): void {
  if (e.parada) {
    if (clicaParaComecar(g, 478, 700)) diz(g, 'clique', 'clique, e os bicos começam', { x: 480, y: 400 }, 0.9)
    return
  }
  g.mao.aperta = false
  const chega = (p: Pingo): number => p.nasce + e.incha + QUEDA
  const vistos = e.pingos.filter((p) => (p.fase === 'incha' && p.cresce > 0.3) || p.fase === 'cai')
  const limpo = vistos.filter((p) => !p.turvo && chega(p) > e.t).sort((a, b) => chega(a) - chega(b)).at(0)
  const turvo = vistos.find((p) => p.turvo && p.fase === 'incha' && p.cresce > 0.55)
  const novo = vistos.find((p) => !p.turvo && p.fase === 'incha' && p.cresce > 0.45)
  if (novo !== undefined) diz(g, 'limpo', 'esta é limpa, pegue', { x: novo.x, y: BICO_Y + 96 }, 1.3, { x: novo.x, y: BICO_Y + 6, r: 27 })
  else if (turvo !== undefined) diz(g, 'turvo', 'esta é turva, saia de baixo', { x: turvo.x, y: BICO_Y + 96 }, 1.5, { x: turvo.x, y: BICO_Y + 6, r: 27 })
  else if (e.pegos >= 4) diz(g, 'olhe', 'olhe os bicos: a cor aparece antes de cair', { x: 480, y: BICO_Y + 96 }, 1.2)
  let x = limpo?.x ?? g.memoria.x
  const ameaca = vistos.find((p) => p.turvo && chega(p) > e.t - 0.04 && Math.abs(p.x - x) < 70 && chega(p) < (limpo === undefined ? Infinity : chega(limpo)))
  if (ameaca !== undefined) x = ameaca.x > 480 ? ameaca.x - 90 : ameaca.x + 90
  g.memoria.x = x
  vai(g, x, 478, 1000)
}

function ferver(g: Guia, e: EtapaDeFerver): void {
  const noAlto = { x: 480, y: 84 }
  if (e.parada) {
    if (clicaParaComecar(g, BALAO.longe, 600)) diz(g, 'perto', 'aproxime do fogo para ferver', noAlto, 1)
    return
  }
  g.mao.aperta = false
  let perto = e.calor < 0.8 ? 0.82 : e.calor < 1 ? 0.63 : e.calor < 1.15 ? 0.55 : 0.4
  if (e.espuma > 0.35) {
    perto = Math.min(perto, 0.32)
    diz(g, 'espuma', 'a espuma subiu, afaste', noAlto, 1.2)
  }
  if (e.espuma > 0.6) perto = 0.05
  if (e.chama > 1.3 || e.aviso > 0.5) {
    perto = Math.min(perto, 0.42)
    diz(g, 'fogo', 'o fogo cresceu, afaste', noAlto, 1.2)
  }
  vai(g, 480, BALAO.longe + (BALAO.perto - BALAO.longe) * perto, 700)
}

function misturar(g: Guia, e: EtapaDeMisturar): void {
  const m = g.memoria.giro
  const forca = Math.abs(e.giro)
  const chiando = e.avisa > 0 || e.chia > 0
  const noAlto = { x: TIGELA.x, y: 74 }
  diz(g, 'gire', 'gire em voltas', noAlto, 0)
  m.vel = limitar(m.vel + (0.98 - forca) * 7 * PASSO, 5, 11)
  m.ang += m.vel * PASSO
  m.raio = Math.min(104, m.raio + 60 * PASSO)
  const abriu = g.disse.has('segure') || (forca > 0.8 && (g.seco || g.t > 2.6))
  g.mao.aperta = !chiando && e.cheio < 1 && abriu
  if (g.mao.aperta) diz(g, 'segure', 'abriu: segure para despejar', noAlto, 1.1)
  if (chiando && e.cheio < 1) {
    diz(g, 'chiou', 'chiou, solte', noAlto, 1.4, { x: TIGELA.x, y: TIGELA.y, r: TIGELA.raio + 20 })
    if (e.chia > 0) diz(g, 'siga', 'continue girando', noAlto, 0)
  }
  if (!chiando && g.disse.has('siga') && e.cheio < 1) diz(g, 'denovo', 'parou, segure de novo', noAlto, 0.7)
  if (e.cheio >= 1) diz(g, 'encheu', 'encheu, agora só gire', noAlto, 0.5)
  vai(g, TIGELA.x + Math.cos(m.ang) * m.raio, TIGELA.y + Math.sin(m.ang) * m.raio, 1600)
}

/** Um passo da mão. Chamar só quando `g.espera` acabou. */
export function agir(g: Guia, etapa: Etapa): Entrada {
  switch (etapa.tipo) {
    case 'moer':
      moer(g, etapa)
      break
    case 'extrair':
      extrair(g, etapa)
      break
    case 'ferver':
      ferver(g, etapa)
      break
    case 'misturar':
      misturar(g, etapa)
      break
  }
  return g.mao
}

/** Teto de passos do ensaio (75 s de jogo): nenhuma etapa dura tanto. */
const PASSOS_NO_MAXIMO = 9000

/** Joga a etapa inteira de uma vez, sem mostrar. */
export function jogarSemMostrar(gesto: GestoDoPreparo, dificuldade: DificuldadeAlquimia, semente: number): Etapa {
  const etapa = criarEtapa(gesto, dificuldade, semente)
  const guia = criarGuia(true)
  etapa.parada = true
  for (let i = 0; i < PASSOS_NO_MAXIMO && !etapa.fim; i += 1) {
    guia.t += PASSO
    guia.espera = 0
    passo(etapa, agir(guia, etapa))
    etapa.eventos.length = 0
  }
  return etapa
}

/** Ensaia sem mostrar e devolve a primeira partida em que o caminho certo dá certo de ponta a ponta. */
export function ensaiar(gesto: GestoDoPreparo, dificuldade: DificuldadeAlquimia): number {
  let melhor = 1
  let nota = -1
  for (let semente = 1; semente <= 30; semente += 1) {
    const etapa = jogarSemMostrar(gesto, dificuldade, semente)
    if (etapa.nota > nota) {
      nota = etapa.nota
      melhor = semente
    }
    if (nota >= 0.97) break
  }
  return melhor
}
