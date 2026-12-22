/**
 * CAPIM DE OUTONO (22/12/2026): o campo seco de fim de ano, feixes de palha deitados um sobre o outro. A grama amarela de
 * antes é quase de uma cor só, com tufinhos em V. Como lê a 35% de zoom: ouro velho penteado, com ilhas de laranja e de
 * oliva que se desfazem umas nas outras.
 *
 * A cor do feixe vem do lugar, e só um pouco do sorteio: solto no meio dos outros, o feixe de outra cor lia como confete.
 * As ilhas laranja e oliva não moram no ladrilho, que as repetia em fila a cada 8 casas: são a `moita` e o `broto` da vida
 * do chão, que mudam pelo lugar no mapa.
 */
import { fbm, passoSuave, rgb } from '../ruido'
import { chaoDeCapim, corDaTerra, formaDoCampo, PLANTIO_COMUM, TEXEL, tons, vaoLiso, type Acabamento, type Cisco, type CorDoChao, type Plantio, type Terra, type TonsDaLamina, type Tufo, type Vao } from './_gramasECapins'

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

const CARTAO = { grupo: 'capim-de-outono', nome: 'Capim de outono' }

export const textura = formaDoCampo(CARTAO, 'capim-de-outono', 'Dourado', palha(DOURADO), { tom: [6, 2, -6], luz: 0.014, moita: [1, -18, -17], broto: [-11, -1, -9], meio: rgb('#c5ab61'), ralo: 0.55 })
export const ferrugem = formaDoCampo(CARTAO, 'capim-de-outono-ferrugem', 'Ferrugem', palha(FERRUGEM), { tom: [5, 5, 1], luz: 0.014, moita: [-13, -15, -6], broto: [6, 13, 5], meio: rgb('#b47c52'), ralo: 0.5 })
export const seco = formaDoCampo(CARTAO, 'capim-de-outono-seco', 'Seco', palha(SECO), { tom: [5, 2, -5], luz: 0.014, moita: [3, 3, 0], broto: [-4, -6, -5], meio: rgb('#a78e66'), ralo: 0.55 })
