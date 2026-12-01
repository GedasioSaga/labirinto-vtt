/**
 * AS FERRAMENTAS DESENHADAS (pedido de 01/12/2026: o Lock pick "sozinho +
 * desenho"): o item do núcleo que a fechadura Lock pick pede, no mesmo traço
 * das peças de puzzle (quadro de 48 x 48, contorno na própria cor, um risco de
 * luz). Vira PNG pelo mesmo rasterizador das peças (`rasterizar.ts`).
 *
 * Puro: sem React, sem disco.
 */
import { tom } from './tracos'

const ACO = { cor: '#c4ccd2', escuro: '#3d4348', luz: '#f2f5f7' }
const COURO = { cor: '#8a5a34', escuro: '#45301c', luz: '#c99566' }

/**
 * O Lock pick: a gazua de gancho com o cabo de couro enrolado e a chave de
 * tensão em L por trás, as duas deitadas na diagonal.
 */
export const ARTE_DO_LOCK_PICK =
  '<g transform="rotate(-40 24 24)" stroke-linecap="round" stroke-linejoin="round" fill="none">' +
  // A chave de tensão (atrás): o L de aço mais escuro.
  `<path d="M13 35V30.6H37.6" stroke="${ACO.escuro}" stroke-width="3.8"/>` +
  `<path d="M13 35V30.6H37.6" stroke="${tom(ACO.cor, 0.8)}" stroke-width="1.9"/>` +
  // A gazua: a haste fina e o gancho na ponta.
  `<path d="M17 22H40.4Q43.2 22 43.6 18.8" stroke="${ACO.escuro}" stroke-width="4"/>` +
  `<path d="M17 22H40.4Q43.2 22 43.6 18.8" stroke="${ACO.cor}" stroke-width="2.1"/>` +
  `<path d="M20 21.4H39" stroke="${ACO.luz}" stroke-width=".8" opacity=".8"/>` +
  '</g>' +
  '<g transform="rotate(-40 24 24)">' +
  // O cabo de couro enrolado, com a argola na ponta.
  `<circle cx="3.6" cy="22" r="2.5" fill="none" stroke="${ACO.escuro}" stroke-width="1.7"/>` +
  `<rect x="4.6" y="18.1" width="14.6" height="7.8" rx="3.9" fill="${COURO.cor}" stroke="${COURO.escuro}" stroke-width="1.9"/>` +
  `<path d="M8.6 18.6l-1 6.8M12 18.6l-1 6.8M15.4 18.6l-1 6.8" stroke="${COURO.escuro}" stroke-width="1.2" stroke-linecap="round" opacity=".85"/>` +
  `<path d="M7 20.1h10" stroke="${COURO.luz}" stroke-width="1.1" stroke-linecap="round" opacity=".8"/>` +
  '</g>'
