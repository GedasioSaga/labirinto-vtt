import { rgb } from '../ruido'
import { marDeRolos } from './rolosDeFumaca'

/**
 * MAR DE FUMAÇA: nuvens rosadas vistas de cima, o vazio em volta dos andares altos. Ladrilho de 16 casas sem emenda.
 * O relevo é o de `rolosDeFumaca.ts`, o mesmo do mar escuro; aqui mora só a cor: vinho nos vales, rosa velho no
 * meio e creme rosado nas cristas, com manchas largas que puxam um nada para o quente ou para o lilás.
 */
export const texturaMarDeFumaca = marDeRolos(['#7f4f5a', '#905463', '#a7777f', '#b7848b', '#c6a5af', '#d1bdcd', '#ddd1ea'].map(rgb), [4, 1, -6])
