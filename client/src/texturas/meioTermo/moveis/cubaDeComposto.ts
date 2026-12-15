/**
 * CUBA DE COMPOSTO (14/12/2026): um tanque redondo de ferro, de 3,8 casas, com a borda larga cheia de rebites, duas cintas
 * de cobre e uma calha de transbordo do lado direito. Dentro, um líquido roxo fosco com quatro ilhas de espuma, a espiral
 * lenta da mistura e seis bolhas; um braço misturador atravessado de borda a borda leva duas pás.
 *
 * Três versões: CHEIA (esta), VAZIA (o fundo com a crosta de cristais roxos e o ralo) e TRANSBORDANDO (a espuma passa da
 * borda em três pontos e escorre 0,4 casa; a calha despeja numa poça).
 *
 * TAMANHO. Tudo acompanha o menor lado da pegada, a altura também. AS DUAS VISTAS saem da mesma descrição
 * (`doCorpoEmPe/corpo.ts`, `tubosEmDuasVistas.ts`). Perfil da 3/4: `{ modo: 'derivado', espessura: 0, alturaSolta: 1.5 * G }`.
 */
import type { ContextoDoMovel, MontarMovel } from './contexto'
import type { Cena } from './motor'
import { montarNasDuasVistas, sementeDoObjeto, type Olhar, type PecaNaVista } from './tubosEmDuasVistas'
import { PISO_DE_AMEIXA, tonsDoMetalVelho } from './doTubulao/chapa'
import { interior } from './doCubaDeComposto/conteudo'
import { borda, braco, calha, cintas, cubo, despejoDaCalha, linguasDeEspuma, parede, pas, sapata, sombrasDaCuba } from './doCubaDeComposto/ferragem'
import { LADO_DA_PEGADA, type Cuba, type VersaoDaCuba } from './doCubaDeComposto/obra'

/** A cuba inteira, de baixo para cima. */
function pecasDaCuba(q: Cuba, olhar: Olhar): PecaNaVista[] {
  const transborda = q.versao === 'transbordando'
  const despejo = transborda ? despejoDaCalha(q, olhar) : undefined
  return [
    // O que a calha despeja atrás da cuba fica por baixo dela; o da frente, por cima.
    ...(despejo !== undefined && !despejo.naFrente ? despejo.pecas : []),
    sapata(q, olhar),
    parede(q, olhar),
    ...cintas(q, olhar),
    ...(despejo !== undefined && despejo.naFrente ? despejo.pecas : []),
    interior(q, olhar),
    borda(q, olhar),
    ...calha(q, olhar),
    ...(transborda ? linguasDeEspuma(q, olhar) : []),
    ...pas(q, olhar),
    ...braco(q, olhar),
    ...cubo(q, olhar),
  ]
}

function montarVersao(c: ContextoDoMovel, cena: Cena, versao: VersaoDaCuba): void {
  const k = Math.min(c.w, c.h) / LADO_DA_PEGADA
  const base = {
    k,
    kd: Math.sqrt(k),
    versao,
    ferro: tonsDoMetalVelho(c.m.borda, 0.92),
    cobre: tonsDoMetalVelho(c.m.cintas, 0.86),
    matFerro: c.m.borda,
    matCobre: c.m.cintas,
    semente: sementeDoObjeto(c),
  }
  montarNasDuasVistas(c, cena, (quartos) => {
    const q: Cuba = { ...base, quartos }
    return { corDoPiso: PISO_DE_AMEIXA, sombras: sombrasDaCuba(q), pecas: (olhar) => pecasDaCuba(q, olhar) }
  })
}

/** Cheia, com a espuma e a mistura girando devagar. */
export const montarCubaDeComposto: MontarMovel = (c, cena) => montarVersao(c, cena, 'cheia')
/** Vazia: o fundo com a crosta de cristais roxos e o ralo. */
export const montarCubaVazia: MontarMovel = (c, cena) => montarVersao(c, cena, 'vazia')
/** Transbordando: a espuma passa da borda em três pontos e a calha despeja numa poça. */
export const montarCubaTransbordando: MontarMovel = (c, cena) => montarVersao(c, cena, 'transbordando')
