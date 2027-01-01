/**
 * A ORDEM DE DESENHO por camada (`docs/planos/camadas-fase3-2026-10-22.md`,
 * "Ordem e render"). As FAIXAS são a ordem de `world.addChild` de hoje, de
 * baixo para cima, copiada do código; `ordemDeRender` diz em que altura cada
 * par (faixa, camada) entra, a partir da lista de camadas do mestre.
 *
 * Função pura: não sabe de Pixi. Quem monta a pilha (fatias 3 e 4) cria um
 * container por entrada que tiver itens.
 */
import type { CamadaId, CamadaPadraoId, ModeloDeCamadas } from '../../types/map'
import { CAMADAS_PADRAO, ehCamadaPadrao, indicePadrao, type TipoDeObjeto } from './padrao'

/** Só no jogador: o lado da névoa. Reordenar camadas só permuta DENTRO da zona. */
export type ZonaDaNevoa = 'sob-a-nevoa' | 'sobre-a-nevoa'

export interface Faixa {
  /** O nome do container no código (`pixi/PixiCanvas.tsx`, `player/PlayerView.tsx`). */
  readonly id: string
  /** Os tipos de objeto cujo campo `camada` decide onde o item vai. Vazio = faixa derivada (nome de sala, máscara, textura presa em Terreno) ou fixa. */
  readonly tipos: readonly TipoDeObjeto[]
  /**
   * As camadas padrão que moram nesta faixa hoje. Vazia = FIXA (fundo, grade,
   * névoa, zona oculta, ferramentas de edição): fica onde está, fora da lista.
   * Duas camadas na mesma faixa (paredes e portas nas linhas; Objetos e
   * Decoração nos móveis) desenham hoje no MESMO container, na ordem do array:
   * enquanto as duas estão no lugar, continuam juntas, pixel por pixel.
   */
  readonly camadas: readonly CamadaPadraoId[]
  readonly zona?: ZonaDaNevoa
}

/** Um container da pilha: a faixa e as camadas cujos itens vão nele. Lista vazia = faixa fixa. */
export interface EntradaDaOrdem {
  readonly faixa: string
  readonly camadas: readonly CamadaId[]
}

/** Item de um tipo numa camada que não é a nativa da faixa dele (ex.: parede posta em Tokens). */
export interface ParDeFaixa {
  readonly faixa: string
  readonly camada: CamadaId
}

const FIXA: readonly CamadaPadraoId[] = []

function faixa(id: string, tipos: readonly TipoDeObjeto[], camadas: readonly CamadaPadraoId[], zona?: ZonaDaNevoa): Faixa {
  return zona === undefined ? { id, tipos, camadas } : { id, tipos, camadas, zona }
}

/**
 * Editor (`pixi/PixiCanvas.tsx` ~1257-1330). Notas do que o código faz hoje:
 * `mapRasterSprite` é o chão (com linhas e marcadores) em imagem, no modo raster;
 * perigo, zona de perigo, gatilho, esteira, terreno difícil e nomes dos lugares somem com Salas
 * (`hiddenLayers.includes('salas')` ou `visibleRegions`), por isso são de Salas;
 * cones de vigia e rotas de patrulha NÃO seguem o olho de Tokens hoje e
 * facções vêm do filtro de território: ficam fixos.
 */
export const FAIXAS_EDITOR: readonly Faixa[] = [
  faixa('backgroundSprite', [], FIXA),
  faixa('pisoDeBaixoContainer', [], FIXA),
  faixa('mapBoundsGraphics', [], FIXA),
  faixa('mapFrameContainer', [], FIXA),
  // AREIA NO MAR DO FUNDO (28/12/2026, `pixi/areiaDoFundoNoMapa.ts`): logo acima do fundo da cena, embaixo de todo o Chão.
  // Fixa como o mar embaixo dela: não sobe com a camada Chão, mas some com o olho dela.
  faixa('areiaDoFundo', [], FIXA),
  // RELEVO COM ALTURA (`pixi/relevo/relevoNoMapa.ts`): o chão do andar inteiro embaixo de tudo; o que ele pintou e a neve por cima
  // das Texturas e do Chão com material; a pedra por cima da água e dos trilhos; as pontes por cima dela. Contam como Terreno. A ponte com alguém passando
  // embaixo sobe para cima das fichas (`relevoPontesPorCima`).
  faixa('relevoBase', [], ['terreno']),
  faixa('mapRasterSprite', ['peca'], ['chao']),
  faixa('floorGraphics', ['peca'], ['chao']),
  faixa('mapLinesGraphics', ['linha', 'marcador'], ['paredes', 'portas']),
  faixa('regionsContainer', ['regiao'], ['salas']),
  faixa('perigosGraphics', [], ['salas']),
  faixa('drawingsGraphics', ['desenho'], ['desenhos']),
  faixa('secretDrawingsGraphics', ['desenho'], ['desenhos']),
  faixa('texturas', [], ['terreno']),
  // TERRENO DO CHÃO (CHÃO E CAMINHO, 12/11/2026): a peça de Chão com material, ACIMA
  // das Texturas e abaixo da luz do relevo (`pixi/terrenoDoChao.ts`). O Liso fica no `floorGraphics`.
  faixa('terrenoDoChao', [], ['chao']),
  // A PINTURA DE CIMA (29/12/2026, `pixi/pinturaDeCima.ts`): a pincelada dada em cima do Chão com material. Conta como Terreno.
  faixa('pinturaSobreOChao', [], ['terreno']),
  faixa('relevoChao', [], ['terreno']),
  // CAVERNA (`pixi/caverna/cavernaNoMapa.ts`): o piso cavado cobre o Chão, com material ou sem, a textura e o caminho que já estavam
  // ali, e fica embaixo da água e dos trilhos; a massa de pedra, lá em cima, por cima deles. Contam como Terreno, as duas.
  faixa('cavernaChao', [], ['terreno']),
  // O que se pintou ou se pôs no cavado DEPOIS de cavar.
  faixa('pinturaNaCaverna', [], ['terreno']),
  // CHÃO MOLHADO (Ambiente, 12/11/2026): a chuva escurece o chão e a neve junta, por cima do
  // chão, das Texturas e do terreno, abaixo da luz do relevo (`pixi/chaoMolhado.ts`). Clima: fixa.
  faixa('chaoMolhado', [], FIXA),
  // ÁGUA (pedido de 12/11/2026, `pixi/aguaDoMapa.ts`): rios, lagos e mares ACIMA das Texturas, do
  // terreno e do chão molhado (a grama pintada não cobre a água), abaixo da luz do relevo. Conta como Chão.
  faixa('aguaDoMapa', [], ['chao']),
  // POÇAS DE LÍQUIDO (14/12/2026, `pixi/pocaNoEditor.ts`): acima da água, abaixo do relevo. Contam como Chão.
  faixa('pocasDoMapa', [], ['chao']),
  // PLATAFORMAS (mecânica 3b, `pixi/plataformasNoEditor.ts`): acima das poças, abaixo do relevo. Contam como Chão.
  faixa('plataformasDoMapa', [], ['chao']),
  faixa('relevoContainer', [], ['terreno']),
  // TRILHOS (28/12/2026, `pixi/ferrovia/trilhosNoMapa.ts`): por cima da água e do abismo, que a ponte atravessa. Contam como Terreno.
  faixa('trilhosDoMapa', [], ['terreno']),
  faixa('cavernaRocha', [], ['terreno']),
  faixa('relevoPedra', [], ['terreno']),
  // A CACHOEIRA DO RELEVO (30/12/2026, `pixi/cachoeiraDoMapa.ts`): cai por cima da pedra, embaixo das pontes. É água: conta como Chão.
  faixa('cachoeiraDoRelevo', [], ['chao']),
  faixa('relevoPontes', [], ['terreno']),
  // O CLARO DA JANELA (22/12/2026, item 13, `pixi/luz/clarosDasJanelas.ts`): a luz do sol no chão, sob a grade. Conta como Chão.
  faixa('claroDasJanelas', [], ['chao']),
  // AS MARCAS DO MESTRE NO CHÃO (27/12/2026): o gatilho de área, o "Quem manda aqui" e as setas da esteira ficavam logo
  // acima das salas, e a textura do chão as cobria: ligar não mudava nada na tela. Por cima de todo o chão, embaixo da grade.
  faixa('areaTriggersGraphics', [], ['salas']),
  faixa('faccoesGraphics', [], FIXA),
  faixa('conveyorsGraphics', [], ['salas']),
  faixa('terrenoDificilGraphics', [], ['salas']),
  // GRADE POR CIMA DO CHÃO (qualidade de vida, 26/11/2026): antes ficava logo acima das salas e
  // o chão com material (Tábuas), as Texturas e a água cobriam a grade que a batalha usa. Agora
  // passa por cima de todo o chão e fica abaixo da borda da sala, das paredes e das portas.
  faixa('gridFloorMask', [], FIXA),
  faixa('gridOutsideMask', [], FIXA),
  faixa('gridOutsideGraphics', [], FIXA),
  faixa('gridGraphics', [], FIXA),
  faixa('gridAlignOverlayGraphics', [], FIXA),
  faixa('regionStrokesContainer', ['regiao'], ['salas']),
  faixa('pathsGraphics', ['desenho'], ['anotacoes']),
  faixa('secretPathsGraphics', ['desenho'], ['anotacoes']),
  // AS SOMBRAS NO CHÃO (22/12/2026, itens 1 e 2, `pixi/sombra/noEditor.ts`): embaixo de carimbo, móvel e parede. Fixa.
  // As bordas vivas (itens 6 e 7, `pixi/bordas/bordasNoEditor.ts`), por cima delas e coladas nos carimbos: contam como Terreno.
  faixa('sombrasDoChao', [], FIXA),
  faixa('bordasDoMapa', [], ['terreno']),
  // CIDADE (P30, `pixi/cidade/cidadeNoMapa.ts`): a terra pisada e os fundos das casas, embaixo de quem anda.
  faixa('cidadeQuintal', [], ['terreno']),
  faixa('carimbos', ['carimbo'], ['terreno']),
  // `drawWalls` recebe TODAS as paredes visíveis, com porta ou sem: as portas também desenham aqui.
  faixa('wallsGraphics', ['parede'], ['paredes', 'portas']),
  faixa('doorsGraphics', ['parede'], ['portas']),
  faixa('stairsGraphics', ['escada'], ['escadas']),
  faixa('secretStairsGraphics', ['escada'], ['escadas']),
  // A LINHA DA BORDA DO MAPA (28/12/2026, `pixi/drawMapBounds.ts`): por cima do chão, da grade e também das paredes e portas, que a
  // sala encostada na beira punha em cima dela; embaixo de móveis e fichas. Só do mestre.
  faixa('linhaDaBorda', [], FIXA),
  faixa('nuvensContainer', [], ['terreno']),
  faixa('textLabelsContainer', ['desenho'], ['anotacoes']),
  faixa('propsContainer', ['objeto'], ['objetos', 'decoracao']),
  // A ÁGUA POR CIMA DAS PONTES (08/12/2026, `pixi/aguaDoMapa.ts`): na Alta a laje e os degraus para o canal somem
  // debaixo da água; logo acima dos objetos. Fixa (é a água, não um objeto); vazia fora da Alta.
  faixa('aguaSobreAsPontes', [], FIXA),
  // NOME DA SALA POR CIMA DOS MÓVEIS (24/11/2026), como no jogador (`roomNames` depois de `props`).
  // Abaixo dos móveis ele sumia no editor desde que os móveis viraram imagem opaca (MT12, 27/10):
  // a mesa ou o tapete no meio da sala, onde a etiqueta mora, tapava o nome inteiro.
  faixa('roomNamesContainer', ['regiao'], ['salas']),
  faixa('lightsContainer', ['luz'], ['iluminacao']),
  // O GÁS POR CIMA DOS OBJETOS (pedido do dono de 20/12/2026: "os objetos deveriam ficar dentro da névoa e não em
  // cima"). O gás da sala (`hazardsGraphics`) e o gás pintado (`gasPintadoDoMapa`, `pixi/gasNoEditor.ts`, o pincel do
  // Perigo › Gás) cobrem o desenho do mapa como no jogador (`hazards` e `gasPintadoContainer` depois de `lights`):
  // chão, grade, paredes, portas, escadas, objetos, nomes das salas e luzes ficam DENTRO do gás. Por cima dele seguem
  // os cones de vigia, as rotas, os rastros, a gente, a grade de batalha, os nomes dos lugares, as fichas, os pinos,
  // os telhados e as ferramentas de edição. Contam como Salas (a camada Salas movida leva o gás junto).
  // Antes: 19/12/2026 subiu o gás de cima das salas para cima do chão, da água e das poças (sobre ladrilho sumia).
  faixa('hazardsGraphics', [], ['salas']),
  faixa('gasPintadoDoMapa', [], ['salas']),
  faixa('watchConesGraphics', [], FIXA),
  faixa('patrolRoutesGraphics', [], FIXA),
  // A VIDA (R0.3 da rotina de NPC, `pixi/gente/`): a gente de fundo, os cones, as marcas e as ondas do barulho,
  // embaixo das fichas e do mapa de luz. Só o mestre desenha todos; vazia sem vida na cena.
  // RASTROS (mecânica 1): as marcas no chão, logo abaixo da gente. Fixa; vazia sem rastro na cena.
  faixa('rastrosDoMapa', [], FIXA),
  // ÁREAS PRESAS ÀS FICHAS (22/12/2026, item 32, `pixi/canvas/desenho/areasNoMapa.ts`): por cima dos rastros, embaixo da gente. Fixa.
  faixa('areasPresasDoMapa', [], FIXA),
  faixa('genteDaVida', [], FIXA),
  // TREM (28/12/2026, `pixi/ferrovia/trensNoMapa.ts`): os vagões, por cima dos trilhos e embaixo das fichas, que vão em cima deles. Fixa.
  faixa('trensDoMapa', [], FIXA),
  // A NÉVOA BAIXA da atmosfera (31/12/2026): os telhados e as copas saem dela. Fixa.
  faixa('nevoaBaixa', [], FIXA),
  // CIDADE (P30): os telhados das casas leves. Embaixo das fichas do editor: o mestre não perde ninguém de vista.
  faixa('cidadeTelhados', [], ['telhados']),
  // COPAS (22/12/2026, item 20, `pixi/copas/carimbosComCopas.ts`): a copa da árvore por cima dos móveis, das paredes e da gente.
  faixa('copasDoMapa', [], ['terreno']),
  // MODO BATALHA (B5): a grade de batalha por cima da planta e abaixo de nomes,
  // fichas e pinos. No editor o telhado já fica acima das fichas, então ela fica abaixo dele.
  faixa('gradeDaBatalha', [], FIXA),
  faixa('nomesDosLugaresContainer', [], ['salas']),
  // A SOMBRA DAS FICHAS (22/12/2026, item 4): logo embaixo delas. Fixa.
  faixa('sombrasDasFichas', [], FIXA),
  // A ERUPÇÃO NO CHÃO (30/12/2026): a marca e a sombra das pedras, embaixo das fichas. Fixa.
  faixa('erupcaoNoChao', [], FIXA),
  faixa('tokensContainer', ['ficha'], ['tokens']),
  faixa('relevoPontesPorCima', [], ['terreno']),
  // AS BARRAS DA JAULA (27/12/2026, `pixi/passagens/barrasPorCima.ts`): por cima da ficha presa nela. Fixa.
  faixa('barrasDasJaulas', [], FIXA),
  // AS MARCAS "?" E "!" (30/12/2026, `pixi/gente/camadaDaGente.ts`): por cima de todas as fichas. Fixa.
  faixa('marcasDaVida', [], FIXA),
  // A FUMAÇA DO TREM (28/12/2026): por cima das fichas que vão nele. Fixa.
  faixa('fumacaDosTrens', [], FIXA),
  // PRÉDIO POR FORA (27/12/2026, `pixi/predios/prediosNoEditor.ts`): por cima das fichas, que ficam atrás dele, e embaixo das zonas
  // ocultas e dos pinos, que o mestre precisa achar. Vai com a camada Telhados.
  faixa('prediosDoMapa', [], ['telhados']),
  faixa('concealZonesContainer', [], FIXA),
  faixa('pinsContainer', ['pino'], ['anotacoes']),
  faixa('telhadosContainer', ['telhado'], ['telhados']),
  // Objeto Fogo (27/10/2026): as chamas POR CIMA do telhado (a casa queimando vista de fora), `pixi/fogosDoMapa.ts`.
  faixa('fogosContainer', [], FIXA),
  // QUEM ESTÁ NO AR (30/12/2026): o dirigível, o balão e quem vai neles passam por cima dos telhados e do fogo. Fixa.
  faixa('fichasNoAr', [], FIXA),
  // A ERUPÇÃO NO AR (30/12/2026): a coluna de fumaça e as pedras passam por cima de tudo o que é do mapa, e o clarão por cima dela. Fixas.
  faixa('erupcaoNoAr', [], FIXA),
  faixa('claraoDaErupcao', [], FIXA),
  // BATALHA F3 (Q7): o Judge por cima das fichas, dos telhados e dos fogos, abaixo das alças e guias do editor (`pixi/judgeDoMapa.ts`).
  faixa('judgeContainer', [], FIXA),
  faixa('fantasmaDeTesteContainer', [], FIXA),
  faixa('straightenGhostGraphics', [], FIXA),
  faixa('floorSelectionGraphics', [], FIXA),
  faixa('handlesGraphics', [], FIXA),
  // O contorno da planta ou pedra escolhida (`pixi/soltas/gestoDasSoltas.ts`).
  faixa('contornoDaSolta', [], FIXA),
  // O contorno da mancha pintada escolhida (`pixi/manchas/gestoDasManchas.ts`).
  faixa('contornoDaMancha', [], FIXA),
  // O contorno e as alças da forma do relevo e da parte da caverna escolhidas com a seta (`pixi/relevoNoEditor.ts`, `pixi/cavernaNoEditor.ts`).
  faixa('contornoDaForma', [], FIXA),
  faixa('contornoDaParte', [], FIXA),
  faixa('hoverGraphics', [], FIXA),
  faixa('areaSelectionOutlineGraphics', [], FIXA),
  faixa('draftGraphics', [], FIXA),
  faixa('anelDoPincelGraphics', [], FIXA),
  faixa('areaMarqueeGraphics', [], FIXA),
  faixa('guidesGraphics', [], FIXA),
  faixa('angleIndicatorContainer', [], FIXA),
  faixa('guideLabelsContainer', [], FIXA),
]

const SOB: ZonaDaNevoa = 'sob-a-nevoa'
const SOBRE: ZonaDaNevoa = 'sobre-a-nevoa'

/**
 * Jogador (`player/PlayerView.tsx` ~3055-3138): a planta sob a névoa (com os
 * objetos presos na parede por cima das paredes), as 6
 * faixas da névoa (a penumbra e as 5 de antes; fixas, sem zona) e, por cima, luz de longe, a gente de fundo, telhados,
 * porta no telhado, pílulas, marcas, pinos e fichas. As máscaras andam com o
 * container que recortam. `walls` com paredes e portas por analogia com o
 * editor (não conferido no `drawWalls` do jogador).
 */
export const FAIXAS_JOGADOR: readonly Faixa[] = [
  faixa('mapBackground', [], FIXA, SOB),
  // AREIA NO MAR DO FUNDO (28/12/2026): o recorte já vem cortado no que ela conhece, e a névoa cobre o resto. Fixa, como no editor.
  faixa('areiaDoFundo', [], FIXA, SOB),
  // RELEVO COM ALTURA (`player/vista/alturasNaCena.ts`): as mesmas cinco faixas do editor, com a máscara do conhecido; a ponte que passa
  // por cima de alguém, com a da visão. Essa é fixa: precisa ficar logo acima das fichas.
  faixa('relevoBaseMask', [], ['terreno'], SOB),
  faixa('relevoBase', [], ['terreno'], SOB),
  faixa('raster', ['peca'], ['chao'], SOB),
  faixa('floor', ['peca'], ['chao'], SOB),
  faixa('mapLines', ['linha', 'marcador'], ['paredes', 'portas'], SOB),
  faixa('regions', ['regiao'], ['salas'], SOB),
  faixa('perigos', [], ['salas'], SOB),
  faixa('drawings', ['desenho'], ['desenhos'], SOB),
  faixa('texturasMask', [], ['terreno'], SOB),
  faixa('texturasContainer', [], ['terreno'], SOB),
  // TERRENO DO CHÃO (CHÃO E CAMINHO, 12/11/2026): a peça com material, acima das texturas, com a máscara do conhecido.
  faixa('terrenoMask', [], ['chao'], SOB),
  faixa('terrenoContainer', [], ['chao'], SOB),
  // A PINTURA DE CIMA e o piso da CAVERNA (`player/vista/cavernaNaCena.ts`), como no editor: o cavado cobre o Chão, e a pedra vem por
  // cima dos trilhos. Todas sob a máscara do conhecido.
  faixa('pinturaSobreOChaoMask', [], ['terreno'], SOB),
  faixa('pinturaSobreOChao', [], ['terreno'], SOB),
  faixa('relevoChaoMask', [], ['terreno'], SOB),
  faixa('relevoChao', [], ['terreno'], SOB),
  faixa('cavernaChaoMask', [], ['terreno'], SOB),
  faixa('cavernaChao', [], ['terreno'], SOB),
  faixa('pinturaNaCavernaMask', [], ['terreno'], SOB),
  faixa('pinturaNaCaverna', [], ['terreno'], SOB),
  // CHÃO MOLHADO (Ambiente, 12/11/2026): o molhado e a neve sobre o chão, só no que o jogador conhece.
  faixa('chaoMolhadoMask', [], FIXA, SOB),
  faixa('chaoMolhadoContainer', [], FIXA, SOB),
  // ÁGUA (12/11/2026, `pixi/aguaDoMapa.ts`): a parada no lembrado (fora da visão) e a viva na
  // visão de agora, cada uma com a sua máscara. Mora em Chão, como no editor.
  faixa('aguaParadaMask', [], ['chao'], SOB),
  faixa('aguaParadaContainer', [], ['chao'], SOB),
  faixa('aguaVivaMask', [], ['chao'], SOB),
  faixa('aguaContainer', [], ['chao'], SOB),
  // POÇAS DE LÍQUIDO (14/12/2026, `player/vista/pocasNaCena.ts`): sob a máscara do conhecido, como os objetos.
  faixa('pocasMask', [], ['chao'], SOB),
  faixa('pocasContainer', [], ['chao'], SOB),
  // PLATAFORMAS (mecânica 3b, `player/vista/plataformasNaCena.ts`): sob a máscara do conhecido, acima das poças.
  faixa('plataformasMask', [], ['chao'], SOB),
  faixa('plataformasContainer', [], ['chao'], SOB),
  faixa('relevoMask', [], ['terreno'], SOB),
  faixa('relevoContainer', [], ['terreno'], SOB),
  // BARRANCO: em Terreno, logo acima do relevo, com a máscara do conhecido (no editor mora dentro do relevoContainer).
  faixa('barrancoMask', [], ['terreno'], SOB),
  faixa('barrancoContainer', [], ['terreno'], SOB),
  // TRILHOS (28/12/2026): como no editor, por cima da água e do abismo, com a máscara do conhecido.
  faixa('trilhosMask', [], ['terreno'], SOB),
  faixa('trilhosContainer', [], ['terreno'], SOB),
  faixa('cavernaRochaMask', [], ['terreno'], SOB),
  faixa('cavernaRocha', [], ['terreno'], SOB),
  faixa('relevoPedraMask', [], ['terreno'], SOB),
  faixa('relevoPedra', [], ['terreno'], SOB),
  faixa('cachoeiraDoRelevoMask', [], ['chao'], SOB),
  faixa('cachoeiraDoRelevo', [], ['chao'], SOB),
  faixa('relevoPontesMask', [], ['terreno'], SOB),
  faixa('relevoPontes', [], ['terreno'], SOB),
  // CIDADE (P30): os fundos das casas que ela conhece, com a máscara do conhecido.
  faixa('cidadeQuintalMask', [], ['terreno'], SOB),
  faixa('cidadeQuintal', [], ['terreno'], SOB),
  // O CLARO DA JANELA (22/12/2026, item 13, `player/vista/clarosDasJanelasNaCena.ts`): a luz do sol no chão, sob a grade. Conta como Chão.
  faixa('claroDasJanelasMask', [], ['chao'], SOB),
  faixa('claroDasJanelas', [], ['chao'], SOB),
  // GRADE POR CIMA DO CHÃO (26/11/2026), como no editor: o chão com material não a cobre mais.
  faixa('gridMask', [], FIXA, SOB),
  faixa('grid', [], FIXA, SOB),
  faixa('regionStrokes', ['regiao'], ['salas'], SOB),
  faixa('paths', ['desenho'], ['anotacoes'], SOB),
  // AS SOMBRAS NO CHÃO (22/12/2026, itens 1 e 2, `player/vista/sombrasNaCena.ts`): embaixo de carimbo, móvel e parede, então nunca
  // pintam o topo de nada. Fixas. As bordas vivas (itens 6 e 7), por cima delas e coladas nos carimbos: contam como Terreno.
  faixa('sombrasDoChaoMask', [], FIXA, SOB),
  faixa('sombrasDoChao', [], FIXA, SOB),
  faixa('bordasMask', [], ['terreno'], SOB),
  faixa('bordasContainer', [], ['terreno'], SOB),
  faixa('carimbosMask', [], ['terreno'], SOB),
  faixa('carimbosContainer', ['carimbo'], ['terreno'], SOB),
  // OBJETO QUE PASSA DA BORDA DO MAPA (09/12/2026, `player/recorteDosMoveis.ts`): as máscaras do retângulo do mapa
  // para as faixas dos móveis. Nunca desenham nada; fixa, sem camada.
  faixa('mascarasDosMoveis', [], FIXA, SOB),
  // OS MÓVEIS NA LEMBRANÇA (30/12/2026, `player/vista/moveisLembrados.ts`): logo embaixo dos que ela vê agora. Fixa.
  faixa('moveisLembrados', [], FIXA, SOB),
  faixa('props', ['objeto'], ['objetos', 'decoracao'], SOB),
  faixa('chamasCamada', ['objeto'], ['objetos', 'decoracao'], SOB),
  faixa('propImages', ['objeto'], ['objetos', 'decoracao'], SOB),
  // A ÁGUA POR CIMA DAS PONTES (08/12/2026): logo acima da imagem dos objetos, como no editor.
  faixa('aguaSobreAsPontes', [], FIXA, SOB),
  faixa('stairs', ['escada'], ['escadas'], SOB),
  faixa('walls', ['parede'], ['paredes', 'portas'], SOB),
  faixa('doorHints', ['parede'], ['portas'], SOB),
  faixa('doors', ['parede'], ['portas'], SOB),
  // OBJETO PRESO NA PAREDE (decisão 20 do mestre, achado N4): a tocha e a armadura
  // atravessadas na parede, com a chama, logo acima das paredes e ainda sob a
  // névoa. Fixa: os móveis presos ficam neste container, fora da lista de camadas.
  faixa('objetosNaParede', [], FIXA, SOB),
  // L7 (MUR): a Muralha da batalha (as casas que viram parede enquanto a técnica dura), com a cara de pedra do mestre
  // (`pixi/drawZonas.ts`). Sob a névoa como as paredes: na visão, inteira; no lembrado, escurecida; no nunca visto, preto.
  faixa('muralhasDaBatalha', [], FIXA, SOB),
  faixa('nuvens', [], ['terreno'], SOB),
  // OLHAR PARA BAIXO (A VISTA DO JOGADOR, 16/12/2026, `player/vista/aberturasNaCena.ts`): a imagem de cada abertura,
  // acima do chão, das paredes e dos objetos, logo abaixo dos nomes das salas e sob a névoa. Fixa.
  faixa('aberturasDaVista', [], FIXA, SOB),
  faixa('roomNames', ['regiao'], ['salas'], SOB),
  faixa('textLabels', ['desenho'], ['anotacoes'], SOB),
  faixa('propLabels', ['objeto'], ['objetos', 'decoracao'], SOB),
  faixa('lights', ['luz'], ['iluminacao'], SOB),
  // A VIDA (R0.3 da rotina de NPC, `player/vista/genteNaCena.ts`): a gente de fundo, os cones, as marcas e as ondas do
  // barulho que o mestre já recortou. Desde o R1.3 fica SOB A NÉVOA, logo acima das luzes e embaixo do gás, da
  // penumbra e do mapa de luz: a gente escurece na beira da vista e à noite como o chão em que pisa, e quem desliza
  // para fora da vista entre dois tiques some na névoa. Fica embaixo dos telhados e das fichas, como a faixa
  // `genteDaVida` do editor. Fixa: não segue a camada Tokens nem o último avistamento.
  // RASTROS: como no editor, logo abaixo da gente e sob a névoa (escurecem na beira da vista e à noite como o chão).
  faixa('rastrosDoMapa', [], FIXA, SOB),
  // ÁREAS PRESAS ÀS FICHAS (22/12/2026, item 32, `player/vista/areasNaCena.ts`): por cima dos rastros, embaixo da gente. Fixa.
  faixa('areasPresasDoMapa', [], FIXA, SOB),
  faixa('genteDaVida', [], FIXA, SOB),
  // TREM (28/12/2026, `player/vista/trensNaCena.ts`): os vagões que ela vê, sob a visão de agora. Fixa.
  faixa('trensMask', [], FIXA, SOB),
  faixa('trensDoMapa', [], FIXA, SOB),
  // COPAS (22/12/2026, item 20, `pixi/copas/`): cobrem a gente e os móveis; o perigo e o gás ficam por cima (aviso não se esconde).
  faixa('copasDoMapa', [], ['terreno'], SOB),
  faixa('hazardsMask', [], ['salas'], SOB),
  faixa('hazards', [], ['salas'], SOB),
  // GÁS PINTADO (15/12/2026, `player/vista/gasPintadoNaCena.ts`): o recorte dele, sob a máscara da visão de agora.
  faixa('gasPintadoMask', [], ['salas'], SOB),
  faixa('gasPintadoContainer', [], ['salas'], SOB),
  faixa('triggers', [], ['salas'], SOB),
  // O TÚNEL DO TREM (28/12/2026, `player/vista/tunelNaCena.ts`): a pedra em volta da passageira, e os carros enquanto ela dura, por cima de
  // tudo o que é do morro e ainda sob a névoa. Na `tunelMask` moram também os furos do que fica acima da névoa. Fixa, vazia fora do túnel.
  faixa('tunelMask', [], FIXA, SOB),
  faixa('tunelDoTrem', [], FIXA, SOB),
  // PENUMBRA POR DENTRO (sombras da caça de 12/11/2026, `pixi/mapaDePenumbra.ts`):
  // o escuro macio do visto e a tinta fria do lembrado, em multiply, DEBAIXO do
  // nunca visto e da zona oculta. Só escurece; quem decide o que aparece
  // continua sendo a máscara dura de `fogUnknown`. Fixa, sem zona, como a névoa.
  faixa('penumbra', [], FIXA),
  faixa('fogUnknown', [], FIXA),
  faixa('knownMask', [], FIXA),
  faixa('fogDim', [], FIXA),
  faixa('visionMask', [], FIXA),
  faixa('concealed', [], FIXA),
  // A NÉVOA BAIXA da atmosfera (31/12/2026): acima da névoa do que ela não vê, como a neblina, e embaixo das construções, dos telhados e das fichas. Fixa.
  faixa('nevoaBaixa', [], FIXA, SOBRE),
  // CONSTRUÇÕES (12/11/2026, decisão do mestre: "como o telhado da casa"): a torre, o moinho, o poço... que o
  // jogador viu saem inteiros e lembrados ACIMA da névoa, logo abaixo dos telhados (o telhado de uma casa continua
  // cobrindo o pilar de dentro dela). Só na tela do jogador; no editor ficam com os objetos. Fixa: fora das camadas.
  faixa('construcoes', [], FIXA, SOBRE),
  faixa('farLights', ['luz'], ['iluminacao'], SOBRE),
  // CIDADE (P30): o telhado da casa leve que ela conhece, inteiro por cima da névoa, como a construção.
  faixa('cidadeTelhados', [], ['telhados'], SOBRE),
  faixa('roofCut', ['telhado'], ['telhados'], SOBRE),
  faixa('roofs', ['telhado'], ['telhados'], SOBRE),
  faixa('peekedRoofs', ['telhado'], ['telhados'], SOBRE),
  faixa('peekMask', ['telhado'], ['telhados'], SOBRE),
  // O TELHADO DE DENTRO (22/12/2026, item 20, `player/vista/tetosDeDentro.ts`): a casa em que ela está, coberta no que ela não vê.
  faixa('tetosDeDentro', [], ['telhados'], SOBRE),
  faixa('portasNoTelhado', ['parede'], ['portas'], SOBRE),
  // As chamas do objeto Fogo, por cima dos telhados: só chega fogo que a visão (ou o telhado à vista) deixou passar (`fogFilter.ts`).
  faixa('fogos', [], FIXA, SOBRE),
  // MODO BATALHA (B5): acima da névoa e dos telhados, abaixo de pílulas, marcas, pinos e fichas.
  faixa('gradeDaBatalha', [], FIXA, SOBRE),
  faixa('nomesDosLugares', [], ['salas'], SOBRE),
  faixa('marks', [], FIXA, SOBRE),
  faixa('pins', ['pino'], ['anotacoes'], SOBRE),
  faixa('lastSeen', ['ficha'], ['tokens'], SOBRE),
  // A ERUPÇÃO NO CHÃO: idem, só onde ela vê agora. Fixa.
  faixa('erupcaoNoChaoMask', [], FIXA, SOBRE),
  faixa('erupcaoNoChao', [], FIXA, SOBRE),
  // A SOMBRA DAS FICHAS (22/12/2026, item 4): logo embaixo delas. Fixa.
  faixa('sombrasDasFichas', [], FIXA, SOBRE),
  faixa('tokens', ['ficha'], ['tokens'], SOBRE),
  faixa('relevoPontesPorCimaMask', [], FIXA, SOBRE),
  faixa('relevoPontesPorCima', [], FIXA, SOBRE),
  // AS BARRAS DA JAULA (27/12/2026): por cima da ficha presa, só com a ficha que o recorte dela trouxe. Fixa.
  faixa('barrasDasJaulas', [], FIXA, SOBRE),
  // AS MARCAS "?" E "!" (30/12/2026): por cima das fichas, como no editor, e só enquanto a ficha de baixo está desenhada. Fixa.
  faixa('marcasDaVida', [], FIXA, SOBRE),
  // A FUMAÇA DO TREM (28/12/2026): por cima de quem vai nele, com a mesma visão de agora. Fixa.
  faixa('fumacaMask', [], FIXA, SOBRE),
  faixa('fumacaDosTrens', [], FIXA, SOBRE),
  // A ERUPÇÃO NO AR: a coluna e as pedras, cortadas pela visão de agora. O clarão cobre a tela toda por igual, sem dizer de onde vem. Fixas.
  faixa('erupcaoNoArMask', [], FIXA, SOBRE),
  faixa('erupcaoNoAr', [], FIXA, SOBRE),
  faixa('claraoDaErupcao', [], FIXA, SOBRE),
  // A PORTA DO VEÍCULO (26/12/2026): o pino preso ao navio fica por cima do casco, senão a jogadora não acha por onde entrar.
  faixa('portasDosVeiculos', [], FIXA, SOBRE),
  // FECHADURAS G3b (docs/design/fechaduras/PLANO.md): o selo da porta trancada acima da névoa e das fichas, para a
  // metade do lado de lá não sumir no escuro e a ficha encostada não o cobrir (`pixi/drawDoors.ts:drawSelosDasPortas`).
  // Fixa: a porta debaixo de um telhado à vista fica sem ele (`lib/telhado/portasDeFora.ts:portasSemTelhadoPorCima`).
  faixa('selosDasPortas', [], FIXA, SOBRE),
  // BATALHA F3 (Q7): o Judge por cima das fichas e da névoa, sempre visível (`pixi/judgeDoMapa.ts`).
  faixa('judge', [], FIXA, SOBRE),
]

/**
 * O tipo de objeto que É a camada. A faixa dele dá a altura da camada na
 * pilha (a FAIXA PRINCIPAL); as outras faixas da camada são de hoje e se
 * entrelaçam com as vizinhas (nome de sala logo abaixo das fichas, linha de
 * parede no chão, caminho sob as paredes).
 */
const TIPO_PRINCIPAL: Record<CamadaPadraoId, TipoDeObjeto> = {
  chao: 'peca',
  salas: 'regiao',
  desenhos: 'desenho',
  terreno: 'carimbo',
  paredes: 'parede',
  portas: 'parede',
  escadas: 'escada',
  objetos: 'objeto',
  decoracao: 'objeto',
  iluminacao: 'luz',
  tokens: 'ficha',
  anotacoes: 'pino',
  telhados: 'telhado',
}

/**
 * A faixa principal da camada: a primeira com o tipo dela em que ela mora
 * sozinha; sem nenhuma assim (Paredes divide a faixa das paredes com Portas;
 * Objetos e Decoração dividem a dos móveis), a primeira com o tipo dela.
 * No editor, as principais seguem a lista padrão de baixo para cima.
 * undefined = camada livre, ou a zona do jogador não tem a camada.
 */
export function faixaPrincipal(camada: CamadaId, faixas: readonly Faixa[]): string | undefined {
  if (!ehCamadaPadrao(camada)) return undefined
  const tipo = TIPO_PRINCIPAL[camada]
  const comOTipo = faixas.filter((f) => f.camadas.includes(camada) && f.tipos.includes(tipo))
  const sozinha = comOTipo.find((f) => f.camadas.length === 1)
  if (sozinha !== undefined) return sozinha.id
  return comOTipo.length > 0 ? comOTipo[0].id : undefined
}

/**
 * As camadas padrão que "seguem a ordem padrão": a maior subsequência da lista
 * com índice padrão crescente. Empate de tamanho: fica a que mantém as
 * posições mais baixas da lista — na troca de duas vizinhas, a de CIMA na
 * lista é a que mudou (ela vira bloco acima da outra). Camada padrão que falta
 * no modelo conta como no lugar: mapa com modelo incompleto abre como hoje.
 */
function camadasNoLugar(lista: readonly CamadaId[]): Set<CamadaId> {
  const padrao = lista.filter(ehCamadaPadrao)
  const indices = padrao.map(indicePadrao)
  // maior[i] = tamanho da maior subsequência crescente que COMEÇA em i.
  const maior = indices.map(() => 1)
  for (let i = indices.length - 1; i >= 0; i--) {
    for (let j = i + 1; j < indices.length; j++) {
      if (indices[j] > indices[i]) maior[i] = Math.max(maior[i], maior[j] + 1)
    }
  }
  const noLugar = new Set<CamadaId>()
  let falta = Math.max(0, ...maior)
  let ultimo = -1
  for (let i = 0; i < padrao.length && falta > 0; i++) {
    if (maior[i] === falta && indices[i] > ultimo) {
      noLugar.add(padrao[i])
      ultimo = indices[i]
      falta -= 1
    }
  }
  for (const camada of CAMADAS_PADRAO) if (!lista.includes(camada)) noLugar.add(camada)
  return noLugar
}

/**
 * Faixa dividida (Paredes e Portas nas linhas e nas paredes; Objetos e
 * Decoração nos móveis) com outra camada ENTRE as duas na lista: a de cima
 * deixa de estar no lugar e vira bloco, para a do meio ficar entre elas na
 * tela (a lista manda; lacuna da revisão da fatia 1, decidida na fatia 3).
 * Sem nada entre as duas (ou só camada livre sem itens), continuam juntas no
 * container de hoje.
 */
function separarDivididas(noLugar: Set<CamadaId>, lista: readonly CamadaId[], faixas: readonly Faixa[], livresComItens: ReadonlySet<CamadaId>): void {
  for (const f of faixas) {
    for (let k = 1; k < f.camadas.length; k++) {
      const baixo = f.camadas[k - 1]
      const cima = f.camadas[k]
      if (!noLugar.has(baixo) || !noLugar.has(cima)) continue
      // Camada que falta no modelo conta como no lugar, sem nada entre ela e a vizinha.
      const iBaixo = lista.indexOf(baixo)
      const entre = iBaixo < 0 ? [] : lista.slice(iBaixo + 1, Math.max(iBaixo + 1, lista.indexOf(cima)))
      if (entre.some((c) => ehCamadaPadrao(c) || livresComItens.has(c))) noLugar.delete(cima)
    }
  }
}

interface Posto {
  readonly entrada: EntradaDaOrdem
  /** true = entrou como bloco (camada movida, livre ou item de outro tipo), não é faixa de hoje. */
  readonly bloco: boolean
}

/** Uma zona (ou o editor inteiro): faixas de hoje no lugar e blocos encaixados pela lista. */
function ordenarZona(
  faixas: readonly Faixa[],
  lista: readonly CamadaId[],
  noLugar: ReadonlySet<CamadaId>,
  extras: readonly ParDeFaixa[],
): EntradaDaOrdem[] {
  const posicao = new Map(faixas.map((f, i) => [f.id, i]))
  const postos: Posto[] = []
  for (const f of faixas) {
    const camadas = f.camadas.filter((c) => noLugar.has(c))
    if (f.camadas.length === 0 || camadas.length > 0) postos.push({ entrada: { faixa: f.id, camadas }, bloco: false })
  }

  // Bloco que cai no fundo da lista entra logo acima do fundo fixo (fundo, moldura).
  let cursor = postos.findIndex((p) => p.entrada.camadas.length > 0) - 1
  if (cursor < -1) cursor = postos.length - 1

  const inserir = (entradas: EntradaDaOrdem[]): void => {
    postos.splice(cursor + 1, 0, ...entradas.map((entrada) => ({ entrada, bloco: true })))
    cursor += entradas.length
  }

  // Só as camadas no lugar com faixa principal NESTA zona servem de piso ou de teto.
  const principalDe = new Map<CamadaId, string>()
  for (const camada of lista) {
    const principal = faixaPrincipal(camada, faixas)
    if (principal !== undefined && noLugar.has(camada)) principalDe.set(camada, principal)
  }
  const indiceFixo = (faixaId: string): number => postos.findIndex((p) => !p.bloco && p.entrada.faixa === faixaId)

  /**
   * Âncora de uma camada no lugar: a faixa dela mais alta que ainda fica entre
   * a principal dela e a principal da próxima camada no lugar da lista. Assim
   * o que vem entre as duas na lista fica entre as duas na tela, mesmo quando
   * a de baixo tem faixa lá no alto (Salas: nome do lugar logo abaixo das
   * fichas). Sem piso, sem teto ou com o teto abaixo do piso (no jogador, os
   * móveis de hoje ficam sob as escadas), vale a faixa mais alta dela.
   */
  const ancoraDe = (camada: CamadaId, acima: readonly CamadaId[]): number => {
    const daCamada = postos.flatMap((p, i) => (!p.bloco && p.entrada.camadas.includes(camada) ? [i] : []))
    if (daCamada.length === 0) return -1
    const maisAlta = daCamada[daCamada.length - 1]
    const piso = principalDe.get(camada)
    const proxima = acima.find((c) => principalDe.has(c))
    const teto = proxima === undefined ? undefined : principalDe.get(proxima)
    if (piso === undefined || teto === undefined) return maisAlta
    const iPiso = indiceFixo(piso)
    const iTeto = indiceFixo(teto)
    if (iTeto < iPiso) return maisAlta
    // `<=`: com a principal dividida (Objetos e Decoração nos móveis), a âncora é a própria faixa dividida.
    const noVao = daCamada.filter((i) => i >= iPiso && i <= iTeto)
    return noVao.length > 0 ? noVao[noVao.length - 1] : maisAlta
  }

  lista.forEach((camada, k) => {
    const deOutroTipo = extras
      .filter((par) => par.camada === camada && posicao.has(par.faixa))
      .map((par) => par.faixa)
    if (noLugar.has(camada)) {
      // Blocos já postos logo acima da âncora (de camadas mais baixas na lista) ficam embaixo — empate estável.
      const ancora = ancoraDe(camada, lista.slice(k + 1))
      if (ancora >= 0) {
        cursor = ancora
        while (cursor + 1 < postos.length && postos[cursor + 1].bloco) cursor += 1
      }
      inserir(blocoDe(deOutroTipo, camada, posicao))
    } else {
      const nativas = faixas.filter((f) => f.camadas.some((c) => c === camada)).map((f) => f.id)
      inserir(blocoDe(nativas.concat(deOutroTipo), camada, posicao))
    }
  })
  return postos.map((p) => p.entrada)
}

/** As faixas de um bloco, sem repetir, na ordem de hoje. */
function blocoDe(ids: readonly string[], camada: CamadaId, posicao: ReadonlyMap<string, number>): EntradaDaOrdem[] {
  return [...new Set(ids)]
    .sort((a, b) => (posicao.get(a) ?? 0) - (posicao.get(b) ?? 0))
    .map((faixaId) => ({ faixa: faixaId, camadas: [camada] }))
}

/**
 * A pilha de desenho, de baixo para cima.
 *
 * - Camada padrão que segue a ordem padrão mantém as faixas de hoje.
 * - Camada movida ou livre vira um BLOCO contínuo (as faixas dela na ordem de
 *   hoje) logo acima da ÂNCORA da camada no lugar abaixo dela na lista: a
 *   faixa mais alta dessa camada que ainda fica abaixo da faixa principal da
 *   próxima camada no lugar (ver `ancoraDe`). Assim ela fica entre as duas
 *   vizinhas da lista, como o mestre vê. No fundo da lista, logo acima do
 *   fundo fixo.
 * - `extras`: item de um tipo numa camada que não é a da faixa dele. Numa
 *   camada no lugar, entra logo acima da âncora dela; numa movida ou livre,
 *   dentro do bloco. Par já nativo, de faixa fixa ou de camada que não existe
 *   é ignorado.
 * - Empate (dois blocos logo acima da mesma faixa, como um pino em Objetos e
 *   uma parede em Decoração, que ancoram os dois na faixa dividida dos
 *   móveis): fica embaixo o que veio antes na lista — com a lista padrão, o
 *   da camada de menor índice padrão.
 * - No jogador cada zona da névoa se ordena sozinha: reordenar não atravessa a névoa.
 *
 * Com o modelo padrão (e sem extras) o resultado é idêntico às faixas de hoje.
 */
export function ordemDeRender(modelo: ModeloDeCamadas, faixas: readonly Faixa[], extras: readonly ParDeFaixa[] = []): EntradaDaOrdem[] {
  const lista = [...new Set(modelo.ordem.map((c) => c.id))]
  const noLugar = camadasNoLugar(lista)
  const existe = (camada: CamadaId) => lista.includes(camada) || noLugar.has(camada)
  const faixaPorId = new Map(faixas.map((f) => [f.id, f]))
  const validos = extras.filter((par) => {
    const f = faixaPorId.get(par.faixa)
    return f !== undefined && f.camadas.length > 0 && !f.camadas.some((c) => c === par.camada) && existe(par.camada)
  })
  // Depois de `validos`: separar só tira do lugar camada que está na lista, então `existe` não muda.
  separarDivididas(noLugar, lista, faixas, new Set(validos.map((par) => par.camada)))
  const processadas = lista.concat([...noLugar].filter((c) => !lista.includes(c)))

  const saida: EntradaDaOrdem[] = []
  let inicio = 0
  while (inicio < faixas.length) {
    let fim = inicio
    while (fim + 1 < faixas.length && faixas[fim + 1].zona === faixas[inicio].zona) fim += 1
    const zona = faixas.slice(inicio, fim + 1)
    const ids = new Set(zona.map((f) => f.id))
    saida.push(...ordenarZona(zona, processadas, noLugar, validos.filter((par) => ids.has(par.faixa))))
    inicio = fim + 1
  }
  return saida
}
