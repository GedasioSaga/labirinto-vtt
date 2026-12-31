import { alcanceDaPeca, type PecaDoQuintal } from '../../regras/cidade/blocoDoQuintal'
import { comprimento } from '../../regras/cidade/contas'

/** Até onde do meio dela a peça pinta, em casas. */
export function folgaDaPeca(p: Exclude<PecaDoQuintal, { tipo: 'puxado' | 'anexo' | 'piso' }>): number {
  switch (p.tipo) {
    case 'patio': return p.raio + 1
    case 'mureta': return p.comp / 2 + 1
    case 'roca': return comprimento(p.frente, p.fundo) / 2 + 0.5
    case 'daAreia': return Math.max(p.frente, p.fundo) * 1.3
    case 'arco':
    case 'escada': return p.comp / 2 + p.larga + 1.7
    case 'objeto': return alcanceDaPeca(p.peca, p.tam)
  }
}
