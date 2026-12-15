/**
 * AS VERSÕES do RELÓGIO DE FACHADA (14/12/2026). A 1ª, ANDANDO, é o desenho de `montarRelogioEmblemaInteiro`
 * (`../relogioEmblema.ts`), com os dois ponteiros girando pelo animador `girar`.
 *
 * - `parado`: o relógio apagado, com os ponteiros presos em sete e trinta e cinco, o vidro cinza de poeira e uma pedrada
 *   que o trincou de ponta a ponta. Não mexe e não dá luz.
 * - `avesso`: o mesmo mostrador visto de DENTRO, sem a fachada: o disco enche a pegada, a luz de fora atravessa o vidro
 *   leitoso e os traços e os ponteiros aparecem espelhados (quem olha lê quatro e vinte e cinco). Não mexe.
 */
import type { MontarMovel } from '../contexto'
import { avesso as verPorDentro } from '../doRelogioEmblema/avesso'
import { fachada } from '../doRelogioEmblema/fachada'
import { mostrador } from '../doRelogioEmblema/mostrador'
import { anguloDasHoras, anguloDosMinutos, ARO, novaObra, reguaDaFachada } from '../doRelogioEmblema/obra'
import { ancora, flecha, tampaDoEixo } from '../doRelogioEmblema/ponteiros'
import type { VersoesDesenhadas } from '.'

const PAROU_EM = { horas: anguloDasHoras(7, 35), minutos: anguloDosMinutos(35) } as const
/** O raio do aro no avesso, em fração do menor lado: o mostrador toma a parede, com folga para as orelhas dele. */
const RAIO_DO_AVESSO = 0.472

const parado: MontarMovel = (c, cena) => {
  const o = novaObra(c, cena, reguaDaFachada(c))
  fachada(o, { aceso: false, janelas: [0.5, 0.8] })
  mostrador(o, { aceso: false, trincado: true })
  ancora(o, PAROU_EM.horas)
  flecha(o, PAROU_EM.minutos)
  tampaDoEixo(o)
}

const avesso: MontarMovel = (c, cena) => {
  verPorDentro(novaObra(c, cena, (Math.min(c.w, c.h) * RAIO_DO_AVESSO) / ARO), PAROU_EM.horas, PAROU_EM.minutos)
}

export const versoesDoRelogioEmblema: VersoesDesenhadas = { parado, avesso }
