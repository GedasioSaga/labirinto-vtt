/**
 * FLORZINHAS SOLTAS (22/12/2026): a nuvem de flores do campo, sem moita embaixo, para o gramado, a clareira e a beira da
 * trilha. Como lê a 25% de zoom: pingos da cor da flor, juntos num lado e soltos no outro.
 *
 * Cada flor são quatro a seis pétalas de verdade, uma sim, uma não por cima, com um tom por pétala (clara a que olha para a
 * luz), a garganta funda e o miolo em grãos. A flor olha um pouco para um lado e as pétalas de lá encurtam: com isso duas
 * vizinhas nunca são a mesma figurinha. As maiores têm duas folhinhas por baixo, e algumas pétalas caíram perto.
 *
 * A nuvem é escrita à mão, em cachos: a flor grande no meio, as médias encostadas nela, as miúdas fugindo para a beira.
 * O que não serviu: espalhar por sorteio (lia como confete) e prender cada flor na vizinha (virava corrente).
 *
 * O TAPETE é o mesmo desenho fechado, um cacho no meio e seis em roda, sobre a cama de folhinhas. A SECA é a estrela de
 * palha, de pétala em bico e talinho; com folha larga embaixo ela lia como mariposa. É rente ao chão: a sombra é pintada
 * aqui, o programa não faz outra.
 */
import { rgb, type Rgb } from '../../texturas/ruido'
import { cadeia, elipse, type Ponto } from '../../texturas/meioTermo/moveis/formas'
import { ruido, type Cena, type Textura } from '../../texturas/meioTermo/moveis/motor'
import { LUZ_X, LUZ_Y, sorteioDaPeca, VOLTA } from './_folha'
import { alcanceDo, emCamadas, formaRedonda, OVAL, PETALA, porCama, texturaDaRedonda, type Contorno, type JeitoDaFace, type Redonda, type TonsDaFolhinha } from './_folhinhasEFlores'
import { carimboPintado, type CarimboPintado, type ContextoDoCarimbo } from './pintura'

const PX = 56
const CASAS = 1.3

const tons = (claro: string, escuro: string, beira: string, fio: string): TonsDaFolhinha => ({ claro: rgb(claro), escuro: rgb(escuro), beira: rgb(beira), fio: rgb(fio) })

/** Uma flor do campo: a pétala, quantas são, a garganta (o tom do fundo) e o miolo. */
interface Especie {
  readonly petala: TonsDaFolhinha
  readonly quantas: readonly number[]
  readonly contorno: Contorno
  /** Largura da pétala sobre o comprimento, na flor de cinco. */
  readonly larga: number
  readonly garganta: Rgb
  readonly miolo: Rgb
  readonly mioloFundo: Rgb
}

/** A pétala com dentinho na ponta. */
const COM_DENTE: Contorno = [0.78, 0.96, 1.05, 1.01, 0.92, 0.84, 0.82, 0.92, 1.12]
/** A pétala seca: comprida e de bico. */
const DE_BICO: Contorno = [1.42, 1.02, 0.9, 0.9, 0.92, 0.92, 0.92, 1, 1.2]

const BRANCA: Especie = { petala: tons('#f2efe6', '#b9bdca', '#969caa', '#f5f3ec'), quantas: [5], contorno: PETALA, larga: 1.04, garganta: rgb('#c9cf96'), miolo: rgb('#dfb858'), mioloFundo: rgb('#a37a34') }
const AMARELA: Especie = { petala: tons('#ebe088', '#cfbd58', '#a29247', '#f0e8b2'), quantas: [5], contorno: PETALA, larga: 1.12, garganta: rgb('#c0af4a'), miolo: rgb('#a2964a'), mioloFundo: rgb('#686334') }
const LILAS: Especie = { petala: tons('#cbb6e6', '#8b72b8', '#6f5898', '#ddd0f0'), quantas: [5, 4, 5], contorno: PETALA, larga: 0.96, garganta: rgb('#70559c'), miolo: rgb('#e8d28c'), mioloFundo: rgb('#ae8c46') }
const ROSA: Especie = { petala: tons('#f0a9b4', '#c3687e', '#a35068', '#f4c7ce'), quantas: [5], contorno: COM_DENTE, larga: 1.06, garganta: rgb('#ad4f6a'), miolo: rgb('#e9d493'), mioloFundo: rgb('#b49046') }
const SECA: Especie = { petala: tons('#ebdfb8', '#c0a97a', '#8f7a53', '#f2e9cb'), quantas: [6, 5, 6], contorno: DE_BICO, larga: 0.78, garganta: rgb('#a3865a'), miolo: rgb('#866743'), mioloFundo: rgb('#5d4733') }

const FOLHA = tons('#7fb560', '#3d7843', '#2d5e37', '#b6d692')
const TALO_SECO = rgb('#9a8156')

const DA_PETALA: JeitoDaFace = { dobra: 0.34, pe: 0.24, atePe: 0.52, risco: 0.1, meioRisco: 0.5, tom: 0 }
const DA_FOLHA: JeitoDaFace = { dobra: 0.6, pe: 0.3, atePe: 0.4, risco: 0.4, meioRisco: 0.5, tom: 0 }

interface Flor {
  readonly x: number
  readonly y: number
  readonly raio: number
  readonly numero: number
}

/** Quantos grãos tem a roda do miolo. */
const GRAOS = 7

/** O miolo: um botão claro, com a beira funda e em grãos. */
function texturaDoMiolo(f: Flor, e: Especie, m: number, vira: number): Textura {
  return (_u, _v, x, y, _p, s) => {
    const dx = x - f.x
    const dy = y - f.y
    const r = Math.sqrt(dx * dx + dy * dy) / m
    const grao = Math.cos((Math.atan2(dy, dx) - vira) * GRAOS)
    const k = Math.max(0, Math.min(1, (r - 0.5) * 2.4 - grao * 0.35))
    for (let c = 0; c < 3; c += 1) s[c] = e.miolo[c] + (e.mioloFundo[c] - e.miolo[c]) * k
  }
}

function porFlor(c: ContextoDoCarimbo, cena: Cena, e: Especie, f: Flor): void {
  const sorte = sorteioDaPeca(c.semente, 3000 + f.numero * 17)
  const n = e.quantas[Math.floor(sorte(0, 1) * e.quantas.length)]
  const vira = c.giro + sorte(0, 2) * VOLTA
  // A flor olha um pouco para um lado: as pétalas de lá encurtam e o miolo fica mais perto delas.
  const para = sorte(0, 3) * VOLTA
  const inclina = 0.42 * sorte(0, 4)
  const { ponta, pe } = alcanceDo(e.contorno)
  for (const { i, deBaixo } of emCamadas(n)) {
    const a = vira + ((i + (sorte(i, 5) - 0.5) * 0.22) / n) * VOLTA
    const fundo = 0.5 + 0.5 * Math.cos(a - para)
    const comprimento = f.raio * (1 - inclina * fundo) * (0.93 + 0.09 * sorte(i, 6))
    const r = comprimento / (ponta + pe)
    const olha = Math.cos(a) * LUZ_X + Math.sin(a) * LUZ_Y
    const petala: Redonda = {
      x: f.x + Math.cos(a) * pe * r,
      y: f.y + Math.sin(a) * pe * r,
      rumo: a,
      raio: r,
      contorno: e.contorno,
      larga: e.larga * Math.sqrt(5 / n) * (0.94 + 0.1 * sorte(i, 8)),
      torta: 0.04,
      semente: f.numero * 7 + i + 1,
    }
    const forma = formaRedonda(petala)
    cena.sombras.push({ forma, z: 2.2, suave: 0.9, forca: 0.27 })
    cena.partes.push(
      c.peca(forma, { classe: 'liso', rgb: e.petala.claro }, {
        textura: texturaDaRedonda(petala, e.petala, { ...DA_PETALA, tom: 0.3 + 0.34 * olha + 0.16 * (sorte(i, 7) - 0.5) + (deBaixo ? -0.08 : 0.12) }),
        bisel: Math.min(0.6, r * 0.3),
        contorno: 0.1,
        semente: f.numero * 10 + i + 1,
        projeta: { dist: 0.8, forca: 0.26, suave: 0.7 },
      }),
    )
  }
  cena.partes.push(c.peca(elipse(f.x, f.y, f.raio * 0.4, f.raio * 0.4), { classe: 'liso', rgb: e.garganta }, { bisel: 0, contorno: 0, suave: f.raio * 0.3, alfa: 0.6, semente: f.numero * 10 + 8 }))
  const m = Math.max(0.8, f.raio * 0.25)
  cena.partes.push(c.peca(elipse(f.x, f.y, m, m), { classe: 'liso', rgb: e.miolo }, { textura: texturaDoMiolo(f, e, m, vira), bisel: m * 0.5, contorno: 0.16, semente: f.numero * 10 + 9, projeta: { dist: 0.6, forca: 0.26, suave: 0.6 } }))
}

/** Um cacho: onde, em frações do raio do quadro, e quantas flores grandes, médias e miúdas. */
type Cacho = readonly [x: number, y: number, grandes: number, medias: number, miudas: number]

/** As oito nuvens: sempre um lado cheio, de flores que se encostam, e a beira que se desfaz. */
const NUVENS: readonly (readonly Cacho[])[] = [
  [[-0.1, 0.04, 2, 4, 3], [0.56, -0.34, 0, 1, 2], [-0.6, 0.48, 0, 1, 1], [0.32, 0.66, 0, 0, 2]],
  [[-0.36, -0.14, 1, 4, 2], [0.42, 0.28, 1, 2, 3], [0.26, -0.6, 0, 0, 2]],
  [[-0.46, -0.2, 1, 3, 2], [0.1, 0.06, 1, 2, 1], [0.56, 0.32, 0, 1, 2], [0.84, 0.48, 0, 0, 1]],
  [[-0.14, 0.08, 3, 1, 2], [0.52, -0.32, 0, 1, 1], [0.4, 0.56, 0, 1, 1]],
  [[-0.44, 0.16, 1, 3, 1], [0, -0.44, 1, 2, 2], [0.52, -0.02, 0, 2, 2], [0.4, 0.56, 0, 0, 1]],
  [[0.06, -0.06, 1, 5, 5], [-0.58, -0.42, 0, 1, 2], [-0.38, 0.56, 0, 1, 2], [0.66, 0.46, 0, 0, 2]],
  [[-0.42, -0.2, 1, 2, 1], [0.36, -0.3, 1, 1, 1], [0.04, 0.42, 1, 2, 2], [0.74, 0.3, 0, 0, 1], [-0.58, 0.56, 0, 0, 1]],
  [[-0.34, 0.04, 2, 3, 2], [0.28, -0.14, 0, 2, 2], [0.64, 0.06, 0, 1, 1], [0.88, 0.2, 0, 0, 1]],
]

/** O raio da flor grande, da média e da miúda: a menor e a maior (px). */
const PORTES = [
  [5.7, 7],
  [3.9, 5],
  [2.4, 3.2],
] as const
/** Quanto, no máximo, a flor ainda se afasta das outras depois de achar o lugar dela, por porte (px): a miúda foge, a grande fica. */
const FOGE = [0.4, 1.2, 6] as const
/** De quantos lados se tenta encaixar a flor no cacho: fica o lugar mais perto do meio. */
const LADOS = 5
/** O passo com que ela sai do meio (px). */
const PASSO = 0.6
/** Até onde duas flores se cobrem, em frações da soma dos raios. */
const COBRE = 0.8

function floresDaNuvem(c: ContextoDoCarimbo, cachos: readonly Cacho[], meio: number): Flor[] {
  const co = Math.cos(c.giro)
  const si = Math.sin(c.giro)
  const sorte = sorteioDaPeca(c.semente, 3500)
  const flores: Flor[] = []
  const livre = (x: number, y: number, raio: number): boolean => Math.max(Math.abs(x), Math.abs(y)) + raio * 1.06 < meio && flores.every((f) => Math.hypot(f.x - x, f.y - y) >= (f.raio + raio) * COBRE)
  cachos.forEach(([nx, ny, ...quantas], q) => {
    const cx = (nx * co - ny * si) * meio
    const cy = (nx * si + ny * co) * meio
    quantas.forEach((quantos, porte) => {
      for (let k = 0; k < quantos; k += 1) {
        const n = q * 100 + porte * 20 + k
        const raio = PORTES[porte][0] + (PORTES[porte][1] - PORTES[porte][0]) * sorte(n, 1)
        let melhor: { x: number; y: number; longe: number } | undefined
        for (let l = 0; l < LADOS; l += 1) {
          const rumo = sorte(n * LADOS + l, 3) * VOLTA
          for (let longe = 0; longe < meio && (melhor === undefined || longe < melhor.longe); longe += PASSO) {
            const x = cx + Math.cos(rumo) * longe
            const y = cy + Math.sin(rumo) * longe
            if (!livre(x, y, raio)) continue
            const solta = longe + FOGE[porte] * sorte(n, 4)
            const sx = cx + Math.cos(rumo) * solta
            const sy = cy + Math.sin(rumo) * solta
            melhor = livre(sx, sy, raio) ? { x: sx, y: sy, longe } : { x, y, longe }
          }
        }
        if (melhor !== undefined) flores.push({ x: melhor.x, y: melhor.y, raio, numero: flores.length })
      }
    })
  })
  return flores
}

function porFolhas(c: ContextoDoCarimbo, cena: Cena, f: Flor, quantas: number): void {
  const sorte = sorteioDaPeca(c.semente, 3800 + f.numero * 5)
  const rumo = sorte(0, 1) * VOLTA
  for (let k = 0; k < quantas; k += 1) {
    const a = rumo + k * (1.9 + 0.9 * sorte(k, 2))
    const raio = f.raio * (0.52 + 0.14 * sorte(k, 3))
    const longe = f.raio * 0.86
    const folha: Redonda = { x: f.x + Math.cos(a) * longe, y: f.y + Math.sin(a) * longe, rumo: a, raio, contorno: OVAL, larga: 0.56, torta: 0.04, semente: f.numero * 3 + k + 1 }
    const forma = formaRedonda(folha)
    cena.sombras.push({ forma, z: 1.2, suave: 0.9, forca: 0.22 })
    cena.partes.push(c.peca(forma, { classe: 'liso', rgb: FOLHA.claro }, { textura: texturaDaRedonda(folha, FOLHA, DA_FOLHA), bisel: 0.5, contorno: 0.12, semente: 700 + f.numero * 3 + k }))
  }
}

function porCaida(c: ContextoDoCarimbo, cena: Cena, e: Especie, x: number, y: number, rumo: number, numero: number): void {
  const petala: Redonda = { x, y, rumo, raio: 1.5 + 0.5 * sorteioDaPeca(c.semente, 3950)(numero, 1), contorno: e.contorno, larga: e.larga * 0.8, torta: 0.05, semente: 300 + numero }
  const forma = formaRedonda(petala)
  cena.sombras.push({ forma, z: 0.8, suave: 0.7, forca: 0.2 })
  cena.partes.push(c.peca(forma, { classe: 'liso', rgb: e.petala.claro }, { textura: texturaDaRedonda(petala, e.petala, { ...DA_PETALA, tom: 0.1 }), bisel: 0.4, contorno: 0.1, semente: 900 + numero }))
}

/** De quantas retas se faz a curva do talinho. */
const RETAS_DO_TALO = 5
/** O talinho da flor seca, que caiu com ele: uma curva que sai de baixo dela. */
function porTalo(c: ContextoDoCarimbo, cena: Cena, f: Flor): void {
  const sorte = sorteioDaPeca(c.semente, 3700 + f.numero * 5)
  const rumo = sorte(0, 1) * VOLTA
  const curva = (sorte(0, 2) < 0.5 ? -1 : 1) * (0.5 + 0.7 * sorte(0, 4))
  const longe = f.raio * (1.6 + 0.6 * sorte(0, 3))
  const pontos: Ponto[] = [[f.x, f.y]]
  for (let i = 1; i <= RETAS_DO_TALO; i += 1) {
    const [x, y] = pontos[i - 1]
    const a = rumo + (curva * i) / RETAS_DO_TALO
    pontos.push([x + (Math.cos(a) * longe) / RETAS_DO_TALO, y + (Math.sin(a) * longe) / RETAS_DO_TALO])
  }
  const forma = cadeia(pontos, 0.55)
  cena.sombras.push({ forma, z: 0.9, suave: 0.7, forca: 0.24 })
  cena.partes.push(c.peca(forma, { classe: 'liso', rgb: TALO_SECO }, { bisel: 0.5, contorno: 0.1, semente: 700 + f.numero }))
}

/** Quantas pétalas caídas se tenta pôr perto das flores: a que cairia em cima de uma flor não entra. */
const CAIDAS = 4
function porCaidas(c: ContextoDoCarimbo, cena: Cena, flores: readonly Flor[], especieDa: (f: Flor) => Especie, meio: number): void {
  const sorte = sorteioDaPeca(c.semente, 3900)
  for (let k = 0; k < CAIDAS; k += 1) {
    const f = flores[Math.floor(sorte(k, 5) * flores.length)]
    const a = sorte(k, 6) * VOLTA
    const longe = f.raio + 3 + 4 * sorte(k, 7)
    const x = f.x + Math.cos(a) * longe
    const y = f.y + Math.sin(a) * longe
    if (Math.max(Math.abs(x), Math.abs(y)) > meio - 2.2 || flores.some((g) => Math.hypot(g.x - x, g.y - y) < g.raio + 1.6)) continue
    porCaida(c, cena, especieDa(f), x, y, sorte(k, 8) * VOLTA, k)
  }
}

interface Nuvem {
  readonly casas: number
  readonly especies: readonly Especie[]
  readonly cachos: (semente: number) => readonly Cacho[]
  /** O que fica por baixo das flores. */
  readonly porBaixo: 'folhas' | 'talo' | 'cama'
}

function porOQueVaiPorBaixo(c: ContextoDoCarimbo, cena: Cena, q: Nuvem, flores: readonly Flor[], meio: number): void {
  if (q.porBaixo === 'cama') {
    const cheio = (x: number, y: number): number => 1.5 - 1.7 * Math.hypot(x, y) + 0.5 * ruido(x * 3 + c.semente * 5.7, y * 3)
    porCama(c, cena, { ...CAMA_DO_TAPETE, semente: 3400 + c.semente * 13, giro: c.giro, meio, cheio })
    return
  }
  const sorte = sorteioDaPeca(c.semente, 3900)
  for (const f of flores) {
    const grande = f.raio >= PORTES[0][0]
    const media = f.raio >= PORTES[1][0]
    if (q.porBaixo === 'folhas') porFolhas(c, cena, f, grande ? 2 : media && sorte(f.numero, 10) < 0.5 ? 1 : 0)
    else if (media && sorte(f.numero, 10) < 0.6) porTalo(c, cena, f)
  }
}

function nuvem(id: string, nome: string, q: Nuvem): CarimboPintado {
  const meio = (q.casas * PX) / 2
  return carimboPintado({
    id,
    nome,
    casas: q.casas,
    altura: 0,
    sombra: 'nenhuma',
    montar: (c, cena) => {
      const sorte = sorteioDaPeca(c.semente, 3900)
      const flores = floresDaNuvem(c, q.cachos(c.semente), meio)
      const especieDa = (f: Flor): Especie => q.especies[Math.floor(sorte(f.numero, 9) * q.especies.length)]
      porOQueVaiPorBaixo(c, cena, q, flores, meio)
      porCaidas(c, cena, flores, especieDa, meio)
      for (const f of [...flores].sort((a, b) => a.raio - b.raio)) porFlor(c, cena, especieDa(f), f)
    },
  })
}

const solta = (id: string, nome: string, especies: readonly Especie[], porBaixo: Nuvem['porBaixo'] = 'folhas'): CarimboPintado =>
  nuvem(id, nome, { casas: CASAS, especies, cachos: (semente) => NUVENS[semente % NUVENS.length], porBaixo })

// ---------- o tapete fechado ----------

const CASAS_DO_TAPETE = 1.5
const CAMA_DO_TAPETE = { raminhos: 40, folhaMenor: 2, folhaMaior: 4.2, escada: ['#33663b', '#437b43', '#58934c', '#74aa58', '#93bf6c'].map(rgb), fundo: rgb('#2f5e38'), massa: 0.7 }
/** Um cacho no meio e seis em roda, que se encostam: sem eles as flores grandes ficavam todas no meio. */
const EM_RODA = 6
function cachosDoTapete(semente: number): readonly Cacho[] {
  const sorte = sorteioDaPeca(semente, 3600)
  const roda: Cacho[] = [[0, 0, 1, 3, 2]]
  for (let k = 0; k < EM_RODA; k += 1) {
    const a = ((k + 0.5 * (sorte(k, 1) - 0.5)) / EM_RODA) * VOLTA
    const longe = 0.44 + 0.12 * sorte(k, 2)
    roda.push([Math.cos(a) * longe, Math.sin(a) * longe, sorte(k, 3) < 0.6 ? 1 : 0, 3, 3])
  }
  return roda
}

export const carimbo = solta('florzinhas-soltas', 'Florzinhas brancas', [BRANCA])
export const amarela = solta('florzinhas-soltas-amarela', 'Florzinhas amarelas', [AMARELA])
export const lilas = solta('florzinhas-soltas-lilas', 'Florzinhas lilases', [LILAS])
export const rosa = solta('florzinhas-soltas-rosa', 'Florzinhas cor-de-rosa', [ROSA])
export const misturada = solta('florzinhas-soltas-misturada', 'Florzinhas misturadas', [BRANCA, AMARELA, LILAS, ROSA])
export const seca = solta('florzinhas-soltas-seca', 'Florzinhas secas', [SECA], 'talo')
export const tapete = nuvem('florzinhas-soltas-tapete', 'Tapete de florzinhas lilases', { casas: CASAS_DO_TAPETE, especies: [LILAS, LILAS, LILAS, BRANCA], cachos: cachosDoTapete, porBaixo: 'cama' })
export const tapeteRosa = nuvem('florzinhas-soltas-tapete-rosa', 'Tapete de florzinhas cor-de-rosa', { casas: CASAS_DO_TAPETE, especies: [ROSA, ROSA, ROSA, BRANCA], cachos: cachosDoTapete, porBaixo: 'cama' })

const coresDe = (t: TonsDaFolhinha): readonly Rgb[] => [t.claro, t.escuro, t.beira, t.fio]

/** As cores de partida, para o teste do catálogo: canal até 245, saturação até 0,72. */
export const paleta: readonly Rgb[] = [
  ...[BRANCA, AMARELA, LILAS, ROSA, SECA].flatMap((e) => [...coresDe(e.petala), e.garganta, e.miolo, e.mioloFundo]),
  ...coresDe(FOLHA),
  TALO_SECO,
  ...CAMA_DO_TAPETE.escada,
  CAMA_DO_TAPETE.fundo,
]
