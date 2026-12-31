import type { AlturasDoPiso } from '../../types/mapa/relevo'

/** O andar guarda alguma coisa? O que o pincel de plantas fez vale mesmo sem forma nenhuma. Puro. */
export const temAlgo = ({ formas, base, plantasDaMao }: Pick<AlturasDoPiso, 'formas' | 'base' | 'plantasDaMao'>): boolean => formas.length > 0 || base !== undefined || plantasDaMao !== undefined
