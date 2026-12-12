// Copiado do Grimório: src/lib/salaPoligonoMapa.ts
/**
 * Metade pura da sala em polígono — geometria sem tldraw, mesmo papel que `salaMapa.ts`
 * cumpre para a sala retangular (que também reaproveita `aparenciaDaSala`/`quebrarRotulo`
 * daquele arquivo: cor de estado e quebra de rótulo são as MESMAS regras nos dois formatos
 * de sala, só a geometria muda).
 */

export interface PontoPoligono {
  x: number
  y: number
}

/**
 * Vértices de nascença: um cômodo em L, a forma que a sala retangular sozinha não cobre
 * (compor com retângulos encostados deixa emenda visível — ver cabeçalho de
 * `SalaPoligonoMapaShape.tsx`). Coordenadas locais ao shape, em múltiplos de 20px — o
 * mesmo passo do grid do mapa — para nascer já alinhável a uma sala vizinha sem precisar
 * de ajuste fino.
 */
export const PONTOS_SALA_POLIGONO_PADRAO: PontoPoligono[] = [
  { x: 0, y: 0 },
  { x: 200, y: 0 },
  { x: 200, y: 100 },
  { x: 100, y: 100 },
  { x: 100, y: 180 },
  { x: 0, y: 180 },
]

/**
 * Menos de 3 vértices não é um polígono — é um ponto ou um segmento, e todo consumidor
 * daqui quebra de um jeito diferente com isso:
 *
 * - `new Polygon2d({ points: [] })` no `getGeometry` do shape LANÇA, e o erro sobe antes de
 *   qualquer desenho. Como `getGeometry` roda ao LER O DOCUMENTO, o mapa inteiro cai no
 *   `LimiteDeErro` — não é a peça que some, é a tela.
 * - `limitesDoPoligono` chama `Math.min()` sem argumento (devolve `Infinity`) e
 *   `centroDoPoligono` divide por zero: os dois viram `NaN` em atributo SVG, que o
 *   navegador descarta calado.
 *
 * Nenhum caminho da interface produz isso: a peça nasce com 6 vértices e `onHandleDrag` só
 * move os que existem. O que produz é o JSON de fora — planta escrita pela IA
 * (`gerarMapaIA.ts` monta `pontos` a partir do que o modelo devolveu) e arquivo editado à
 * mão. Por isso a defesa é em RUNTIME e não só no validador do schema: apertar o validador
 * faria o tldraw RECUSAR o documento, trocando "uma sala torta" por "o mapa não abre".
 *
 * Devolver a forma de nascença em vez de sumir com a peça é deliberado: o mestre vê um
 * cômodo em L onde esperava algo, entende que aquilo precisa de conserto e arrasta os
 * vértices. Uma peça invisível ele nunca acha.
 */
export function pontosSeguros(pontos: PontoPoligono[] | undefined | null): PontoPoligono[] {
  if (!Array.isArray(pontos) || pontos.length < 3) return PONTOS_SALA_POLIGONO_PADRAO
  if (pontos.some((p) => !p || !Number.isFinite(p.x) || !Number.isFinite(p.y))) {
    return PONTOS_SALA_POLIGONO_PADRAO
  }
  return pontos
}

/** Piso de vértices. Abaixo disto não é polígono — é ponto ou segmento, e `Polygon2d` lança. */
export const MINIMO_DE_VERTICES = 3

/**
 * Ponto médio de cada ARESTA, incluindo a de fechamento (último vértice → primeiro).
 *
 * A aresta de fechamento é o que separa isto da linha nativa do tldraw: uma linha é aberta e
 * tem `n-1` segmentos, um polígono é fechado e tem `n`. Sem ela, o único lado do cômodo que
 * não aceitaria um vértice novo seria justamente o que fecha a silhueta — e o usuário
 * descobriria isso tentando.
 *
 * O índice devolvido é o da aresta: inserir nela produz um vértice na posição `indice + 1`.
 */
export function meiosDasArestas(pontos: PontoPoligono[]): Array<{ indice: number; ponto: PontoPoligono }> {
  if (pontos.length < MINIMO_DE_VERTICES) return []
  return pontos.map((p, i) => {
    const proximo = pontos[(i + 1) % pontos.length]
    return { indice: i, ponto: { x: (p.x + proximo.x) / 2, y: (p.y + proximo.y) / 2 } }
  })
}

/** Insere `ponto` logo depois da aresta `indice`. Índice fora da faixa devolve a lista intacta. */
export function inserirVertice(
  pontos: PontoPoligono[],
  indice: number,
  ponto: PontoPoligono,
): PontoPoligono[] {
  if (!Number.isInteger(indice) || indice < 0 || indice >= pontos.length) return pontos
  const saida = [...pontos]
  saida.splice(indice + 1, 0, ponto)
  return saida
}

/**
 * Remove o vértice `indice`, respeitando o piso de 3.
 *
 * Recusar em silêncio no piso é melhor que impedir a tecla: o mestre aperta Delete de novo,
 * nada some, e a forma continua desenhável. Deixar cair para 2 vértices faria `Polygon2d`
 * lançar dentro do `getGeometry`, que roda ao ler o documento — o mapa inteiro cairia no
 * `LimiteDeErro` numa sessão futura, longe do gesto que causou.
 */
export function removerVertice(pontos: PontoPoligono[], indice: number): PontoPoligono[] {
  if (pontos.length <= MINIMO_DE_VERTICES) return pontos
  if (!Number.isInteger(indice) || indice < 0 || indice >= pontos.length) return pontos
  return pontos.filter((_, i) => i !== indice)
}

/** Centro geométrico (média dos vértices) — usado para posicionar o rótulo. Aproximação
 * de propósito (não é o centroide exato de área): para as formas em L/T comuns num mapa
 * de RPG, a média dos vértices já cai dentro do polígono, e a conta é bem mais simples. */
export function centroDoPoligono(pontos: PontoPoligono[]): PontoPoligono {
  const somaX = pontos.reduce((soma, p) => soma + p.x, 0)
  const somaY = pontos.reduce((soma, p) => soma + p.y, 0)
  return { x: somaX / pontos.length, y: somaY / pontos.length }
}

/** Caixa delimitadora dos vértices — usada para quebrar o rótulo na largura do polígono,
 * do mesmo jeito que a sala retangular quebra na sua própria largura. */
export function limitesDoPoligono(pontos: PontoPoligono[]) {
  const xs = pontos.map((p) => p.x)
  const ys = pontos.map((p) => p.y)
  const minX = Math.min(...xs)
  const maxX = Math.max(...xs)
  const minY = Math.min(...ys)
  const maxY = Math.max(...ys)
  return { minX, maxX, minY, maxY, w: maxX - minX, h: maxY - minY }
}
