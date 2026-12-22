/**
 * A PINTURA DE UM BLOCO DA SOMBRA DO CHÃO (22/12/2026, item 1): dos contornos do que tem pé, em px de mundo, a um
 * quadrado de transparências. Só conta, sem Pixi: o mestre, a jogadora e a imagem exportada pintam os mesmos números.
 *
 * O caminho: cada contorno vira uma máscara; dela sai a distância de cada ponto até o pé mais próximo; e a regra
 * (`regras/sombra/faixaDoPe.ts`) diz o escuro. Dois pés juntos não somam: vale o mais perto, e o canto não vira borrão.
 */
import type { RegionPoint } from '../../types/map'
import { escuroDoPe } from '../../regras/sombra/faixaDoPe'

/** Um contorno fechado; vários juntos seguem a regra do par e ímpar (o de dentro é buraco). */
export type Contornos = readonly (readonly RegionPoint[])[]

export interface PeNoChao {
  readonly contornos: Contornos
  /** Que parte da largura vale para esta peça (`parteDaPeca`). */
  readonly parte: number
  /** Quanto do escuro vale para ela, de 0 a 1: a camada meio apagada e a chama acesa escurecem menos. */
  readonly forca: number
  readonly caixa: CaixaDoPe
}

export interface CaixaDoPe {
  readonly x0: number
  readonly y0: number
  readonly x1: number
  readonly y1: number
}

export interface PedidoDoBloco {
  /** O canto do bloco e o lado dele, em casas. */
  readonly coluna: number
  readonly linha: number
  readonly lado: number
  readonly pxPorCasa: number
  readonly grid: number
  /** Em casas: a sombra não passa da borda do mapa. */
  readonly larguraDoMapa: number
  readonly alturaDoMapa: number
  /** A largura da faixa, em casas. */
  readonly largura: number
  readonly pes: readonly PeNoChao[]
  /** Só pinta em cima destes (os tapetes); ausente = no chão todo. */
  readonly soEm?: readonly Contornos[]
  /** Não pinta dentro destes: o corpo de quem não cobre a sombra (a peça desenhada abaixo dela, ou que deixa ver embaixo). */
  readonly fora?: readonly Contornos[]
  /** A pintura (deste mesmo pedaço) que vai para a tela junto com esta: só sai o que passa dela, para o canto não somar. */
  readonly menos?: Uint8Array
  /** Fica com o maior entre o que já está em `alvo` e o que sai agora; ausente = troca. */
  readonly junta?: boolean
}

/** Uma beirada de 1 px por fora do bloco: o filtro da placa de vídeo lê o vizinho certo, e a emenda não aparece. */
export const BEIRADA = 1
/** As larguras de peça são arredondadas a estas: uma conta de distância por degrau, e não por peça. */
const DEGRAUS_DA_PARTE: readonly number[] = [0.2, 0.35, 0.5, 0.7, 1]
/** Linhas de amostra por px da máscara, para a beira inclinada não sair em escada. */
const AMOSTRAS = 4
/** Quanto o corpo de `fora` cresce na beira, em vezes a cobertura do px: sem isto o filtro da tela leva um fio escuro para dentro dele. */
const FOLGA_DO_CORPO = 2
/** O raio do amaciado, em casas: tira o vinco de 45 graus que a distância faz no canto de dentro. */
const AMACIADO = 0.045
const LONGE = 1e12

export const ladoEmPx = (lado: number, pxPorCasa: number): number => Math.round(lado * pxPorCasa) + 2 * BEIRADA

/** A caixa do pé (px de mundo) toca o retângulo da conta (px da imagem)? */
function alcanca(caixa: CaixaDoPe, escala: number, dx: number, dy: number, w: number, h: number): boolean {
  return caixa.x1 * escala + dx > 0 && caixa.x0 * escala + dx < w && caixa.y1 * escala + dy > 0 && caixa.y0 * escala + dy < h
}

function degrauDaParte(parte: number): number {
  let melhor = DEGRAUS_DA_PARTE[0]
  for (const d of DEGRAUS_DA_PARTE) if (Math.abs(d - parte) < Math.abs(melhor - parte)) melhor = d
  return melhor
}

/** Pinta os contornos em `mascara` (0 a 1), ficando com o maior valor onde já havia algo. `x` e `y` da máscara em px. */
function encher(mascara: Float32Array, w: number, h: number, contornos: Contornos, escala: number, dx: number, dy: number): void {
  let topo = Infinity
  let base = -Infinity
  for (const contorno of contornos) {
    for (const p of contorno) {
      const y = p.y * escala + dy
      if (y < topo) topo = y
      if (y > base) base = y
    }
  }
  const linhaDe = Math.max(0, Math.floor(topo))
  const linhaAte = Math.min(h - 1, Math.ceil(base))
  const soma = new Float32Array(w)
  const cortes: number[] = []
  for (let linha = linhaDe; linha <= linhaAte; linha += 1) {
    let tocou = false
    for (let k = 0; k < AMOSTRAS; k += 1) {
      const y = linha + (k + 0.5) / AMOSTRAS
      cortes.length = 0
      for (const contorno of contornos) {
        let a = contorno[contorno.length - 1]
        for (const b of contorno) {
          const ay = a.y * escala + dy
          const by = b.y * escala + dy
          if (ay <= y !== by <= y) cortes.push(a.x * escala + dx + ((y - ay) / (by - ay)) * (b.x - a.x) * escala)
          a = b
        }
      }
      cortes.sort((m, n) => m - n)
      for (let i = 0; i + 1 < cortes.length; i += 2) {
        const de = Math.max(0, cortes[i])
        const ate = Math.min(w, cortes[i + 1])
        if (ate <= de) continue
        tocou = true
        const primeiro = Math.floor(de)
        const ultimo = Math.min(w - 1, Math.floor(ate))
        if (primeiro === ultimo) soma[primeiro] += ate - de
        else {
          soma[primeiro] += primeiro + 1 - de
          for (let x = primeiro + 1; x < ultimo; x += 1) soma[x] += 1
          soma[ultimo] += ate - ultimo
        }
      }
    }
    if (!tocou) continue
    const inicio = linha * w
    for (let x = 0; x < w; x += 1) {
      const v = Math.min(1, soma[x] / AMOSTRAS)
      if (v > mascara[inicio + x]) mascara[inicio + x] = v
      soma[x] = 0
    }
  }
}

/** Uma passada da distância ao quadrado (Felzenszwalb e Huttenlocher): o envelope de baixo das parábolas. */
function passada(grade: Float64Array, de: number, passo: number, n: number, f: Float64Array, v: Int32Array, z: Float64Array): void {
  let algum = false
  for (let q = 0; q < n; q += 1) {
    f[q] = grade[de + q * passo]
    if (f[q] < LONGE) algum = true
  }
  // Linha sem pé nenhum: continua longe.
  if (!algum) return
  let k = 0
  v[0] = 0
  z[0] = -LONGE
  z[1] = LONGE
  for (let q = 1; q < n; q += 1) {
    let s = 0
    do {
      const r = v[k]
      s = (f[q] - f[r] + q * q - r * r) / (q - r) / 2
    } while (s <= z[k] && --k > -1)
    k += 1
    v[k] = q
    z[k] = s
    z[k + 1] = LONGE
  }
  k = 0
  for (let q = 0; q < n; q += 1) {
    while (z[k + 1] < q) k += 1
    const r = v[k]
    grade[de + q * passo] = f[r] + (q - r) * (q - r)
  }
}

/** A distância (px) de cada ponto até a máscara; 0 dentro dela. A beira meio cheia entra com a fração do px. */
function distancias(mascara: Float32Array, w: number, h: number): Float64Array {
  const grade = new Float64Array(w * h)
  for (let i = 0; i < grade.length; i += 1) {
    const m = mascara[i]
    grade[i] = m <= 0 ? LONGE : m >= 1 ? 0 : (1 - m) * (1 - m)
  }
  const n = Math.max(w, h)
  const f = new Float64Array(n)
  const v = new Int32Array(n)
  const z = new Float64Array(n + 1)
  for (let x = 0; x < w; x += 1) passada(grade, x, w, h, f, v, z)
  for (let y = 0; y < h; y += 1) passada(grade, y * w, 1, w, f, v, z)
  return grade
}

/** Amacia no lugar: a média de uma janela, nas duas direções. */
function amaciar(alvo: Float32Array, w: number, h: number, raio: number): void {
  if (raio < 1) return
  const linha = new Float32Array(Math.max(w, h))
  const passar = (de: number, passo: number, n: number): void => {
    for (let i = 0; i < n; i += 1) linha[i] = alvo[de + i * passo]
    let soma = 0
    for (let i = -raio; i <= raio; i += 1) soma += linha[Math.min(n - 1, Math.max(0, i))]
    for (let i = 0; i < n; i += 1) {
      alvo[de + i * passo] = soma / (2 * raio + 1)
      soma += linha[Math.min(n - 1, i + raio + 1)] - linha[Math.max(0, i - raio)]
    }
  }
  for (let y = 0; y < h; y += 1) passar(y * w, 1, w)
  for (let x = 0; x < w; x += 1) passar(x, w, h)
}

/** Um pedaço do bloco, em px da imagem dele (a beirada conta). */
export interface Pedaco {
  readonly x: number
  readonly y: number
  readonly w: number
  readonly h: number
}

/** Os pés que têm a mesma força, juntos: quase sempre um grupo só. */
function porForca(pes: readonly PeNoChao[]): Map<number, PeNoChao[]> {
  const grupos = new Map<number, PeNoChao[]>()
  for (const pe of pes) {
    const grupo = grupos.get(pe.forca)
    if (grupo === undefined) grupos.set(pe.forca, [pe])
    else grupo.push(pe)
  }
  return grupos
}

/**
 * Pinta um PEDAÇO do bloco em `alvo` (`ladoEmPx` ao quadrado, 4 bytes por px): branco com a transparência já
 * multiplicada; a cor entra na hora de pôr na tela. O resto do bloco não muda: arrastar uma mesa refaz só em volta dela,
 * e o pedaço emenda com o de antes sem costura, porque a conta é do ponto do mapa e não do pedaço.
 */
export function pintarPedaco(pedido: PedidoDoBloco, pedaco: Pedaco, alvo: Uint8Array): void {
  const { coluna, linha, lado, pxPorCasa, grid, largura, larguraDoMapa, alturaDoMapa, pes, soEm, fora, menos, junta } = pedido
  const n = ladoEmPx(lado, pxPorCasa)
  const saida = new Uint32Array(alvo.buffer, alvo.byteOffset, n * n)
  const raioDoAmaciado = Math.round(Math.min(AMACIADO, largura / 4) * pxPorCasa)
  // A folga em volta: até onde um pé de fora ainda alcança aqui dentro, mais a janela do amaciado.
  const folga = Math.ceil(largura * pxPorCasa) + raioDoAmaciado + 1
  const w = pedaco.w + 2 * folga
  const h = pedaco.h + 2 * folga
  const escala = pxPorCasa / grid
  const dx = folga + BEIRADA - pedaco.x - coluna * pxPorCasa
  const dy = folga + BEIRADA - pedaco.y - linha * pxPorCasa

  const escuro = new Float32Array(w * h)
  const queAlcancam = largura > 0 ? pes.filter((pe) => alcanca(pe.caixa, escala, dx, dy, w, h)) : []
  for (const [forca, doGrupo] of porForca(queAlcancam)) {
    const perto = new Float32Array(w * h).fill(2)
    for (const degrau of DEGRAUS_DA_PARTE) {
      const doDegrau = doGrupo.filter((pe) => degrauDaParte(pe.parte) === degrau)
      if (doDegrau.length === 0) continue
      const mascara = new Float32Array(w * h)
      for (const pe of doDegrau) encher(mascara, w, h, pe.contornos, escala, dx, dy)
      const alcance = largura * degrau * pxPorCasa
      const teto = alcance * alcance
      const grade = distancias(mascara, w, h)
      for (let i = 0; i < grade.length; i += 1) {
        if (grade[i] >= teto) continue
        const t = Math.sqrt(grade[i]) / alcance
        if (t < perto[i]) perto[i] = t
      }
    }
    for (let y = 0; y < h; y += 1) {
      const casaY = (y + 0.5 - dy) / pxPorCasa
      if (casaY < 0 || casaY > alturaDoMapa) continue
      for (let x = 0; x < w; x += 1) {
        const i = y * w + x
        const t = perto[i]
        if (t >= 1) continue
        const casaX = (x + 0.5 - dx) / pxPorCasa
        if (casaX >= 0 && casaX <= larguraDoMapa) escuro[i] = Math.max(escuro[i], forca * escuroDoPe(t, casaX, casaY))
      }
    }
  }
  amaciar(escuro, w, h, raioDoAmaciado)
  // O corpo sai depois do amaciado: a sombra acaba na beira dele, e não um pouco para dentro.
  if (fora !== undefined && fora.length > 0) {
    const corpos = new Float32Array(w * h)
    for (const contornos of fora) encher(corpos, w, h, contornos, escala, dx, dy)
    for (let i = 0; i < escuro.length; i += 1) escuro[i] *= 1 - Math.min(1, FOLGA_DO_CORPO * corpos[i])
  }
  if (soEm !== undefined) {
    const tapetes = new Float32Array(w * h)
    for (const contornos of soEm) encher(tapetes, w, h, contornos, escala, dx, dy)
    for (let i = 0; i < escuro.length; i += 1) escuro[i] *= tapetes[i]
  }
  for (let y = 0; y < pedaco.h; y += 1) {
    for (let x = 0; x < pedaco.w; x += 1) {
      const onde = (y + pedaco.y) * n + x + pedaco.x
      const cheio = Math.round(escuro[(y + folga) * w + x + folga] * 255)
      const valor = menos === undefined ? cheio : Math.max(0, cheio - menos[onde * 4])
      saida[onde] = (junta === true ? Math.max(valor, alvo[onde * 4]) : valor) * 0x01010101
    }
  }
}

/** Nada escurece no bloco: ele não precisa de imagem. */
export function pinturaVazia(pixels: Uint8Array): boolean {
  return new Uint32Array(pixels.buffer, pixels.byteOffset, pixels.length / 4).every((v) => v === 0)
}
