/**
 * O CANO DO TUBULÃO (14/12/2026): o corpo, os flanges e as sombras que todas as versões têm em comum, nas duas vistas e
 * nos quatro giros. Cada versão (`tubulao.ts`) entrega a planta dela e, se for o caso, um acréscimo: a roda da válvula,
 * a boca aberta, o rasgo, a solda do tê.
 */
import type { ContextoDoMovel } from '../contexto'
import type { Forma, Ponto } from '../formas'
import type { Cena, MaterialDaPeca, Sombra } from '../motor'
import { contornoDaCorrente, correnteDeTrechos, montarNasDuasVistas, naTela, sementeDoObjeto, sombraDaCorrente, uniaoDe, type Olhar, type PecaNaVista, type Trecho } from '../tubosEmDuasVistas'
import { PISO_DE_AMEIXA, texturaDaChapa, tonsDoMetalVelho, type Cinta, type PedidoDaChapa } from './chapa'
import { flangeNaVista, trechoDoFlange, type CoresDoCano, type Medidas, type Ponta } from './flange'

/** O cano já girado para a tela: é sobre ele que os acréscimos são desenhados. */
export interface CanoPronto {
  readonly trechos: readonly Trecho[]
  readonly m: Medidas
  readonly cores: CoresDoCano
  readonly corpo: MaterialDaPeca
  readonly flanges: MaterialDaPeca
  /** O lado da volta que aparece nas duas vistas (a frente na tela), em cada trecho. */
  readonly frente: (trecho: number) => 1 | -1
  readonly semente: number
}

/** O que uma versão põe além do cano. */
export interface Acrescimo {
  /** Peças no chão (debaixo do cano) e por cima dele. */
  readonly pecas?: (cano: CanoPronto, olhar: Olhar) => { readonly chao?: readonly PecaNaVista[]; readonly emCima?: readonly PecaNaVista[] }
  /** O que muda na pele do cano. */
  readonly naChapa?: (cano: CanoPronto) => PedidoDaChapa['porCima']
  readonly sombras?: (cano: CanoPronto) => readonly Sombra[]
}

/** O que cada versão diz do cano, em planta e no referencial do objeto (px). */
export interface Planta {
  /** Os pontos do eixo; onde ele dobra, a chapa é cortada em esquadria. */
  readonly eixo: readonly Ponto[]
  /** O ramal do tê: do meio do cano até a borda. */
  readonly ramal?: readonly [Ponto, Ponto]
  /** As pontas com flange. */
  readonly pontas: readonly Ponta[]
  /** A última ponta, cortada de viés (`Trecho.viesAte`): virada para o céu de cima, e na 3/4 também para quem olha. */
  readonly vies?: { readonly deCima: number; readonly naFrente: number }
  /** Onde passa cada cinta reta, em px a partir do começo do eixo (só no cano reto). */
  readonly cintasEm?: readonly number[]
  readonly remendoEm?: number
  readonly amassadoEm?: number
  readonly acrescimo?: Acrescimo
}

function girarPonta(p: Ponta, quartos: number): Ponta {
  const [x, y] = naTela(quartos, p.x, p.y)
  const [ox, oy] = naTela(quartos, p.ox, p.oy)
  return { x, y, ox: Math.round(ox), oy: Math.round(oy) }
}

/** O corte da última ponta numa das vistas. Na 3/4 ele recua também de través, e a boca sai em pé na tela, e não tombada. */
function corteDeVies(t: Trecho, vies: NonNullable<Planta['vies']>, olhar: Olhar): Trecho {
  return olhar === 0 ? { ...t, viesAte: vies.deCima } : { ...t, viesAte: vies.naFrente, tortoAte: vies.naFrente * t.ux }
}

/** Os trechos, as cintas e os anéis da chapa de uma planta já girada para a tela. */
function chapaDaPlanta(p: Planta, m: Medidas, olhar: Olhar): { trechos: Trecho[]; cintas: Cinta[]; aneis: (readonly [number, number])[] } {
  const corrente = correnteDeTrechos(p.eixo, m.raio, m.altura)
  if (p.ramal !== undefined) {
    const desde = 1000
    const ramal = correnteDeTrechos(p.ramal, m.raio, m.altura)[0]
    const tronco = corrente[0]
    return { trechos: [tronco, { ...ramal, desde }], cintas: [], aneis: [[0, tronco.comprimento], [desde + m.raio, desde + ramal.comprimento]] }
  }
  if (corrente.length > 1) {
    const cintas = corrente.flatMap((t) => (t.corteAte === undefined ? [] : [t.corteAte]))
    return { trechos: corrente, cintas, aneis: corrente.map((t) => [t.desde, t.desde + t.comprimento]) }
  }
  const t = p.vies === undefined ? corrente[0] : corteDeVies(corrente[0], p.vies, olhar)
  const em = p.cintasEm ?? []
  const l = m.larguraDoFlange
  const bordas = [l, ...em, t.comprimento - (p.vies === undefined ? l : 0)]
  return {
    trechos: [t],
    cintas: em.map((ao) => ({ x: t.ax + t.ux * ao, y: t.ay + t.uy * ao, mx: t.ux, my: t.uy })),
    aneis: bordas.slice(1).map((ate, i) => [bordas[i], ate]),
  }
}

/** A sombra do cano no chão: a larga, que cai para baixo à direita, e o escuro firme debaixo da barriga. */
function sombrasDoCano(trechos: readonly Trecho[], pontas: readonly Ponta[], m: Medidas): Sombra[] {
  const larga = (ts: readonly Trecho[]): Sombra => sombraDaCorrente(ts, m.altura, 8 * m.k, 0.32)
  const daBarriga = (t: Trecho): Sombra => ({
    forma: contornoDaCorrente([{ ...t, raio: 30 * m.k, corteDe: undefined, corteAte: undefined }], 0),
    z: 0,
    suave: 11 * m.k,
    forca: 0.46,
  })
  return [
    ...(trechos.some((t) => t.corteAte !== undefined) ? [larga(trechos)] : trechos.map((t) => larga([t]))),
    ...pontas.map((p) => larga([trechoDoFlange(p, m)])),
    ...trechos.map(daBarriga),
  ]
}

/** A frente na tela é o lado de y maior; num trecho de pé, o lado da sombra. */
function ladoDaFrente(t: Trecho): 1 | -1 {
  const dePe = Math.abs(t.ux) <= 0.1
  return (dePe ? t.uy > 0 : t.ux < 0) ? -1 : 1
}

/** Monta o cano da planta, nas duas vistas e em qualquer giro. */
export function montarCano(c: ContextoDoMovel, cena: Cena, m: Medidas, planta: Planta): void {
  const cores: CoresDoCano = { corpo: tonsDoMetalVelho(c.m.corpo), flange: tonsDoMetalVelho(c.m.flanges, 0.98), porca: tonsDoMetalVelho(c.m.corpo, 1.14) }
  const semente = sementeDoObjeto(c)
  montarNasDuasVistas(c, cena, (quartos) => {
    const girado = (p: Ponto): Ponto => naTela(quartos, p[0], p[1])
    const naTelaDele: Planta = {
      ...planta,
      eixo: planta.eixo.map(girado),
      ramal: planta.ramal === undefined ? undefined : [girado(planta.ramal[0]), girado(planta.ramal[1])],
      pontas: planta.pontas.map((p) => girarPonta(p, quartos)),
    }
    const { acrescimo } = planta
    const canoCom = (trechos: readonly Trecho[]): CanoPronto => ({ trechos, m, cores, corpo: c.m.corpo, flanges: c.m.flanges, frente: (i) => ladoDaFrente(trechos[i]), semente })
    const contorno = (trechos: readonly Trecho[], olhar: Olhar): Forma => (planta.ramal === undefined ? contornoDaCorrente(trechos, olhar) : uniaoDe(trechos.map((t) => contornoDaCorrente([t], olhar))))
    const deCima = canoCom(chapaDaPlanta(naTelaDele, m, 0).trechos)
    return {
      corDoPiso: PISO_DE_AMEIXA,
      sombras: [...sombrasDoCano(deCima.trechos, naTelaDele.pontas, m), ...(acrescimo?.sombras?.(deCima) ?? [])],
      pecas(olhar) {
        const { trechos, cintas, aneis } = chapaDaPlanta(naTelaDele, m, olhar)
        const cano = canoCom(trechos)
        const pedido: PedidoDaChapa = {
          trechos,
          olhar,
          tons: cores.corpo,
          cintas,
          aneis,
          anelPorTrecho: planta.ramal !== undefined,
          frente: cano.frente,
          remendoEm: planta.remendoEm,
          amassadoEm: planta.amassadoEm,
          k: m.k,
          semente: 61000 + semente,
          porCima: acrescimo?.naChapa?.(cano),
        }
        const flanges = naTelaDele.pontas.map((p) => flangeNaVista(p, olhar, m, cores, c.m.flanges))
        const aMais = acrescimo?.pecas?.(cano, olhar)
        const corpo: PecaNaVista = {
          forma: contorno(trechos, olhar),
          mat: c.m.corpo,
          o: { bisel: 1.3 * m.k, contorno: 0.32, metal: 0, semente: 61001, textura: texturaDaChapa(pedido) },
        }
        return [...(aMais?.chao ?? []), ...flanges.flatMap((f) => f.atras), corpo, ...flanges.flatMap((f) => f.frente), ...(aMais?.emCima ?? [])]
      },
    }
  })
}
