/**
 * AS ENGRENAGENS DE PAREDE (29/12/2026, o céu steampunk): as mesmas rodas de `../engrenagem.ts`, presas numa chapa redonda aparafusada em vez do pé em
 * cruz. O CONJUNTO tem três rodas de tamanhos diferentes, já engrenadas: cada uma gira no tempo dos dentes dela e no sentido contrário da vizinha.
 */
import { DENTES_DA_RODA, engrenadaEm, MODULO_DAS_RODAS, periodoDaRoda, raioDaRaiz, type RodaDentada } from '../../../../regras/engrenagem/rodas'
import { G, type ContextoDoMovel, type MontarMovel } from '../contexto'
import { RODA_DE_QUATRO, RODA_DE_SEIS, RODA_DE_UMA_CASA, RODA_QUEBRADA, roda, sombrasDaRoda, type Roda } from '../engrenagem'
import { anel, barra, elipse, uniao, type Forma } from '../formas'
import { naPegada } from '../apoioDaCasaEDoHospital'
import { FULIGEM, naMedida, porOleo, porRachadura, porRebites, rebitesEmRoda, type Desenho, type VersaoDaMaquina, type VersoesDaMaquina } from './apoio'

/** A chapa da roda: o aro que a segura, os braços e o mancal, tudo menor que a raiz dos dentes. */
const porChapa = (rodas: readonly Roda[]): Desenho => (o, _a, _b, { m }) => {
  for (const [i, r] of rodas.entries()) {
    const raio = Math.max(9, raioDaRaiz(r) * 0.74)
    const q = o.em(r.cx, r.cy, 0.3)
    const grosso = Math.max(4, raio * 0.17)
    const cruz: Forma = uniao(barra(-raio, 0, raio, 0, grosso * 1.1), barra(0, -raio, 0, raio, grosso * 1.1))
    q.bloco(uniao(anel(0, 0, raio, raio, raio - grosso, raio - grosso), cruz), 0, 3, m.base, 2 + i * 4, { camada: 1, bisel: 1.4, contorno: 0.48, metal: 0.24 })
    porRebites(q, rebitesEmRoda(0, 0, raio - grosso / 2, Math.max(6, Math.round(raio / 5)), Math.min(1.9, grosso * 0.26)), 3, m.base, 3 + i * 4, 1)
    q.bloco(elipse(0, 0, grosso * 1.5, grosso * 1.5), 0, 5, m.base, 4 + i * 4, { camada: 1, bisel: 1.4, contorno: 0.46, metal: 0.3 })
  }
}

const reguaDe = (c: ContextoDoMovel, [largura, altura]: readonly [number, number]): number => Math.min(c.w / (largura * G), c.h / (altura * G))

/** `rodas`: a 1ª gira para um lado, e as que se engrenam nela, para o outro. */
function deParede(casas: readonly [number, number], rodas: readonly Roda[], gira = true, porCima: MontarMovel = () => {}): VersaoDaMaquina {
  const medida = naMedida(...casas)
  const parada: MontarMovel = (c, cena) => {
    naPegada(...casas, porChapa(rodas))(c, cena)
    for (const r of rodas) sombrasDaRoda(cena, r, reguaDe(c, casas))
  }
  const deUma = (r: Roda): MontarMovel => (c, cena) => roda(c, cena, r, reguaDe(c, casas))
  return {
    inteira: (c, cena) => { parada(c, cena); for (const r of rodas) deUma(r)(c, cena); porCima(c, cena) },
    mexe: gira
      ? { parada, pecas: rodas.map((r, i) => ({ montar: deUma(r), animacao: medida.gira(r.cx, r.cy, periodoDaRoda(r.dentes) / 1000), sentido: i === 0 ? 1 : -1, escala: { largura: casas[0], altura: casas[1] } })) }
      : null,
    vapor: null,
  }
}

const RODA_MEDIA: Roda = { cx: 0, cy: 0, dentes: DENTES_DA_RODA.media, modulo: MODULO_DAS_RODAS, fase: 0.05, perfil: 'reto', raios: 5, semente: 42300 }

/** A maior do conjunto; as outras duas se engrenam nela, uma em cima e outra embaixo. */
const A_MAIOR: Roda = { cx: -35, cy: 4, dentes: 30, modulo: MODULO_DAS_RODAS, fase: 0.2, perfil: 'reto', raios: 6, semente: 42400 }
const vestida = (r: RodaDentada, raios: number, semente: number): Roda => ({ ...r, perfil: 'reto', raios, semente })
const A_DO_ALTO = vestida(engrenadaEm(A_MAIOR, -0.66, 16), 4, 42500)
const A_DE_BAIXO = vestida(engrenadaEm(A_MAIOR, 0.35, 22), 5, 42600)

export const engrenagemDeParede: VersoesDaMaquina = {
  media: deParede([2, 2], [RODA_MEDIA]),
  pequena: deParede([1, 1], [RODA_DE_UMA_CASA]),
  grande: deParede([4, 4], [RODA_DE_QUATRO]),
  gigante: deParede([6, 6], [RODA_DE_SEIS]),
  conjunto: deParede([4, 3], [A_MAIOR, A_DO_ALTO, A_DE_BAIXO]),
  quebrada: deParede([2, 2], [{ ...RODA_QUEBRADA, semente: 42700 }], false, naPegada(2, 2, (o) => {
    porRachadura(o, [[-24, 8], [-32, 14], [-38, 12]], 14, 30, { camada: 6, r: 1.1 })
    porOleo(o, 4, 44, 9, 34)
    o.chapa(elipse(6, 38, 2.2, 7), 1, FULIGEM, 36, { camada: 2, alfa: 0.4, contorno: 0, suave: 1.4 })
  })),
}

