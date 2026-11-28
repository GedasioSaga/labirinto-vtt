/**
 * AS PLACAS DE FÁBRICA DOS FIOS (28/11): seis placas, três de cada modo, da mais
 * curta à mais longa. Cada uma é uma saída congelada do gerador (`fios.ts`): o
 * modo, o tamanho, quantas fontes e lâmpadas (ou pares) e a semente. O gerador
 * nasce da solução, então toda placa tem solução; o teste confere uma a uma que
 * a resolvida liga tudo e que o começo não vem resolvido.
 *
 * Mudar o gerador muda estas placas: confira o teste e os prints depois.
 */
import type { ModoDosFios, PlacaDeFabrica } from '../tipos'

export interface PlacaPronta {
  nome: string
  dificuldade: string
  modo: ModoDosFios
  lado: number
  /** Modo girar: quantas fontes. */
  fontes: number
  /** Modo girar: quantas lâmpadas; modo pares: quantos pares. */
  quantos: number
  /** As cores fazem parte do enigma: escolher esta placa liga as cores (o mestre pode desligar). */
  cores: boolean
  semente: number
}

export const PLACAS: Readonly<Record<PlacaDeFabrica, PlacaPronta>> = {
  caixa: { nome: 'Caixa de força', dificuldade: 'Fácil', modo: 'girar', lado: 4, fontes: 1, quantos: 1, cores: false, semente: 1201 },
  elevador: { nome: 'Painel do elevador', dificuldade: 'Médio', modo: 'girar', lado: 5, fontes: 1, quantos: 2, cores: false, semente: 4403 },
  maquinas: { nome: 'Casa de máquinas', dificuldade: 'Difícil', modo: 'girar', lado: 6, fontes: 2, quantos: 4, cores: true, semente: 7717 },
  tomadas: { nome: 'Quadro de tomadas', dificuldade: 'Fácil', modo: 'pares', lado: 5, fontes: 1, quantos: 4, cores: false, semente: 2909 },
  central: { nome: 'Central da pensão', dificuldade: 'Médio', modo: 'pares', lado: 6, fontes: 1, quantos: 5, cores: false, semente: 6311 },
  telefonista: { nome: 'Mesa da telefonista', dificuldade: 'Difícil', modo: 'pares', lado: 8, fontes: 1, quantos: 6, cores: false, semente: 9133 },
}
