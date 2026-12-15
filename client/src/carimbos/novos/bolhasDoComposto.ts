import { css, type DefinicaoDeCarimbo, type Rgb } from '../embutidos'
import { sorteio } from './_beiraMole'

/**
 * Bolhas do composto: um cacho de sete a doze bolhas que sobe na água roxa e
 * fica boiando, cada uma um domo de película fina. O miolo é quase
 * transparente (a água aparece por dentro, só um nada mais clara), a casca é um
 * aro claro e fino, mais forte do lado da luz, com um reflexo fraco por dentro
 * do outro lado; o ponto de luz fica em cima à esquerda, como em tudo no mapa.
 * Duas do cacho já estouraram: sobrou só o anel aberto da película na água,
 * com respingos miúdos perto do rasgo.
 *
 * O cacho se arruma sozinho pela semente: a maior no meio, as menores
 * encostadas, umas por cima das outras de trás para a frente. O giro só muda o
 * lado para onde o cacho cresce; a luz não gira.
 *
 * Rente à água, sem sombra própria: a beira escura no pé de cada bolha já é a
 * sombra dela na água.
 */

const CASCA: Rgb = [183, 166, 196]
const CLARO: Rgb = [222, 212, 230]
const BRILHO: Rgb = [240, 234, 244]
/** A água encostada na bolha, do lado contrário à luz. */
const POCO: Rgb = [38, 24, 54]

/** A água vista de cima e um pouco de frente, como as poças do mapa. */
const ACHATA = 0.62
/** O pé do cacho no quadro. */
const MEIO_Y = -0.14
/** Do menor ao maior raio (0,06 a 0,28 casa de largura no tamanho em que o mapa põe). */
const RAIO_MENOR = 0.03
const RAIO_MAIOR = 0.13
/** Quanto duas bolhas vizinhas se apertam (1 = só encostam). */
const APERTO = 0.9
const TENTATIVAS = 14
const ESTOURADAS = 2
/** Quanto a bolha da frente apaga do que ficou atrás dela. */
const ESCONDE = 0.7

interface Bolha {
  /** O pé da bolha na água, no chão (x, fundo). */
  readonly x: number
  readonly z: number
  readonly r: number
  readonly estourou: boolean
}

function sortearRaios(semente: number): number[] {
  const quantas = 7 + Math.floor(sorteio(semente, 1) * 6)
  const raios = Array.from({ length: quantas }, (_, i) => RAIO_MENOR + (RAIO_MAIOR - RAIO_MENOR) * sorteio(semente, 10 + i) ** 1.8)
  // Sempre uma bolha grande para segurar o cacho, e uma média perto dela.
  raios[0] = RAIO_MAIOR * (0.88 + 0.12 * sorteio(semente, 2))
  raios[1] = Math.max(raios[1], RAIO_MAIOR * 0.62)
  return raios.sort((a, b) => b - a)
}

/** Encosta cada bolha nova no cacho, no lugar livre mais perto do meio (o giro puxa o cacho para um lado). */
function arrumarCacho(giro: number, semente: number): Bolha[] {
  const raios = sortearRaios(semente)
  const puxa = { x: Math.cos(giro) * 0.06, z: Math.sin(giro) * 0.06 }
  const postas: { x: number; z: number; r: number }[] = [{ x: 0, z: 0, r: raios[0] }]
  for (let i = 1; i < raios.length; i += 1) {
    const r = raios[i]
    let melhor: { x: number; z: number; custo: number } | null = null
    for (const [j, vizinha] of postas.entries()) {
      for (let k = 0; k < TENTATIVAS; k += 1) {
        const a = (k / TENTATIVAS) * Math.PI * 2 + sorteio(semente, 100 + i * 31 + j) * 0.9
        const d = (vizinha.r + r) * APERTO
        const x = vizinha.x + Math.cos(a) * d
        const z = vizinha.z + Math.sin(a) * d
        if (postas.some((o) => Math.hypot(o.x - x, o.z - z) < (o.r + r) * APERTO - 1e-6)) continue
        // Atrás de uma maior ela some: o cacho prefere crescer para a frente e para os lados.
        let tapa = 0
        for (const o of postas) {
          if (o.z > z && o.r > r) tapa = Math.max(tapa, Math.min(1, Math.max(0, o.r + r - Math.abs(o.x - x)) / (2 * r)))
        }
        const custo = Math.hypot(x - puxa.x, z - puxa.z) + tapa * 0.3 + sorteio(semente, 200 + i * 17 + k) * 0.04
        if (!melhor || custo < melhor.custo) melhor = { x, z, custo }
      }
    }
    if (melhor) postas.push({ x: melhor.x, z: melhor.z, r })
  }
  // Duas estouraram, nunca as duas maiores (são elas que seguram o cacho).
  const candidatas = postas.map((_, i) => i).filter((i) => i > 1)
  const estouradas = new Set<number>()
  for (let n = 0; estouradas.size < ESTOURADAS && n < 20; n += 1) {
    estouradas.add(candidatas[Math.floor(sorteio(semente, 300 + n) * candidatas.length)])
  }
  // O cacho inteiro centrado no pé, para caber igual em qualquer giro.
  const meioX = (Math.min(...postas.map((b) => b.x - b.r)) + Math.max(...postas.map((b) => b.x + b.r))) / 2
  const meioZ = (Math.min(...postas.map((b) => b.z - b.r)) + Math.max(...postas.map((b) => b.z + b.r))) / 2
  return postas.map((b, i) => ({ x: b.x - meioX, z: b.z - meioZ, r: b.r, estourou: estouradas.has(i) }))
}

/** O pé da bolha na tela, e o meio do domo (sobe um tanto do raio, pela vista de frente). */
const pe = (b: Bolha): readonly [number, number] => [b.x, MEIO_Y + b.z * ACHATA]
const domo = (b: Bolha): readonly [number, number] => [b.x, MEIO_Y + b.z * ACHATA - b.r * 0.42]

function pintarPoco(g: CanvasRenderingContext2D, b: Bolha): void {
  const [x, y] = pe(b)
  g.fillStyle = css(POCO, b.estourou ? 0.14 : 0.3)
  g.beginPath()
  g.ellipse(x + b.r * 0.14, y + b.r * 0.08, b.r * 1.08, b.r * 1.08 * ACHATA, 0, 0, Math.PI * 2)
  g.fill()
}

function pintarBolha(g: CanvasRenderingContext2D, b: Bolha): void {
  const [x, y] = domo(b)
  const r = b.r
  const fio = Math.max(0.0055, r * 0.085)
  // O miolo: quase nada por dentro, mais denso perto da casca.
  const miolo = g.createRadialGradient(x - r * 0.25, y - r * 0.3, r * 0.1, x, y, r)
  miolo.addColorStop(0, css(CASCA, 0.05))
  miolo.addColorStop(0.75, css(CASCA, 0.1))
  miolo.addColorStop(1, css(CASCA, 0.24))
  g.fillStyle = miolo
  g.beginPath()
  g.arc(x, y, r, 0, Math.PI * 2)
  g.fill()
  // A casca, e o lado da luz mais forte.
  g.lineCap = 'round'
  g.strokeStyle = css(CASCA, 0.62)
  g.lineWidth = fio
  g.beginPath()
  g.arc(x, y, r - fio / 2, 0, Math.PI * 2)
  g.stroke()
  g.strokeStyle = css(CLARO, 0.6)
  g.lineWidth = fio * 1.35
  g.beginPath()
  g.arc(x, y, r - fio * 0.7, Math.PI * 0.95, Math.PI * 1.55)
  g.stroke()
  // O reflexo de dentro, embaixo à direita: a luz que atravessou a película.
  g.strokeStyle = css(CASCA, 0.32)
  g.lineWidth = fio * 0.9
  g.beginPath()
  g.arc(x, y, r * 0.7, Math.PI * 0.08, Math.PI * 0.5)
  g.stroke()
  // O ponto de luz em cima à esquerda, e um menor logo abaixo dele nas bolhas grandes.
  g.fillStyle = css(BRILHO, 0.92)
  g.beginPath()
  g.ellipse(x - r * 0.4, y - r * 0.42, Math.max(0.006, r * 0.2), Math.max(0.0045, r * 0.13), -0.7, 0, Math.PI * 2)
  g.fill()
  if (r > RAIO_MAIOR * 0.55) {
    g.fillStyle = css(BRILHO, 0.6)
    g.beginPath()
    g.arc(x - r * 0.16, y - r * 0.6, r * 0.055, 0, Math.PI * 2)
    g.fill()
  }
}

/** A que estourou: o anel aberto da película na água, e respingos perto do rasgo. */
function pintarEstourada(g: CanvasRenderingContext2D, b: Bolha, semente: number, i: number): void {
  const [x, y] = pe(b)
  const r = b.r * 0.92
  const rasgo = sorteio(semente, 400 + i) * Math.PI * 2
  const aberto = 1.3 + sorteio(semente, 410 + i) * 0.7
  g.lineCap = 'round'
  g.strokeStyle = css(CASCA, 0.55)
  g.lineWidth = Math.max(0.006, b.r * 0.12)
  g.beginPath()
  g.ellipse(x, y, r, r * ACHATA, 0, rasgo + aberto / 2, rasgo + Math.PI * 2 - aberto / 2)
  g.stroke()
  // As pontas do rasgo enrolam um nada para dentro; os respingos caem para fora dele.
  g.fillStyle = css(CASCA, 0.6)
  for (let k = 0; k < 2; k += 1) {
    const a = rasgo + (k === 0 ? -0.2 : 0.24) * aberto
    const longe = r * (k === 0 ? 1.14 : 1.38 + 0.2 * sorteio(semente, 420 + i * 5))
    g.beginPath()
    g.arc(x + Math.cos(a) * longe, y + Math.sin(a) * longe * ACHATA, Math.max(0.0045, b.r * (0.06 + 0.04 * sorteio(semente, 430 + i * 5 + k))), 0, Math.PI * 2)
    g.fill()
  }
}

function desenhar(g: CanvasRenderingContext2D, giro: number, semente: number): void {
  const cacho = arrumarCacho(giro, semente)
  // De trás para a frente: a bolha da frente passa por cima da de trás.
  // A da frente esconde quase toda a casca da de trás (a película é fina, mas reflete): sobra um fantasma.
  const ordem = cacho.map((b, i) => ({ b, i })).sort((p, q) => p.b.z - q.b.z)
  for (const { b, i } of ordem) {
    if (b.estourou) {
      pintarPoco(g, b)
      pintarEstourada(g, b, semente, i)
      continue
    }
    const [x, y] = domo(b)
    g.globalCompositeOperation = 'destination-out'
    g.fillStyle = css(POCO, ESCONDE)
    g.beginPath()
    g.arc(x, y, b.r, 0, Math.PI * 2)
    g.fill()
    g.globalCompositeOperation = 'source-over'
    pintarPoco(g, b)
    pintarBolha(g, b)
  }
}

export const carimbo: DefinicaoDeCarimbo = {
  id: 'bolhas-do-composto',
  nome: 'Bolhas do composto',
  tamanho: 12,
  sombra: 'nenhuma',
  desenhar,
}

export const paleta: readonly Rgb[] = [CASCA, CLARO, BRILHO, POCO]
