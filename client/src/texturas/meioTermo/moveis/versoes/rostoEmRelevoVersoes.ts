/**
 * As VERSÕES do ROSTO GIGANTE EM RELEVO (22/12/2026, item 16 do goal): a de ouro com gema, a de contorno aceso e a rachada. A
 * versão de partida (de pedra) é o `montarRostoEmRelevo` de `../rostoEmRelevo.ts`.
 *
 * A de contorno aceso não é esculpida: é um disco de ardósia escura com as linhas do rosto riscadas com luz. É a única desta
 * peça que acende.
 */
import { hash, type Rgb } from '../../../ruido'
import { contato, ruido, type Cena, type Textura } from '../motor'
import type { ContextoDoMovel } from '../contexto'
import { elipse, poligono, type Forma, type Ponto } from '../formas'
import { distanciaAoTraco, liso, tingir, traco } from '../apoioDosLivrosEPapeis'
import { limitar } from '../apoioDosArcosDePedra'
import { bloco, porPedraCaida, porPedrisco, tonsDaRuina } from '../apoioDaRuinaDePedra'
import { CIANO_DA_GEMA, coroa, lapidar, porGema } from '../gemaFacetada'
import { naMalha, porGrao, rachar, ruidosDaPedra } from '../apoioDasPlataformasRedondas'
import {
  ALTURA_DO_ROSTO,
  BOCA,
  CAMPO,
  DOBRAS,
  FILETE_DE_DENTRO,
  FILETE_DE_FORA,
  formaDoRosto,
  levantarRosto,
  LINHA_DO_NARIZ,
  medirFriso,
  medirOlho,
  MEIO_DO_FRISO,
  MEIO_OLHO,
  NO_FRISO,
  NO_OLHO,
  plantaDoRosto,
  RAIO,
  VINCO,
  type Metal,
  type PlantaDoRosto,
} from '../rostoEmRelevo'
import type { VersoesDesenhadas } from '.'

// ---------- a de ouro ----------

const OURO: Metal = { tons: [[0x77, 0x59, 0x2f], [0xac, 0x82, 0x39], [0xd6, 0xae, 0x5a]], fio: [0xe4, 0xca, 0x8c] }
/** A gema: onde fica o meio dela, o raio e o do aro que a prende (na medida de partida). */
const GEMA = { y: MEIO_DO_FRISO - 0.4, raio: 7.4, aro: 9.8 } as const
const LADOS = 8

function porGemaNoFriso(c: ContextoDoMovel, cena: Cena, q: PlantaDoRosto): void {
  const { k } = q
  const y0 = GEMA.y * q.sy
  const aro = GEMA.aro * k
  cena.partes.push(
    c.peca(elipse(0, y0, aro, aro), liso(OURO.tons[1]), {
      bisel: 0,
      contorno: 0.12,
      semente: 71,
      projeta: { dist: 2.4 * k, forca: 0.4, suave: 1.2 },
      textura: (_u, _v, x, y, _p, s) => {
        const r = Math.hypot(x, y - y0) || 1
        const daLuz = (x * q.lx + (y - y0) * q.ly) / r
        const p = limitar((r / k - GEMA.raio) / (GEMA.aro - GEMA.raio), 0, 1) * 2 - 1
        const t = 0.4 + 0.95 * p * daLuz
        const ponta = t >= 0 ? OURO.tons[2] : OURO.tons[0]
        for (let i = 0; i < 3; i += 1) s[i] = OURO.tons[1][i] + (ponta[i] - OURO.tons[1][i]) * Math.min(1, Math.abs(t))
        tingir(s, OURO.fio, 0.8 * limitar((t - 0.82) * 4, 0, 1))
      },
    }),
  )
  const contorno = Array.from({ length: LADOS }, (_, i): Ponto => {
    const a = ((i + 0.5) / LADOS) * Math.PI * 2
    return [Math.cos(a) * GEMA.raio * k, Math.sin(a) * GEMA.raio * k]
  })
  porGema(c, cena, lapidar(contorno, coroa(contorno, 0.6, [0, 0], 3.4 * k), [q.lx * 0.78, q.ly * 0.78], 33), { escada: CIANO_DA_GEMA, x: 0, y: y0, acende: 0.1, tom: -0.16, semente: 33 })
}

// ---------- a de contorno aceso ----------

/** O piso escuro, e a linha: o miolo quase branco, a cor dela e o clarão que ela deixa na pedra. */
const PISO: Rgb = [0x45, 0x4e, 0x54]
const MIOLO: Rgb = [0xd8, 0xef, 0xf1]
const LINHA: Rgb = [0xa6, 0xe4, 0xee]
const CLARAO: Rgb = [0x4e, 0x93, 0xa4]
/** Meia largura da linha do rosto e da linha do friso, e até onde vai o clarão (px). */
const MEIA_LINHA = 1.15
const MEIA_LINHA_DO_FRISO = 0.7
const ALCANCE = 4.6

/** A distância até a linha mais perto: as do rosto em `DAS_LINHAS.rosto`, as do friso e das dobras em `DAS_LINHAS.friso`. */
const DAS_LINHAS = { rosto: 0, friso: 0 }

function medirLinhas(q: PlantaDoRosto, x: number, y: number): void {
  const r = Math.hypot(x, y) || 1e-6
  const a = Math.abs(x)
  let rosto = Infinity
  let friso = Math.min(Math.abs(r - CAMPO - 1), Math.abs(r - FILETE_DE_FORA))
  if (r > FILETE_DE_DENTRO - 4) {
    medirFriso(x, y, r)
    friso = Math.min(friso, Math.abs(NO_FRISO.q - 1) * 3.4)
  }
  if (r < CAMPO + 6) {
    const d = q.mascara.d(a, y)
    rosto = Math.abs(d)
    if (r < CAMPO - 1.6) friso = Math.min(friso, Math.abs(d - DOBRAS[0]), Math.abs(d - DOBRAS[1]))
    if (d < 0) {
      rosto = Math.min(rosto, distanciaAoTraco(a, y, LINHA_DO_NARIZ), distanciaAoTraco(a, y, BOCA))
      friso = Math.min(friso, distanciaAoTraco(a, y, VINCO))
      medirOlho(a, y)
      rosto = Math.min(rosto, Math.abs(NO_OLHO.q - 1) * 5.9, Math.abs(NO_OLHO.u) < MEIO_OLHO[0] ? Math.abs(NO_OLHO.v) : Infinity)
    }
  }
  DAS_LINHAS.rosto = rosto
  DAS_LINHAS.friso = friso
}

function texturaAcesa(q: PlantaDoRosto): Textura {
  const ruidos = ruidosDaPedra([-RAIO, -RAIO, RAIO, RAIO], q.sem)
  return (_u, _v, xx, yy, _p, s, escala) => {
    const x = xx / q.sx
    const y = yy / q.sy
    const daTela = escala * q.k
    porGrao(s, x, y, q.sem)
    s[3] += 0.22 * (ruidos.nuvem(x, y) + 0.5 * ruidos.treme(x, y))
    medirLinhas(q, x, y)
    const { rosto, friso } = DAS_LINHAS
    // A luz some um pouco aqui e ali: acesa por igual, a linha lia como neon.
    const forca = limitar(0.9 + 0.7 * ruido(x * 0.05 + 7, y * 0.05), 0.55, 1)
    const clarao = Math.max(limitar(1 - rosto / ALCANCE, 0, 1) ** 2, 0.6 * limitar(1 - friso / (ALCANCE * 0.7), 0, 1) ** 2) * forca
    tingir(s, CLARAO, 0.72 * clarao)
    const doRosto = traco(rosto, MEIA_LINHA, daTela)
    const doFriso = 0.86 * traco(friso, MEIA_LINHA_DO_FRISO, daTela)
    tingir(s, LINHA, forca * Math.max(doRosto, doFriso))
    tingir(s, MIOLO, forca * traco(rosto, MEIA_LINHA * 0.45, daTela))
    s[4] = Math.min(1, forca * Math.max(doRosto, doFriso, 0.6 * clarao))
  }
}

function levantarAceso(c: ContextoDoMovel, cena: Cena, q: PlantaDoRosto): void {
  cena.corDoPiso = [0x3e, 0x46, 0x4b]
  const forma = naMalha(formaDoRosto(q))
  cena.sombras.push(contato(forma, 0.26), { forma, z: ALTURA_DO_ROSTO * c.g })
  cena.partes.push(c.peca(forma, liso(PISO), { tabua: 0, bisel: 1.5, contorno: 0.14, semente: 1 + (q.sem % 997), textura: texturaAcesa(q) }))
}

// ---------- a rachada ----------

/** O pedaço que falta: embaixo à direita, com meio queixo e um palmo do friso. */
const FALTA: readonly Ponto[] = [[5, 60], [12, 44], [22, 38], [30, 26], [41, 30], [52, 22], [66, 28], [90, 24], [90, 90], [8, 90]]
/** As rachas: a que atravessa a testa e a maçã do rosto, e as que saem dela. */
const RACHAS: readonly (readonly Ponto[])[] = [
  [[-36, -72], [-29, -58], [-31, -49], [-20, -38], [-14, -33], [-4, -31], [1, -20], [9, -12], [6, 3], [15, 11], [20, 24], [23, 37]],
  [[-20, -38], [-24, -28], [-37, -24], [-44, -14], [-58, -11], [-79, -3]],
  [[-4, -31], [6, -41], [7, -51], [17, -59], [20, -76]],
  [[15, 11], [29, 9], [37, 13], [50, 4], [62, 5]],
]
const FINAS: readonly (readonly Ponto[])[] = [
  [[-31, -49], [-42, -47], [-47, -39]],
  [[-58, -11], [-55, 3], [-62, 14]],
  [[12, 44], [3, 46], [-4, 53]],
]
/** Os pedaços soltos no leito: onde, o giro e os meios lados. */
const PEDACOS: readonly (readonly [number, number, number, number, number])[] = [
  [33, 48, 0.5, 9.6, 6.6],
  [54, 42, -0.6, 8.4, 6],
  [24, 65, 1.1, 6.4, 4.8],
  [47, 59, 0.2, 5.6, 4.2],
]

function levantarRachado(c: ContextoDoMovel, cena: Cena): void {
  const q = plantaDoRosto(c, 420)
  const tons = tonsDaRuina(c.m.pedra)
  const luz: Ponto = [q.lx, q.ly]
  const falta: Forma = poligono(FALTA)
  levantarRosto(c, cena, q, { falta, musgo: 0.34, riscos: [rachar([...RACHAS.map((pontos) => ({ pontos, m: 1, labio: 0.2 })), ...FINAS.map((pontos) => ({ pontos, m: 0.5, labio: 0.14 }))], luz, tons)] })
  const pedacos = PEDACOS.map(([x, y, ang, a, b], i) => ({ x: x * q.sx, y: y * q.sy, ang, a: a * q.k, b: b * q.k, sem: 740 + i * 9 }))
  porPedrisco(c, cena, pedacos.map((p) => [p.x, p.y, 14 * q.k, 6] as const), tons, 760)
  for (const p of pedacos) {
    porPedraCaida(c, cena, {
      ...p,
      pontos: bloco(p.a, p.b, p.sem, 2),
      tons,
      mat: c.m.pedra,
      alto: 5.6 * q.k,
      tom: 0.98 + 0.08 * hash(p.sem, 3, 5041),
      chanfro: 1.7,
      canto: 1,
      roida: 0.8,
      projeta: { dist: 2.8, forca: 0.42, suave: 1.3 },
    })
  }
}

// ---------- as versões ----------

export const versoesDoRostoEmRelevo: VersoesDesenhadas = {
  deOuro: (c, cena) => {
    const q = plantaDoRosto(c, 220)
    levantarRosto(c, cena, q, { metal: OURO })
    porGemaNoFriso(c, cena, q)
  },
  contornoAceso: (c, cena) => levantarAceso(c, cena, plantaDoRosto(c, 320)),
  rachado: levantarRachado,
}
