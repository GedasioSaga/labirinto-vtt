/**
 * Campos do formato 44 do `map.json` (29/12/2026): a cidade que nasceu pronta (`cidade.pronta`), a de mais de 3.000 casas, a peça de
 * Chão embaixo de tudo (`noFundo`) e, no mapa de lado acima de 500, o gás ou a gente na rua pintados em mais casas do que o app de
 * antes lia. Ele cortaria a cidade nas 3.000, pintaria a peça por cima das salas, jogaria fora a pintura e gravaria por cima. O lado
 * grande sozinho ele abre e grava inteiro: não sobe o número.
 */
import type { MapData } from '../../types/map'

export type MapaDoFormato44 = Pick<MapData, 'cidade' | 'floor' | 'gas' | 'gente'>

/** Os tetos do formato 43 para trás. */
const CASAS_DE_ANTES = 3000
const PINTURA_DE_ANTES = 512 * 512

const passaDoTeto = (pintura: { readonly colunas: number; readonly linhas: number } | undefined): boolean => pintura !== undefined && pintura.colunas * pintura.linhas > PINTURA_DE_ANTES

export const usaCampoDoFormato44 = ({ cidade, floor, gas, gente }: MapaDoFormato44): boolean =>
  cidade?.pronta !== undefined
  || (cidade?.casas.length ?? 0) + (cidade?.abertas?.length ?? 0) > CASAS_DE_ANTES
  || floor.some((peca) => peca.noFundo === true)
  || passaDoTeto(gas)
  || (gente ?? []).some((area) => passaDoTeto(area.mancha))
