import type { AreaDeGente } from '../../../types/mapa/vida'

/**
 * A gente das ruas de um bairro do Construtor: quem mexe nela é a ficha do bairro. A mesma regra de `ehDoBairro`, em
 * `regras/construtor/genteNaRua.ts`, que traz a cidade inteira junto e não serve ao editor. O teste confere as duas.
 */
export const ehGenteDoBairro = ({ id }: Pick<AreaDeGente, 'id'>): boolean => id.startsWith('bairro-')
