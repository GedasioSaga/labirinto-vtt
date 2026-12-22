/**
 * CAPIM DE OUTONO (22/12/2026): o campo seco de fim de ano, feixes de palha deitados um sobre o outro. A grama amarela de
 * antes é quase de uma cor só, com tufinhos em V. Como lê a 35% de zoom: ouro velho penteado, com ilhas de laranja e de
 * oliva que se desfazem umas nas outras.
 *
 * A cor do feixe vem do lugar, e só um pouco do sorteio: solto no meio dos outros, o feixe de outra cor lia como confete.
 * As ilhas laranja e oliva não moram no ladrilho, que as repetia em fila a cada 8 casas: são a `moita` e o `broto` da vida
 * do chão, que mudam pelo lugar no mapa.
 */
import { empacotar, fbm, hash, lerp, misturar, passoSuave, rgb, valor } from '../ruido'
import { CASAS, chaoDeCapim, corDaTerra, formaDoCampo, PLANTIO_COMUM, TEXEL, tons, vaoLiso, type Acabamento, type Cisco, type CorDoChao, type Plantio, type Terra, type TonsDaLamina, type Tufo, type Vao } from './_gramasECapins'

interface Palha {
  readonly plantio: Plantio
  readonly acabamento: Acabamento
  readonly vao: Vao
  readonly miudos?: Cisco
}

const FEIXE = { ...PLANTIO_COMUM, espaco: 0.28, laminas: [5, 4], comprimento: [0.54, 0.86], largura: 0.122, vaoDasRaizes: 0.048, abertura: 0.75, curva: 0.7, curvaDeFora: 0.3, acompanha: 0.8, luzDoRumo: 0.04, desalinho: 0.32, redemoinhos: 4, giro: 0.95, escama: 16 } as const
const POUSO = { raiz: 0.2, macio: TEXEL * 2.2, sombraX: 0.024, sombraY: 0.019, forca: 0.4 } as const

/** A cor do feixe pelo lugar: as vizinhas da lista ficam vizinhas no chão, e o sorteio só desmancha a divisa. */
function corDaIlha(t: Tufo, cores: readonly TonsDaLamina[], semente: number): TonsDaLamina {
  const n = 0.5 + 0.9 * fbm(t.u, t.v, 4, 2, semente) + (t.sorte(1) - 0.5) * 0.26
  return cores[Math.max(0, Math.min(cores.length - 1, Math.floor(n * cores.length)))]
}

const LINHO = tons('#b5a35c', '#c2af65', '#d1c079')
const PALHA = tons('#baa25e', '#c8b167', '#d7c37b')
const OURO = tons('#bfa254', '#cdaf5d', '#dcc26e')
const MEL = tons('#bb9b53', '#c8a75c', '#d7ba6c')
const SOMBRA_DO_OURO = rgb('#a48a4b')
const DOURADO: Palha = {
  plantio: { ...FEIXE, semente: 8611, tons: (t) => corDaIlha(t, [LINHO, PALHA, OURO, MEL], 8612) },
  acabamento: { ...POUSO, forca: 0.37, sombra: SOMBRA_DO_OURO },
  vao: vaoLiso(rgb('#ab904e'), SOMBRA_DO_OURO),
}

const FERRUGEM_FUNDA = tons('#a66c4b', '#b27652', '#c18860')
const FERRUGEM_CLARA = tons('#aa744d', '#b87f53', '#c79263')
const FERRUGEM_OURO = tons('#ae7e51', '#bc8c58', '#cb9e68')
const SOMBRA_DA_FERRUGEM = rgb('#905d44')
const FERRUGEM: Palha = {
  plantio: { ...FEIXE, semente: 8721, tons: (t) => corDaIlha(t, [FERRUGEM_FUNDA, FERRUGEM_CLARA, FERRUGEM_CLARA, FERRUGEM_OURO], 8722) },
  acabamento: { ...POUSO, sombra: SOMBRA_DA_FERRUGEM },
  vao: vaoLiso(rgb('#976247'), SOMBRA_DA_FERRUGEM),
}

/** Seco e ralo: touceiras soltas, caídas para um lado, com a terra e a palhinha quebrada no vão. */
const PALHA_SECA = tons('#ad9766', '#b9a370', '#c3ae7b')
const PALHA_QUEIMADA = tons('#a78e60', '#b1996a', '#bda574')
const TERRA_SECA: Terra = { funda: rgb('#987f5c'), clara: rgb('#a38965'), sombra: rgb('#8d7453'), semente: 8833 }
const SECO: Palha = {
  plantio: {
    ...FEIXE,
    semente: 8831,
    espaco: 0.52,
    laminas: [6, 4],
    comprimento: [0.68, 1.02],
    largura: 0.092,
    vaoDasRaizes: 0.012,
    pes: 0.1,
    abertura: 1.05,
    desordem: 0.6,
    menor: 0.45,
    aMais: 0.65,
    curva: 1.1,
    recuo: 0.35,
    desalinho: 0.55,
    escama: 5,
    fica: (u, v, s) => s < 0.3 + 0.65 * passoSuave(-0.3, 0.25, fbm(u, v, 6, 2, 8832)),
    tons: (t) => (t.sorte(1) < 0.65 ? PALHA_SECA : PALHA_QUEIMADA),
  },
  acabamento: { ...POUSO, sombra: rgb('#a0895e') },
  vao: (u, v, sombra) => corDaTerra(TERRA_SECA, u, v, sombra),
  miudos: { semente: 8834, espaco: 0.34, palhas: ['#b09a6b', '#a89063'].map(rgb), graos: ['#8d7554', '#ab926c'].map(rgb) },
}

const palha = (c: Palha): CorDoChao => chaoDeCapim(c.plantio, c.acabamento, c.vao, c.miudos)

/**
 * Em aguadas, sem lâmina marcada: tinta rala em poças largas de beira macia e, por cima, a marca do pincel no rumo do
 * vento, que só aparece em alguns lugares. Com o pincel marcado por toda parte, de longe o chão virava listra; com a poça
 * de beira dura, camuflagem; e correndo pelas curvas de nível do ruído, ágata.
 */
const TINTA = { rala: rgb('#cfb871'), cheia: rgb('#bba158'), quente: rgb('#c6a05e'), clara: rgb('#dac687'), escura: rgb('#b0954f') }
const SEMENTE_DA_TINTA = 8941
/** Quantos passos o fiapo anda para cada lado do ponto, e o tamanho do passo, no ladrilho. */
const PASSOS = 5
const PASSO = 0.085 / CASAS
/** Fiapos e riscos de cerda por lado do ladrilho. */
const FIAPOS = 54
const CERDAS = 170
/** Pontos por lado da tabela do vento (potência de 2: o índice dá a volta no `&`). */
const MALHA = 256
/** Quanto o vento balança, em radianos por unidade do ruído, em volta do rumo principal. */
const BALANCO = 3.4
const RUMO_DO_VENTO = 0.5

/** O passo do fiapo (x, y) em cada ponto da malha. */
function malhaDoVento(): Float64Array {
  const passo = new Float64Array(MALHA * MALHA * 2)
  for (let k = 0; k < MALHA * MALHA; k += 1) {
    const rumo = RUMO_DO_VENTO + BALANCO * fbm((k % MALHA) / MALHA, Math.floor(k / MALHA) / MALHA, 3, 2, SEMENTE_DA_TINTA)
    passo[k * 2] = Math.cos(rumo) * PASSO
    passo[k * 2 + 1] = Math.sin(rumo) * PASSO
  }
  return passo
}

/** O ruído do pincel já sorteado, com uma fileira a mais em cada borda para o vizinho não precisar dar a volta. */
interface Riscos {
  readonly lado: number
  readonly cantos: Float64Array
}

/** Cada texel lê o ruído do pincel vinte vezes: com os cantos numa tabela, o ladrilho gasta quase um terço a menos de CPU. */
function sortearRiscos(lado: number, semente: number): Riscos {
  const fila = lado + 1
  return { lado, cantos: Float64Array.from({ length: fila * fila }, (_, k) => hash((k % fila) % lado, Math.floor(k / fila) % lado, semente)) }
}

/** O mesmo que `valor(u * lado, v * lado, lado, semente)`, lido da tabela. */
function riscoEm({ lado, cantos }: Riscos, u: number, v: number): number {
  const x = u * lado
  const y = v * lado
  const x0 = Math.floor(x)
  const y0 = Math.floor(y)
  const fx = x - x0
  const fy = y - y0
  // A mesma curva quíntica do `valor`: com outra, o desenho muda.
  const sx = fx * fx * fx * (fx * (fx * 6 - 15) + 10)
  const sy = fy * fy * fy * (fy * (fy * 6 - 15) + 10)
  const i = (y0 - Math.floor(y0 / lado) * lado) * (lado + 1) + x0 - Math.floor(x0 / lado) * lado
  const j = i + lado + 1
  return lerp(lerp(cantos[i], cantos[i + 1], sx), lerp(cantos[j], cantos[j + 1], sx), sy)
}

/** O que o pincel precisa para pintar um ponto. */
interface Pincel {
  readonly vento: Float64Array
  readonly fiapos: Riscos
  readonly cerdas: Riscos
}

/** A marca do pincel no ponto, em volta de 0: o fiapo e o risco das cerdas. */
const PINCEL = new Float64Array(2)

/** Deixa em `PINCEL` a média de cada ruído ao longo do vento que passa pelo ponto. */
function pincelar({ vento, fiapos, cerdas }: Pincel, u: number, v: number): void {
  let fiapo = 0
  let cerda = 0
  for (const sentido of [1, -1]) {
    let x = u
    let y = v
    for (let k = 0; k < PASSOS; k += 1) {
      fiapo += riscoEm(fiapos, x, y)
      cerda += riscoEm(cerdas, x, y)
      const i = ((Math.floor(y * MALHA) & (MALHA - 1)) * MALHA + (Math.floor(x * MALHA) & (MALHA - 1))) * 2
      x += vento[i] * sentido
      y += vento[i + 1] * sentido
    }
  }
  PINCEL[0] = fiapo / (PASSOS * 2) - 0.5
  PINCEL[1] = cerda / (PASSOS * 2) - 0.5
}

function aguadas(): CorDoChao {
  let pincel: Pincel | null = null
  const s = SEMENTE_DA_TINTA
  return (u, v) => {
    pincel ??= { vento: malhaDoVento(), fiapos: sortearRiscos(FIAPOS, s + 1), cerdas: sortearRiscos(CERDAS, s + 6) }
    pincelar(pincel, u, v)
    const fio = PINCEL[0]
    // O fiapo entra um pouco na conta da poça: a beira dela se desfaz no rumo do vento.
    let c = misturar(TINTA.cheia, TINTA.rala, passoSuave(-0.24, 0.24, fbm(u, v, 7, 3, s + 2) + fio * 0.7))
    c = misturar(c, TINTA.quente, 0.55 * passoSuave(0.02, 0.4, fbm(u, v, 8, 2, s + 3) + fio * 0.5))
    const marca = 0.15 + 0.5 * passoSuave(-0.1, 0.3, fbm(u, v, 6, 2, s + 4))
    c = misturar(c, TINTA.clara, marca * passoSuave(0.03, 0.13, fio))
    c = misturar(c, TINTA.escura, marca * 0.7 * passoSuave(-0.03, -0.13, fio))
    const f = 1 + PINCEL[1] * 0.2 + (valor(u * 512, v * 512, 512, s + 5) - 0.5) * 0.014
    return empacotar([c[0] * f, c[1] * f, c[2] * f])
  }
}

export const textura = formaDoCampo('capim-de-outono', 'De outono', palha(DOURADO), { tom: [6, 2, -6], luz: 0.014, moita: [1, -18, -17], broto: [-11, -1, -9], meio: rgb('#c5ab61'), ralo: 0.55 })
export const ferrugem = formaDoCampo('capim-de-outono-ferrugem', 'De outono, ferrugem', palha(FERRUGEM), { tom: [5, 5, 1], luz: 0.014, moita: [-13, -15, -6], broto: [6, 13, 5], meio: rgb('#b47c52'), ralo: 0.5 })
export const seco = formaDoCampo('capim-de-outono-seco', 'De outono, seco', palha(SECO), { tom: [5, 2, -5], luz: 0.014, moita: [3, 3, 0], broto: [-4, -6, -5], meio: rgb('#a78e66'), ralo: 0.55 })
export const aguado = formaDoCampo('capim-de-outono-aguado', 'De outono, em aguadas', aguadas(), { tom: [6, 2, -6], luz: 0.014, moita: [1, -17, -16], broto: [-10, 0, -9], meio: rgb('#c5ac64'), ralo: 0.3 })
