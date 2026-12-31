/**
 * O QUE NASCE NA CAVERNA (29/12/2026): as cores dos cristais e dos cogumelos que brilham, em três tons cada (fundo, meio e claro). São as
 * mesmas da luz de cada versão em `luzesDosModernos.ts`, para o clarão não sair de uma cor que a peça não tem.
 */
import type { CorQueBrilha } from './apoioDoSubsolo'

export const AZUL_DA_GRUTA: CorQueBrilha = { funda: [0x40, 0x60, 0x86], cor: [0x70, 0x9e, 0xc6], clara: [0xce, 0xe6, 0xf2] }
export const LILAS_DA_GRUTA: CorQueBrilha = { funda: [0x5e, 0x50, 0x88], cor: [0x96, 0x86, 0xc2], clara: [0xe2, 0xda, 0xf2] }
export const VERDE_DA_GRUTA: CorQueBrilha = { funda: [0x42, 0x70, 0x60], cor: [0x72, 0xac, 0x92], clara: [0xd2, 0xee, 0xdc] }
export const AMBAR_DA_GRUTA: CorQueBrilha = { funda: [0x8e, 0x64, 0x40], cor: [0xc8, 0x9c, 0x60], clara: [0xf4, 0xe0, 0xb6] }
/** O cristal de vulcão: vermelho no fundo e quase amarelo na quina. */
export const BRASA_DA_GRUTA: CorQueBrilha = { funda: [0x86, 0x34, 0x24], cor: [0xcc, 0x68, 0x3c], clara: [0xf6, 0xd0, 0x98] }
export const ROSA_DA_GRUTA: CorQueBrilha = { funda: [0x86, 0x52, 0x68], cor: [0xc0, 0x86, 0x9c], clara: [0xf2, 0xda, 0xe0] }
/** O cristal que já não brilha: o quartzo cinza. */
export const QUARTZO: CorQueBrilha = { funda: [0x5a, 0x5a, 0x60], cor: [0x8e, 0x8e, 0x94], clara: [0xd0, 0xd0, 0xd4] }
