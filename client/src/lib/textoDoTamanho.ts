const NUMERO = new Intl.NumberFormat('pt-BR')
const UMA_CASA = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 })

const KIB = 1024
const MIB = KIB * 1024
const GIB = MIB * 1024

/** O tamanho de um arquivo para gente ler: "830 KB", "12,4 MB", "1,5 GB". */
export function textoDoTamanho(bytes: number): string {
  if (bytes < KIB) return `${NUMERO.format(bytes)} B`
  if (bytes < MIB) return `${NUMERO.format(Math.round(bytes / KIB))} KB`
  if (bytes < GIB) return `${UMA_CASA.format(bytes / MIB)} MB`
  return `${UMA_CASA.format(bytes / GIB)} GB`
}
