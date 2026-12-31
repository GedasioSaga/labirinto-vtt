/**
 * PLATAFORMAS NO RECORTE DO JOGADOR (mecânica 3b, `types/mapa/plataformas.ts`): sai só a plataforma do piso do
 * grupo (ou o vão dela, quando ela está noutra parada), com o meio numa casa que ele conhece, fora de lugar
 * escondido e de zona oculta (`mostra`, montado em `faseDoPacote.ts`), e nunca a marcada "Oculta para jogadores".
 * Vai o desenho e, só com a plataforma ali, se há parada acima ou abaixo (`vistaNoPiso`). Nunca vão o piso em que
 * ela está, a sala, o tempo nem o id do mestre (vai um id da ordem do envio). As paradas são os botões dela: só vão
 * a quem o mestre deixa usar e está encostado (`chama`).
 */
import type { Plataforma, PlataformaVista } from '../../types/mapa/plataformas'
import { vistaNoPiso } from '../../regras/plataforma'
import { pertoDaPlataforma } from '../../regras/usoDaPlataforma'
import type { Token } from '../../types/map'

export function plataformasParaJogador(
  lista: readonly Plataforma[] | undefined,
  piso: number,
  mostra: (meio: { x: number; y: number }) => boolean,
  agora: number,
  quemUsa: { readonly fichas: readonly Token[]; readonly grid: number },
): PlataformaVista[] | undefined {
  if (lista === undefined || lista.length === 0) return undefined
  const vao: PlataformaVista[] = []
  for (const p of lista) {
    if (p.secret === true || !mostra({ x: p.x + p.largura / 2, y: p.y + p.altura / 2 })) continue
    const vista = vistaNoPiso(p, piso, agora, `plataforma-${vao.length + 1}`)
    if (vista === null) continue
    const usa = p.jogadorChama === true && quemUsa.fichas.some((ficha) => pertoDaPlataforma(p, ficha, quemUsa.grid))
    vao.push(usa ? { ...vista, chama: [...p.paradas] } : vista)
  }
  return vao.length > 0 ? vao : undefined
}
