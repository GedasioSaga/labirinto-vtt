/** As camadas do mapa e a marca de segredo para os jogadores (saíram do `types/map.ts`, Fase 3). */

// ─────────────────────────────────────────────────────────────
// CAMADAS — 9 camadas. 'grid' NÃO entra: MapData.showGrid já é o
// toggle da grade (map.ts:110 no schema anterior) e duplicá-lo criaria duas
// fontes de verdade. Camada é DERIVADA do tipo da entidade; só Prop tem
// override (ver Prop.layer).
// ─────────────────────────────────────────────────────────────
export type LayerId =
  | 'paredes'
  | 'portas'
  | 'salas'
  | 'escadas'
  | 'objetos'
  | 'decoracao'
  | 'iluminacao'
  | 'tokens'
  | 'anotacoes'

export const LAYER_IDS: readonly LayerId[] = [
  'paredes', 'portas', 'salas', 'escadas',
  'objetos', 'decoracao', 'iluminacao', 'tokens', 'anotacoes',
] as const

// ─────────────────────────────────────────────────────────────
// CAMADAS DA FASE 3 (`docs/planos/camadas-fase3-2026-10-22.md`). As 9 de
// `LayerId` continuam iguais (e `hiddenLayers`/`lockedLayers` também); as 13
// camadas padrão somam Chão, Terreno, Desenhos e Telhados, e o mestre pode
// criar camadas livres. A camada de cada item sai de `lib/camadas/padrao.ts`
// (padrão do tipo) e do campo opcional `camada` (escolha do mestre); quem
// pergunta "vê? travada? opacidade?" é `lib/camadas/consulta.ts`.
// ─────────────────────────────────────────────────────────────
export type CamadaPadraoId = LayerId | 'chao' | 'terreno' | 'desenhos' | 'telhados'

/** Camada criada pelo mestre: `livre_` + id aleatório, NUNCA derivado do nome (renomear não muda o id). */
export type CamadaLivreId = `livre_${string}`

export type CamadaId = CamadaPadraoId | CamadaLivreId

/** Uma linha da lista de camadas. `nome` ausente = o rótulo padrão (`lib/camadas/padrao.ts`). */
export interface CamadaDef {
  id: CamadaId
  nome?: string
}

/** A lista de camadas da aventura, de BAIXO para CIMA. Ausente = as 13 padrão na ordem de hoje. */
export interface ModeloDeCamadas {
  ordem: CamadaDef[]
}

/** Uma camada como a tela do jogador a recebe: só o id e a opacidade (ausente = 1). */
export interface CamadaDoJogador {
  id: CamadaId
  alfa?: number
}

/**
 * A camada escolhida para o item. Ausente = a camada padrão do tipo
 * (`camadaPadraoDe`, `lib/camadas/padrao.ts`), sem linha de migração: mapa
 * salvo antes abre igual. Camada livre que não existe mais cai na padrão.
 */
export interface NaCamada {
  camada?: CamadaId
}

/**
 * A5 — "Oculto para jogadores": o item nunca sai no recorte do jogador
 * (`lib/fogFilter.ts`), mas continua no editor (desenhado esmaecido) e
 * continua valendo para movimento e colisão no mestre. Distinto de `hidden`,
 * que é "Oculto no editor". `undefined` === false, sem migração.
 */
export interface PlayerSecret {
  secret?: boolean
}
