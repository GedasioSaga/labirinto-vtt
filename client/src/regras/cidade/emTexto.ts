/** As contas da cidade por extenso: as mesmas no recado e nos cartões. */
export const casasEmTexto = (n: number): string => (n === 1 ? '1 casa' : `${n.toLocaleString('pt-BR')} casas`)
export const bairrosEmTexto = (n: number): string => (n === 1 ? '1 bairro' : `${n.toLocaleString('pt-BR')} bairros`)
