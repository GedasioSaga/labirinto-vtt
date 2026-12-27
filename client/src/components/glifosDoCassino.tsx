import type { ReactNode } from 'react'
import type { TipoMobilia } from '../types/map'

/**
 * Os ícones das máquinas do cassino, na grade de 24 do `Icon`. As seis emprestavam o do cofre, e no menu de objetos o
 * caça-níquel e o pachinko eram o mesmo desenho (27/12/2026). `null` = o objeto segue com o ícone emprestado.
 */
export function glifoDoCassino(tipo: TipoMobilia): ReactNode {
  switch (tipo) {
    case 'cacaNiquelAntigo':
    case 'cacaNiquelModerno':
    case 'cacaNiquelPirata':
    case 'ilhaDeCacaNiqueis':
      // De frente: o topo em arco, os três rolos, a bandeja das moedas e a alavanca com a bola.
      return (
        <>
          <path d="M4 21V7a6 4 0 0 1 12 0v14z" /><rect x="6" y="9" width="8" height="4.5" /><path d="M8.7 9v4.5M11.3 9v4.5" /><path d="M7 17.5h6" /><path d="M16 14h3V8.5" /><circle cx="19" cy="7" r="1.5" />
        </>
      )
    case 'maquinaDePachinko':
    case 'fileiraDePachinko':
      // De frente: o vidro redondo com os pinos e a gaveta das bolinhas.
      return (
        <>
          <rect x="4.5" y="3" width="15" height="18" rx="1.5" /><circle cx="12" cy="10" r="5.2" /><circle cx="12" cy="7.8" r="0.7" /><circle cx="10" cy="10.6" r="0.7" /><circle cx="14" cy="10.6" r="0.7" /><path d="M7.5 18h9" />
        </>
      )
    default:
      return null
  }
}
