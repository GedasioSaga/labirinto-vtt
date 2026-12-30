/**
 * A NAVE CAÍDA (30/12/2026): o "Destruído", a 4ª versão dos seis que voam. O nome da versão e a pergunta moram aqui porque muita gente a faz:
 * o desenho, o efeito, o voo, o formato do arquivo e as telas. Pura.
 */
import type { Prop } from '../../types/map'
import { ehDirigivel } from './dirigivel'

/** O id gravado em `Prop.mobiliaVersao`. */
export const DESTRUIDO = 'destruido'

/** Este objeto é um dirigível, balão ou planador que caiu. */
export const estaDestruido = (prop: Pick<Prop, 'mobilia' | 'mobiliaVersao'>): boolean => prop.mobiliaVersao === DESTRUIDO && ehDirigivel(prop.mobilia)
