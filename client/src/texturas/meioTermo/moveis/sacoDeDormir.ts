/**
 * SACO DE DORMIR (22/12/2026, família "Acampamento" do item 16 do goal): o leito de quem viaja, no chão. Uma lona
 * comprida, com a ponta da cabeceira enrolada e amarrada para servir de travesseiro, e uma manta de lã de uma cor só
 * puxada até o meio, com a aba virada.
 *
 * A 25% de zoom sobram duas cores: a metade clara da lona, com o rolo atravessado na ponta, e a metade da cor da manta.
 * É o rolo que diz que ali se dorme: sem ele, e sem madeira em volta, a peça lia como tapete de duas cores. A
 * `camaDeTrapos` é um ninho de panos soltos; esta tem dono e está arrumada.
 *
 * Pano não tem linha: o volume da manta sai de quatro dobras grandes, cada uma com a altura dela
 * (`apoioDaCamaDesfeita.ts`). Vinco miúdo por toda parte lia como papel amassado.
 *
 * As outras versões (aberto, enrolado, de peles) estão em `versoes/sacoDeDormirVersoes.ts` e usam as peças daqui. Dois
 * lugares de material: `manta` e `lona`.
 */
import { misturar, type Rgb } from '../../ruido'
import type { ContextoDoMovel, MontarMovel } from './contexto'
import { caixa, elipseGirada, type Forma, type Ponto } from './formas'
import { contato, ruido, type Cena, type MaterialDaPeca } from './motor'
import { avesso, contornoDoPano, corDaCoberta, lisoDe, soABainha, texDoPano, volumeDasDobras, type Dobra } from './apoioDaCamaDesfeita'
import { corda, fio, relevo, semEstourar, vala, type Altura } from './apoioDosFardosSacosEVasos'
import { levada, porNoLugar, type Lugar } from './apoioDosCaixotes'
import { claridade, luzNaCoisa, noLugar, noTamanho, tingir, traco } from './apoioDosLivrosEPapeis'
import { passo } from './fossoDeArena'

/** A medida de partida (px do protótipo): 0,8 x 1,7 casas. */
const PEGADA_DO_SACO: Ponto = [44.8, 95.2]
/** O escuro levantado: o pardo frio da sombra do pano, e não o avermelhado da nogueira. */
const ESCURO_DO_SACO: Rgb = [0x4b, 0x43, 0x3d]

/** O leito na pegada: os meios lados (px, nas medidas de partida) e o ponto por fração deles. */
export interface Leito {
  readonly hw: number
  readonly hh: number
  readonly em: (fx: number, fy: number) => Ponto
}

/**
 * Desenha o leito nas medidas de partida e o leva ao tamanho da pegada. Esticado só de um lado, a lona e a manta crescem
 * para lá, e a corda, a costura e a grossura das dobras ficam como são: dois podem dormir numa lona mais larga.
 */
export function noLeito(c: ContextoDoMovel, cena: Cena, desenhar: (cena: Cena, leito: Leito) => void): void {
  const k = Math.min(c.w / PEGADA_DO_SACO[0], c.h / PEGADA_DO_SACO[1])
  const [hw, hh] = [c.hw / k, c.hh / k]
  noTamanho(c, cena, [hw * 2, hh * 2], (partida) => {
    partida.corDoPiso = ESCURO_DO_SACO
    desenhar(partida, { hw, hh, em: (fx, fy) => [fx * hw, fy * hh] })
  })
}

/** A lona encerada: o tecido escolhido puxado para o pardo do sebo. */
const SEBO: Rgb = [0xba, 0x9a, 0x68]

/** A cor da lona, na ficha que o mestre escolheu. */
export const corDaLona = (m: MaterialDaPeca): Rgb => misturar(m.rgb, SEBO, 0.36)
/** A costura e o lado da sombra da lona. */
const costuraDaLona = (cor: Rgb): Rgb => misturar(cor, ESCURO_DO_SACO, 0.42)

// ---------- a lona ----------

/** A grossura do recheio da lona e o alto da manta estendida (px): é o ponto em que o pano não clareia nem escurece. */
const ALTO_DA_LONA = 2
const ALTO_DA_MANTA = 3

export interface Lona {
  /** Os pontos da beira, em volta. */
  readonly pontos: readonly Ponto[]
  readonly rugas: readonly Dobra[]
  /** O que afunda o pano: o corpo de quem dormiu. */
  readonly cova?: Altura
  readonly sem: number
}

/** A lona estendida: acolchoada de leve, com a bainha costurada em volta. */
export function porLona(c: ContextoDoMovel, cena: Cena, { pontos, rugas, cova, sem }: Lona): Forma {
  const forma = contornoDoPano(pontos)
  const cor = corDaLona(c.m.lona)
  // A beira arredonda para o chão: o recheio é fino, mas é ele que tira a cara de papel.
  const fofo: Altura = (px, py) => {
    const d = -forma.d(px, py) / 5
    return ALTO_DA_LONA + (d >= 1 ? 0 : 1.9 * (d <= 0 ? -1 : d * (2 - d) - 1)) + (cova?.(px, py) ?? 0)
  }
  cena.sombras.push(contato(forma, 0.34), { forma, z: 3 })
  cena.partes.push(c.peca(forma, lisoDe(cor), {
    tabua: 0, bisel: 0, contorno: 0.17, semente: sem,
    textura: texDoPano(c, { volume: volumeDasDobras(rugas, 0.5, sem, fofo), sem, luz: { topo: ALTO_DA_LONA / 0.75, teto: 0.07, alto: 0.1 }, listras: [[2.5, 0.42]], corDaListra: costuraDaLona(cor) }),
  }))
  return forma
}

// ---------- o rolo ----------

export interface Rolo extends Lugar {
  /** Meio comprimento e raio (px). */
  readonly a: number
  readonly r: number
  /** A que distância do meio, ao comprido, cada amarra aperta (px). */
  readonly amarras: readonly number[]
  readonly cor: Rgb
  /** A cor da manta que aparece enrolada junto, nas pontas. */
  readonly miolo: Rgb
  readonly sem: number
  /** A altura do chão até ele (px): o alcance da sombra no que está embaixo. */
  readonly degrau?: number
  /** O que afunda o lombo dele: a marca da cabeça (px, no referencial do rolo). */
  readonly cova?: Altura
}

/** O quanto a corda morde o rolo (px) e em que largura. */
const MORDIDA = 2.2
const LARGURA_DA_MORDIDA = 3

/** O contorno do rolo: reto, com a cintura de cada amarra e as pontas gordas. */
function contornoDoRolo(a: number, r: number, amarras: readonly number[], sem: number): Forma {
  const reto = caixa(-a, -r, a, r, r * 0.34)
  return {
    b: reto.b,
    d(x, y) {
      let aperta = 0
      for (const em of amarras) aperta += vala(x - em, LARGURA_DA_MORDIDA)
      return reto.d(x, y) + aperta * r * 0.1 + ruido(x * 0.12 + sem, y * 0.12) * 0.7
    },
  }
}

/**
 * Um rolo de pano deitado: o cilindro cheio, a volta de fora que termina numa bainha, a cintura de cada amarra com os
 * franzidos que saem dela e, nas duas pontas, a boca vista de esguelha com as voltas de lona e de manta.
 */
export function porRolo(c: ContextoDoMovel, cena: Cena, q: Rolo): Forma {
  const { a, r, amarras, cor, miolo, sem } = q
  const forma = contornoDoRolo(a, r, amarras, sem)
  const costura = costuraDaLona(cor)
  const altura: Altura = (px, py) => {
    const k = Math.min(0.97, Math.abs(py) / r)
    let h = r * 0.94 * Math.sqrt(1 - k * k)
    for (const em of amarras) {
      const d = px - em
      h -= MORDIDA * vala(d, LARGURA_DA_MORDIDA * 0.7)
      // O franzido: raias curtas que saem da corda e somem.
      h += Math.sin(py * 1.5 + sem + em + ruido(px * 0.3, py * 0.2 + sem) * 5) * 0.55 * vala(Math.abs(d) - 4.4, 3)
    }
    return h + ruido(px * 0.11 + sem, py * 0.2) * 1.5 + (q.cova?.(px, py) ?? 0)
  }
  const luz = luzNaCoisa(c.giro, q.ang)
  const pinta = relevo(luz, altura, { topo: r * 0.94, forca: 0.62, teto: 0.085, piso: 0.4 })
  const trama = fio(sem)
  // A volta de fora acaba numa bainha torta, um pouco abaixo do lombo.
  const bainha = (px: number): number => r * 0.38 + ruido(px * 0.06 + sem, 3) * r * 0.36
  const por = porNoLugar(c, cena, q)
  const inteira = levada(forma, q)
  por(forma, lisoDe(cor), {
    tabua: 0, bisel: 0, contorno: 0.15, semente: sem, projeta: { dist: q.degrau ?? r * 0.52, forca: 0.36, suave: 1.7 },
    textura: noLugar(q, (px, py, s, escala) => {
      trama(px, py, s, escala)
      const d = py - bainha(px)
      if (d > 0 && d < 1.5) s[3] -= 0.3 * (1 - d / 1.5)
      tingir(s, costura, 0.5 * traco(d + 1.9, 0.36, escala))
      pinta(px, py, s, escala)
      semEstourar(s)
      // O relevo esfria a sombra: na lã fica bem, na lona crua ela saía esverdeada.
      const sombra = Math.max(0, -s[3])
      s[0] *= 1 + 0.12 * sombra
      s[2] *= 1 - 0.16 * sombra
    }),
  })
  // As bocas do rolo, de esguelha: lona, manta, lona, manta.
  for (const lado of [-1, 1]) {
    const virada = Math.max(-0.2, Math.min(0.06, claridade(luz, -lado * 0.8, 0)))
    const em: Lugar = { x: q.x + Math.cos(q.ang) * lado * (a - r * 0.16), y: q.y + Math.sin(q.ang) * lado * (a - r * 0.16), ang: q.ang }
    cena.partes.push(c.peca(elipseGirada(em.x, em.y, r * 0.3, r * 0.86, q.ang), lisoDe(misturar(cor, ESCURO_DO_SACO, 0.16)), {
      tabua: 0, bisel: 0, contorno: 0.16, semente: sem + 2 + lado,
      textura: noLugar(em, (px, py, s) => {
        const longe = Math.hypot(px / 0.3, py) / r
        const volta = longe * 2.7 + Math.atan2(py, px / 0.3) / (Math.PI * 2)
        const f = volta - Math.floor(volta)
        tingir(s, miolo, 0.92 * passo(0.36, 0.5, f) * passo(1, 0.9, f))
        s[3] -= 0.2 * passo(0.2, 0.06, f)
        s[3] += virada - 0.1 * longe
      }),
    }))
  }
  return inteira
}

const COR_DO_NO: Rgb = [0xa2, 0x80, 0x50]

/** As voltas de corda de um rolo, com o nó e as duas pontas soltas de cada uma. */
export function amarrarRolo(c: ContextoDoMovel, cena: Cena, q: Rolo, m = 0.95): void {
  const por = porNoLugar(c, cena, q)
  const { r } = q
  q.amarras.forEach((em, i) => {
    const torta = (i % 2 === 0 ? 1 : -1) * 0.7
    corda(c, por, q, [[em - torta, -r * 0.93], [em, 0], [em + torta, r * 0.93]], m, { projeta: { dist: 1, forca: 0.36, suave: 0.7 } })
    // O nó fica no lombo, virado para quem dorme, com uma ponta só caída: com duas, lia como pé de ave.
    const no: Ponto = [em + torta * 0.4, r * 0.3]
    const cai = i % 2 === 0 ? 1 : -1
    corda(c, por, q, [no, [no[0] + cai * 2.2, no[1] + r * 0.2], [no[0] + cai * 3, no[1] + r * 0.56], [no[0] + cai * 2.4, no[1] + r]], m * 0.8, {})
    por(elipseGirada(no[0], no[1], m * 2, m * 1.6, 0.5 * cai), lisoDe(COR_DO_NO), { tabua: 0, bisel: 0.9, contorno: 0.18, projeta: { dist: 0.9, forca: 0.34, suave: 0.6 } })
  })
}

// ---------- a manta ----------

export interface Manta {
  readonly pontos: readonly Ponto[]
  readonly dobras: readonly Dobra[]
  readonly cor: Rgb
  readonly sem: number
  /** A linha em que ela vira sobre si: ali não corre bainha. */
  readonly vinco?: { readonly linha: readonly Ponto[]; readonly para: Ponto }
  readonly amassado?: number
  readonly degrau?: number
  /** Pano claro: o chanfro dele estourava num fio branco do lado da luz. */
  readonly clara?: true
  /** Ela passa da lona e encosta no chão: a sombra dela lá fora. */
  readonly noChao?: true
}

/** Um pano de lã com volume, da cor `cor`, com a bainha um tom ao lado. */
export function porManta(c: ContextoDoMovel, cena: Cena, q: Manta): Forma {
  const forma = contornoDoPano(q.pontos)
  if (q.noChao === true) cena.sombras.push(contato(forma, 0.34), { forma, z: 4 })
  // Por baixo das dobras o pano nunca é chato: umas ondas largas, do tamanho do que ele cobre.
  const ondas: Altura = (px, py) => ALTO_DA_MANTA + ruido(px * 0.052 + q.sem, py * 0.046) * 5.5
  cena.partes.push(c.peca(forma, lisoDe(q.cor), {
    tabua: 0, bisel: q.clara ? 0.8 : 1.6, contorno: 0.12, semente: q.sem, projeta: { dist: q.degrau ?? 2, forca: 0.32, suave: 1.3 },
    textura: texDoPano(c, {
      volume: volumeDasDobras(q.dobras, q.amassado ?? 0.7, q.sem, ondas),
      sem: q.sem,
      luz: { topo: 7, alto: 0.2, teto: q.clara ? 0.055 : 0.115 },
      listras: [[2.3, 0.4]],
      corDaListra: misturar(q.cor, ESCURO_DO_SACO, 0.36),
      bainha: q.vinco === undefined ? undefined : soABainha(forma, q.vinco.linha, q.vinco.para),
    }),
  }))
  return forma
}

// ---------- a de partida ----------

/** A beira da lona estendida, em frações da meia pegada: quase reta, com os cantos moles e um lado que cedeu. */
const LONA_ESTENDIDA: readonly Ponto[] = [
  [-0.84, -0.985], [-0.3, -0.975], [0.32, -0.985], [0.86, -0.975], [0.93, -0.92], [0.92, -0.5], [0.945, 0], [0.92, 0.5], [0.935, 0.9],
  [0.86, 0.975], [0.3, 0.965], [-0.28, 0.98], [-0.85, 0.97], [-0.93, 0.91], [-0.925, 0.5], [-0.94, 0.05], [-0.915, -0.45], [-0.93, -0.92],
]

/** A manta passa da lona para os dois lados, e é ela que tem de caber na pegada. */
const LARGURA_DO_ARRUMADO = 0.965

export const montarSacoDeDormir: MontarMovel = (c, cena) => noLeito(c, cena, (L, { hw, hh, em: noInteiro }) => {
  const em = (fx: number, fy: number): Ponto => noInteiro(fx * LARGURA_DO_ARRUMADO, fy)
  porLona(c, L, {
    pontos: LONA_ESTENDIDA.map(([x, y]) => em(x, y)),
    rugas: [
      { a: em(-0.44, -0.72), m: em(-0.5, -0.5), b: em(-0.2, -0.24), l0: 2.4, l1: 5, alto: 1.5 },
      { a: em(0.42, -0.72), m: em(0.44, -0.5), b: em(0.74, -0.26), l0: 2.4, l1: 5, alto: 1.4 },
    ],
    sem: 3101,
  })

  // ---- a manta puxada até o meio, passando um dedo da lona para cada lado ----
  const cor = corDaCoberta(c.m.manta, 0.18)
  const topo = [em(-0.98, -0.2), em(-0.4, -0.23), em(0.3, -0.19), em(0.99, -0.24)]
  porManta(c, L, {
    pontos: [
      ...topo,
      em(0.985, 0.1), em(1, 0.34), em(0.97, 0.56), em(0.995, 0.8), em(0.95, 0.955), em(0.62, 0.985), em(0.3, 0.965), em(-0.05, 0.995), em(-0.45, 0.97), em(-0.93, 0.985),
      em(-0.99, 0.86), em(-0.965, 0.6), em(-1, 0.3), em(-0.97, 0.05),
    ],
    dobras: [
      { a: em(1.02, 0.06), m: em(0.3, 0.2), b: em(-0.7, 0.34), l0: 3.4, l1: 7.4, alto: 3.8 },
      { a: em(1, 0.24), m: em(0.2, 0.42), b: em(-0.5, 1), l0: 3, l1: 8.4, alto: 4.6 },
      { a: em(1.02, 0.5), m: em(0.62, 0.64), b: em(0.3, 1), l0: 3, l1: 6.6, alto: 3.8 },
      { a: em(-1, 0.36), m: em(-0.74, 0.56), b: em(-0.98, 0.9), l0: 3.4, l1: 4.4, alto: 3 },
    ],
    cor,
    sem: 3110,
    noChao: true,
    vinco: { linha: topo, para: [0, -hh] },
  })
  // A aba virada, com o avesso claro.
  porManta(c, L, {
    pontos: [em(-0.99, -0.205), em(-0.4, -0.235), em(0.3, -0.195), em(1, -0.245), em(1.005, -0.12), em(0.98, 0), em(0.5, -0.01), em(0, 0.035), em(-0.5, 0), em(-0.98, 0.05), em(-1, -0.08)],
    dobras: [
      { a: em(-1, -0.14), m: em(0, -0.08), b: em(1, -0.18), l0: 6, l1: 6, alto: 3.2 },
      { a: em(0.42, 0), m: em(0.5, -0.1), b: em(0.4, -0.2), l0: 4, l1: 3, alto: 2.2 },
    ],
    cor: avesso(cor),
    clara: true,
    sem: 3114,
    amassado: 0.5,
    degrau: 2.4,
    vinco: { linha: [em(-1, -0.18), em(-0.4, -0.21), em(0.3, -0.17), em(1, -0.22)], para: [0, -hh] },
  })

  const rolo: Rolo = { x: 0.2, y: -hh + 8.1, ang: -0.02, a: hw * 0.93, r: 7.2, amarras: [-hw * 0.46, hw * 0.43], cor: misturar(corDaLona(c.m.lona), [255, 250, 236], 0.08), miolo: cor, sem: 3120 }
  L.sombras.push({ forma: porRolo(c, L, rolo), z: 11, forca: 0.26 })
  amarrarRolo(c, L, rolo)
})
