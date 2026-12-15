import { rgb } from '../ruido'
import { marDeRolos } from './rolosDeFumaca'

/**
 * MAR DE FUMAÇA ESCURA: a mesma fumaça de noite, o vazio em volta dos andares de baixo. Ladrilho de 16 casas sem
 * emenda. O relevo é o de `rolosDeFumaca.ts`, o mesmo do mar rosado: um por cima do outro, os rolos casam. A rampa
 * repete o tom nas duas pontas: os vãos (uns 10% mais fundos do relevo) ficam no #1d161d, e o topo dos três rolos
 * grandes chega ao #544554 sem passar dele.
 */
export const texturaMarDeFumacaEscura = marDeRolos(['#1d161d', '#1d161d', '#2a2030', '#3a2e40', '#463a4b', '#544554', '#544554'].map(rgb), [2, 0, -2.5])
