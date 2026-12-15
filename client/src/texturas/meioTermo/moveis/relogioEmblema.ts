/**
 * RELÓGIO DE FACHADA, de 6 x 5 casas, visto de frente: um arco de 11 aduelas creme sobre duas pilastras de capitel em
 * degraus e, no fundo escuro dele, um mostrador de vidro leitoso de 2,8 casas com aro de latão, 12 traços grossos sem
 * número e dois ponteiros de ferro: o das horas é uma âncora e o dos minutos, uma flecha. As partes moram em
 * `doRelogioEmblema/`.
 *
 * DESENHADO DE FRENTE nas duas vistas (perfil `EM_PE`, como os outros relógios e fachadas). O eixo dos ponteiros é o
 * MEIO da pegada em qualquer tamanho: é dele que a luz do objeto sai e é nele que os ponteiros giram.
 *
 * ANDANDO (a 1ª): o vidro aceso por dentro, doze horas de luz quente. `montarRelogioEmblema` é a parte parada, sem os
 * ponteiros; os dois giram por cima dela (`PECAS_QUE_GIRAM_DO_RELOGIO_EMBLEMA`, no animador `girar` que já existe), nos
 * mesmos tempos do mostrador de relógio: 60 s a volta dos minutos, 12 min a das horas. `montarRelogioEmblemaInteiro` é
 * tudo numa imagem só, em dez e dez: a da paleta e a de "menos movimento". As versões PARADO e AVESSO
 * (`versoes/relogioEmblemaVersoes.ts`) não mexem.
 *
 * ESTICADO: o relógio e as grossuras crescem com o menor lado e o mostrador continua redondo. A largura que sobra vira
 * ombros de parede que descem em curva dos dois lados; a altura que sobra alonga as pilastras para baixo. Materiais:
 * `pedra` (a fachada inteira) e `ferragem` (o aro e a tampa do eixo).
 */
import type { AnimacaoDoMovel } from '../../../lib/mobilia/animadores'
import type { MontarMovel } from './contexto'
import { fachada } from './doRelogioEmblema/fachada'
import { mostrador } from './doRelogioEmblema/mostrador'
import { anguloDasHoras, anguloDosMinutos, novaObra, reguaDaFachada } from './doRelogioEmblema/obra'
import { ancora, flecha, tampaDoEixo } from './doRelogioEmblema/ponteiros'

/** Os ponteiros abertos, um para cada lado: as duas formas se leem inteiras. */
const DEZ_E_DEZ = { horas: anguloDasHoras(10, 10), minutos: anguloDosMinutos(10) } as const

const PIVO = { x: 0.5, y: 0.5 } as const
/** A flecha dá a volta em 60 s; a âncora, 12 vezes mais devagar. */
export const ANIMACAO_DO_RELOGIO_EMBLEMA: AnimacaoDoMovel = { animador: 'girar', pivo: PIVO, periodoMs: 60000 }
export const ANIMACAO_DAS_HORAS_DO_RELOGIO_EMBLEMA: AnimacaoDoMovel = { animador: 'girar', pivo: PIVO, periodoMs: 720000 }

/** A parte parada: a fachada e o mostrador aceso, sem os ponteiros. */
export const montarRelogioEmblema: MontarMovel = (c, cena) => {
  const o = novaObra(c, cena, reguaDaFachada(c))
  fachada(o, { aceso: true, janelas: [1, 0.86] })
  mostrador(o, { aceso: true, trincado: false })
}

/** A âncora sozinha, em dez (a peça que gira em 12 min). */
export const montarRelogioEmblemaPonteiroDasHoras: MontarMovel = (c, cena) => {
  ancora(novaObra(c, cena, reguaDaFachada(c)), DEZ_E_DEZ.horas)
}

/** A flecha com a tampa do eixo, em dez (a peça que gira em 60 s). */
export const montarRelogioEmblemaQueMexe: MontarMovel = (c, cena) => {
  const o = novaObra(c, cena, reguaDaFachada(c))
  flecha(o, DEZ_E_DEZ.minutos)
  tampaDoEixo(o)
}

/** ANDANDO, inteiro numa imagem só, em dez e dez (a de `MONTADORES` e a de "menos movimento"). */
export const montarRelogioEmblemaInteiro: MontarMovel = (c, cena) => {
  montarRelogioEmblema(c, cena)
  montarRelogioEmblemaPonteiroDasHoras(c, cena)
  montarRelogioEmblemaQueMexe(c, cena)
}

/** Os dois ponteiros, na ordem de desenho (as horas embaixo, os minutos e a tampa em cima). */
export const PECAS_QUE_GIRAM_DO_RELOGIO_EMBLEMA: readonly { readonly montar: MontarMovel; readonly animacao: AnimacaoDoMovel }[] = [
  { montar: montarRelogioEmblemaPonteiroDasHoras, animacao: ANIMACAO_DAS_HORAS_DO_RELOGIO_EMBLEMA },
  { montar: montarRelogioEmblemaQueMexe, animacao: ANIMACAO_DO_RELOGIO_EMBLEMA },
]
