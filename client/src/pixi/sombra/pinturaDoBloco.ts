/**
 * A PINTURA DE UM BLOCO DA SOMBRA DO CHÃO (22/12/2026, itens 1 e 2): dos contornos do que tem pé, em px de mundo, a um
 * quadrado de transparências. Só conta, sem Pixi: o mestre, a jogadora e a imagem exportada pintam os mesmos números.
 *
 * São dois traços. O DO PÉ: cada contorno vira uma máscara; dela sai a distância de cada ponto até o pé mais próximo; e
 * a regra (`regras/sombra/faixaDoPe.ts`) diz o escuro. O DO SOL: o rastro de cada contorno na direção da sombra
 * (`regras/sombra/projecao.ts`), com a borda macia. Nos dois, duas sombras juntas não somam: vale a mais forte.
 */
import type { RegionPoint } from '../../types/map'
import { escuroDoPe } from '../../regras/sombra/faixaDoPe'
import { alcanceDoSol, poligonosDaSombra } from '../../regras/sombra/projecao'
import type { SolDaCena } from '../../regras/sombra/sol'

/** Um contorno fechado; vários juntos seguem a regra do par e ímpar (o de dentro é buraco). */
export type Contornos = readonly (readonly RegionPoint[])[]

export interface PeNoChao {
  readonly contornos: Contornos
  /** Que parte da largura vale para esta peça (`parteDaPeca`). */
  readonly parte: number
  /** Quanto do escuro vale para ela, de 0 a 1: a camada meio apagada e a chama acesa escurecem menos. */
  readonly forca: number
  /** Em casas: quanto o sol a estica. */
  readonly altura: number
  readonly caixa: CaixaDoPe
}

/** O que se pinta: a faixa do pé, com a largura dela em casas, ou a sombra que o sol joga. */
export type TracoDaSombra = { readonly tipo: 'pe'; readonly largura: number } | { readonly tipo: 'sol'; readonly sol: SolDaCena }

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
  readonly traco: TracoDaSombra
  readonly pes: readonly PeNoChao[]
  /**
   * As casas com telhado, pela planta: do sol, a sombra do quarteirão inteiro cai na rua. No chão de dentro de qualquer
   * uma delas não muda nada: lá valem só as paredes. A faixa do pé não os olha. Ausente = nenhuma.
   */
  readonly telhados?: readonly PeNoChao[]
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
/** O amaciado leva a sombra um tico além do traço, em casas. */
const FOLGA_DO_AMACIADO = 0.1
const LONGE = 1e12

export const ladoEmPx = (lado: number, pxPorCasa: number): number => Math.round(lado * pxPorCasa) + 2 * BEIRADA

/** Até onde a sombra de uma peça chega, em px de mundo, com a borda macia. */
export function alcanceDaSombra(caixa: CaixaDoPe, altura: number, traco: TracoDaSombra, grid: number): CaixaDoPe {
  if (traco.tipo === 'pe') {
    const folga = (traco.largura + FOLGA_DO_AMACIADO) * grid
    return { x0: caixa.x0 - folga, y0: caixa.y0 - folga, x1: caixa.x1 + folga, y1: caixa.y1 + folga }
  }
  const folga = (traco.sol.desfoque + FOLGA_DO_AMACIADO) * grid
  const anda = alcanceDoSol(traco.sol, altura) * grid
  const dx = traco.sol.x * anda
  const dy = traco.sol.y * anda
  return { x0: caixa.x0 + Math.min(0, dx) - folga, y0: caixa.y0 + Math.min(0, dy) - folga, x1: caixa.x1 + Math.max(0, dx) + folga, y1: caixa.y1 + Math.max(0, dy) + folga }
}

/** A caixa (px de mundo) toca o retângulo da conta (px da imagem)? */
function alcanca(caixa: CaixaDoPe, escala: number, dx: number, dy: number, w: number, h: number): boolean {
  return caixa.x1 * escala + dx > 0 && caixa.x0 * escala + dx < w && caixa.y1 * escala + dy > 0 && caixa.y0 * escala + dy < h
}

function degrauDaParte(parte: number): number {
  let melhor = DEGRAUS_DA_PARTE[0]
  for (const d of DEGRAUS_DA_PARTE) if (Math.abs(d - parte) < Math.abs(melhor - parte)) melhor = d
  return melhor
}

/** Soma a cobertura do trecho `de`..`ate` (px) na linha de amostra. `false` = caiu fora da máscara. */
function somarTrecho(soma: Float32Array, w: number, inicio: number, fim: number): boolean {
  const de = Math.max(0, inicio)
  const ate = Math.min(w, fim)
  if (ate <= de) return false
  const primeiro = Math.floor(de)
  const ultimo = Math.min(w - 1, Math.floor(ate))
  if (primeiro === ultimo) soma[primeiro] += ate - de
  else {
    soma[primeiro] += primeiro + 1 - de
    for (let x = primeiro + 1; x < ultimo; x += 1) soma[x] += 1
    soma[ultimo] += ate - ultimo
  }
  return true
}

const crescente = (m: number, n: number): number => m - n

/**
 * Pinta os contornos em `mascara` (0 a 1), ficando com o maior valor onde já havia algo. `dx` e `dy` levam o mundo aos px
 * da máscara. Com `uniao`, o de dentro de qualquer um dos contornos é cheio (todos no mesmo sentido de giro); sem ela, é
 * a regra do par e ímpar.
 */
function encher(mascara: Float32Array, w: number, h: number, contornos: Contornos, escala: number, dx: number, dy: number, uniao = false): void {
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
  /** Só na união: onde a linha entra num contorno (em `cortes`) e onde sai dele. */
  const saidas: number[] = []
  for (let linha = linhaDe; linha <= linhaAte; linha += 1) {
    let tocou = false
    for (let k = 0; k < AMOSTRAS; k += 1) {
      const y = linha + (k + 0.5) / AMOSTRAS
      cortes.length = 0
      saidas.length = 0
      for (const contorno of contornos) {
        let a = contorno[contorno.length - 1]
        for (const b of contorno) {
          const ay = a.y * escala + dy
          const by = b.y * escala + dy
          if (ay <= y !== by <= y) (uniao && ay <= y ? saidas : cortes).push(a.x * escala + dx + ((y - ay) / (by - ay)) * (b.x - a.x) * escala)
          a = b
        }
      }
      cortes.sort(crescente)
      if (!uniao) {
        for (let i = 0; i + 1 < cortes.length; i += 2) if (somarTrecho(soma, w, cortes[i], cortes[i + 1])) tocou = true
        continue
      }
      // Do primeiro que entra até sair do último em que se estava.
      saidas.sort(crescente)
      for (let i = 0, s = 0; i < cortes.length; ) {
        const de = cortes[i]
        i += 1
        do {
          while (i < cortes.length && cortes[i] <= saidas[s]) i += 1
          s += 1
        } while (s < i)
        if (somarTrecho(soma, w, de, saidas[s - 1])) tocou = true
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

/** Amacia no lugar: a média de uma janela, nas duas direções. O raio quebrado leva os dois px da ponta pela metade que falta. */
function amaciar(alvo: Float32Array, w: number, h: number, raio: number): void {
  if (raio <= 0) return
  const inteiro = Math.floor(raio)
  const resto = raio - inteiro
  const peso = 2 * raio + 1
  const linha = new Float32Array(Math.max(w, h))
  const passar = (de: number, passo: number, n: number): void => {
    for (let i = 0; i < n; i += 1) linha[i] = alvo[de + i * passo]
    let soma = 0
    for (let i = -inteiro; i <= inteiro; i += 1) soma += linha[Math.min(n - 1, Math.max(0, i))]
    for (let i = 0; i < n; i += 1) {
      const entra = linha[Math.min(n - 1, i + inteiro + 1)]
      alvo[de + i * passo] = (soma + resto * (entra + linha[Math.max(0, i - inteiro - 1)])) / peso
      soma += entra - linha[Math.max(0, i - inteiro)]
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

/** O retângulo da conta, em px da imagem, e como se vai do mundo a ele. */
interface Conta {
  readonly w: number
  readonly h: number
  readonly escala: number
  readonly dx: number
  readonly dy: number
  readonly pxPorCasa: number
  readonly larguraDoMapa: number
  readonly alturaDoMapa: number
}

const raioDoPe = (largura: number, pxPorCasa: number): number => Math.round(Math.min(AMACIADO, largura / 4) * pxPorCasa)
/** A borda "firme" ainda amacia meio px: sem isto a beira serrilhava. */
const RAIO_MINIMO = 0.5
/** O do sol passa duas vezes, e as duas juntas fazem a borda do tamanho pedido. Quebrado: arredondado, os primeiros passos do controle não mudavam nada. */
const raioDoSol = (desfoque: number, pxPorCasa: number): number => Math.max(RAIO_MINIMO, (desfoque * pxPorCasa) / 2)

function folgaDoTraco(traco: TracoDaSombra, pxPorCasa: number): number {
  if (traco.tipo === 'pe') return Math.ceil(traco.largura * pxPorCasa) + raioDoPe(traco.largura, pxPorCasa) + 1
  return 2 * Math.ceil(raioDoSol(traco.sol.desfoque, pxPorCasa)) + 1
}

/** O escuro da faixa do pé, já amaciado. */
function escuroDosPes({ w, h, escala, dx, dy, pxPorCasa, larguraDoMapa, alturaDoMapa }: Conta, pes: readonly PeNoChao[], largura: number): Float32Array {
  const escuro = new Float32Array(w * h)
  if (largura <= 0) return escuro
  for (const [forca, doGrupo] of porForca(pes)) {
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
  amaciar(escuro, w, h, raioDoPe(largura, pxPorCasa))
  return escuro
}

/** O escuro da sombra do sol: o rastro de cada peça, a mais forte onde duas se cruzam, com a borda macia. */
function escuroDoSol({ w, h, escala, dx, dy, pxPorCasa, larguraDoMapa, alturaDoMapa }: Conta, pes: readonly PeNoChao[], sol: SolDaCena, grid: number): Float32Array {
  const escuro = new Float32Array(w * h)
  if (pes.length === 0) return escuro
  for (const [forca, doGrupo] of porForca(pes)) {
    const mascara = new Float32Array(w * h)
    for (const pe of doGrupo) encher(mascara, w, h, pe.contornos.flatMap((anel) => poligonosDaSombra(anel, sol, pe.altura, grid)), escala, dx, dy, true)
    for (let i = 0; i < mascara.length; i += 1) escuro[i] = Math.max(escuro[i], forca * mascara[i])
  }
  const raio = raioDoSol(sol.desfoque, pxPorCasa)
  amaciar(escuro, w, h, raio)
  amaciar(escuro, w, h, raio)
  // Fora do mapa nada, e só depois do amaciado: antes, a beira do mapa sairia clareada.
  for (let y = 0; y < h; y += 1) {
    const casaY = (y + 0.5 - dy) / pxPorCasa
    const linhaFora = casaY < 0 || casaY > alturaDoMapa
    for (let x = 0; x < w; x += 1) {
      const casaX = (x + 0.5 - dx) / pxPorCasa
      if (linhaFora || casaX < 0 || casaX > larguraDoMapa) escuro[y * w + x] = 0
    }
  }
  return escuro
}

/** Junta a sombra das casas com telhado, sem entrar em nenhuma delas: o corte é depois do amaciado, e fica embaixo do beiral. */
function juntarOsTelhados(escuro: Float32Array, conta: Conta, telhados: readonly PeNoChao[], sol: SolDaCena, grid: number): void {
  const { w, h, escala, dx, dy } = conta
  const naRua = escuroDoSol(conta, telhados, sol, grid)
  const deDentro = new Float32Array(w * h)
  for (const { contornos } of telhados) encher(deDentro, w, h, contornos, escala, dx, dy)
  for (let i = 0; i < escuro.length; i += 1) escuro[i] = Math.max(escuro[i], naRua[i] * (1 - deDentro[i]))
}

/**
 * Pinta um PEDAÇO do bloco em `alvo` (`ladoEmPx` ao quadrado, 4 bytes por px): branco com a transparência já
 * multiplicada; a cor entra na hora de pôr na tela. O resto do bloco não muda: arrastar uma mesa refaz só em volta dela,
 * e o pedaço emenda com o de antes sem costura, porque a conta é do ponto do mapa e não do pedaço.
 */
export function pintarPedaco(pedido: PedidoDoBloco, pedaco: Pedaco, alvo: Uint8Array): void {
  const { coluna, linha, lado, pxPorCasa, grid, traco, larguraDoMapa, alturaDoMapa, pes, telhados = [], soEm, fora, menos, junta } = pedido
  const n = ladoEmPx(lado, pxPorCasa)
  const saida = new Uint32Array(alvo.buffer, alvo.byteOffset, n * n)
  // A folga em volta: até onde o que está fora do pedaço ainda alcança aqui dentro.
  const folga = folgaDoTraco(traco, pxPorCasa)
  const w = pedaco.w + 2 * folga
  const h = pedaco.h + 2 * folga
  const escala = pxPorCasa / grid
  const dx = folga + BEIRADA - pedaco.x - coluna * pxPorCasa
  const dy = folga + BEIRADA - pedaco.y - linha * pxPorCasa
  const conta: Conta = { w, h, escala, dx, dy, pxPorCasa, larguraDoMapa, alturaDoMapa }
  const osQueAlcancam = (lista: readonly PeNoChao[]): PeNoChao[] => lista.filter((pe) => alcanca(alcanceDaSombra(pe.caixa, pe.altura, traco, grid), escala, dx, dy, w, h))
  const queAlcancam = osQueAlcancam(pes)
  const escuro = traco.tipo === 'pe' ? escuroDosPes(conta, queAlcancam, traco.largura) : escuroDoSol(conta, queAlcancam, traco.sol, grid)
  if (traco.tipo === 'sol' && telhados.length > 0) juntarOsTelhados(escuro, conta, osQueAlcancam(telhados), traco.sol, grid)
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
