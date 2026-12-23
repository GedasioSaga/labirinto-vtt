/**
 * VERSÕES DA CADEIRA CAÍDA (22/12/2026): de lado, quebrada com as ripas soltas, e a banqueta. A de costas é a
 * `cadeiraTombada.ts`, com a cadeira em pé e as medidas. O id de cada uma é o que o mapa grava.
 */
import { misturar, type Rgb } from '../../../ruido'
import { cadeia, poligono, type Ponto } from '../formas'
import type { Cena, MaterialDaPeca } from '../motor'
import type { ContextoDoMovel, MontarMovel } from '../contexto'
import { noTamanho } from '../apoioDosLivrosEPapeis'
import { derrubar, ESCURO_DO_GASTO, lascaSolta, mioloDe, pau, porBlocos, porDeitado, type Bloco, type Ponto3 } from '../apoioDosMoveisGastos'
import { blocoDoAssento, blocosDaCadeira, blocosDoEncosto, INTEIRA, MEIO_POSTE, OLHO_DA_DEITADA, PARA_CIMA, PEGADA_DA_CADEIRA, type FeitioDaCadeira } from '../cadeiraTombada'

/** De lado, os postes de trás ficam na mesma largura dos da frente: é o quadro inteiro de um lado que encosta no chão. */
const DE_PERFIL: FeitioDaCadeira = { ...INTEIRA, atras: INTEIRA.larga }

/** De LADO: o perfil chapado no chão, o "h" que todo mundo reconhece, com o assento só na beira. */
const deLado: MontarMovel = (c, cena) => {
  noTamanho(c, cena, PEGADA_DA_CADEIRA, (nova) => {
    nova.corDoPiso = ESCURO_DO_GASTO
    porDeitado(c, nova, derrubar(blocosDaCadeira(DE_PERFIL, c, nova), { tomba: 0, rola: -Math.PI / 2, vira: -0.76 }), OLHO_DA_DEITADA)
  })
}

/** As lascas na ponta quebrada de um pau: farpas do miolo claro que passam do corte. `ponta` = 1 no fim, -1 no começo. */
function farpas(b: Bloco, ponta: 1 | -1, c: ContextoDoMovel): Bloco[] {
  const mat = mioloDe(c.m.madeira)
  const l = Math.hypot(...b.u)
  const em = (alem: number, v: number, w: number): Ponto3 => {
    const k = ponta * (1 + alem / l)
    return [b.c[0] + b.u[0] * k + b.v[0] * v + b.w[0] * w, b.c[1] + b.u[1] * k + b.v[1] * v + b.w[1] * w, b.c[2] + b.u[2] * k + b.v[2] * v + b.w[2] * w]
  }
  const grossa = Math.hypot(...b.v)
  return [[1.5, -0.6], [2.8, 0], [0.9, 0.62]].map(([alem, v], i) => pau(em(-0.8, v, 0), em(alem, v, 0), grossa * 0.42, 0.8, b.v, { mat, sem: 40 + i, tom: 0.92, semSombra: true, sobe: 0.4 }))
}

/** Um pau deitado no chão, com o meio em `(x, y)`, no rumo `ang`: uma perna, ou a ripa de meia largura `ml`. */
function noChao(c: ContextoDoMovel, x: number, y: number, l: number, ang: number, sem: number, ml = MEIO_POSTE, mg = MEIO_POSTE): Bloco {
  const [dx, dy] = [(Math.cos(ang) * l) / 2, (Math.sin(ang) * l) / 2]
  return pau([x - dx, y - dy, mg], [x + dx, y + dy, mg], ml, mg, [-dy, dx, 0], { mat: c.m.madeira, sem })
}

/** O que aparece pelo rasgo: o escuro levantado debaixo da palha, que não vira um furo preto, ou o enchimento do estofado. */
const FUNDO_DO_RASGO: Rgb = [0x68, 0x52, 0x3b]
const ENCHIMENTO: Rgb = [0xcf, 0xc0, 0x9e]
/**
 * O rasgo é uma FENDA comprida, que abre na beira da frente do assento e corre até quase o fundo, afinando: palha e
 * pano se rompem assim, de onde arrebentou a borda. Um buraco no meio, de qualquer contorno, virava um desenho (uma
 * estrela, uma letra, um naipe de baralho).
 */
const RASGO: readonly Ponto[] = [
  [1.4, 9.4], [1.1, 6.8], [-0.2, 5.2], [0.1, 2.9], [-1.3, 0.5], [-1.5, -1.7], [-3, -3.8], [-3.4, -5.8], [-4.8, -7.8],
  [-2.3, -5.9], [-1.2, -3.6], [0.4, -1.4], [1.2, 0.8], [2.9, 2.7], [3.4, 4.9], [5.2, 6.6], [6.6, 9.4],
]
/** Os fios que ainda atravessam a fenda, presos numa beira e soltos na outra. */
const FIOS_SOLTOS: readonly (readonly [Ponto, Ponto])[] = [[[0, 6.1], [3, 7.2]], [[3.2, 3.8], [1.2, 3.1]], [[-1.6, 0], [0.2, 0.5]]]
/** Num assento de tábua não há o que rasgar: ele racha ao comprido. */
const RACHA: readonly Ponto[] = [[-13, 1.6], [-7, 0.6], [-4, 2], [1, 0.8], [5, 2.2], [13, 1.4]]

/** O assento arrebentado: a palha ou o estofado aberto pela beira, ou a tábua rachada. */
function assentoRasgado(c: ContextoDoMovel, cena: Cena): Bloco {
  const inteiro = blocoDoAssento(ARREBENTADA, c, cena)
  const { classe, rgb } = c.m.assento
  return {
    ...inteiro,
    enfeite: (face) => {
      inteiro.enfeite?.(face)
      if (face.qual !== 'w+') return
      const o = { tabua: 0, bisel: 0, contorno: 0, tom: face.tom }
      const nele = (pontos: readonly Ponto[]): Ponto[] => pontos.map(([a, b]) => face.ponto(a, b))
      if (classe === 'madeira') {
        cena.partes.push(c.peca(cadeia(nele(RACHA), 0.55), { classe: 'liso', rgb: FUNDO_DO_RASGO }, { ...o, tom: face.tom * 0.8 }))
        return
      }
      cena.partes.push(c.peca(poligono(nele(RASGO)), { classe: 'liso', rgb: classe === 'tecido' ? ENCHIMENTO : FUNDO_DO_RASGO }, { ...o, recesso: { k: 1.2, forca: 0.3 } }))
      if (classe === 'tecido') return
      const fio: MaterialDaPeca = { classe: 'liso', rgb: misturar(rgb, [0x96, 0x7c, 0x52], 0.45) }
      for (const solto of FIOS_SOLTOS) cena.partes.push(c.peca(cadeia(nele(solto), 0.6), fio, { ...o, bisel: 0.2 }))
    },
  }
}

/** O espaço (px) da quebrada: os pedaços em volta pedem um pouco mais que a cadeira inteira. */
const PEGADA_DA_QUEBRADA = [47, 40.3] as const
/** A que se arrebentou é mais baixa que a inteira: chapada, com o assento de face, ela ainda deixa lugar para os pedaços. */
const ARREBENTADA: FeitioDaCadeira = { larga: 13.2, atras: 13.2, funda: 12.2, assento: 14.2, encosto: 30, reclina: 3.2, travessas: [[18.7, 1.7], [23.3, 1.7], [27.9, 2.2]] }

/**
 * QUEBRADA: a cadeira que alguém arrebentou no chão. O assento caiu chapado, de palha rasgada para cima, e o encosto
 * abriu para trás, torto, com um poste partido e uma travessa a menos; as pernas, a travessa e as lascas ficaram em
 * volta. Chapada assim, a palha e a escadinha do encosto ainda dizem "cadeira"; de bruços, era um monte de paus.
 */
const quebrada: MontarMovel = (c, cena) => {
  noTamanho(c, cena, PEGADA_DA_QUEBRADA, (nova) => {
    nova.corDoPiso = ESCURO_DO_GASTO
    const mat = c.m.madeira
    const assento = derrubar([assentoRasgado(c, nova)], { tomba: 0.12, rola: -0.1, vira: -1.36, x: 4.8, y: 0.2 })
    const inteiro = blocosDoEncosto(ARREBENTADA, mat, [ARREBENTADA.assento - 1, ARREBENTADA.assento + 4], 1)
    const encosto = derrubar([...inteiro, ...farpas(inteiro[1], -1, c)], { tomba: 1.52, rola: 0, vira: -1.98, x: -10, y: 0.8 })
    const pernas = [noChao(c, 13.6, -11.6, 15, 0.82, 51), noChao(c, 14.4, 14.6, 14, -0.42, 52), noChao(c, -9.6, -15.6, 13, 0.2, 53)]
    // Uma perna e a ripa caíram por cima do resto: todas em volta, pareciam a moldura de um quadro.
    const [porCima, ...emVolta] = pernas.map((p) => [p, ...farpas(p, -1, c)])
    const ripa = noChao(c, -9.4, 12.4, 20, -0.5, 54, 1.7, 0.9)
    const erguidos = [...porCima, ripa, ...farpas(ripa, 1, c)].map((b): Bloco => ({ ...b, c: [b.c[0], b.c[1], b.c[2] + 4.5] }))
    porBlocos(c, nova, [...emVolta.flat(), ...encosto, ...assento, ...erguidos])
    const claro = { ...mat, rgb: misturar(mat.rgb, mioloDe(mat).rgb, 0.55) }
    for (const [x, y, l, ang] of [[20.2, 4, 5, 1.2], [3.4, 17.4, 4.4, 0.5], [2.4, -16.6, 3.8, -0.5]]) lascaSolta(c, nova, x, y, l, ang, claro)
  })
}

// ---------- a banqueta ----------

/** O espaço (px) em que a banqueta foi medida: baixa, ela enche melhor a pegada que a cadeira. */
const PEGADA_DA_BANQUETA = [41, 35.2] as const
const RAIO_DO_ASSENTO = 11.5
const ALTO_DA_BANQUETA = 20
/** De onde a perna sai, debaixo do assento, e onde ela pisa: as três se abrem. */
const PERNA_EM_CIMA = 6.4
const PERNA_NO_CHAO = 13.6
const TRAVESSA_EM = 0.4
/** Deitada, ela descansa em duas pernas, e a terceira sobra em cima, no meio delas: por isso as três se veem em leque. */
const PERNAS: readonly number[] = [Math.PI / 2, (Math.PI * 7) / 6, (Math.PI * 11) / 6]

function blocosDaBanqueta(c: ContextoDoMovel): Bloco[] {
  const mat = c.m.madeira
  const naPerna = (ang: number, t: number): Ponto3 => {
    const r = PERNA_NO_CHAO + (PERNA_EM_CIMA - PERNA_NO_CHAO) * t
    return [Math.cos(ang) * r, Math.sin(ang) * r, ALTO_DA_BANQUETA * t]
  }
  const blocos: Bloco[] = []
  PERNAS.forEach((ang, i) => {
    blocos.push(pau(naPerna(ang, 0), naPerna(ang, 1), 1.7, 1.7, [-Math.sin(ang), Math.cos(ang), 0], { mat, sem: 60 + i, tom: 0.98 }))
    blocos.push(pau(naPerna(ang, TRAVESSA_EM), naPerna(PERNAS[(i + 1) % 3], TRAVESSA_EM), 1, 1, PARA_CIMA, { mat, sem: 64 + i, tom: 0.92 }))
  })
  blocos.push({ c: [0, 0, ALTO_DA_BANQUETA + 1], u: [RAIO_DO_ASSENTO, 0, 0], v: [0, RAIO_DO_ASSENTO, 0], w: [0, 0, 1], mat, sem: 68, tom: 1.05, redondo: true })
  return blocos
}

/** BANQUETA caída: o tampo de quina, uma elipse bem fina, e as três pernas abertas para o outro lado, rentes ao chão. */
const banqueta: MontarMovel = (c, cena) => {
  noTamanho(c, cena, PEGADA_DA_BANQUETA, (nova) => {
    nova.corDoPiso = ESCURO_DO_GASTO
    porDeitado(c, nova, derrubar(blocosDaBanqueta(c), { tomba: 1.38, rola: 0, vira: -0.86 }), OLHO_DA_DEITADA)
  })
}

export const versoesDaCadeiraTombada: Readonly<Record<string, MontarMovel>> = { deLado, quebrada, banqueta }
