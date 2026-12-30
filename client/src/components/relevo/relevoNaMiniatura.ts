import { relevosDoMapa } from '../../regras/relevo/dePe'
import { materialDoNumero } from '../../regras/relevo/medidas'
import { TINTA_DO_MATERIAL } from '../../texturas/relevo/medidas'
import type { MapData } from '../../types/map'
import { emHex } from '../caverna/corDaCaverna'

/** Mais que isto de colunas não se lê numa caixa de 200 px. */
const COLUNAS_NA_MINIATURA = 160
const PEDRA = 0x6d655c
/** O alto sem material escolhido: só clareia o que já está embaixo dele. */
const ALTO = 0x9aa36c
/** De quantos em quantos andares a cor muda, e quanto. */
const FAIXA_DE_ALTURA = 3
const CLAREIA = 0.09

function clarear(cor: number, quanto: number): number {
  const canal = (desloca: number): number => Math.min(255, Math.round(((cor >> desloca) & 255) * (1 + quanto)))
  return (canal(16) << 16) | (canal(8) << 8) | canal(0)
}

/** O relevo do mapa (já de um piso só) em manchas de cor para a miniatura da cena: mais claro quanto mais alto, e a pedra escura. */
export function relevoNaMiniatura(map: MapData): { readonly key: string; readonly d: string; readonly color: string }[] {
  const r = relevosDoMapa(map).at(0)
  if (r === undefined) return []
  const { L, A, H, mat, face } = r.malha
  const passo = Math.max(1, Math.ceil(L / COLUNAS_NA_MINIATURA))
  const lado = (r.grade / 2) * passo
  const caminhos = new Map<number, string>()
  const corDe = (q: number): number => {
    if (face[q] !== 0) return PEDRA
    const material = materialDoNumero(mat[q])
    if (material === undefined && H[q] === 0) return -1
    return clarear(material === undefined ? ALTO : TINTA_DO_MATERIAL[material], Math.floor(H[q] / FAIXA_DE_ALTURA) * CLAREIA)
  }
  for (let j = 0; j < A; j += passo) {
    let [de, atual] = [0, -1]
    for (let i = 0; i <= L; i += passo) {
      const cor = i >= L ? -1 : corDe(j * L + i)
      if (cor === atual) continue
      if (atual !== -1) {
        const [x, y, w] = [(de / passo) * lado, (j / passo) * lado, ((i - de) / passo) * lado]
        caminhos.set(atual, `${caminhos.get(atual) ?? ''}M${x} ${y}h${w}v${lado}h${-w}z`)
      }
      de = i
      atual = cor
    }
  }
  return [...caminhos].map(([cor, d]) => ({ key: `relevo-${cor}`, d, color: emHex(cor) }))
}
