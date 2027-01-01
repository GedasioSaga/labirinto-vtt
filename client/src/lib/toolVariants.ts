import type { DrawingTool, RoomFreeKind } from '../types/tools'
import type { AcabamentoDaParede, DoorKind, FeitioDaParede, FloorPiece, FreehandTexture, MaterialDaParede, Region, TipoMobilia, Wall } from '../types/map'
import { materiaisParaEscolher } from '../texturas/paredes/catalogo'
import type { StairSizePreset } from './stairs'
import type { FloorShapeKind } from './floorTool'
import { TAMANHOS_DE_PINCEL, type TamanhoDePincel } from './floorBlocks'
import { CAMADAS_DO_CHAO_NA_LISTA, type CamadaDoChao } from './camadasDoChao'
import { FEATURES } from './features'
import { TOOL_SHORTCUTS } from './keymap'
import type { BrushMode } from './baldeDeTinta'
import type { ToolClusterId } from '../components/labels'
import { NOME_COM_ARTIGO, ROTULO_MOBILIA } from './mobilia'
import { TIPOS_DA_CONSTRUCAO, TIPOS_DO_OBJETO } from './mobilia/pecasNovas'
import { partesDoObjeto, tituloDoGrupo } from './mobilia/gruposDoObjeto'

/**
 * Catálogo de dados puro (sem JSX, sem store) da feature N1 do usuário
 * ("setinha do lado de cada ferramenta abrindo variantes" — ROADMAP.md,
 * Fase 4). Mesmo padrão de `lib/mapTypes.ts`: testável sem
 * `@testing-library/react` (não instalado neste projeto).
 *
 * Princípio que governou este arquivo: NÃO inventar variante. Cada entrada
 * `available: true` já tem schema + ação de store existentes hoje — só
 * faltava a superfície de UI perto do botão da barra (ver CONTRATO no
 * relatório do agente). Cada entrada `available: false` documenta, com
 * arquivo:linha, o que faltaria construir — para nunca entregar um item de
 * menu que não faz nada (lição registrada 3× no ROADMAP.md, dívida D5).
 *
 * Fonte das decisões: `docs/DOSSIE-FEEDBACK-F4.md`, seção "inventario
 * variantes de ferramenta".
 *
 * Fase 5: dos 4 exemplos que o usuário deu por nome (Pincel, Borracha, Linha,
 * Escada — ROADMAP.md, tabela N1), 3 saíram de `available:false` pra `true`
 * (brush/eraser/stair) — schema/render/store entraram nesta fase. `line`
 * continua `false`: não tem eixo próprio para a próxima linha. Desde 15/09 a
 * escolha Linha/Curva mora no grupo Forma do botão Desenho
 * (`DRAWING_SHAPE_GROUP`, abaixo).
 */

/** Uma opção dentro de um grupo de variantes. `value` é o literal que a ação
 *  de store espera (ex. `DoorKind`); `id` é só chave estável de UI/teste —
 *  os dois coincidem em texto para as variantes atuais, mas são campos
 *  distintos de propósito: `id` nunca muda mesmo que o rótulo mude. */
export interface ToolVariantOption<V> {
  id: string
  label: string
  /** O que a variante muda, em uma frase — texto de apoio (ex. tooltip/
   *  descrição), nunca o rótulo do botão. */
  description: string
  value: V
}

/**
 * Quando um grupo inteiro deixa de valer por causa de outra escolha do mesmo
 * menu. O grupo continua no lugar de sempre, esmaecido, com `motivo` escrito
 * logo abaixo do título — convenção do catálogo de interação para Menu ("ação
 * que não se aplica agora aparece esmaecida no lugar de sempre") e Botão
 * ("desabilitado com o motivo por perto"). Sumir com o grupo faria o menu
 * mudar de forma a cada troca de modo, e a pessoa não saberia onde foi parar.
 *
 * Usam isto o Preenchimento da Sala livre (no modo Parede o traçado não cria
 * sala, então não há o que preencher) e o Desenho da parede, que só vale com o
 * mapa no estilo Desenhado (`soNoEstilo`).
 */
export type ToolVariantGroupInativo =
  | {
      /** O eixo cujo valor desliga o grupo. */
      storeKey: 'roomFreeKind'
      /** Com este valor no eixo, o grupo fica esmaecido. */
      value: RoomFreeKind
      /** Por que não vale, e como voltar a valer — frase curta, texto de tela. */
      motivo: string
    }
  | {
      /** O material só vale com "Com textura": com "Só linhas" o grupo fica esmaecido. */
      storeKey: 'wallAcabamento'
      value: AcabamentoDaParede
      motivo: string
    }
  | {
      /** O grupo só vale com o mapa aberto neste estilo (página Cena); fora dele fica esmaecido. */
      soNoEstilo: 'desenhado'
      motivo: string
    }
  | {
      /** O grupo não vale com a próxima parede de pedra: estilo Desenhado, Desenho em Pedra e sem textura. */
      paredeDePedra: true
      motivo: string
    }
  | {
      /** O grupo mexe nos cantos da Sala livre, e a forma na mão (Círculo, À mão, Pincel) não tem canto. */
      semCanto: true
      motivo: string
    }

/**
 * Um eixo de variante dentro de uma ferramenta (uma ferramenta pode ter mais
 * de um — `roomPolygon` tem `regionFillPattern` E `polygonSides`). `storeKey`
 * é o nome do par valor/ação em `mapStore.ts` que esta variante edita — é
 * também o discriminante que `ToolVariantMenu` usa para resolver o binding
 * certo sem `as` (o tipo de `options` já amarra o tipo de `value` esperado
 * por cada `storeKey`). `inativoQuando`, opcional, diz quando o grupo inteiro
 * não vale (ver `ToolVariantGroupInativo`).
 */
export type ToolVariantGroup = (
  | { storeKey: 'doorKind'; label: string; options: ToolVariantOption<DoorKind>[] }
  | { storeKey: 'wallKind'; label: string; options: ToolVariantOption<NonNullable<Wall['wallKind']>>[] }
  /** Desenhado: a próxima parede nasce de pedra ou de linha (`Wall.feitio`). */
  | { storeKey: 'wallFeitio'; label: string; options: ToolVariantOption<FeitioDaParede>[] }
  /** A próxima parede: só linhas ou com textura (`Wall.material`), e o material. */
  | { storeKey: 'wallAcabamento'; label: string; options: ToolVariantOption<AcabamentoDaParede>[] }
  | { storeKey: 'wallMaterial'; label: string; options: ToolVariantOption<MaterialDaParede>[] }
  | { storeKey: 'regionFillPattern'; label: string; options: ToolVariantOption<Region['fillPattern']>[] }
  | { storeKey: 'polygonSides'; label: string; options: ToolVariantOption<number>[] }
  | { storeKey: 'stairSizePreset'; label: string; options: ToolVariantOption<StairSizePreset>[] }
  | { storeKey: 'drawTexture'; label: string; options: ToolVariantOption<FreehandTexture>[] }
  | { storeKey: 'brushMode'; label: string; options: ToolVariantOption<BrushMode>[] }
  | { storeKey: 'eraseMode'; label: string; options: ToolVariantOption<'objeto' | 'parte'>[] }
  | { storeKey: 'floorShapeKind'; label: string; options: ToolVariantOption<FloorShapeKind>[] }
  | { storeKey: 'floorOp'; label: string; options: ToolVariantOption<FloorPiece['op']>[] }
  | { storeKey: 'floorPolygonSides'; label: string; options: ToolVariantOption<number>[] }
  | { storeKey: 'floorBrushSize'; label: string; options: ToolVariantOption<TamanhoDePincel>[] }
  /** Chão por camada: a próxima peça nasce Mar, Grama... (vira a cor dela). */
  | { storeKey: 'floorCamada'; label: string; options: ToolVariantOption<CamadaDoChao>[] }
  /** Sala livre: o traçado vira sala ou só paredes. */
  | { storeKey: 'roomFreeKind'; label: string; options: ToolVariantOption<RoomFreeKind>[] }
  /** Sala livre: cantos vivos ou arredondados (vale para sala e para parede). */
  | { storeKey: 'roomFreeRounded'; label: string; options: ToolVariantOption<boolean>[] }
  /** Objetos: o móvel que o próximo clique no mapa põe (Barril, Mesa...). */
  | { storeKey: 'mobiliaTipo'; label: string; options: ToolVariantOption<TipoMobilia>[] }
  /** Construção: a construção que o próximo clique no mapa põe (Torre de pedra, Poço...). */
  | { storeKey: 'construcaoTipo'; label: string; options: ToolVariantOption<TipoMobilia>[] }
  /** Forma do botão "Desenho": escolher ATIVA a ferramenta (não é preferência da próxima entidade). */
  | { storeKey: 'drawShape'; label: string; options: ToolVariantOption<DrawingTool>[] }
) & { inativoQuando?: ToolVariantGroupInativo }

/** Ferramenta com variante PRONTA — schema e ação de store já existem. */
export interface ToolVariantReady {
  available: true
  tool: DrawingTool
  groups: ToolVariantGroup[]
}

/** Ferramenta que o usuário pediu variante para, mas nada existe ainda no
 *  schema/store — documenta o pedido e o que falta, sem fingir pronto. */
export interface ToolVariantUnavailable {
  available: false
  tool: DrawingTool
  /** O que o usuário pediu, com as palavras dele (ROADMAP.md, tabela N1). */
  requested: string
  /** O que faltaria construir — schema, ação de store, render, ou wiring de
   *  arquivo fora do escopo deste agente — com arquivo:linha de evidência. */
  missing: string
}

export type ToolVariantEntry = ToolVariantReady | ToolVariantUnavailable

/**
 * Comprimento do vão por `DoorKind`, espelhado de
 * `stores/mapStore.ts:266` (`DOOR_LENGTH_BY_KIND`) só para a descrição da
 * opção — não importado de lá de propósito: `mapStore.ts` é arquivo de
 * integrador/fundação (fora do meu escopo de escrita), e um valor de texto
 * de apoio não vale o acoplamento de importar de um módulo que só existe
 * para expor ações de store, não constantes de catálogo.
 */
const DOOR_LENGTH_BY_KIND: Record<DoorKind, number> = { normal: 32, double: 64, gate: 96 }

const DOOR_KIND_GROUP: ToolVariantGroup = {
  storeKey: 'doorKind',
  label: 'Tipo de porta',
  options: [
    { id: 'normal', label: 'Normal', value: 'normal', description: `Uma folha, vão de ${DOOR_LENGTH_BY_KIND.normal}px.` },
    { id: 'double', label: 'Dupla', value: 'double', description: `Duas folhas, vão de ${DOOR_LENGTH_BY_KIND.double}px.` },
    { id: 'gate', label: 'Portão', value: 'gate', description: `Grade sem dobradiça, vão de ${DOOR_LENGTH_BY_KIND.gate}px.` },
  ],
}

const WALL_KIND_GROUP: ToolVariantGroup = {
  storeKey: 'wallKind',
  label: 'Tipo de parede',
  options: [
    { id: 'exterior', label: 'Externa', value: 'exterior', description: 'Cor cheia — aparência padrão.' },
    { id: 'interior', label: 'Interna', value: 'interior', description: 'A mesma parede, mais apagada, na mesma cor e espessura.' },
  ],
  inativoQuando: {
    paredeDePedra: true,
    motivo: 'A parede de pedra sai igual nos dois tipos. Vale com o Desenho da parede em Linha ou com textura.',
  },
}

/**
 * PEDRA OU LINHA da PRÓXIMA parede (pedido de 29/10/2026, `Wall.feitio`): vale
 * para toda ferramenta que cria parede (Parede, as quatro Salas e o modo Parede
 * da Sala livre; a store aplica em `addWall`/`addWalls`/`addRoom` e no "Criar
 * paredes" da região). Só no Desenhado: no Atual e no Simples a parede já é
 * linha, e o grupo fica esmaecido com o motivo (`inativoQuando`).
 */
const WALL_FEITIO_GROUP: ToolVariantGroup = {
  storeKey: 'wallFeitio',
  label: 'Desenho da parede',
  options: [
    { id: 'pedra', label: 'Pedra', value: 'pedra', description: 'A alvenaria do estilo Desenhado — padrão.' },
    { id: 'linha', label: 'Linha', value: 'linha', description: 'A linha fina de sempre, na cor da parede.' },
  ],
  inativoQuando: {
    soNoEstilo: 'desenhado',
    motivo: 'Só no estilo Desenhado (página Cena). No Atual e no Simples a parede já é linha.',
  },
}

/**
 * SÓ LINHAS OU COM TEXTURA da PRÓXIMA parede (pedido de 07/11/2026,
 * `Wall.material`), em qualquer estilo. "Com textura" usa o material do grupo de
 * baixo (o castelo, antes de qualquer escolha). SÓ NA FERRAMENTA PAREDE (regra do
 * usuário de 07/11/2026: "a padrão seja a linha atual, só paredes específicas"):
 * as Salas, a Sala livre e o "Criar paredes" da região nascem sempre Só linhas,
 * e a ilha ou a costa feita com elas nunca pega a textura por tabela.
 */
const WALL_ACABAMENTO_GROUP: ToolVariantGroup = {
  storeKey: 'wallAcabamento',
  label: 'Parede',
  options: [
    { id: 'linhas', label: 'Só linhas', value: 'linhas', description: 'O traço de sempre, sem material — padrão.' },
    { id: 'textura', label: 'Com textura', value: 'textura', description: 'A textura do material, repetida ao longo da parede.' },
  ],
}

/** O MATERIAL da próxima parede com textura: esmaecido com "Só linhas" (a escolha fica guardada). */
const WALL_MATERIAL_GROUP: ToolVariantGroup = {
  storeKey: 'wallMaterial',
  label: 'Material',
  options: materiaisParaEscolher(null).map((m) => ({ id: m.id, label: m.nome, value: m.id, description: m.descricao })),
  inativoQuando: {
    storeKey: 'wallAcabamento',
    value: 'linhas',
    motivo: 'Escolha Com textura para a parede usar um material.',
  },
}

const REGION_FILL_PATTERN_GROUP: ToolVariantGroup = {
  storeKey: 'regionFillPattern',
  label: 'Preenchimento',
  options: [
    { id: 'solid', label: 'Sólido', value: 'solid', description: 'Preenchimento uniforme — aparência padrão.' },
    { id: 'hatch', label: 'Hachurado', value: 'hatch', description: 'Preenchimento em linhas diagonais.' },
  ],
}

/** O que o traçado ponto a ponto da Sala livre cria. "Sala" é o de sempre. */
const ROOM_FREE_KIND_GROUP: ToolVariantGroup = {
  storeKey: 'roomFreeKind',
  label: 'Criar',
  options: [
    { id: 'sala', label: 'Sala', value: 'sala', description: 'Sala com parede em todos os lados — padrão.' },
    { id: 'parede', label: 'Parede', value: 'parede', description: 'Só as paredes, sem sala; a linha pode ficar aberta.' },
  ],
}

/**
 * Arredondar os cantos do traçado da Sala livre — sala ou parede. Liga/desliga
 * em dois rádios, e não num interruptor, porque o menu inteiro é feito de
 * grupos de rádio (`ToolVariantMenu`): um controle diferente só aqui pediria
 * teclado e anúncio próprios para dizer a mesma coisa.
 */
const ROOM_FREE_ROUNDED_GROUP: ToolVariantGroup = {
  storeKey: 'roomFreeRounded',
  label: 'Arredondar',
  options: [
    { id: 'cantos-vivos', label: 'Desligado', value: false, description: 'Cantos vivos, do jeito que foram clicados.' },
    { id: 'arredondado', label: 'Ligado', value: true, description: 'Cada canto vira uma curva suave.' },
  ],
  inativoQuando: {
    semCanto: true,
    motivo: 'Vale com o Polígono e o Retângulo. As outras formas não têm canto para arredondar.',
  },
}

/**
 * O Preenchimento da Sala livre: a MESMA preferência `regionFillPattern` das
 * outras Salas, mas esmaecido no modo Parede, que só cria paredes soltas — não
 * nasce sala para preencher. Fica no lugar em vez de sumir (ver
 * `ToolVariantGroupInativo`).
 */
const ROOM_FREE_FILL_PATTERN_GROUP: ToolVariantGroup = {
  ...REGION_FILL_PATTERN_GROUP,
  inativoQuando: {
    storeKey: 'roomFreeKind',
    value: 'parede',
    motivo: 'Parede solta não tem preenchimento. Só vale ao criar Sala.',
  },
}

/**
 * Presets curados do slider já existente (`PolygonSidesControls.tsx`, 3–12
 * lados) — a setinha dá acesso rápido aos formatos mais comuns; o slider
 * completo continua no painel esquerdo para qualquer valor entre eles.
 */
// Opções soltas numa const para o chão reusar os mesmos presets num eixo próprio
// (`floorPolygonSides`) sem compartilhar a preferência da Sala.
const POLYGON_SIDES_OPTIONS: ToolVariantOption<number>[] = [
  { id: 'sides-3', label: 'Triângulo', value: 3, description: '3 lados.' },
  { id: 'sides-4', label: 'Quadrado', value: 4, description: '4 lados.' },
  { id: 'sides-5', label: 'Pentágono', value: 5, description: '5 lados.' },
  { id: 'sides-6', label: 'Hexágono', value: 6, description: '6 lados — padrão.' },
  { id: 'sides-8', label: 'Octógono', value: 8, description: '8 lados.' },
  { id: 'sides-10', label: 'Decágono', value: 10, description: '10 lados.' },
  { id: 'sides-12', label: 'Dodecágono', value: 12, description: '12 lados — máximo.' },
]

const POLYGON_SIDES_GROUP: ToolVariantGroup = {
  storeKey: 'polygonSides',
  label: 'Lados do polígono',
  options: POLYGON_SIDES_OPTIONS,
}

/**
 * Chão por peças: o que a ferramenta tem na mão. As 4 primeiras são as formas
 * geométricas de sempre; as 2 últimas são os gestos presos à grade pedidos em
 * 15/09/2026 — o pincel, que pinta célula inteira e apaga com o botão direito,
 * e o balde, que enche uma área fechada de uma vez.
 */
const FLOOR_SHAPE_GROUP: ToolVariantGroup = {
  storeKey: 'floorShapeKind',
  label: 'Forma',
  options: [
    // CHÃO E CAMINHO (12/11/2026): o Caminho de antes virou forma do Chão, com material, curva suave e borda.
    {
      id: 'caminho',
      label: 'Caminho',
      value: 'caminho',
      description: 'Arraste para traçar, ou clique ponto a ponto (duplo clique ou Enter termina). A curva segue a mão.',
    },
    { id: 'rect', label: 'Retângulo', value: 'rect', description: 'Arraste de um canto ao outro. Shift faz quadrado.' },
    { id: 'ellipse', label: 'Elipse', value: 'ellipse', description: 'Arraste do centro para fora. Shift faz círculo.' },
    { id: 'polygon', label: 'Polígono regular', value: 'polygon', description: 'Arraste do centro até um vértice.' },
    // BASES NO CÉU (30/12/2026): as formas que a plataforma pedia, e que servem a qualquer Chão.
    { id: 'emL', label: 'Em L', value: 'emL', description: 'Arraste de um canto ao outro: o canto do L fica onde você apertou.' },
    { id: 'anel', label: 'Em anel', value: 'anel', description: 'Arraste do centro para fora. Shift faz o anel redondo.' },
    { id: 'livre', label: 'Livre', value: 'livre', description: 'Clique canto a canto; duplo clique ou Enter fecha.' },
    { id: 'corridor', label: 'Corredor', value: 'corridor', description: 'Clique ponto a ponto; duplo clique ou Enter termina.' },
    {
      id: 'blocos',
      label: 'Pincel de blocos',
      value: 'blocos',
      description: 'Arraste para pintar chão preso à grade; o botão DIREITO apaga no mesmo traço.',
    },
    { id: 'balde', label: 'Balde', value: 'balde', description: 'Clique dentro de uma área fechada para enchê-la de uma vez.' },
  ],
}

/**
 * Lado do pincel de blocos. Fica sempre no menu, como `floorPolygonSides` já
 * fica: esconder um eixo quando a forma muda tira do lugar o que a pessoa
 * acabou de achar ali.
 */
const FLOOR_BRUSH_SIZE_GROUP: ToolVariantGroup = {
  storeKey: 'floorBrushSize',
  label: 'Tamanho do pincel',
  options: TAMANHOS_DE_PINCEL.map((tamanho) => ({
    id: `pincel-${tamanho}`,
    label: tamanho === 1 ? '1 bloco' : `${tamanho} blocos`,
    value: tamanho,
    description: tamanho === 1 ? 'Uma casa por vez.' : `Quadrado de ${tamanho}×${tamanho} casas.`,
  })),
}

/**
 * Tinta da próxima peça (pedido de 28/09/2026: "um chão é mar e outro é
 * chão normal"). A peça nasce com a cor da tinta; quem fica por cima é a
 * ordem, que "Camadas do chão" no painel mostra e muda. Rótulo "Tinta", não
 * "Camada", desde as camadas do pincel (03/10/2026): "Camada 2" é a camada
 * em que se pinta, e a camada nova nasce com esta tinta.
 */
const FLOOR_CAMADA_GROUP: ToolVariantGroup = {
  storeKey: 'floorCamada',
  label: 'Tinta',
  // ÁGUA (12/11/2026): sem a tinta Mar, que virou a ferramenta Água (`CAMADAS_DO_CHAO_NA_LISTA`).
  options: CAMADAS_DO_CHAO_NA_LISTA.map((camada) => ({ id: camada.id, label: camada.label, value: camada.id, description: camada.description })),
}

/**
 * O móvel que o próximo clique da ferramenta Objetos põe no mapa, na ordem do
 * catálogo (`TIPOS_DO_OBJETO`: os 11 de antes e as peças novas já prontas, sem
 * as construções). Preferência de sessão, como a camada do chão: escolher aqui
 * não muda móvel nenhum já posto.
 */
const MOBILIA_TIPO_GROUP: ToolVariantGroup = {
  storeKey: 'mobiliaTipo',
  label: 'Objeto',
  options: TIPOS_DO_OBJETO.map((tipo) => ({
    id: tipo,
    label: ROTULO_MOBILIA[tipo],
    value: tipo,
    description: `Clique no mapa para pôr ${NOME_COM_ARTIGO[tipo]}.`,
  })),
}

/**
 * A construção que o próximo clique da ferramenta Construção põe no mapa (12/11/2026, `construcoes.ts`). Eixo
 * próprio, separado do `mobiliaTipo`: voltar ao Objeto encontra o móvel que estava escolhido lá.
 */
export const CONSTRUCAO_TIPO_GROUP: Extract<ToolVariantGroup, { storeKey: 'construcaoTipo' }> = {
  storeKey: 'construcaoTipo',
  label: 'Construção',
  options: TIPOS_DA_CONSTRUCAO.map((tipo) => ({
    id: tipo,
    label: ROTULO_MOBILIA[tipo],
    value: tipo,
    description: `Clique no mapa para pôr ${NOME_COM_ARTIGO[tipo]}.`,
  })),
}

const FLOOR_OP_GROUP: ToolVariantGroup = {
  storeKey: 'floorOp',
  label: 'Operação',
  options: [
    { id: 'add', label: 'Somar', value: 'add', description: 'A peça acrescenta chão.' },
    { id: 'subtract', label: 'Subtrair', value: 'subtract', description: 'A peça abre um buraco no chão desenhado antes dela.' },
  ],
}

const FLOOR_POLYGON_SIDES_GROUP: ToolVariantGroup = {
  storeKey: 'floorPolygonSides',
  label: 'Lados do polígono',
  options: POLYGON_SIDES_OPTIONS,
}

/**
 * Presets nomeados (P/M/G) do campo `stepWidth` já existente em `Stair`,
 * como múltiplo de `map.grid` — critério em `lib/stairs.ts`
 * (`STAIR_SIZE_PRESET_RATIO`). 'medium' bate exatamente com o default de
 * criação de hoje (`stepWidth === map.grid`), por isso escolher "Média" na
 * setinha não muda a aparência de uma escada recém-criada.
 */
const STAIR_SIZE_GROUP: ToolVariantGroup = {
  storeKey: 'stairSizePreset',
  label: 'Tamanho',
  options: [
    { id: 'small', label: 'Pequena', value: 'small', description: 'Metade de uma casa — passagem justa.' },
    { id: 'medium', label: 'Média', value: 'medium', description: 'Uma casa — mesmo tamanho de hoje.' },
    { id: 'large', label: 'Grande', value: 'large', description: 'Duas casas — cabem 2 tokens lado a lado.' },
  ],
}

/** As 3 texturas de traço livre viáveis sem shader/dependência nova — ver
 *  `lib/brushTexture.ts`. 'pen' é o traço sólido de hoje. */
const BRUSH_TEXTURE_GROUP: ToolVariantGroup = {
  storeKey: 'drawTexture',
  label: 'Textura do traço',
  options: [
    { id: 'pen', label: 'Caneta', value: 'pen', description: 'Traço sólido e uniforme — aparência padrão.' },
    { id: 'pencil', label: 'Lápis', value: 'pencil', description: 'Traço irregular e mais claro, textura de grafite.' },
    { id: 'marker', label: 'Marcador', value: 'marker', description: 'Traço grosso e translúcido, com sobreposição visível.' },
  ],
}

/** Modo do Pincel: traçar ou encher de uma vez a área fechada clicada
 *  (`lib/baldeDeTinta.ts`). A textura só vale para o traço. */
const BRUSH_MODE_GROUP: ToolVariantGroup = {
  storeKey: 'brushMode',
  label: 'Modo',
  options: [
    { id: 'traco', label: 'Traço livre', value: 'traco', description: 'Arraste para desenhar à mão livre.' },
    { id: 'balde', label: 'Balde', value: 'balde', description: 'Clique dentro de uma área fechada para enchê-la de uma vez com a cor do desenho.' },
  ],
}

/** Modo de gesto da Borracha — 'objeto' é o comportamento de hoje (remove a
 *  entidade inteira sob o cursor); 'parte' recorta freehand/curve/line e
 *  decide remove/mantém pros kinds sem recorte possível (ver
 *  `lib/eraseGeometry.ts`, usado por `eraseAt` em `PixiCanvas.tsx`). */
const ERASE_MODE_GROUP: ToolVariantGroup = {
  storeKey: 'eraseMode',
  label: 'Modo',
  options: [
    { id: 'objeto', label: 'Objeto inteiro', value: 'objeto', description: 'Apaga a entidade inteira sob o cursor — comportamento padrão.' },
    { id: 'parte', label: 'Só uma parte', value: 'parte', description: 'Recorta o trecho tocado de um traço; formas fechadas somem só se o círculo tocar.' },
  ],
}

export const TOOL_VARIANTS: Partial<Record<DrawingTool, ToolVariantEntry>> = {
  // ---- confirmadas prontas (DOSSIE-FEEDBACK-F4.md, tabela "Variantes já
  // existentes no schema/código") ----------------------------------------
  wall: { available: true, tool: 'wall', groups: [WALL_KIND_GROUP, WALL_ACABAMENTO_GROUP, WALL_MATERIAL_GROUP, WALL_FEITIO_GROUP] },
  door: { available: true, tool: 'door', groups: [DOOR_KIND_GROUP] },
  // region/room/roomCircle/roomPolygon: as 4 ferramentas criam uma Region e
  // leem a MESMA preferência `regionFillPattern` na hora de desenhar —
  // confirmado em pixi/PixiCanvas.tsx:1032,1050,1666 (buildRoomFromDraft/
  // buildRegularPolygonRoomFromDraft/buildRegionFromPoints, todas recebem
  // `regionFillPattern` do store).
  region: { available: true, tool: 'region', groups: [REGION_FILL_PATTERN_GROUP] },
  // As Salas criam as paredes do contorno: o Desenho da parede vem depois do preenchimento.
  room: { available: true, tool: 'room', groups: [REGION_FILL_PATTERN_GROUP, WALL_FEITIO_GROUP] },
  roomCircle: { available: true, tool: 'roomCircle', groups: [REGION_FILL_PATTERN_GROUP, WALL_FEITIO_GROUP] },
  // roomPolygon tem DOIS eixos independentes: preenchimento (igual às outras
  // 3 Salas) E número de lados (só ela lê `polygonSides` —
  // PropertiesPanel.tsx: `activeTool === 'roomPolygon'`).
  roomPolygon: { available: true, tool: 'roomPolygon', groups: [REGION_FILL_PATTERN_GROUP, POLYGON_SIDES_GROUP, WALL_FEITIO_GROUP] },
  // Sala livre: o que o traçado cria (sala ou só paredes) e se os cantos
  // arredondam vêm primeiro; o preenchimento é a mesma preferência
  // `regionFillPattern` das outras três Salas (o commit dela em
  // pixi/PixiCanvas.tsx lê do mesmo store) e fica esmaecido, com o motivo, no
  // modo Parede, que não cria sala (`ROOM_FREE_FILL_PATTERN_GROUP`). Sem eixo
  // de número de lados — quem escolhe os lados aqui é o clique do usuário.
  roomFree: {
    available: true,
    tool: 'roomFree',
    groups: [ROOM_FREE_KIND_GROUP, ROOM_FREE_ROUNDED_GROUP, ROOM_FREE_FILL_PATTERN_GROUP, WALL_FEITIO_GROUP],
  },

  // ---- Fase 5: as 3 variantes abaixo saíram de available:false pra true —
  // schema/render já existiam (F4-0/agentes de feature), só faltava a
  // preferência de store + o grupo neste catálogo. Ver ROADMAP.md Fase 5. ---
  brush: { available: true, tool: 'brush', groups: [BRUSH_MODE_GROUP, BRUSH_TEXTURE_GROUP] },
  eraser: { available: true, tool: 'eraser', groups: [ERASE_MODE_GROUP] },
  stair: { available: true, tool: 'stair', groups: [STAIR_SIZE_GROUP] },

  // Chão por peças: schema/motor/store já existiam (floorSdf/floorContour/
  // add*FloorPiece*); a setinha é o caminho até forma e operação.
  floor: {
    available: true,
    tool: 'floor',
    groups: [FLOOR_SHAPE_GROUP, FLOOR_CAMADA_GROUP, FLOOR_BRUSH_SIZE_GROUP, FLOOR_OP_GROUP, FLOOR_POLYGON_SIDES_GROUP],
  },

  // Objetos: o catálogo (lib/mobilia.ts) e o móvel no mapa já existiam; a
  // setinha escolhe qual deles o clique põe (stores/mobiliaNoPonto.ts).
  mobilia: { available: true, tool: 'mobilia', groups: [MOBILIA_TIPO_GROUP] },
  // Construção (12/11/2026): o mesmo clique que põe, com o catálogo das construções.
  construcao: { available: true, tool: 'construcao', groups: [CONSTRUCAO_TIPO_GROUP] },

  // ---- pedida pelo usuário, capacidade existe mas SEM eixo próprio ------
  line: {
    available: false,
    tool: 'line',
    requested: 'Linha reta ou linha que se curva',
    missing:
      'Linha e Curva agora ficam no mesmo botão "Desenho" da barra (TOOL_CLUSTERS.drawing em ' +
      'components/labels.ts): a setinha dele escolhe entre as duas no grupo Forma. A conversão de um desenho JÁ ' +
      'criado existe nos dois sentidos (convertLineToCurve/convertCurveToLine em lib/drawingFactory.ts, ligadas ' +
      'em mapStore.ts) e fica no painel esquerdo, seção "Formato da linha" (LineShapeControls.tsx). O que não ' +
      'existe é um eixo de variante só da Linha para a PRÓXIMA linha, então com a Linha como forma o menu ' +
      'mostra só o grupo Forma. Não confundir com B2 (ponta arredondada vs reta do traço, "cap"), que está no ' +
      'painel via LineCapControls.',
  },
}

/**
 * Grupo "Forma" do botão Desenho: as 7 formas na ordem de
 * `TOOL_CLUSTERS.drawing` (components/labels.ts). Rótulo igual a
 * `TOOL_LABELS` (labels.test.ts prova); a descrição é a dica curta e a letra.
 */
const SHAPE_HINTS: ReadonlyArray<[DrawingTool, string, string]> = [
  ['brush', 'Pincel', 'Traço livre'],
  ['line', 'Linha', 'Reta entre dois pontos'],
  ['curve', 'Curva', 'Curva suave'],
  ['circle', 'Círculo', 'Do centro para fora'],
  ['ellipse', 'Elipse', 'Oval do centro para fora'],
  ['rect', 'Retângulo', 'De canto a canto'],
  ['polygon', 'Polígono', 'Vértice a vértice'],
]

export const DRAWING_SHAPE_GROUP: Extract<ToolVariantGroup, { storeKey: 'drawShape' }> = {
  storeKey: 'drawShape',
  label: 'Forma',
  options: SHAPE_HINTS.map(([tool, label, hint]) => ({
    id: tool,
    label,
    value: tool,
    description: `${hint} (${TOOL_SHORTCUTS[tool]})`,
  })),
}

/** Grupos do menu do botão Desenho: Forma e, abaixo, as variantes prontas da forma corrente. */
export function drawingClusterGroups(shape: DrawingTool): ToolVariantGroup[] {
  return clusterVariantGroups('drawing', shape)
}

/** "Do centro até a borda (J)"; sem letra (Sala livre), só a frase. */
function comAtalho(frase: string, tool: DrawingTool): string {
  return TOOL_SHORTCUTS[tool] ? `${frase} (${TOOL_SHORTCUTS[tool]})` : frase
}

/**
 * Grupo "Forma" do botão Sala (fatia 6): as quatro salas e a Região, com os
 * nomes curtos do protótipo. Usa o eixo `drawShape` de propósito: como no
 * Desenho, escolher a forma ATIVA a ferramenta (o binding é a ferramenta ativa
 * + `onSelectTool`), e a troca já deixa rastro no ícone e na dica.
 */
/** A Caverna só entra no menu com a chave dela ligada. A Cidade (`bairro`) tem botão próprio na barra desde 31/12/2026. */
const OPCAO_DA_CAVERNA: ToolVariantOption<DrawingTool>[] = FEATURES.caverna
  ? [{ id: 'caverna', label: 'Caverna', value: 'caverna', description: comAtalho('Cave com o mouse: a rocha abre na hora. Tem água, lava e luz', 'caverna') }]
  : []

export const SALA_SHAPE_GROUP: Extract<ToolVariantGroup, { storeKey: 'drawShape' }> = {
  storeKey: 'drawShape',
  label: 'Forma',
  options: [
    { id: 'room', label: 'Retângulo', value: 'room', description: comAtalho('De canto a canto', 'room') },
    { id: 'roomCircle', label: 'Circular', value: 'roomCircle', description: comAtalho('Do centro até a borda', 'roomCircle') },
    { id: 'roomPolygon', label: 'Polígono', value: 'roomPolygon', description: comAtalho('Lados iguais, do centro para fora', 'roomPolygon') },
    { id: 'roomFree', label: 'Livre', value: 'roomFree', description: comAtalho('Canto a canto, no formato que quiser', 'roomFree') },
    { id: 'region', label: 'Região', value: 'region', description: comAtalho('Área pintada, sem parede', 'region') },
    // Cidade viva, B4 e B5: o pincel que leva uma zona da cidade às salas e às ruas (`pixi/canvas/ponteiro/pincelDaZona.ts`).
    { id: 'zona', label: 'Zona', value: 'zona', description: comAtalho('Põe a gente de uma zona nas salas e nas ruas', 'zona') },
    ...OPCAO_DA_CAVERNA,
  ],
}

/**
 * Grupo "Cara" do botão Desnível (Fase 6, 16/11/2026, "Penhasco + Barranco"): as duas
 * ferramentas de altura num botão só. Mesmo eixo `drawShape`: escolher a cara ARMA a
 * ferramenta dela, e cada uma guarda o seu dado como antes (o mapa salvo abre igual).
 * A descrição diz a diferença que o mestre não via: o relevo tem altura e segura o passo, o
 * penhasco da costa é só o desenho.
 *
 * 29/12/2026: o Barranco virou o Relevo, e mora dentro dele como o modo Barranco de terra (`components/relevo/ModosDoRelevo.tsx`).
 */
export const DESNIVEL_SHAPE_GROUP: Extract<ToolVariantGroup, { storeKey: 'drawShape' }> = {
  storeKey: 'drawShape',
  label: 'Cara',
  options: [
    { id: 'relevo', label: 'Relevo', value: 'relevo', description: comAtalho('Montanha, penhasco, escada e ponte, com altura', 'relevo') },
    { id: 'penhasco', label: 'Penhasco da costa', value: 'penhasco', description: comAtalho('Rochedo na costa, só desenho', 'penhasco') },
    // ABISMO (16/11/2026): o buraco fundo; como o barranco, segura o passo (do jogador) e deixa ver.
    { id: 'abismo', label: 'Abismo', value: 'abismo', description: comAtalho('Buraco fundo que segura o passo do jogador', 'abismo') },
  ],
}

/** Grupo "Tipo" do botão Perigo (15/12/2026): a Poça de líquido e o Gás pintado a pincel. Mesmo eixo `drawShape`. */
export const PERIGO_SHAPE_GROUP: Extract<ToolVariantGroup, { storeKey: 'drawShape' }> = {
  storeKey: 'drawShape',
  label: 'Tipo',
  options: [
    { id: 'poca', label: 'Poça', value: 'poca', description: comAtalho('Poça de líquido, com o raio e a cor', 'poca') },
    { id: 'gas', label: 'Gás', value: 'gas', description: comAtalho('Gás pintado a pincel que pergunta ao mestre', 'gas') },
  ],
}

/** Grupo "Colocar" do botão Objeto: o móvel desenhado ou uma imagem (a Peça). Mesmo eixo `drawShape`. */
export const OBJETO_KIND_GROUP: Extract<ToolVariantGroup, { storeKey: 'drawShape' }> = {
  storeKey: 'drawShape',
  label: 'Colocar',
  options: [
    { id: 'mobilia', label: 'Móvel', value: 'mobilia', description: comAtalho('Um móvel desenhado do catálogo', 'mobilia') },
    { id: 'prop', label: 'Imagem', value: 'prop', description: comAtalho('Uma imagem sua, que vira objeto', 'prop') },
    { id: 'trilhos', label: 'Trilhos', value: 'trilhos', description: comAtalho('Linha de trem que você desenha', 'trilhos') },
  ],
}

/**
 * Atalho da ÁRVORE no menu do Objeto (fatia MT5 do Meio-Termo, decisão do
 * usuário): a árvore continua carimbo, e o atalho arma a ferramenta Carimbo
 * com a árvore redonda (`carimbos/embutidos.ts`). `components/ToolVariantMenu.tsx`
 * o mostra logo depois do grupo Objeto.
 *
 * Fase 6 (16/11/2026, "Carimbo coloque no carimbo tudo que é natural"): a pedra,
 * o toco e a árvore seca saíram do Objeto (`lib/naturezaNoCarimbo.ts`). O atalho
 * virou a placa que diz para onde foram, com o nome do que o mestre procura aqui.
 */
export const ATALHO_DA_ARVORE: {
  readonly label: string
  readonly description: string
  /** A palavrinha à direita do nome, no menu: diz que o botão abre outra ferramenta (o Carimbo), não põe um móvel. */
  readonly legenda: string
  readonly carimbo: string
  readonly ferramenta: DrawingTool
} = {
  label: 'Árvores, pedras e tocos',
  description: 'A natureza mora no Carimbo: abre o Carimbo com a árvore redonda escolhida.',
  legenda: 'carimbo',
  carimbo: 'arvore-redonda',
  ferramenta: 'carimbos',
}

/**
 * O menu do Objeto em partes, as MESMAS da ficha da ferramenta: os grupos moram
 * em `lib/mobilia/gruposDoObjeto.ts` (`GRUPO_DO_OBJETO`, uma linha por tipo) e
 * as duas telas leem de lá. Só a ARRUMAÇÃO muda: o eixo continua um só
 * (`mobiliaTipo`) e o catálogo (`TIPOS_DO_OBJETO`) segue na ordem dele. Grupo
 * sem peça não vira parte; tipo sem grupo cai em "Outros". O teste prende que
 * todo tipo do catálogo cai em exatamente uma parte; o atalho da árvore fecha a
 * parte do jardim ("Jardim e quintal", id `ruaEJardim`).
 */
export const PARTES_DO_MENU_DE_OBJETO: readonly { readonly titulo: string; readonly tipos: readonly TipoMobilia[] }[] = partesDoObjeto(TIPOS_DO_OBJETO).map(
  ({ titulo, tipos }) => ({ titulo, tipos }),
)

/** O menu da Construção nas 4 partes de `construcoes.ts` (Torres e prédios...), pela mesma conta do Objeto. */
export const PARTES_DO_MENU_DE_CONSTRUCAO: readonly { readonly titulo: string; readonly tipos: readonly TipoMobilia[] }[] = partesDoObjeto(
  TIPOS_DA_CONSTRUCAO,
).map(({ titulo, tipos }) => ({ titulo, tipos }))

/** A parte do menu que termina com o atalho da árvore: o jardim, pelo id (o título mudou em 18/12/2026 e pode mudar de novo). */
export const PARTE_COM_O_ATALHO_DA_ARVORE = tituloDoGrupo('ruaEJardim')

const CLUSTER_SHAPE_GROUP: Record<ToolClusterId, Extract<ToolVariantGroup, { storeKey: 'drawShape' }>> = {
  drawing: DRAWING_SHAPE_GROUP,
  sala: SALA_SHAPE_GROUP,
  objeto: OBJETO_KIND_GROUP,
  desnivel: DESNIVEL_SHAPE_GROUP,
  perigo: PERIGO_SHAPE_GROUP,
}

/** O rótulo da ferramenta dentro do botão que a agrupa ("Circular" no botão Sala). */
export function clusterOptionLabel(clusterId: ToolClusterId, tool: DrawingTool): string | undefined {
  return CLUSTER_SHAPE_GROUP[clusterId].options.find((option) => option.value === tool)?.label
}

/** Grupos do menu de um botão que agrupa ferramentas: a escolha da ferramenta e, abaixo, as variantes prontas dela. */
export function clusterVariantGroups(clusterId: ToolClusterId, tool: DrawingTool): ToolVariantGroup[] {
  const shapeGroup = CLUSTER_SHAPE_GROUP[clusterId]
  const entry = TOOL_VARIANTS[tool]
  return entry && entry.available ? [shapeGroup, ...entry.groups] : [shapeGroup]
}

/** Só as entradas com variante pronta — o que `ToolVariantMenu`/`Toolbar`
 *  usam para decidir se desenham a setinha. */
export function readyToolVariants(): ToolVariantReady[] {
  return Object.values(TOOL_VARIANTS).filter((entry): entry is ToolVariantReady => entry.available)
}

/* ------------------------------------------------- eco da escolha na barra */

/** Eixo de variante, pelo nome do par valor/ação em `mapStore.ts`. */
export type ToolVariantStoreKey = ToolVariantGroup['storeKey']

/**
 * Sujeito da frase que a barra mostra depois de uma escolha na setinha
 * ("PRÓXIMA PAREDE" + "Interna"). Escrito eixo a eixo, e não derivado de
 * `TOOL_LABELS`, por duas razões concretas:
 *
 *  - gênero: "Próxima Parede" e "Próximo Chão" não saem da mesma fórmula, e o
 *    app já paga esse preço em `SELECTION_LABELS` (components/labels.ts);
 *  - `regionFillPattern` é UM valor compartilhado por Região, Sala, Sala
 *    Circular e Polígono Regular (ver TOOL_VARIANTS acima), então nenhum nome
 *    de ferramenta seria verdade para os quatro — o sujeito aqui é o que a
 *    preferência realmente controla, o preenchimento.
 *
 * `drawShape` fica de FORA de propósito: escolher uma forma ATIVA a ferramenta
 * (contrato documentado em `components/ToolVariantMenu.tsx`), e a troca de
 * ferramenta já deixa rastro sozinha — ícone, `aria-pressed` e dica mudam. Um
 * eco ali seria uma segunda voz dizendo o que a barra inteira já diz.
 */
const VARIANT_ECHO_SUBJECT: Partial<Record<ToolVariantStoreKey, string>> = {
  doorKind: 'Próxima porta',
  wallKind: 'Próxima parede',
  wallFeitio: 'Próxima parede',
  wallAcabamento: 'Próxima parede',
  wallMaterial: 'Próxima parede',
  regionFillPattern: 'Próximo preenchimento',
  polygonSides: 'Próximo polígono',
  stairSizePreset: 'Próxima escada',
  drawTexture: 'Próximo traço',
  brushMode: 'Pincel',
  // Não é "próxima" coisa nenhuma: é o modo com que a ferramenta apaga.
  eraseMode: 'Borracha',
  floorShapeKind: 'Próxima peça de chão',
  floorOp: 'Próxima peça de chão',
  floorPolygonSides: 'Próxima peça de chão',
  // Não é a "próxima peça": é o tamanho com que o pincel pinta, agora.
  floorBrushSize: 'Pincel de blocos',
  floorCamada: 'Próxima peça de chão',
  // "Sala livre cria: Sala" repetiria a palavra; o sujeito é o traçado.
  roomFreeKind: 'Traçado vira',
  roomFreeRounded: 'Arredondar',
  mobiliaTipo: 'Próximo objeto',
  construcaoTipo: 'Próxima construção',
}

/** Todos os grupos por eixo — a barra precisa achar o RÓTULO da opção a partir
 *  do valor cru que está na store, sem depender de quem abriu o menu. */
const GROUP_BY_STORE_KEY: Record<ToolVariantStoreKey, ToolVariantGroup> = {
  doorKind: DOOR_KIND_GROUP,
  wallKind: WALL_KIND_GROUP,
  wallFeitio: WALL_FEITIO_GROUP,
  wallAcabamento: WALL_ACABAMENTO_GROUP,
  wallMaterial: WALL_MATERIAL_GROUP,
  regionFillPattern: REGION_FILL_PATTERN_GROUP,
  polygonSides: POLYGON_SIDES_GROUP,
  stairSizePreset: STAIR_SIZE_GROUP,
  drawTexture: BRUSH_TEXTURE_GROUP,
  brushMode: BRUSH_MODE_GROUP,
  eraseMode: ERASE_MODE_GROUP,
  floorShapeKind: FLOOR_SHAPE_GROUP,
  floorOp: FLOOR_OP_GROUP,
  floorPolygonSides: FLOOR_POLYGON_SIDES_GROUP,
  floorBrushSize: FLOOR_BRUSH_SIZE_GROUP,
  floorCamada: FLOOR_CAMADA_GROUP,
  roomFreeKind: ROOM_FREE_KIND_GROUP,
  roomFreeRounded: ROOM_FREE_ROUNDED_GROUP,
  mobiliaTipo: MOBILIA_TIPO_GROUP,
  construcaoTipo: CONSTRUCAO_TIPO_GROUP,
  drawShape: DRAWING_SHAPE_GROUP,
}

/** Existe frase para este eixo? — `false` só para `drawShape` (ver acima). */
export function hasVariantEcho(storeKey: ToolVariantStoreKey): boolean {
  return VARIANT_ECHO_SUBJECT[storeKey] !== undefined
}

export interface VariantEcho {
  /** "Próxima parede" — o que a escolha vai afetar. */
  subject: string
  /** "Interna" — o MESMO rótulo que o usuário clicou no menu (H6: ele
   *  reconhece em vez de lembrar). */
  value: string
}

/**
 * O que a barra diz sobre um eixo, a partir do VALOR CORRENTE dele — nunca de
 * uma cópia guardada na hora do clique. A diferença importa: as mesmas
 * preferências são editáveis pelo painel esquerdo (PropertiesPanel), e uma
 * frase congelada no momento do clique viraria mentira no primeiro ajuste feito
 * por fora. Lendo o valor de agora, a frase ou está certa ou some.
 *
 * `null` quando o eixo não tem frase (`drawShape`) ou quando o valor não bate
 * com opção nenhuma do catálogo — caso real: `polygonSides` aceita 3 a 12 pelo
 * slider do painel e o menu só oferece 7 presets. Preferir o silêncio a
 * inventar rótulo para 9 lados.
 */
export function variantEcho(storeKey: ToolVariantStoreKey, value: unknown): VariantEcho | null {
  const subject = VARIANT_ECHO_SUBJECT[storeKey]
  if (!subject) return null
  const options: ToolVariantOption<unknown>[] = GROUP_BY_STORE_KEY[storeKey].options
  const option = options.find((candidate) => candidate.value === value)
  return option ? { subject, value: option.label } : null
}

/**
 * A ferramenta ativa tem este eixo no menu dela? A barra usa isto para decidir
 * se o eco sobrevive a uma troca de ferramenta: escolher "Interna" e depois
 * ativar a Parede mantém a frase (ela ficou MAIS relevante), enquanto ir para a
 * Luz a apaga — ali a barra volta a falar só da ferramenta ativa.
 */
export function toolHasVariantAxis(tool: DrawingTool, storeKey: ToolVariantStoreKey): boolean {
  const entry = TOOL_VARIANTS[tool]
  return entry !== undefined && entry.available && entry.groups.some((group) => group.storeKey === storeKey)
}
