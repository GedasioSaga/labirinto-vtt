/**
 * COLUNA DE DESCARGA (14/12/2026): a bobina vista de cima, nove voltas de cobre numa espiral apertada em cone de 1,6 casa,
 * apoiada em seis pezinhos de louça; no meio dela sobe o isolador de louça branca com quatro saias, e por cima, num colar
 * de cobre, a esfera lisa de vidro de 0,5 casa. Em volta, no chão, o anel de aterramento de cobre com oito parafusos e
 * quatro argolas de prender pulso, abertas, forradas de pano gasto, cada uma presa ao anel por um elo e cercada da
 * fuligem que as descargas deixaram.
 *
 * Duas versões: ATIVA (esta: a esfera com o brilho frio por dentro e três arcos finos, azul-esbranquiçados, que saltam
 * dela até três das argolas) e APAGADA (o cobre tomado de azinhavre, o vidro escuro e trincado, a louça mais suja).
 *
 * OS ARCOS PISCAM (animador `piscar`, que já existe): `montarColunaDeDescargaSemArcos` é a parte parada da ativa e
 * `montarColunaDeDescargaQueMexe` são só os arcos. O desenho do catálogo (`montarColunaDeDescarga`) tem os dois juntos.
 *
 * TAMANHO. O menor lado da pegada manda na escala; a altura acompanha. AS DUAS VISTAS saem da mesma descrição
 * (`doCorpoEmPe/corpo.ts`, `tubosEmDuasVistas.ts`). Perfil da 3/4: `{ modo: 'derivado', espessura: 0, alturaSolta: 2.1 * G }`.
 * Materiais: `bobina` (o fio, o anel e o colar) e `isolador` (a louça e os pezinhos). Ferro, pano e vidro são fixos.
 */
import type { AnimacaoDoMovel } from '../../../lib/mobilia/animadores'
import { materialDaPeca, type ContextoDoMovel, type MontarMovel } from './contexto'
import type { Cena, MaterialDaPeca } from './motor'
import { montarNasDuasVistas, sementeDoObjeto, type Olhar, type PecaNaVista } from './tubosEmDuasVistas'
import { mistura, PISO_DE_AMEIXA, tonsDoMetalVelho, vezes, type TonsDoMetal } from './doTubulao/chapa'
import { anelDoChao, bobina, fioDoAnel, pesDaBobina } from './doColunaDeDescarga/bobina'
import { colar, esfera, isolador } from './doColunaDeDescarga/alto'
import { arcos, chao, sombrasDaColuna } from './doColunaDeDescarga/argolas'
import { LADO_DA_PEGADA, type Coluna, type VersaoDaColuna } from './doColunaDeDescarga/obra'

/** Os arcos acendem na primeira metade do ciclo e somem na outra: um tremor nervoso, não um pisca-pisca de festa. */
export const ANIMACAO_DA_COLUNA_DE_DESCARGA: AnimacaoDoMovel = { animador: 'piscar', pivo: { x: 0.5, y: 0.5 }, periodoMs: 700 }

/** A louça vidrada na cor da pedra escolhida: um pouco puxada para o cinza-violeta da casa e sem passar do claro. */
function tonsDaLouca(mat: MaterialDaPeca): TonsDoMetal {
  const meio = vezes(mistura(mat.rgb, [0x96, 0x8e, 0x9a], 0.35), 0.76)
  return {
    sombra: mistura(vezes(meio, 0.6), [0x45, 0x3a, 0x50], 0.35),
    meio,
    luz: vezes(meio, 1.17),
    faixa: mistura(vezes(meio, 1.32), [0xe6, 0xe0, 0xd8], 0.5),
  }
}

type Partes = 'tudo' | 'parada' | 'arcos'

/** A coluna, de baixo para cima (o que é do chão primeiro, depois a bobina, a louça, o colar e a esfera; os arcos por cima). */
function pecasDaColuna(q: Coluna, olhar: Olhar, partes: Partes): PecaNaVista[] {
  if (partes === 'arcos') return arcos(q, olhar)
  const { baixo, argolas } = chao(q, olhar)
  const pecas = [...baixo, anelDoChao(q, olhar), ...argolas, ...pesDaBobina(q, olhar), bobina(q, olhar), fioDoAnel(q, olhar), isolador(q, olhar), colar(q, olhar), esfera(q, olhar)]
  return partes === 'tudo' && q.acesa ? [...pecas, ...arcos(q, olhar)] : pecas
}

function montarVersao(c: ContextoDoMovel, cena: Cena, versao: VersaoDaColuna, partes: Partes): void {
  const k = Math.min(c.w, c.h) / LADO_DA_PEGADA
  const matFerro = materialDaPeca('ferro')
  const base = {
    k,
    kd: Math.sqrt(k),
    versao,
    acesa: versao === 'ativa' && c.apagada !== true,
    cobre: tonsDoMetalVelho(c.m.bobina, 0.92),
    ferro: tonsDoMetalVelho(matFerro, 0.9),
    louca: tonsDaLouca(c.m.isolador),
    matCobre: c.m.bobina,
    matLouca: c.m.isolador,
    matFerro,
    semente: sementeDoObjeto(c),
  }
  montarNasDuasVistas(c, cena, (quartos) => {
    const q: Coluna = { ...base, quartos }
    return { corDoPiso: PISO_DE_AMEIXA, sombras: partes === 'arcos' ? [] : sombrasDaColuna(q), pecas: (olhar) => pecasDaColuna(q, olhar, partes) }
  })
}

/** Ativa, inteira: a esfera acesa por dentro e os três arcos (o desenho do catálogo). Com a descarga desligada na ficha, sem os arcos e com a esfera escura. */
export const montarColunaDeDescarga: MontarMovel = (c, cena) => montarVersao(c, cena, 'ativa', 'tudo')
/** Ativa, sem os arcos: a parte parada, para a tela piscar os arcos por cima. */
export const montarColunaDeDescargaSemArcos: MontarMovel = (c, cena) => montarVersao(c, cena, 'ativa', 'parada')
/** Só os três arcos, acesos (a peça que pisca). */
export const montarColunaDeDescargaQueMexe: MontarMovel = (c, cena) => montarVersao(c, cena, 'ativa', 'arcos')
/** Apagada: o cobre com azinhavre, o vidro escuro e trincado, sem arco nenhum. */
export const montarColunaApagada: MontarMovel = (c, cena) => montarVersao(c, cena, 'apagada', 'tudo')
