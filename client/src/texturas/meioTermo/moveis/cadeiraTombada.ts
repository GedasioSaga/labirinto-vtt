/**
 * CADEIRA CAÍDA (22/12/2026): a cadeira comum no chão, para a briga, a fuga e o saque. Aqui a de COSTAS; as outras
 * (de lado, quebrada, a banqueta) moram em `versoes/cadeiraTombadaVersoes.ts`.
 *
 * DE CIMA uma cadeira em pé é um quadrado de palha com uma travessa; caída, ela mostra o que nunca se vê: o encosto
 * inteiro, de travessas, deitado para um lado, o assento de quina no meio e as quatro pernas para o outro, duas no
 * chão e duas no ar, cada uma com a sombra na altura dela. A 25% de zoom lê a escadinha do encosto, a faixa clara da
 * palha e as pernas de fora: é o que a separa da cadeira em pé e de um caixote.
 *
 * É a mesma cadeira do catálogo (a madeira e o assento são os mesmos lugares de material), montada em pé em blocos e
 * derrubada por conta (`apoioDosMoveisGastos.ts`): por isso as pernas, o assento e o encosto combinam entre si.
 */
import { misturar, type Rgb } from '../../ruido'
import { poligono } from './formas'
import { texturaDaClasse, type Cena, type MaterialDaPeca, type Textura } from './motor'
import type { ContextoDoMovel, MontarMovel } from './contexto'
import { noTamanho } from './apoioDosLivrosEPapeis'
import { derrubar, ESCURO_DO_GASTO, naFace, pau, porBlocos, type Bloco, type Face, type FeitioDoPau, type Ponto3 } from './apoioDosMoveisGastos'

/** O espaço (px) em que as medidas abaixo foram feitas: a cadeira deitada encolhe junto com a pegada, que parte de 0,7 x 0,6 casa. */
export const PEGADA_DA_CADEIRA = [45.4, 38.9] as const

// ---------- a cadeira em pé (px do protótipo) ----------

/** Meia largura, meia fundura, o alto do assento e o do encosto: mais baixa que a de verdade, para deitar inteira na pegada com o assento do tamanho do da cadeira em pé. */
const LARGA = 13.2
const FUNDA = 12.2
export const ASSENTO = 14.2
const ENCOSTO = 30
/** Quanto o encosto se deita para trás e quanto os postes entram da beira. */
const RECLINA = 3.2
const RECUO = 1.8
export const MEIO_POSTE = 1.8
/** O alto de cada travessa do encosto e meia largura dela: a de cima é a mais larga. */
const TRAVESSAS: readonly (readonly [number, number])[] = [[18.7, 1.7], [23.3, 1.7], [27.9, 2.2]]

export const PARA_CIMA: Ponto3 = [0, 0, 1]
export const DE_LADO: Ponto3 = [1, 0, 0]
/** O meio dos postes, da frente e de trás. */
export const [PX, PY] = [LARGA - RECUO, FUNDA - RECUO]

/** Um ponto no plano do encosto, que se deita para trás do assento para cima. */
export const noEncosto = (x: number, z: number): Ponto3 => [x, -PY - (RECLINA * (z - ASSENTO)) / (ENCOSTO - ASSENTO), z]

const SOMBRA_DA_PALHA: Rgb = [0x7c, 0x62, 0x40]
/** A palha do assento é mais apagada que a da cadeira em pé: de quina, a luz a pega em cheio. */
const PALHA_APAGADA: Rgb = [0xb8, 0xa0, 0x78]

/** Quanto da trama do motor fica no assento: inteira, a palha pequena e de quina virava tijolinho. */
const TRAMA_MANSA = 0.5

/** Quanto o quadro do assento aparece em volta da palha e do estofado (px). */
const QUADRO_DA_PALHA = 2.8
const QUADRO_DO_ESTOFO = 1.5

/** O assento: o quadro de madeira com a palha trançada (por baixo, a mesma trama no escuro) ou a almofada do estofado. */
export function assentoDePalha(c: ContextoDoMovel, cena: Cena, palha: MaterialDaPeca): (face: Face) => void {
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

/** O encosto, em blocos: `postes` = de onde parte cada um (px do chão); `falta` = a travessa que se soltou. */
export function blocosDoEncosto(mat: MaterialDaPeca, postes: readonly [number, number] = [ASSENTO, ASSENTO], falta = -1): Bloco[] {
  const travessas = TRAVESSAS.map(([z, ml], i) => pau(noEncosto(-PX, z), noEncosto(PX, z), ml, 0.8, PARA_CIMA, { mat, sem: 16 + i, tom: 1.06 }))
  return [
    ...[-PX, PX].map((x, i) => pau(noEncosto(x, postes[i]), noEncosto(x, ENCOSTO), MEIO_POSTE, MEIO_POSTE, DE_LADO, { mat, sem: 12, tom: 1.03 })),
    ...travessas.filter((_, i) => i !== falta),
  ]
}

/** O assento, na altura dele. */
export function blocoDoAssento(c: ContextoDoMovel, cena: Cena): Bloco {
  return { c: [0, 0, ASSENTO], u: [LARGA, 0, 0], v: [0, FUNDA, 0], w: [0, 0, 1.5], mat: c.m.madeira, sem: 20, enfeite: assentoDePalha(c, cena, c.m.assento) }
}

/** A cadeira em pé, em blocos: o encosto fica para o lado de `-y`. */
export function blocosDaCadeira(c: ContextoDoMovel, cena: Cena): Bloco[] {
  const mat = c.m.madeira
  const poste = (a: Ponto3, b: Ponto3, o: Omit<FeitioDoPau, 'mat'>): Bloco => pau(a, b, MEIO_POSTE, MEIO_POSTE, DE_LADO, { mat, ...o })
  const blocos: Bloco[] = []
  for (const x of [-PX, PX]) {
    blocos.push(poste([x, -PY, 0], [x, -PY, ASSENTO], { sem: 11, tom: 0.98 }))
    blocos.push(poste([x, PY, 0], [x, PY, ASSENTO], { sem: 13, tom: 0.98 }))
    blocos.push(pau([x, -PY, 5.5], [x, PY, 5.5], 1, 1, PARA_CIMA, { mat, sem: 14, tom: 0.92, semSombra: true }))
  }
  blocos.push(pau([-PX, PY, 8.2], [PX, PY, 8.2], 1, 1, PARA_CIMA, { mat, sem: 15, tom: 0.92 }), ...blocosDoEncosto(mat), blocoDoAssento(c, cena))
  return blocos
}

export const montarCadeiraTombada: MontarMovel = (c, cena) => {
  noTamanho(c, cena, PEGADA_DA_CADEIRA, (nova) => {
    nova.corDoPiso = ESCURO_DO_GASTO
    porBlocos(c, nova, derrubar(blocosDaCadeira(c, nova), { tomba: 1.22, rola: -0.24, vira: -1.4, x: -0.9 }))
  })
}
