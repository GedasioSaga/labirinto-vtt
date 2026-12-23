/**
 * CADEIRA CAÍDA (22/12/2026, refeita em 23/12/2026): a cadeira comum no chão, para a briga, a fuga e o saque. Aqui a de
 * COSTAS; as outras (de lado, quebrada, a banqueta) moram em `versoes/cadeiraTombadaVersoes.ts`.
 *
 * DE CIMA uma cadeira em pé é um quadrado de palha com uma travessa; caída, ela mostra o que nunca se vê: o encosto
 * chapado no chão, com a escadinha de travessas, a beira do assento, que ficou de quina, e do outro lado as duas pernas
 * que sobraram por cima. A 25% de zoom lê a escadinha, a faixa clara da palha e as pernas curtas.
 *
 * O contorno dela é o de uma cadeira EM PÉ vista de frente. Três coisas dizem que ela está no chão, em qualquer giro: a
 * face do assento não aparece (só a beira), a sombra encosta em tudo de ponta a ponta (`porDeitado`) e ela cai torta,
 * nunca alinhada com a grade.
 *
 * É a mesma cadeira do catálogo (a madeira e o assento são os mesmos lugares de material), montada em pé em blocos e
 * derrubada por conta (`apoioDosMoveisGastos.ts`): por isso as pernas, o assento e o encosto combinam entre si.
 */
import { misturar, type Rgb } from '../../ruido'
import { poligono } from './formas'
import { texturaDaClasse, type Cena, type MaterialDaPeca, type Textura } from './motor'
import type { ContextoDoMovel, MontarMovel } from './contexto'
import { noTamanho, traco } from './apoioDosLivrosEPapeis'
import { derrubar, ESCURO_DO_GASTO, faceInteira, naFace, pau, porDeitado, type Bloco, type Face, type FeitioDoPau, type Ponto3 } from './apoioDosMoveisGastos'

/** O espaço (px) em que as medidas abaixo foram feitas: a cadeira deitada encolhe junto com a pegada, que parte de 0,7 x 0,6 casa. */
export const PEGADA_DA_CADEIRA = [48.8, 41.8] as const

// ---------- a cadeira em pé (px do protótipo) ----------

/** As medidas de uma cadeira em pé. */
export interface FeitioDaCadeira {
  /** Meia largura do assento, meia distância entre os postes de trás (de fora a fora) e meia fundura. */
  readonly larga: number
  readonly atras: number
  readonly funda: number
  /** O alto do assento e o do encosto. */
  readonly assento: number
  readonly encosto: number
  /** Quanto o encosto se deita para trás. */
  readonly reclina: number
  /** O alto de cada travessa do encosto e meia largura dela: a de cima é a mais larga. */
  readonly travessas: readonly (readonly [number, number])[]
}

/** A INTEIRA, que se vê deitada rente: encosto comprido, pernas curtas e, atrás, um nada mais estreita, como a de verdade. */
export const INTEIRA: FeitioDaCadeira = { larga: 11.8, atras: 10.8, funda: 11, assento: 15.4, encosto: 38, reclina: 3.4, travessas: [[21.6, 1.7], [28.2, 1.7], [35, 2.3]] }

/** Quanto os postes entram da beira do assento, e a meia grossura deles. */
const RECUO = 1.8
export const MEIO_POSTE = 1.8

export const PARA_CIMA: Ponto3 = [0, 0, 1]
const DE_LADO: Ponto3 = [1, 0, 0]

/** Um ponto no plano do encosto, que se deita para trás do assento para cima. */
const noEncosto = (f: FeitioDaCadeira, x: number, z: number): Ponto3 => [x, RECUO - f.funda - (f.reclina * (z - f.assento)) / (f.encosto - f.assento), z]

/** O encosto, em blocos: `postes` = de onde parte cada um (px do chão); `falta` = a travessa que se soltou. */
export function blocosDoEncosto(f: FeitioDaCadeira, mat: MaterialDaPeca, postes: readonly [number, number] = [f.assento, f.assento], falta = -1): Bloco[] {
  const px = f.atras - RECUO
  const travessas = f.travessas.map(([z, ml], i) => pau(noEncosto(f, -px, z), noEncosto(f, px, z), ml, 0.8, PARA_CIMA, { mat, sem: 16 + i, tom: 1.06 }))
  return [
    ...[-px, px].map((x, i) => pau(noEncosto(f, x, postes[i]), noEncosto(f, x, f.encosto), MEIO_POSTE, MEIO_POSTE, DE_LADO, { mat, sem: 12, tom: 1.03 })),
    ...travessas.filter((_, i) => i !== falta),
  ]
}

/** Quanto a perna da frente passa do assento: a ponta dela aparece na quina. */
const PONTA_DA_PERNA = 1.6
/** O alto da travessa entre as pernas da frente e o da que liga a perna de trás à da frente. */
const TRAVESSA_DA_FRENTE = 6.6
const TRAVESSA_DO_LADO = 6

/** A cadeira em pé, em blocos: o encosto fica para o lado de `-y`. */
export function blocosDaCadeira(f: FeitioDaCadeira, c: ContextoDoMovel, cena: Cena): Bloco[] {
  const mat = c.m.madeira
  const [naFrente, atras, py] = [f.larga - RECUO, f.atras - RECUO, f.funda - RECUO]
  const poste = (a: Ponto3, b: Ponto3, o: Omit<FeitioDoPau, 'mat'>): Bloco => pau(a, b, MEIO_POSTE, MEIO_POSTE, DE_LADO, { mat, ...o })
  const blocos: Bloco[] = []
  for (const lado of [-1, 1]) {
    blocos.push(
      poste([lado * atras, -py, 0], [lado * atras, -py, f.assento], { sem: 11, tom: 0.98 }),
      poste([lado * naFrente, py, 0], [lado * naFrente, py, f.assento + PONTA_DA_PERNA], { sem: 13, tom: 1 }),
      pau([lado * atras, -py, TRAVESSA_DO_LADO], [lado * naFrente, py, TRAVESSA_DO_LADO], 1, 1, PARA_CIMA, { mat, sem: 14, tom: 0.92 }),
    )
  }
  blocos.push(pau([-naFrente, py, TRAVESSA_DA_FRENTE], [naFrente, py, TRAVESSA_DA_FRENTE], 1, 1, PARA_CIMA, { mat, sem: 15, tom: 0.94 }))
  return [...blocos, ...blocosDoEncosto(f, mat), assentoDeQuina(f, c, cena)]
}

// ---------- o assento ----------

const SOMBRA_DA_PALHA: Rgb = [0x7c, 0x62, 0x40]
/** A palha do assento é mais apagada que a da cadeira em pé: de quina, a luz a pega em cheio. */
const PALHA_APAGADA: Rgb = [0xb8, 0xa0, 0x78]

/** Quanto da trama do motor fica no assento: inteira, a palha pequena e de quina virava tijolinho. */
const TRAMA_MANSA = 0.5

/** Quanto o quadro do assento aparece em volta da palha e do estofado (px). */
const QUADRO_DA_PALHA = 2.8
const QUADRO_DO_ESTOFO = 1.5

/** O assento visto pela face: o quadro de madeira com a palha trançada (por baixo, a mesma trama no escuro) ou a almofada do estofado. */
function assentoDePalha(c: ContextoDoMovel, cena: Cena, palha: MaterialDaPeca): (face: Face) => void {
  const trama = texturaDaClasse('palha')
  const mansa: Textura = (u, v, x, y, p, s, escala) => {
    trama?.(u, v, x, y, p, s, escala)
    s[3] *= TRAMA_MANSA
  }
  return (face) => {
    if (face.qual !== 'w+' && face.qual !== 'w-') return
    // O estofado tem fundo de tábua: por baixo só se vê a madeira.
    if (palha.classe === 'madeira' || (palha.classe === 'tecido' && face.qual === 'w-')) return
    const quadro = palha.classe === 'tecido' ? QUADRO_DO_ESTOFO : QUADRO_DA_PALHA
    const [a, b] = [face.a - quadro, face.b - quadro]
    const canto = [face.ponto(-a, -b), face.ponto(a, -b), face.ponto(a, b), face.ponto(-a, b)]
    if (palha.classe === 'tecido') {
      cena.partes.push(c.peca(poligono(canto), palha, { eixo: face.eixo, tabua: 0, bisel: 1.6, contorno: 0.12, tom: face.tom, semente: 31 }))
      return
    }
    const rgb = misturar(palha.rgb, face.qual === 'w-' ? SOMBRA_DA_PALHA : PALHA_APAGADA, face.qual === 'w-' ? 0.5 : 0.55)
    cena.partes.push(c.peca(poligono(canto), { classe: 'liso', rgb }, {
      eixo: face.eixo, tabua: 0, bisel: 0.4, contorno: 0.22, tom: face.tom, semente: 31, textura: palha.classe === 'palha' ? naFace(face, mansa) : undefined,
    }))
  }
}

/** Um fio da palha a cada tantos px da beira, e quanto a vala entre dois escurece. */
const PASSO_DO_FIO = 2.7
const VALA_DO_FIO = 0.26

/** O assento DE QUINA: da cadeira deitada só se vê a beira dele, com a palha dobrada por cima do quadro, fio a fio, ou o estofado. */
function beiraDoAssento(c: ContextoDoMovel, cena: Cena): (face: Face) => void {
  const { classe, rgb } = c.m.assento
  return (face) => {
    if (classe === 'madeira') return
    const fios: Textura = (_u, _v, x, y, _p, s, escala) => {
      const [ao] = face.dentro(x, y)
      const noFio = ao - PASSO_DO_FIO * Math.round(ao / PASSO_DO_FIO)
      s[3] -= VALA_DO_FIO * traco(noFio, 0.34, escala)
    }
    // A face de cima, quase em pé, é só o fio de sombra atrás da beira.
    const deCima = face.qual === 'w+' || face.qual === 'w-'
    const mat: MaterialDaPeca = classe === 'palha' ? { classe: 'liso', rgb: misturar(rgb, PALHA_APAGADA, 0.4) } : c.m.assento
    cena.partes.push(c.peca(faceInteira(face), mat, {
      eixo: face.eixo, tabua: 0, bisel: deCima ? 0 : 0.9, contorno: 0.14, tom: face.tom * (deCima ? 0.8 : 0.92), semente: 31, textura: classe === 'palha' ? fios : undefined,
    }))
  }
}

/** O assento, na altura dele, visto pela face. */
export function blocoDoAssento(f: FeitioDaCadeira, c: ContextoDoMovel, cena: Cena): Bloco {
  return { c: [0, 0, f.assento], u: [f.larga, 0, 0], v: [0, f.funda, 0], w: [0, 0, 1.5], mat: c.m.madeira, sem: 20, enfeite: assentoDePalha(c, cena, c.m.assento) }
}

/** O mesmo assento, para ser visto de quina: um pouco mais grosso, que é tudo o que aparece dele. */
function assentoDeQuina(f: FeitioDaCadeira, c: ContextoDoMovel, cena: Cena): Bloco {
  return { ...blocoDoAssento(f, c, cena), w: [0, 0, 2], enfeite: beiraDoAssento(c, cena) }
}

// ---------- a de costas ----------

/** O olho da cadeira deitada (px): mais longe que o da tombada, as pernas de baixo só espiam por dentro das de cima. */
export const OLHO_DA_DEITADA = 260

/** DE COSTAS: apoiada no alto do encosto e nos pés de trás, que é onde uma cadeira caída para trás descansa. */
export const montarCadeiraTombada: MontarMovel = (c, cena) => {
  noTamanho(c, cena, PEGADA_DA_CADEIRA, (nova) => {
    nova.corDoPiso = ESCURO_DO_GASTO
    porDeitado(c, nova, derrubar(blocosDaCadeira(INTEIRA, c, nova), { tomba: 1.47, rola: 0, vira: -1.04, x: -0.8, y: -0.7 }), OLHO_DA_DEITADA)
  })
}
