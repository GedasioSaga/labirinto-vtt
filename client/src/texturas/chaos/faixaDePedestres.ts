import { empacotar, fbm, hash, luz, misturar, passoSuave, rgb, valor, type Rgb } from '../ruido'

/**
 * FAIXA DE PEDESTRES (lote L11 do plano de arte por tema, 28/11/2026, `docs/design/arte-temas/PLANO.md`; tema Cidade
 * moderna; cartão "Rua e calçada"): a zebra pintada no asfalto. O piche, a brita e os furinhos são os do Asfalto com
 * faixa (`asfaltoFaixa.ts`, mesmos tons e escalas), para a faixa encostar na pista sem emenda de cor; por cima, as
 * BARRAS de tinta branca velha, uma por casa, centradas na casa (a barra cai no meio da casa e o vão na linha da
 * grade), com a borda que treme, o gasto largo de pneu e sol e a tinta que soltou da brita.
 *
 * As barras correm ao comprido do trânsito, como na rua de verdade: na forma de partida elas ficam DEITADAS (a pista
 * do Asfalto com faixa corre deitada, e o pedestre atravessa de cima para baixo pisando barra e vão); a forma EM PÉ é
 * o mesmo ladrilho de lado, para a rua que corre de cima para baixo. O mestre pinta a faixa na largura da travessia:
 * a barra acaba onde a pintura acaba.
 *
 * A tinta é encardida de propósito (luz ~0,5 sobre o piche de ~0,28): o portão da biblioteca (`embutidas.test.ts`,
 * desvio da luz até 0,09) não deixa duas cores de meio a meio se afastarem mais que isso, e é o mesmo contraste
 * contido dos tabuleiros. A barra ocupa ~40% da casa e o gasto tira mais um pouco.
 */

const CASAS = 8
/** O piche, a brita clara e o furinho fundo: os do Asfalto com faixa. */
const ASFALTO: Rgb = rgb('#46474a')
const BRITA: Rgb = rgb('#6c6b67')
const FURO: Rgb = rgb('#2e2f31')
/** A tinta: branco de rua velho, cinza-creme encardido pelo pneu (nada de branco de papel). */
const TINTA: Rgb = rgb('#7f7e78')
/** A sujeira que o pneu deixa na tinta: o piche esfregado por cima dela. */
const ENCARDIDO: Rgb = rgb('#5f5f5c')

/** A brita e os furinhos (as do Asfalto com faixa): período do ruído e quanto cobrem. */
const BRITA_ESCALA = 256
const BRITA_FORCA = 0.4
const FURO_ESCALA = 224
const FURO_FORCA = 0.36
const GRAO_ESCALA = 480
const GRAO = 0.03

/**
 * A barra: meia largura (casas), a borda macia (uns 2 px no ladrilho de 1024), o tremor da borda (casas) e o quanto
 * a tinta cobre no máximo (velha, nunca opaca).
 */
const BARRA = { meia: 0.2, macio: 0.018, tremor: 0.014, cobre: 0.92 } as const
/**
 * O gasto: a falha larga (no ruído de 0 a 1, onde começa e acaba), o a mais de uma barra mais gasta que a outra, e a
 * tinta que soltou da brita (só a pontinha da pedra aparece).
 */
const FALHA = { de: 0.56, ate: 0.86, aMais: 0.12 } as const
const SOLTA = { de: 0.58, ate: 0.88, forca: 0.45 } as const
/** O encardido do meio da barra (onde o pneu passa mais) e as manchas de sujeira largas. */
const ENCARDIDO_FORCA = 0.3

function naVolta(t: number): number {
  return t - Math.floor(t)
}

/** O asfalto liso, sem remendo (a faixa é pintada em asfalto bom), no ponto (uu, vv) do ladrilho. */
function asfalto(uu: number, vv: number): { c: Rgb; brita: number; furo: number; grao: number; sol: number } {
  const brita = passoSuave(0.38, 0.7, fbm(uu, vv, BRITA_ESCALA, 1, 2601))
  const furo = passoSuave(-0.42, -0.7, fbm(uu, vv, FURO_ESCALA, 1, 2602))
  let c = misturar(ASFALTO, BRITA, brita * BRITA_FORCA)
  c = misturar(c, FURO, furo * FURO_FORCA)
  const sol = fbm(uu, vv, 4, 3, 2603) * 0.045
  const oleo = passoSuave(0.55, 0.9, fbm(uu, vv, 10, 2, 2604) * 0.5 + 0.5) * 0.05
  const grao = (valor(uu * GRAO_ESCALA, vv * GRAO_ESCALA, GRAO_ESCALA, 2605) - 0.5) * GRAO
  return { c: luz(c, sol - oleo + grao), brita, furo, grao, sol }
}

/**
 * A cor da faixa no ponto (uu, vv) do ladrilho: as barras atravessam `vv` (a barra corre ao comprido de `uu`). A forma
 * em pé chama com u e v trocados: o mesmo ladrilho, de lado.
 */
function faixa(uu: number, vv: number): number {
  const a = asfalto(uu, vv)
  const y = vv * CASAS
  const barra = Math.floor(y)
  const fora = Math.abs(y - barra - 0.5)
  if (fora > BARRA.meia + BARRA.macio + BARRA.tremor * 2) return empacotar(a.c)
  const tremor = fbm(uu, vv, 64, 2, 2610) * BARRA.tremor
  const lado = passoSuave(BARRA.meia + BARRA.macio, BARRA.meia - BARRA.macio, fora + tremor)
  if (lado <= 0) return empacotar(a.c)
  // O gasto: falhas largas (uma barra mais gasta que a outra) e a tinta que soltou da brita e do furinho.
  const aMais = hash(barra, 0, 2611) * FALHA.aMais
  const falha = passoSuave(FALHA.de - aMais, FALHA.ate - aMais, fbm(uu, vv, 14, 3, 2612) * 0.5 + 0.5)
  const solta = passoSuave(SOLTA.de, SOLTA.ate, valor(uu * 160, vv * 160, 160, 2613)) * SOLTA.forca
  const cobre = lado * (1 - falha) * (1 - solta) * (1 - a.furo * 0.6) * (1 - a.brita * 0.2) * BARRA.cobre
  // A tinta: o tom de cada barra, o encardido do pneu e o mesmo sol do piche.
  const sujeira = passoSuave(0.2, 0.9, fbm(uu, vv, 8, 2, 2614) * 0.5 + 0.5) * ENCARDIDO_FORCA
  let tinta = misturar(TINTA, ENCARDIDO, sujeira)
  tinta = luz(tinta, (hash(barra, 1, 2615) - 0.5) * 0.04 + a.grao * 1.4 + a.sol * 0.5)
  return empacotar(misturar(a.c, tinta, cobre))
}

/** FAIXA DE PEDESTRES com as barras deitadas (para a rua que corre de lado, a do Asfalto com faixa). */
export function texturaFaixaDePedestres(u: number, v: number): number {
  return faixa(naVolta(u), naVolta(v))
}

/** FAIXA DE PEDESTRES com as barras em pé (para a rua que corre de cima para baixo): o mesmo ladrilho, de lado. */
export function texturaFaixaDePedestresEmPe(u: number, v: number): number {
  return faixa(naVolta(v), naVolta(u))
}
