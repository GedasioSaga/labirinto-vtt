/**
 * TAPETE REDONDO com franja (22/12/2026): o disco de pano de uma cor só, de 1 a 3,6 casas, que fica meio debaixo da
 * cama, da mesa ou do braseiro.
 *
 * DE CIMA é o disco com dois fios claros a um décimo de casa da beira e a franja curta, risquinho por risquinho, em
 * toda a volta. O meio é liso: quem o faz ler como pano são as ondas mansas de luz, que perto da beira viram
 * ondulação (o tapete redondo nunca assenta inteiro). A 25% de zoom sobra o disco da cor do tecido com um aro claro por
 * dentro e a beira peluda.
 *
 * Difere do tapete na forma Redondo (`tapete.ts`), que tem a borda escura, o losango no meio e nenhuma franja. As outras
 * versões (de trança, com o sol, com a lua) moram em `versoes/tapeteRedondoVersoes.ts` e nascem deste mesmo disco.
 *
 * Material: `tecido`. A franja sai do mesmo tecido, puxada para o creme: franja branca sumia na laje clara.
 */
import type { Rgb } from '../../ruido'
import { elipse, type Forma } from './formas'
import { ruido, type Cena, type Textura } from './motor'
import type { ContextoDoMovel, MontarMovel } from './contexto'
import { assentarPano, beiraMole, escuroDoPano, luzDoPano, luzDosVincos, PASSO_DA_FRANJA, pintarFiletes, pintarFranja, tonsDoPano, VOLTA, type Filete, type TonsDoPano, type Vinco } from './apoioDosTapetes'

/** Quanto a franja sai do corpo (px); no tapete miúdo ela encolhe com o raio. */
const FRANJA = 6.2
const FRANJA_DO_RAIO = 0.12
const FILETES: readonly Filete[] = [
  { a: 5.4, meia: 0.75, forca: 0.95 },
  { a: 8.4, meia: 0.5, forca: 0.7 },
]
/** Quanto a beira sai do círculo (px, de ponta a ponta). */
const MOLEZA = 1

export interface DiscoDoTapete {
  readonly corpo: Forma
  readonly tons: TonsDoPano
  /** Os meios eixos do corpo, sem a franja (px), e o menor deles. */
  readonly rx: number
  readonly ry: number
  readonly raio: number
}

/** A sombra, a franja (se houver) e a medida do disco: o começo de todas as versões. */
export function comecarDisco(c: ContextoDoMovel, cena: Cena, comFranja: boolean): DiscoDoTapete {
  const tons = tonsDoPano(c.m.tecido.rgb)
  const franja = comFranja ? Math.min(FRANJA, Math.min(c.hw, c.hh) * FRANJA_DO_RAIO) : 0.6
  const rx = c.hw - franja
  const ry = c.hh - franja
  const raio = Math.min(rx, ry)
  const corpo = beiraMole(elipse(0, 0, rx, ry), comFranja ? MOLEZA : MOLEZA / 2, 3)
  cena.corDoPiso = escuroDoPano(c.m.tecido.rgb)
  assentarPano(cena, corpo)
  if (comFranja) cena.partes.push(c.peca(elipse(0, 0, c.hw, c.hh), { classe: 'liso', rgb: tons.franja }, { bisel: 0, contorno: 0, textura: texFranjaEmVolta(corpo, franja, raio) }))
  return { corpo, tons, rx, ry, raio }
}

function texFranjaEmVolta(corpo: Forma, comprimento: number, raio: number): Textura {
  const voltas = Math.round((VOLTA * raio) / PASSO_DA_FRANJA)
  return (_u, _v, x, y, _p, s, S) => {
    const fora = corpo.d(x, y)
    pintarFranja(s, fora, (Math.atan2(y, x) / VOLTA) * voltas * PASSO_DA_FRANJA, comprimento, voltas, 5, S)
  }
}

/** Os vincos do redondo, em frações do raio: dois, longe do meio, para não riscar o emblema. */
function vincosDoDisco(raio: number): readonly Vinco[] {
  return [
    { x: raio * 0.42, y: raio * 0.5, rumo: -0.72, comprimento: raio * 1.2, largura: 3.4, forca: 0.17 },
    { x: -raio * 0.62, y: raio * 0.2, rumo: 1.2, comprimento: raio * 0.8, largura: 2.6, forca: 0.1 },
  ]
}

/** Onde a ondulação da beira começa, em fração do raio. */
const COMECO_DA_ONDULACAO = 0.5

/** O pano do disco: os filetes pela distância à beira e a ondulação de quem não assentou. */
export function texDoDisco(d: DiscoDoTapete, filetes: readonly Filete[], enfeite?: (x: number, y: number, dentro: number, s: Float32Array, S: number) => void): Textura {
  const vincos = vincosDoDisco(d.raio)
  return (_u, _v, x, y, p, s, S) => {
    const dentro = -d.corpo.d(x, y)
    pintarFiletes(s, filetes, d.tons.fio, dentro, ruido(x * 0.5, y * 0.5), S)
    if (enfeite !== undefined) enfeite(x, y, dentro, s, S)
    const r = Math.hypot(x / d.rx, y / d.ry)
    const beira = r <= COMECO_DA_ONDULACAO ? 0 : (r - COMECO_DA_ONDULACAO) / (1 - COMECO_DA_ONDULACAO)
    const onda = r > 0 ? ruido((x / d.rx / r) * 2.3 + 9, (y / d.ry / r) * 2.3 + 4) * 0.3 * beira * beira : 0
    s[3] += luzDoPano(x, y, p.semente, S) + luzDosVincos(vincos, x, y) + onda
  }
}

/** O corpo de pano na cena, com a textura que a versão pedir. */
export function porCorpoDoDisco(c: ContextoDoMovel, cena: Cena, d: DiscoDoTapete, textura: Textura, rgb: Rgb = d.tons.campo): void {
  cena.partes.push(c.peca(d.corpo, { classe: 'liso', rgb }, { bisel: 1.5, contorno: 0.16, textura }))
}

export const montarTapeteRedondo: MontarMovel = (c, cena) => {
  const d = comecarDisco(c, cena, true)
  porCorpoDoDisco(c, cena, d, texDoDisco(d, FILETES))
}
