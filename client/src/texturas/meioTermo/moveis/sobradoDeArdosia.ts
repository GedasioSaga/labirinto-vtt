/**
 * SOBRADO DE TELHADO DE ARDÓSIA (14/12/2026, as peças de torre militar em ruína): a casa de quem mora ao pé da muralha,
 * vista de frente e um pouco do alto. Quase tudo é TELHADO: três águas de ardósia à vista (a de trás fica escondida), a
 * da esquerda na luz, a da frente passando do claro ao escuro e a da direita na sombra; a cumeeira, que cedeu no meio,
 * com o gradil de ferro e um remate em cada ponta; DUAS mansardas de capuz redondo e vidro azulado; a chaminé de tijolo;
 * um remendo de chapa e um buraco com a pedra que caiu dele parada logo abaixo. Embaixo, a TIRA DE FACHADA: a calha, a
 * cornija com as mísulas, quatro janelas altas acesas (em cada uma mora alguém diferente), o X de ferro que segura a
 * parede, o cano que desce da calha e o balde que apara a chuva dele.
 *
 * DESENHADO DE FRENTE nas duas vistas (perfil `EM_PE`), com a luz de cima à esquerda. A casa maior cresce inteira
 * (beiral, janela, mansarda), mas as ardósias crescem menos, então ela ganha fiadas; a casa larga ganha janelas. O
 * sorteio das pedras, dos quartos e do lugar da chaminé muda a cada quarto de casa de tamanho: duas casas vizinhas de
 * tamanhos um pouco diferentes não são o mesmo carimbo.
 *
 * Materiais: `telhado` (a ardósia e o chumbo) e `parede` (o reboco e a cantaria; a cor é escrita para a lã azul). As
 * partes estão em `doSobrado/`; as versões (apagado, com torreta), em `versoes/sobradoDeArdosiaVersoes.ts`.
 */
import { hash } from '../../ruido'
import type { ContextoDoMovel, MontarMovel } from './contexto'
import { escorregada, remendo, telhado, type Buraco } from './doSobrado/ardosia'
import { cumeeira, type JeitoDoGradil } from './doSobrado/cumeeira'
import { calha, fachada, peDaCasa, type JeitoDaFachada } from './doSobrado/fachada'
import { chamine, mansarda } from './doSobrado/noTelhado'
import { novaObra, type Obra } from './doSobrado/obra'
import { caixa, type Ponto } from './formas'
import { contato, type Cena } from './motor'

/** O que muda de uma versão para a outra. */
export interface JeitoDoSobrado extends JeitoDaFachada {
  readonly buracos: readonly Buraco[]
  readonly gradil: JeitoDoGradil
  /** Qual mansarda perdeu o vidro (0 ou 1; -1 = nenhuma). */
  readonly mansardaQuebrada: number
  /** O que sobe do telhado à direita, e se sobrou lugar para o remate daquela ponta. */
  readonly noAlto: (o: Obra) => void
  readonly comRemateDireito: boolean
}

/** Onde ficam as mansardas e quanto elas, no sorteio de outro tamanho, saem do lugar (casas). */
const MANSARDAS: readonly Ponto[] = [[-1.22, 0.86], [0.42, 0.86]]
const ANDA_A_MANSARDA = 0.24

/** O sobrado na cena: a sombra no chão, a fachada, o telhado com o que houver nele e o ferro da cumeeira. */
export function erguerSobrado(c: ContextoDoMovel, cena: Cena, jeito: JeitoDoSobrado): void {
  const o = novaObra(c, cena)
  const { g, pe, sal } = o
  const [p0, p1] = peDaCasa(o)
  const base = caixa(p0, pe - 0.5 * g, p1, pe, 1)
  // O contato é fraco de propósito: a sombra firme do pé é a que a 3/4 em pé acrescenta.
  cena.sombras.push({ forma: base, z: 0.85 * g, forca: 0.19, suave: 0.1 * g }, contato(base, 0.1))
  fachada(o, jeito)
  calha(o)
  telhado(o, jeito.buracos)
  remendo(o, -0.36, 0.36)
  escorregada(o, 1.58, 0.885, 0.24, 0.25)
  escorregada(o, -1.74, 0.62, -0.15, 0.6)
  MANSARDAS.forEach(([u, v], i) => {
    const [x, y] = o.noTelhado(u + (sal === 0 ? 0 : (hash(sal, i, 797) - 0.5) * ANDA_A_MANSARDA), v)
    mansarda(o, x, y, i === jeito.mansardaQuebrada)
  })
  cumeeira(o, jeito.gradil, jeito.comRemateDireito)
  jeito.noAlto(o)
}

/** O jeito do sobrado aceso; as versões partem dele. */
export const ACESO: JeitoDoSobrado = {
  aceso: true,
  pregada: -1,
  quebrada: -1,
  buracos: [[1.72, 0.7, 0.16], [-0.44, 0.72, 0.1]],
  gradil: { ate: 1, quebrado: 0.1 },
  mansardaQuebrada: -1,
  noAlto: chamine,
  comRemateDireito: true,
}

/** O sobrado aceso, a versão de sempre. */
export const montarSobradoDeArdosia: MontarMovel = (c, cena) => erguerSobrado(c, cena, ACESO)
