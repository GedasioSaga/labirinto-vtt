/**
 * BANCADA DE ARMAS (22/12/2026, item 16 do goal, 3 x 0,7 casas): a mesa estreita de tábua escura com as armas deitadas em
 * cima, vistas do alto. Loja de armeiro, arsenal, sala da guarda. Este arquivo é a 1ª versão, a DE LOJA: o pano vermelho
 * por baixo e tudo em fila, no mesmo rumo; a do arsenal, os dois cavaletes e a mesa da guarda moram em
 * `versoes/bancadaDeArmasVersoes.ts`. As armas e o escudo são os mesmos das peças avulsas (`apoioDasArmas.ts`,
 * `apoioDosEscudos.ts`), e a mesa é a do catálogo (`mesaComPernas.ts`).
 *
 * COMO LÊ a 25% de zoom: uma tábua comprida com uma faixa vermelha riscada de aço em diagonal e um disco na ponta. O
 * pano existe para isso: a lâmina clara direto na madeira some, e no vermelho cada espada é um risco.
 *
 * As espadas ficam de través e não ao comprido: em pé elas não cabem em 0,6 casa de fundo, e deitadas ao comprido quatro
 * delas tomam a mesa inteira e a fila deixa de ser fila. Lugares: `madeira` (a mesa e os cabos), `metal` (as guardas, os
 * pomos e o aro do escudo) e `pano` (o pano da mesa, a tinta do escudo e os encaixes do cavalete).
 */
import { hash } from '../../ruido'
import type { ContextoDoMovel, MontarMovel } from './contexto'
import { anel, caixa, capsula, elipse, type Ponto } from './formas'
import { ruido, type Cena, type MaterialDaPeca } from './motor'
import { madeiraCrua } from './apoioDosCaixotes'
import { liso, noTamanho, tingir, traco } from './apoioDosLivrosEPapeis'
import { ESCURO_DO_FERRO, type Posto } from './apoioDasMiudezasDeMesa'
import { ADAGA, besta, couroDoPunho, espada, ESPADA, ESPADA_FINA, ESPADA_LARGA, limitar, machado, postaEm, type Arsenal } from './apoioDasArmas'
import { CAL, escudoRedondo, faixa, polido } from './apoioDosEscudos'
import { montarMesaComPernas } from './mesaComPernas'

/** A medida em que a bancada é desenhada (px do protótipo). */
export const PEGADA_DA_BANCADA: Ponto = [168, 39.2]
/** O raio do escudo que fica na bancada (px). */
const RAIO_DO_ESCUDO_NA_MESA = 14.2

/** A mesa, do tamanho da pegada, e o arsenal que vai em cima dela. */
export function naMesa(c: ContextoDoMovel, cena: Cena, semente: number): Arsenal {
  const [w, h] = PEGADA_DA_BANCADA
  montarMesaComPernas({ ...c, w, h, hw: w / 2, hh: h / 2 }, cena, false, semente)
  return { c, cena, metal: c.m.metal, cabo: madeiraCrua(c.m.madeira), emCima: true }
}

/** O pano estendido na mesa: a barra de cal rente à beira, a franja nas duas pontas e as ondas de pano que não foi passado. */
function panoEstendido(q: Arsenal, x0: number, x1: number, meia: number, pano: MaterialDaPeca, sem: number): void {
  const { por, sombra, pintada } = postaEm(q, { x: (x0 + x1) / 2, y: 0, ang: 0 })
  const a = (x1 - x0) / 2
  const forma = caixa(-a, -meia, a, meia, 0.8)
  sombra(forma, 1.4, 0.34)
  for (const lado of [-1, 1]) {
    for (let y = -meia + 0.9; y < meia; y += 1.7) por(capsula(lado * a, y, lado * (a + 1.7), y + (hash(Math.round(y * 10), sem, 971) - 0.5) * 0.8, 0.45), pano, { tabua: 0, bisel: 0.3, contorno: 0.2, tom: 1.1, semente: sem + 1 })
  }
  por(forma, pano, {
    tabua: 0,
    bisel: 0.7,
    contorno: 0.2,
    semente: sem,
    textura: pintada((px, py, s, escala) => {
      const ate = Math.min(a - Math.abs(px), meia - Math.abs(py))
      tingir(s, CAL, 0.72 * traco(ate - 2.2, 0.42, escala))
      s[3] += 0.07 * Math.sin(px * 0.16 + py * 0.05 + ruido(px * 0.03, 3) * 4) + ruido(px * 0.5, py * 0.5 + sem) * 0.09 + Math.sin((px + py) * 2.6) * 0.012
    }),
  })
}

/**
 * Os cabos do cesto: [de onde saem (x, y), rumo em que tombam, comprimento, o pomo é do metal da casa], em raios do
 * cesto. O último fica por cima. Todos tombam mais ou menos para o mesmo lado, como guarda-chuva em balde: saindo do meio
 * para todos os lados, davam uma roda de leme.
 */
const CABOS_DO_CESTO: readonly (readonly [number, number, number, number, boolean])[] = [[-0.34, 0.1, -2.5, 0.74, false], [0.02, -0.3, -1.75, 0.72, true], [0.42, -0.02, -0.95, 0.72, false], [-0.12, 0.42, -2.75, 0.76, true], [0.34, 0.46, -1.9, 0.66, true]]

/**
 * O cesto cheio de cabos: a trança em volta, o fundo escuro e as espadas em pé, tombadas para a beira. São poucos cabos,
 * e grossos: com meia dúzia, cada um com a guarda à mostra, o cesto virava um punhado de contas douradas.
 */
export function cestoDeCabos(q: Arsenal, posto: Posto, r: number, sem: number): void {
  const { por, sombra, pintada } = postaEm(q, posto)
  const VARAS = 16
  const TRANCA = 3
  sombra(elipse(0, 0, r, r), 13)
  por(elipse(0, 0, r - 1.6, r - 1.6), liso([0x54, 0x42, 0x36]), { bisel: 0, contorno: 0, semente: sem })
  por(anel(0, 0, r, r, r - TRANCA, r - TRANCA), liso([0xb4, 0x90, 0x62]), {
    bisel: 1.2,
    contorno: 0.24,
    semente: sem + 1,
    projeta: { dist: 1.8, forca: 0.44, suave: 0.9 },
    textura: pintada((px, py, s, escala) => {
      // Duas voltas de trança, uma desencontrada da outra.
      const longe = Math.hypot(px, py)
      const degrau = longe - r + TRANCA / 2
      const v = (Math.atan2(py, px) / (Math.PI * 2)) * VARAS + (degrau > 0 ? 0.5 : 0)
      const perto = Math.abs(v - Math.round(v)) * 2
      s[3] += 0.18 * perto - 0.06 - 0.3 * traco(degrau, 0.2, escala) - 0.26 * limitar(1 - perto * 4.6, 0, 1)
    }),
  })
  const couro = couroDoPunho(q.cabo)
  const aco = polido({ classe: 'metal', rgb: [0x76, 0x7a, 0x77] }, 128)
  CABOS_DO_CESTO.forEach(([x, y, rumo, longo, daCasa], i) => {
    const [x1, y1] = [(x + Math.cos(rumo) * longo) * r, (y + Math.sin(rumo) * longo) * r]
    const metal = daCasa ? q.metal : aco
    por(capsula(x * r, y * r, x1, y1, 1.5), couro, { tabua: 0, bisel: 1.2, contorno: 0.26, tom: 1.06 + 0.1 * (i % 2), semente: sem + 20 + i, projeta: { dist: 2, forca: 0.44, suave: 0.9 } })
    por(elipse(x1, y1, 2.1, 2.1), metal, { tabua: 0, bisel: 1.1, contorno: 0.28, metal: 0.08, tom: 0.96, semente: sem + 30 + i, projeta: { dist: 2, forca: 0.42, suave: 0.8 } })
  })
}

/** O escudo da bancada: o redondo de tábuas, pintado da cor do pano. */
export function escudoNaMesa(q: Arsenal, posto: Posto, pano: MaterialDaPeca, sem: number): void {
  const k = RAIO_DO_ESCUDO_NA_MESA / 20.2
  escudoRedondo(q, { ...posto, k }, { R: 20.2, quantas: 6, pintura: faixa(pano.rgb, 4.9), metal: q.metal, rebites: 8, sem })
}

/** O rumo de tudo na loja: a ponta para cima e para a direita. */
const RUMO = -0.86

export const montarBancadaDeArmas: MontarMovel = (c, cena) => {
  cena.corDoPiso = ESCURO_DO_FERRO
  noTamanho(c, cena, PEGADA_DA_BANCADA, (alvo) => {
    const q = naMesa(c, alvo, 9800)
    panoEstendido(q, -59.6, 54.4, 14.4, c.m.pano, 9810)
    cestoDeCabos(q, { x: -71, y: 0.4, ang: 0 }, 9.2, 9820)
    for (const [i, f] of [ESPADA, ESPADA_LARGA, ESPADA_FINA, ESPADA].entries()) espada(q, { x: -46.6 + 12.4 * i, y: 0, ang: RUMO, k: 0.82 }, f, 9840 + 7 * i)
    machado(q, { x: 9.4, y: 2.6, ang: RUMO, k: 0.8 }, 9870)
    espada(q, { x: 21.6, y: -1.6, ang: RUMO, k: 0.88 }, ADAGA, 9880)
    espada(q, { x: 30, y: 1.8, ang: RUMO, k: 0.88 }, ADAGA, 9890)
    besta(q, { x: 45.4, y: 0.4, ang: -Math.PI / 2, k: 0.76 }, 9900)
    escudoNaMesa(q, { x: 66.4, y: 0.2, ang: -0.3 }, c.m.pano, 9920)
  })
}
