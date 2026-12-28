/**
 * O QUE SE MEXE NA MESA DO PACHINKO, no canvas: as bolas de aço, o prego que acende, os três números, o portão da festa e o que
 * cada boca pagou. Não depende do React nem decide nada: lê o estado que a cena já andou e os eventos que ela contou.
 */
import { PASSOS_POR_SEGUNDO, type Bola } from '../../../regras/cassino/pachinko/fisica'
import { BOLAS_POR_ABERTURA, NUMERO_DA_SORTE, NUMEROS_DA_TELA, PARADAS, RESERVAS_MAX, SUSPENSE, type EstadoDaMaquina, type EventoDaMaquina } from '../../../regras/cassino/pachinko/maquina'
import { ALTURA, ARCO, LARGURA, LUGAR_DA_BOCA, mesaCom, RAIO_DA_BOLA, type Boca } from '../../../regras/cassino/pachinko/mesa'
import type { EfeitosDoPachinko } from '../../../net/protocoloDoPachinko'
import type { NumerosNaTela } from './cena'
import { JANELAS, LUZ_DA_RESERVA } from './desenhoDaMesa'

/** Quanto o prego fica aceso depois da batida. */
const ACESO_MS = 90
const FAISCA_MS = 190
/** Só a batida forte solta faísca, e nunca mais que isto ao mesmo tempo. */
const FAISCA_DESDE = 300
const FAISCAS_MAX = 80
const GANHO_MS = 820
const BOCA_MS = 260
const PORTAO_MS = 170
const NUMERO_ENTRA_MS = 150
/** Quantos números passam por segundo na janela, e no fim do suspense. */
const GIRA_POR_S = 9
const GIRA_NO_FIM_POR_S = 1.6
/** Quanto a mesa escurece enquanto falta o último número. */
const ESCURO_NO_SUSPENSE = 0.34
const TENSAO_MS = 420
const RASTROS = [[0.007, 0.24], [0.014, 0.14], [0.021, 0.07]] as const
const LETRA = "'Segoe UI Variable Display', 'Segoe UI', system-ui, sans-serif"

/** O 7 é o vermelho da tela do mapa; os outros, o azul da mesa. */
const corDoNumero = (numero: number): string => (numero === NUMERO_DA_SORTE ? '#d42b33' : '#2b4a86')
const suave = (s: number): number => 1 - Math.pow(1 - Math.min(1, Math.max(0, s)), 3)

interface Faisca {
  x: number
  y: number
  vx: number
  vy: number
  desde: number
}
interface Ganho {
  boca: Boca
  bolas: number
  desde: number
}

export interface QuadroDoPachinko {
  c: CanvasRenderingContext2D
  /** Pontos do canvas por unidade da mesa. */
  k: number
  agora: number
  estado: EstadoDaMaquina
  numeros: NumerosNaTela
  efeitos: EfeitosDoPachinko
  /** Animações reduzidas: a bola ainda cai, e o resto fica parado. */
  calmo: boolean
}

export interface PinturaDoPachinko {
  aconteceu(evento: EventoDaMaquina, agora: number, efeitos: EfeitosDoPachinko, valor: number): void
  /** A mesa pulou para outra foto: nada do que brilhava antes vale. */
  apagar(): void
  /** Há o que redesenhar mesmo com a mesa vazia. */
  brilha(agora: number): boolean
  desenhar(quadro: QuadroDoPachinko): void
}

const bolas = new Map<number, HTMLCanvasElement | null>()
/** A bola de aço pronta para carimbar, uma por tamanho: um degradê por bola em cada quadro custaria caro. */
function bolaPronta(k: number): HTMLCanvasElement | null {
  const pronta = bolas.get(k)
  if (pronta !== undefined) return pronta
  const canvas = document.createElement('canvas')
  const lado = Math.ceil(2 * (RAIO_DA_BOLA + 1) * k)
  ;[canvas.width, canvas.height] = [lado, lado]
  const c = canvas.getContext('2d')
  if (c !== null) {
    c.setTransform(k, 0, 0, k, lado / 2, lado / 2)
    const aco = c.createRadialGradient(-2, -2.6, 0.4, 0, 0, RAIO_DA_BOLA)
    aco.addColorStop(0, '#ffffff')
    aco.addColorStop(0.2, '#e6ebf0')
    aco.addColorStop(0.55, '#a3adb8')
    aco.addColorStop(0.86, '#57626e')
    aco.addColorStop(1, '#7d8894')
    c.fillStyle = aco
    c.beginPath()
    c.arc(0, 0, RAIO_DA_BOLA, 0, 2 * Math.PI)
    c.fill()
    // O azul da mesa refletido por baixo: é o que faz o aço parecer aço.
    c.fillStyle = 'rgba(120, 178, 255, 0.4)'
    c.beginPath()
    c.ellipse(1.2, 3.4, 2.9, 1.2, -0.3, 0, 2 * Math.PI)
    c.fill()
  }
  bolas.clear()
  bolas.set(k, c === null ? null : canvas)
  return c === null ? null : canvas
}

/** Que números a janela mostra no passo do giro: o inteiro é qual, a sobra é quanto já passou. No suspense, vai devagar. */
export function rolagem(qual: number, passo: number): number {
  const s = passo / PASSOS_POR_SEGUNDO
  const demora = passo - PARADAS[2]
  if (qual < 2 || demora <= 0) return s * GIRA_POR_S + qual * 3
  const [t, inteiro] = [Math.min(demora, SUSPENSE) / PASSOS_POR_SEGUNDO, SUSPENSE / PASSOS_POR_SEGUNDO]
  return (PARADAS[2] / PASSOS_POR_SEGUNDO) * GIRA_POR_S + qual * 3 + GIRA_POR_S * t - ((GIRA_POR_S - GIRA_NO_FIM_POR_S) * t * t) / (2 * inteiro)
}

export function criarPintura(): PinturaDoPachinko {
  const acesos = new Map<number, number>()
  let faiscas: Faisca[] = []
  let ganhos: Ganho[] = []
  let parou: number[] = [-Infinity, -Infinity, -Infinity]
  let quaseDesde: number | null = null
  let portao = { abre: false, desde: -Infinity }
  let brilhaAte = 0

  const brilhar = (agora: number, ms: number): void => {
    brilhaAte = Math.max(brilhaAte, agora + ms + 34)
  }

  const pintarPortao = ({ c, agora, estado: { festa }, calmo }: QuadroDoPachinko): void => {
    const { x, y, meia } = LUGAR_DA_BOCA.portao
    const s = calmo ? 1 : suave((agora - portao.desde) / PORTAO_MS)
    const aberto = portao.abre ? s : 1 - s
    const [esquerda, largura] = [x - meia - 4, 2 * meia + 8]
    c.fillStyle = 'rgba(4, 8, 20, 0.4)'
    c.fillRect(esquerda + 3, y - 3, largura, 26)
    c.fillStyle = '#1c0a10'
    c.fillRect(esquerda, y - 8, largura, 26)
    if (aberto > 0) {
      const luz = c.createLinearGradient(0, y - 8, 0, y + 18)
      luz.addColorStop(0, `rgba(255, 226, 130, ${(0.95 * aberto).toFixed(3)})`)
      luz.addColorStop(1, `rgba(214, 98, 28, ${(0.9 * aberto).toFixed(3)})`)
      c.fillStyle = luz
      c.fillRect(esquerda, y - 8, largura, 26)
    }
    // A porta desce para dentro da mesa e deixa a boca aberta por cima.
    const [topo, altura] = [y - 8 + 21 * aberto, 26 - 21 * aberto]
    const porta = c.createLinearGradient(0, topo, 0, topo + altura)
    porta.addColorStop(0, '#e8505a')
    porta.addColorStop(1, '#8a1c29')
    c.fillStyle = porta
    c.fillRect(esquerda, topo, largura, altura)
    c.fillStyle = '#ffe7a3'
    c.fillRect(esquerda, topo, largura, 1.8)
    if (aberto < 0.3) {
      c.globalAlpha = 1 - aberto / 0.3
      for (let i = -2; i <= 2; i++) {
        c.beginPath()
        c.moveTo(x + i * 20 - 6, y + 2)
        c.lineTo(x + i * 20, y + 9)
        c.lineTo(x + i * 20 + 6, y + 2)
        c.fill()
      }
      c.globalAlpha = 1
    }
    c.fillStyle = '#d9a036'
    c.fillRect(esquerda - 4, y - 10, 4, 30)
    c.fillRect(esquerda + largura, y - 10, 4, 30)
    if (festa === null) return
    for (let i = 0; i < BOLAS_POR_ABERTURA; i++) {
      c.fillStyle = i < festa.entraram ? '#ffe08a' : 'rgba(255, 224, 138, 0.22)'
      c.beginPath()
      c.arc(x + (i - (BOLAS_POR_ABERTURA - 1) / 2) * 17, y + 30, 4.2, 0, 2 * Math.PI)
      c.fill()
    }
  }

  const pintarNumeros = ({ c, k, agora, estado, numeros: { parados, passo }, calmo }: QuadroDoPachinko, tensao: number): void => {
    const { x, y, w, h, passo: vao } = JANELAS
    const jaPararam = estado.giro === null ? parados.length : estado.giro.numeros.length
    const premiado = estado.festa !== null
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = `800 70px ${LETRA}`
    for (let i = 0; i < parados.length; i++) {
      const esquerda = x + i * vao
      const girando = passo !== null && i >= jaPararam
      c.save()
      c.beginPath()
      c.roundRect(esquerda, y, w, h, 4)
      c.clip()
      const vidro = c.createLinearGradient(0, y, 0, y + h)
      const [beira, meio] = premiado ? ['#e39a2a', '#ffe08a'] : ['#cfc3b4', '#fff9ec']
      vidro.addColorStop(0, beira)
      vidro.addColorStop(0.5, meio)
      vidro.addColorStop(1, beira)
      c.fillStyle = vidro
      c.fillRect(esquerda, y, w, h)
      const [cx, cy] = [esquerda + w / 2, y + h / 2 + 3]
      const escrever = (texto: string, cor: string, dy: number, alfa: number): void => {
        c.globalAlpha = alfa
        c.fillStyle = cor
        c.fillText(texto, cx, cy + dy)
      }
      if (!girando) {
        const entra = calmo ? 1 : suave((agora - parou[i]) / NUMERO_ENTRA_MS)
        escrever(String(parados[i]), premiado ? '#b3141f' : corDoNumero(parados[i]), -(1 - entra) * h * 0.6, 1)
      } else if (calmo) {
        escrever('?', '#8b86a0', 0, 1)
      } else {
        const onde = rolagem(i, passo)
        const [qual, sobra] = [Math.floor(onde), onde % 1]
        // Depressa, o número borra para cima e para baixo; devagar, ele se lê.
        const borra = i === 2 && passo > PARADAS[2] ? Math.max(0, 1 - (passo - PARADAS[2]) / (SUSPENSE * 0.6)) : 1
        for (const vizinho of [0, 1]) {
          const numero = NUMEROS_DA_TELA[(((qual - vizinho) % NUMEROS_DA_TELA.length) + NUMEROS_DA_TELA.length) % NUMEROS_DA_TELA.length]
          const dy = (sobra - 1 + (vizinho === 0 ? 0 : 1)) * h
          for (const desvio of borra > 0.05 ? [-9 * borra, 0, 9 * borra] : [0]) escrever(String(numero), corDoNumero(numero), dy + desvio, desvio === 0 ? 1 - 0.55 * borra : 0.26)
        }
      }
      c.globalAlpha = 1
      c.restore()
      if (i === 2 && tensao > 0) {
        c.strokeStyle = `rgba(255, 214, 90, ${tensao.toFixed(3)})`
        c.lineWidth = 3.4
        c.beginPath()
        c.roundRect(esquerda - 1, y - 1, w + 2, h + 2, 5)
        c.stroke()
      }
    }
    c.setTransform(k, 0, 0, k, 0, 0)
    for (let i = 0; i < RESERVAS_MAX; i++) {
      const { x: rx, y: ry, passo: rp, r } = LUZ_DA_RESERVA
      c.fillStyle = i < estado.reservas ? '#ffd65a' : 'rgba(70, 14, 44, 0.75)'
      c.beginPath()
      c.arc(rx + i * rp, ry, r, 0, 2 * Math.PI)
      c.fill()
      if (i >= estado.reservas) continue
      c.fillStyle = '#fffbe8'
      c.beginPath()
      c.arc(rx + i * rp - 1.5, ry - 1.6, 1.4, 0, 2 * Math.PI)
      c.fill()
    }
  }

  const pintarBolas = ({ c, k, efeitos, calmo }: QuadroDoPachinko, lista: readonly Bola[]): void => {
    const pronta = bolaPronta(k)
    if (pronta === null) return
    const meia = pronta.width / 2
    c.fillStyle = 'rgba(4, 8, 20, 0.38)'
    c.beginPath()
    for (const { x, y } of lista) {
      c.moveTo(x + 4 + RAIO_DA_BOLA * 0.92, y + 6.5)
      c.arc(x + 4, y + 6.5, RAIO_DA_BOLA * 0.92, 0, 2 * Math.PI)
    }
    c.fill()
    c.setTransform(1, 0, 0, 1, 0, 0)
    const rastro = calmo ? 0 : efeitos.rastro / 100
    if (rastro > 0) {
      for (const [atras, alfa] of RASTROS) {
        c.globalAlpha = alfa * rastro
        for (const { x, y, vx, vy } of lista) c.drawImage(pronta, (x - vx * atras) * k - meia, (y - vy * atras) * k - meia)
      }
      c.globalAlpha = 1
    }
    for (const { x, y } of lista) c.drawImage(pronta, x * k - meia, y * k - meia)
    c.setTransform(k, 0, 0, k, 0, 0)
  }

  const pintarBrilhos = ({ c, agora, estado, efeitos, calmo }: QuadroDoPachinko): void => {
    const brilho = calmo ? 0 : efeitos.faisca / 100
    // Desligado no meio da jogada: o que já estava aceso apaga junto.
    if (brilho === 0) {
      acesos.clear()
      faiscas = []
    }
    const { pregos } = mesaCom(estado.regras.folga)
    for (const [qual, desde] of acesos) {
      const resta = 1 - (agora - desde) / ACESO_MS
      const lugar = pregos[qual]
      if (resta <= 0 || lugar === undefined) {
        acesos.delete(qual)
        continue
      }
      c.fillStyle = `rgba(255, 233, 160, ${(0.85 * resta * brilho).toFixed(3)})`
      c.beginPath()
      c.arc(lugar.x, lugar.y, 3.2 + 3 * resta, 0, 2 * Math.PI)
      c.fill()
    }
    faiscas = faiscas.filter(({ desde }) => agora - desde < FAISCA_MS)
    c.lineWidth = 1.3
    c.lineCap = 'round'
    for (const { x, y, vx, vy, desde } of faiscas) {
      const t = (agora - desde) / 1000
      const [px, py] = [x + vx * t, y + vy * t + 420 * t * t]
      c.strokeStyle = `rgba(255, 226, 140, ${(1 - (agora - desde) / FAISCA_MS).toFixed(3)})`
      c.beginPath()
      c.moveTo(px, py)
      c.lineTo(px - vx * 0.02, py - vy * 0.02)
      c.stroke()
    }
    ganhos = ganhos.filter(({ desde }) => agora - desde < GANHO_MS)
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = `800 21px ${LETRA}`
    c.lineJoin = 'round'
    for (const { boca, bolas: quantas, desde } of ganhos) {
      const { x, y } = LUGAR_DA_BOCA[boca]
      const s = (agora - desde) / GANHO_MS
      const clarao = 1 - (agora - desde) / BOCA_MS
      if (clarao > 0 && brilho > 0) {
        c.fillStyle = `rgba(255, 240, 190, ${(0.6 * clarao * brilho).toFixed(3)})`
        c.beginPath()
        c.ellipse(x, y - 2, boca === 'portao' ? 52 : 20, 10, 0, 0, 2 * Math.PI)
        c.fill()
      }
      c.globalAlpha = s > 0.65 ? (1 - s) / 0.35 : 1
      const alto = y - 20 - (calmo ? 0 : 20 * suave(s))
      c.strokeStyle = 'rgba(10, 14, 32, 0.85)'
      c.lineWidth = 5
      c.strokeText(`+${quantas}`, x, alto)
      c.fillStyle = boca === 'portao' ? '#ffe08a' : '#ffffff'
      c.fillText(`+${quantas}`, x, alto)
      c.globalAlpha = 1
    }
  }

  return {
    aconteceu(evento, agora, efeitos, valor) {
      switch (evento.tipo) {
        case 'bateu': {
          if (evento.onde !== 'prego' || efeitos.faisca === 0) return
          acesos.set(evento.prego, agora)
          brilhar(agora, ACESO_MS)
          const quantas = evento.forca < FAISCA_DESDE ? 0 : Math.round((3 * efeitos.faisca) / 100)
          for (let i = 0; i < quantas && faiscas.length < FAISCAS_MAX; i++) {
            const lado = Math.PI * (1.12 + 0.38 * i) + evento.x
            faiscas.push({ x: evento.x, y: evento.y + 4, vx: Math.cos(lado) * (70 + 40 * i), vy: -Math.abs(Math.sin(lado)) * 90, desde: agora })
          }
          if (quantas > 0) brilhar(agora, FAISCA_MS)
          return
        }
        case 'entrou':
          ganhos = [...ganhos.filter(({ boca }) => boca !== evento.boca), ...(evento.ganhou > 0 ? [{ boca: evento.boca, bolas: Math.round(evento.ganhou / valor), desde: agora }] : [])]
          brilhar(agora, GANHO_MS)
          return
        case 'girou':
          quaseDesde = null
          parou = [-Infinity, -Infinity, -Infinity]
          return
        case 'parouNumero':
          parou = parou.map((antes, qual) => (qual === evento.qual ? agora : antes))
          if (evento.qual === PARADAS.length - 1) quaseDesde = null
          brilhar(agora, TENSAO_MS)
          return
        case 'quase':
          quaseDesde = agora
          return
        case 'abriu':
        case 'fechou':
          portao = { abre: evento.tipo === 'abriu', desde: agora }
          brilhar(agora, PORTAO_MS)
          return
        case 'soltou':
        case 'festa':
        case 'fim':
          brilhar(agora, 0)
      }
    },

    apagar() {
      acesos.clear()
      ;[faiscas, ganhos, quaseDesde] = [[], [], null]
      parou = [-Infinity, -Infinity, -Infinity]
      portao = { abre: false, desde: -Infinity }
    },

    brilha: (agora) => agora < brilhaAte,

    desenhar(quadro) {
      const { c, k, agora, estado, efeitos, calmo } = quadro
      // A foto chegou com o portão já aberto, ou a festa acabou noutra tela: ele aparece como está.
      const aberto = estado.festa !== null && estado.festa.passo >= 0
      if (aberto !== portao.abre) portao = { abre: aberto, desde: -Infinity }
      c.setTransform(1, 0, 0, 1, 0, 0)
      c.clearRect(0, 0, c.canvas.width, c.canvas.height)
      c.setTransform(k, 0, 0, k, 0, 0)
      const tensao = quaseDesde === null || estado.giro === null ? 0 : (calmo ? 1 : Math.min(1, (agora - quaseDesde) / TENSAO_MS)) * (efeitos.suspense / 100)
      pintarPortao(quadro)
      if (tensao > 0) {
        c.fillStyle = `rgba(5, 8, 20, ${(ESCURO_NO_SUSPENSE * tensao).toFixed(3)})`
        c.beginPath()
        c.moveTo(ARCO.x - ARCO.raio, ALTURA)
        c.lineTo(ARCO.x - ARCO.raio, ARCO.y)
        c.arc(ARCO.x, ARCO.y, ARCO.raio, Math.PI, 0)
        c.lineTo(ARCO.x + ARCO.raio, ALTURA)
        c.fill()
      }
      pintarNumeros(quadro, tensao)
      pintarBolas(quadro, estado.bolas)
      pintarBrilhos(quadro)
    },
  }
}

/** Quantos pontos do canvas por unidade da mesa, para uma caixa de `largura` pixels. */
export const pontosPorUnidade = (largura: number, dpr: number): number => (largura * dpr) / LARGURA
