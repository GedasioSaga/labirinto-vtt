/**
 * TREVINHO e FOLHA REDONDA (22/12/2026): a plantinha chata que nasce no meio da grama, na junta da laje e no pé do muro,
 * em dois feitios da mesma mão. Como lê a 25% de zoom: um pingo verde mais fundo que a grama; a 100% já é trevo.
 *
 * O TREVO: três a seis folhas de dentinho na ponta em volta de um ponto escuro, uma sim, uma não por cima, com o risco do
 * meio e a marca clara em V. O carimbo da base é o punhado, de três ou quatro pés de tamanhos diferentes que se encostam.
 * O de um pé só é outro carimbo: girar troca o desenho, e um pé grande no meio de sete punhados lia como outra planta.
 *
 * A FOLHA REDONDA: um disco com o corte em V até o talo e as nervuras em leque, uma folha grande e as pequenas por baixo.
 * Sozinha e de corte largo ela lia como vitória-régia; por isso o corte é estreito, de quina redonda, e há sempre outra
 * folha perto. A FRANZIDA é a mesma, com cada gomo do leque dobrado em prega e um bico na beira para cada uma.
 *
 * O que não serviu: trevo de sete folhas (virava botão), talo reto à mostra (virava pirulito) e as folhas do pé umas bem em
 * cima das outras (virava repolho). É rente ao chão: a sombra é pintada aqui, o programa não faz outra.
 */
import { rgb, type Rgb } from '../../texturas/ruido'
import { cadeia, elipse, type Ponto } from '../../texturas/meioTermo/moveis/formas'
import { PISO_DA_FOLHA, type Cena } from '../../texturas/meioTermo/moveis/motor'
import { LUZ_X, LUZ_Y, sorteioDaPeca, VOLTA } from './_folha'
import { alcanceDo, emCamadas, formaRedonda, texturaDaRedonda, TREVO, VIOLETA, type JeitoDaFace, type Redonda, type TonsDaFolhinha } from './_folhinhasEFlores'
import { carimboPintado, type CarimboPintado, type ContextoDoCarimbo } from './pintura'

const CASAS = 0.6
const PX = 56
/** O raio do quadro (px), com um fio de folga: a folha torta passa um pouco do lugar dela. */
const RAIO = 0.965 * ((CASAS * PX) / 2)

const tons = (claro: string, escuro: string, beira: string, fio: string): TonsDaFolhinha => ({ claro: rgb(claro), escuro: rgb(escuro), beira: rgb(beira), fio: rgb(fio) })

const VERDE = tons('#7fbd5c', '#2f7040', '#225434', '#bfe09a')
const AMARELADO = tons('#b3c064', '#728639', '#586a31', '#dde0a2')
const PETROLEO = tons('#3f8874', '#1a5549', '#12423c', '#8cc2ae')

interface Trevo {
  readonly x: number
  readonly y: number
  readonly raio: number
  readonly folhas: number
  readonly vira: number
}

const trevo = (x: number, y: number, raio: number, folhas: number, vira: number): Trevo => ({ x, y, raio, folhas, vira })

/** Os oito punhados: o lugar e o tamanho de cada trevo em frações do raio do quadro, quantas folhas e quanto está virado (voltas). O último fica por cima. */
const PUNHADOS: readonly (readonly Trevo[])[] = [
  [trevo(-0.56, -0.5, 0.22, 3, 0.1), trevo(0.05, -0.5, 0.46, 4, 0.2), trevo(0.44, 0.26, 0.5, 5, 0.04), trevo(-0.42, 0.24, 0.55, 4, 0.12)],
  [trevo(0.62, -0.3, 0.33, 4, 0.02), trevo(-0.54, -0.46, 0.27, 3, 0.16), trevo(-0.36, 0.6, 0.29, 4, 0.1), trevo(0, 0.04, 0.6, 5, 0.03)],
  [trevo(0.08, -0.68, 0.27, 3, 0.06), trevo(0.04, 0.64, 0.3, 4, 0.18), trevo(0.42, 0.12, 0.53, 4, 0.02), trevo(-0.38, -0.1, 0.58, 5, 0.1)],
  [trevo(0.58, 0.36, 0.31, 4, 0.22), trevo(-0.5, 0.28, 0.45, 4, 0.05), trevo(0.44, -0.36, 0.42, 4, 0.14), trevo(-0.18, -0.38, 0.52, 5, 0.09)],
  [trevo(0.62, 0.12, 0.34, 3, 0.2), trevo(-0.66, -0.24, 0.29, 4, 0.16), trevo(-0.26, 0.42, 0.5, 4, 0.05), trevo(0.1, -0.28, 0.6, 5, 0.02)],
  [trevo(0.14, -0.62, 0.26, 3, 0.02), trevo(-0.58, -0.04, 0.39, 4, 0.14), trevo(0.57, 0.08, 0.41, 5, 0.07), trevo(0, 0.08, 0.55, 4, 0.05)],
  [trevo(0.52, -0.42, 0.31, 4, 0.18), trevo(0.46, 0.34, 0.42, 4, 0.08), trevo(-0.16, 0.48, 0.45, 5, 0.13), trevo(-0.3, -0.26, 0.58, 4, 0.17)],
  [trevo(-0.6, 0.42, 0.24, 3, 0.02), trevo(0.02, 0.52, 0.42, 4, 0.2), trevo(0.46, -0.04, 0.5, 5, 0.12), trevo(-0.28, -0.24, 0.57, 4, 0.07)],
]

/** Os oito pés sozinhos: um trevo grande, às vezes com um rebento ao lado. */
const SOZINHOS: readonly (readonly Trevo[])[] = [
  [trevo(0.58, 0.48, 0.23, 3, 0.1), trevo(-0.12, -0.1, 0.8, 5, 0.06)],
  [trevo(0, 0, 0.9, 5, 0.14)],
  [trevo(-0.6, -0.46, 0.22, 3, 0.05), trevo(0.1, 0.08, 0.82, 4, 0.09)],
  [trevo(0, 0, 0.9, 6, 0.03)],
  [trevo(0.02, 0.76, 0.21, 4, 0.2), trevo(0, -0.14, 0.82, 5, 0.17)],
  [trevo(0, 0, 0.92, 4, 0.02)],
  [trevo(0.74, -0.08, 0.22, 3, 0.02), trevo(-0.15, 0.03, 0.81, 6, 0.1)],
  [trevo(0, 0, 0.9, 5, 0.02)],
]

/** Largura de cada folha pelo número delas: com três sobra vão, com seis elas se cobrem. */
const LARGA: Readonly<Record<number, number>> = { 3: 1.16, 4: 1.08, 5: 0.94, 6: 0.82 }

const DO_TREVO: JeitoDaFace = { dobra: 0.34, pe: 0.7, atePe: 0.46, risco: 0.55, meioRisco: 0.5, tom: 0, marca: { em: 0.6, forca: 0.3 } }

function porFolhinha(c: ContextoDoCarimbo, cena: Cena, f: Redonda, cor: TonsDaFolhinha, j: JeitoDaFace, alto: number, semente: number): void {
  const forma = formaRedonda(f)
  cena.sombras.push({ forma, z: alto, suave: 1, forca: 0.26 })
  cena.partes.push(c.peca(forma, { classe: 'liso', rgb: cor.claro }, { textura: texturaDaRedonda(f, cor, j), bisel: 0.6, contorno: 0.16, semente, projeta: { dist: 1.3, forca: 0.34, suave: 1 } }))
}

function porTrevo(c: ContextoDoCarimbo, cena: Cena, cor: TonsDaFolhinha, t: Trevo, numero: number): void {
  const co = Math.cos(c.giro)
  const si = Math.sin(c.giro)
  const cx = (t.x * co - t.y * si) * RAIO
  const cy = (t.x * si + t.y * co) * RAIO
  const raio = t.raio * RAIO
  const sorte = sorteioDaPeca(c.semente, 4100 + numero * 41)
  const { ponta, pe } = alcanceDo(TREVO)
  for (const { i, deBaixo } of emCamadas(t.folhas)) {
    const rumo = c.giro + (t.vira + (i + (sorte(i, 1) - 0.5) * 0.26) / t.folhas) * VOLTA
    const comprimento = raio * (0.84 + 0.16 * sorte(i, 2))
    const r = (comprimento * 0.98) / (ponta * 1.12 + pe)
    const meio = pe * r + raio * 0.02
    const olha = Math.cos(rumo) * LUZ_X + Math.sin(rumo) * LUZ_Y
    porFolhinha(
      c,
      cena,
      { x: cx + Math.cos(rumo) * meio, y: cy + Math.sin(rumo) * meio, rumo, raio: r, contorno: TREVO, larga: (LARGA[t.folhas] ?? 1) * (0.94 + 0.12 * sorte(i, 3)), torta: 0.05, semente: numero * 20 + i + 1 },
      cor,
      { ...DO_TREVO, tom: 0.26 * olha + 0.2 * (sorte(i, 4) - 0.5) + (deBaixo ? -0.14 : 0.14) },
      1.6,
      numero * 20 + i + 1,
    )
  }
  cena.partes.push(c.peca(elipse(cx, cy, raio * 0.07, raio * 0.07), { classe: 'liso', rgb: cor.beira }, { bisel: 0, contorno: 0, suave: 0.6, alfa: 0.8, semente: numero * 20 + 19 }))
}

function trevos(id: string, nome: string, cor: TonsDaFolhinha, arranjos: readonly (readonly Trevo[])[]): CarimboPintado {
  return carimboPintado({
    id,
    nome,
    casas: CASAS,
    altura: 0,
    sombra: 'nenhuma',
    montar: (c, cena) => {
      cena.corDoPiso = PISO_DA_FOLHA
      arranjos[c.semente % arranjos.length].forEach((t, i) => porTrevo(c, cena, cor, t, i))
    },
  })
}

// ---------- a folha redonda e a franzida ----------

/** Uma folha do pé: para que lado do miolo da planta ela sai (voltas), até onde vai o talo, o raio, e quanto a folha vira no talo. */
interface DoPe {
  readonly rumo: number
  readonly longe: number
  readonly raio: number
  readonly vira: number
}

const doPe = (rumo: number, longe: number, raio: number, vira = 0): DoPe => ({ rumo, longe, raio, vira })

/** Os oito pés, da folha de baixo à de cima. O miolo da planta fica fora do meio do quadro. */
const PES: readonly { readonly x: number; readonly y: number; readonly folhas: readonly DoPe[] }[] = [
  { x: -0.16, y: -0.08, folhas: [doPe(0.42, 0.24, 0.3, 0.3), doPe(0.08, 0.14, 0.54, 0.16), doPe(0.74, 0.26, 0.34, -0.2)] },
  { x: 0.1, y: 0.34, folhas: [doPe(0.1, 0.18, 0.24, 0.5), doPe(0.7, 0.05, 0.68, 0.1)] },
  { x: 0.08, y: -0.12, folhas: [doPe(0.72, 0.26, 0.28, 0.3), doPe(0.02, 0.22, 0.42, 0.4), doPe(0.37, 0.16, 0.54, -0.1)] },
  { x: 0.1, y: 0.02, folhas: [doPe(0.94, 0.22, 0.4, 0.2), doPe(0.22, 0.28, 0.32, -0.2), doPe(0.56, 0.14, 0.5, 0.1)] },
  { x: -0.3, y: 0.04, folhas: [doPe(0.56, 0.22, 0.27, 0.6), doPe(0.02, 0.08, 0.7, 0.12)] },
  { x: 0.2, y: 0.12, folhas: [doPe(0.06, 0.24, 0.3, 0.4), doPe(0.6, 0.12, 0.6, -0.16)] },
  { x: 0, y: 0.04, folhas: [doPe(0.1, 0.24, 0.38, 0.2), doPe(0.44, 0.24, 0.42, 0), doPe(0.76, 0.26, 0.36, -0.3)] },
  { x: -0.12, y: 0.18, folhas: [doPe(0.32, 0.3, 0.32, -0.3), doPe(0.92, 0.1, 0.58, 0.1)] },
]

/** Onde o talo encontra a folha, em frações do raio dela, do meio para o pé: dali saem as nervuras. */
const FOCO = 0.36

/** O vão entre duas nervuras do leque, em radianos. */
const VAO_DA_NERVURA = 0.68
const VAO_DA_PREGA = 0.6

const DA_VIOLETA: JeitoDaFace = { dobra: 0.36, pe: 0.36, atePe: 0.5, risco: 0.45, meioRisco: 0.55, tom: 0, leque: { deCadaLado: 3, vao: VAO_DA_NERVURA, empola: 0.6, vinco: 0, foco: -FOCO, fio: 0.5 } }
const DA_FRANZIDA: JeitoDaFace = { dobra: 0.26, pe: 0.24, atePe: 0.36, risco: 0.2, meioRisco: 0.5, tom: 0, leque: { deCadaLado: 4, vao: VAO_DA_PREGA, empola: 0.85, vinco: 1, foco: -FOCO, fio: 0.25 } }

function redondas(id: string, nome: string, cor: TonsDaFolhinha, franzida: boolean): CarimboPintado {
  return carimboPintado({
    id,
    nome,
    casas: CASAS,
    altura: 0,
    sombra: 'nenhuma',
    montar: (c, cena) => {
      cena.corDoPiso = PISO_DA_FOLHA
      const sorte = sorteioDaPeca(c.semente, 4500)
      const pe = PES[c.semente % PES.length]
      const co = Math.cos(c.giro)
      const si = Math.sin(c.giro)
      const cx = (pe.x * co - pe.y * si) * RAIO
      const cy = (pe.x * si + pe.y * co) * RAIO
      pe.folhas.forEach((p, n) => {
        const rumo = c.giro + p.rumo * VOLTA
        const raio = p.raio * RAIO
        const longe = p.longe * RAIO
        const olha = rumo + p.vira
        const ax = cx + Math.cos(rumo) * longe
        const ay = cy + Math.sin(rumo) * longe
        const folha: Redonda = {
          x: ax + Math.cos(olha) * raio * FOCO,
          y: ay + Math.sin(olha) * raio * FOCO,
          rumo: olha,
          raio,
          contorno: VIOLETA,
          larga: 1.04,
          torta: 0.04,
          semente: 1 + n + c.semente * 5,
          corte: { ate: -FOCO, meia: 0.17, quina: 0.34 },
          bicos: { vao: franzida ? VAO_DA_PREGA : VAO_DA_NERVURA / 2, foco: -FOCO, quanto: franzida ? 0.16 : 0.035 },
        }
        const talo: Ponto[] = [[cx, cy], [cx + Math.cos(rumo) * longe * 0.6, cy + Math.sin(rumo) * longe * 0.6], [ax + Math.cos(olha) * raio * 0.1, ay + Math.sin(olha) * raio * 0.1]]
        cena.partes.push(c.peca(cadeia(talo, 0.75), { classe: 'liso', rgb: cor.escuro }, { bisel: 0.6, contorno: 0.12, luz: 0.1, semente: 60 + n }))
        porFolhinha(c, cena, folha, cor, { ...(franzida ? DA_FRANZIDA : DA_VIOLETA), tom: 0.14 * (sorte(n, 2) - 0.5) + 0.12 * n - 0.1 }, 1.8, 1 + n)
      })
    },
  })
}

export const carimbo = trevos('trevinho', 'Trevinho', VERDE, PUNHADOS)
export const sozinho = trevos('trevinho-sozinho', 'Trevinho de um pé só', VERDE, SOZINHOS)
export const amarelado = trevos('trevinho-amarelado', 'Trevinho amarelado', AMARELADO, PUNHADOS)
export const petroleo = trevos('trevinho-petroleo', 'Trevinho na sombra', PETROLEO, PUNHADOS)
export const folhaRedonda = redondas('trevinho-folha-redonda', 'Folha redonda', VERDE, false)
export const folhaFranzida = redondas('trevinho-folha-franzida', 'Folha franzida', VERDE, true)

/** As cores de partida, para o teste do catálogo: canal até 245, saturação até 0,72. */
export const paleta: readonly Rgb[] = [VERDE, AMARELADO, PETROLEO].flatMap((t) => [t.claro, t.escuro, t.beira, t.fio])
