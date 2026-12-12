// Copiado do Grimório: src/lib/salaMapa.ts
/**
 * A sala do mapa e o seu ESTADO.
 *
 * Nas referências do usuário (mapas do Resident Evil 2), a cor da sala não é decoração —
 * é a informação principal que o mapa existe para dar: vermelho quer dizer "ainda tem
 * coisa aqui", azul quer dizer "já limpei", escuro quer dizer "não sei o que tem". Numa
 * mesa de RPG, é o que o mestre lê de relance no meio da cena.
 *
 * Por que a sala é desenhada por nós e não é uma forma `geo` do tldraw pintada: as cores
 * abaixo não existem na paleta do tldraw e não há como redefini-la. No tema escuro, a
 * cor `red` com preenchimento sólido resolve para `#382726` (quase marrom) — conferido em
 * node_modules/@tldraw/tlschema/src/styles/TLColorStyle.ts, bloco `darkMode`. O preço é
 * que a sala é retangular; forma irregular se compõe com salas encostadas, como o próprio
 * usuário já desenha.
 */

export type EstadoSala = 'pendente' | 'limpa' | 'sem-info'

/**
 * Preto ou branco por cima de `fundo`, escolhido por luminância (fórmula YIQ — mais barata
 * que contraste WCAG completo, e sobra precisão pra só decidir entre duas opções).
 *
 * Existe porque a sala aceita cor escolhida clara (ex.: marfim) e texto branco sobre marfim
 * some. Calculado a partir do preenchimento FINAL (estado ou cor escolhida à mão) em vez
 * de fixo por estado, porque senão toda cor clara nova exigiria lembrar de acertar o
 * texto à parte — e um dia alguém esquece.
 */
function corTextoContraste(fundo: string): string {
  const hex = fundo.replace('#', '')
  const r = parseInt(hex.substring(0, 2), 16)
  const g = parseInt(hex.substring(2, 4), 16)
  const b = parseInt(hex.substring(4, 6), 16)
  const luminancia = (r * 299 + g * 587 + b * 114) / 1000
  return luminancia > 140 ? '#1a1a1a' : '#efefef'
}

export interface AparenciaSala {
  estado: EstadoSala
  rotulo: string
  preenchimento: string
  contorno: string
  /** cor do nome do cômodo escrito dentro da sala */
  texto: string
}

/**
 * Contorno da sala — deliberadamente IGUAL ao traço que a ferramenta de linha do tldraw
 * produz com `color: grey, size: s` no tema escuro: `#9fa8b2` e 2px de espessura
 * (conferido em node_modules/@tldraw/tlschema/src/styles/TLColorStyle.ts, bloco
 * `darkMode`, e em node_modules/tldraw/src/lib/shapes/shared/default-shape-constants.ts:13-18).
 *
 * A divisória interna precisa ser indistinguível do contorno da sala. A primeira
 * tentativa foi o caminho inverso — um shape de linha nosso com a cor exata da sala — e
 * saiu ruim de usar: sem o comportamento de linha do tldraw, esticar era imprevisível
 * ("do nada ela estica muito"). Casar a NOSSA cor com a da ferramenta nativa dá o mesmo
 * resultado visual e devolve ao usuário uma linha de verdade, com alças e pontos que já
 * funcionam.
 */
export const CONTORNO_SALA = '#9fa8b2'
/** Espessura do contorno, igual ao `size: s` do tldraw. Continua sendo o valor de nascença
 * de toda sala e o que a migração escreve nas salas antigas — trocar a espessura é escolha
 * do mestre por peça (1, 2, 4, 6 ou 10 px), não um padrão novo. */
export const ESPESSURA_CONTORNO_SALA = 2

const CONTORNO = CONTORNO_SALA

/**
 * Distância do topo da sala até a primeira linha do rótulo (`desenhoSala.tsx` e
 * `desenhoSalaPoligono.tsx`).
 *
 * O rótulo é ancorado no TOPO, não centralizado na sala — mudança desta leva. A revisão
 * cega achou colisão real: "Torre de Vigia" caindo em cima do ícone da escada, "Depósito
 * Seguro" cortado pelo baú, porque o nome do cômodo (centralizado) e o ícone da peça
 * largada dentro da sala (também tendendo ao centro) disputavam o mesmo ponto. Nas
 * referências o nome é sempre uma faixa no topo do cômodo — o miolo fica livre para
 * qualquer ícone que o mestre arraste para lá, sem precisar saber de antemão o que vai
 * ser largado dentro. Ancorar no topo resolve a colisão para QUALQUER peça futura, sem
 * detecção de colisão em tempo real (as duas formas são shapes independentes no
 * tldraw — a sala não sabe o que está por cima dela).
 */
export const MARGEM_TOPO_ROTULO = 10

/**
 * Preenchimento de cada estado — tom MÉDIO, não escuro-muddy.
 *
 * `#7d3b3b`/`#40596b` (duas versões atrás) ficavam próximos demais do preto: o resultado
 * era a "sala feia" que o usuário reclamou. A versão seguinte (`#9c4f4a`/`#43698c`)
 * corrigiu isso subindo brilho e saturação — e foi longe demais na outra direção: a
 * revisão cega leu o mapa como "planilha colorida por categoria" em vez de chão de um
 * mesmo edifício, porque cada estado virou um bloco de cor quase pura brigando com os
 * vizinhos. `sem-info` sobe de `#1c1c1c` pra `#3d3d3d`: perto do preto puro a sala some
 * contra o fundo escuro do editor; um cinza levemente mais claro que o fundo do canvas
 * ainda lê como "sala sem cor", só que sem sumir.
 *
 * Esta leva reduz saturação e brilho de `pendente`/`limpa`, aproximando as duas do tom
 * neutro de `sem-info` (que já era o "piso" do prédio) — o estado continua lendo pela
 * MATIZ (vermelho-acastanhado vs. azul-acinzentado), não pela intensidade da cor. O
 * usuário decidiu explicitamente MANTER a cor como estado (não virar monocromático,
 * que era a sugestão da revisão): ela é a informação que se lê de relance na mesa. O
 * ajuste aqui é só baixar o volume, não desligar o som.
 *
 * `texto` não é mais fixo por estado — ver `corTextoContraste`, calculado em cima do
 * preenchimento final (estado ou cor escolhida à mão).
 */
const APARENCIAS: Record<EstadoSala, Omit<AparenciaSala, 'estado' | 'texto'>> = {
  pendente: { rotulo: 'Ainda tem coisa', preenchimento: '#6e433f', contorno: CONTORNO },
  limpa: { rotulo: 'Já limpei', preenchimento: '#3f5568', contorno: CONTORNO },
  'sem-info': { rotulo: 'Sem informação', preenchimento: '#3d3d3d', contorno: CONTORNO },
}

/**
 * Ordem em que os estados aparecem no painel de propriedades. `sem-info` vem primeiro
 * porque é o estado em que a sala nasce agora (ver `getDefaultProps` em
 * `SalaMapaShape.tsx`) — o seletor deve ler como "neutro → descobri algo → resolvi",
 * não mais abrir já em "pendente".
 */
export const ESTADOS_SALA: EstadoSala[] = ['sem-info', 'pendente', 'limpa']

/**
 * Aparência de um estado. Estado desconhecido (arquivo de versão futura, ou editado à
 * mão) cai em `sem-info` em vez de sumir: sala invisível seria pior que sala neutra.
 */
export function aparenciaDaSala(estado: string, corEscolhida?: string): AparenciaSala {
  const chave = (ESTADOS_SALA as string[]).includes(estado) ? (estado as EstadoSala) : 'sem-info'
  const aparenciaEstado = APARENCIAS[chave]
  // cor escolhida à mão sobrepõe só o preenchimento: o contorno continua vindo do estado,
  // senão o usuário precisaria acertar duas cores para trocar uma. A cor do texto é
  // recalculada em cima do preenchimento final — ver `corTextoContraste`.
  const preenchimento = corEscolhida || aparenciaEstado.preenchimento
  return { estado: chave, ...aparenciaEstado, preenchimento, texto: corTextoContraste(preenchimento) }
}

/**
 * Quebra o nome do cômodo em linhas que cabem na largura da sala.
 *
 * As referências fazem isso o tempo todo ("Safety Deposit Room" em duas linhas dentro de
 * uma sala estreita). A conta é aproximada de propósito — largura média de caractere — e
 * não precisa ser exata: erra para menos, e o texto sobra dentro da caixa em vez de
 * vazar.
 */
export function quebrarRotulo(rotulo: string, larguraPx: number, tamanhoFontePx: number): string[] {
  const texto = rotulo.trim()
  if (!texto) return []

  const larguraMediaChar = tamanhoFontePx * 0.55
  const maxChars = Math.max(4, Math.floor((larguraPx - 8) / larguraMediaChar))

  const linhas: string[] = []
  let atual = ''
  for (const palavra of texto.split(/\s+/)) {
    const candidata = atual ? `${atual} ${palavra}` : palavra
    if (candidata.length <= maxChars) {
      atual = candidata
      continue
    }
    if (atual) linhas.push(atual)
    atual = palavra
  }
  if (atual) linhas.push(atual)
  return linhas
}

/* ------------------------------------------------------------------------- *
 * Rótulo da sala: tamanho, posição e orientação
 * ------------------------------------------------------------------------- */

/** Corpo padrão do nome do cômodo, em px de página. Era constante local em cada arquivo
 *  de desenho; virou a origem da lista abaixo quando o tamanho passou a ser escolha. */
export const FONTE_ROTULO_PADRAO = 12

/** Entrelinha proporcional ao corpo — 14/12 era o par fixo de antes, mantido como razão
 *  para que o nome em 24px não saia com as linhas coladas. */
const ENTRELINHA_FATOR = 14 / 12

export type AncoraRotulo = 'topo' | 'centro' | 'base'

export function ehAncoraRotulo(valor: unknown): valor is AncoraRotulo {
  return valor === 'topo' || valor === 'centro' || valor === 'base'
}

/** Caixa em que o rótulo é posicionado, em coordenadas LOCAIS do shape. */
export interface CaixaRotulo {
  x0: number
  y0: number
  w: number
  h: number
  /**
   * Ponto usado como "meio" quando a âncora é `centro`. A sala retangular não passa nada
   * (o meio da caixa serve); a sala em polígono passa o CENTROIDE, porque no cômodo em L
   * o meio da caixa delimitadora cai no recorte, fora da peça.
   */
  centro?: { x: number; y: number }
}

export interface EstiloRotulo {
  tamanho?: number
  ancora?: string
  vertical?: boolean
}

export interface LayoutRotulo {
  linhas: string[]
  /** centro horizontal do bloco de texto (todas as linhas usam `text-anchor: middle`) */
  x: number
  /** posição da PRIMEIRA linha */
  y: number
  entrelinha: number
  fonte: number
  /** `transform` do SVG; string vazia quando o texto é horizontal */
  transform: string
}

/**
 * Onde e como o nome do cômodo é desenhado — a MESMA conta para a sala retangular e para a
 * em polígono, que antes tinham cada uma a sua cópia de `FONTE_ROTULO`/`ENTRELINHA` e do
 * cálculo da primeira linha.
 *
 * As três escolhas do mestre (tamanho, posição, orientação) entram aqui e não no desenho
 * porque são geometria pura: dá para testar sem montar editor, e as duas formas de sala
 * não podem divergir na hora de posicionar o mesmo texto.
 *
 * **Vertical não é `writing-mode`**, é uma rotação de -90° do bloco inteiro em torno do
 * próprio centro. `writing-mode` empilharia letra sobre letra (bom para CJK, ilegível para
 * "Salão de Armas") e não roda junto com a exportação SVG. Rotacionar o bloco mantém a
 * palavra inteira legível de baixo para cima, que é como planta de mapa escreve o nome de
 * um corredor estreito.
 *
 * Quando vertical, a quebra de linha mede contra a ALTURA da sala, não contra a largura —
 * o texto corre nesse eixo. Sem isso, "Salão de Armas" numa sala alta e estreita quebraria
 * em quatro linhas para caber numa largura que ele nem usa.
 */
export function layoutDoRotulo(caixa: CaixaRotulo, rotulo: string, estilo: EstiloRotulo = {}): LayoutRotulo {
  const { x0, y0, w, h, centro } = caixa
  const vertical = estilo.vertical === true
  const ancora: AncoraRotulo = ehAncoraRotulo(estilo.ancora) ? estilo.ancora : 'topo'
  // `> 0` e não `??`: tamanho 0 vindo de prop corrompida some com o nome sem avisar
  const fonte = estilo.tamanho && estilo.tamanho > 0 ? estilo.tamanho : FONTE_ROTULO_PADRAO
  const entrelinha = fonte * ENTRELINHA_FATOR

  const linhas = quebrarRotulo(rotulo, vertical ? h : w, fonte)
  if (linhas.length === 0) {
    return { linhas, x: x0, y: y0, entrelinha, fonte, transform: '' }
  }

  const blocoAltura = linhas.length * entrelinha
  const meioX = centro?.x ?? x0 + w / 2
  const meioY = centro?.y ?? y0 + h / 2

  // o eixo que a âncora percorre é o PERPENDICULAR ao texto: horizontal desliza em Y,
  // vertical desliza em X — em ambos, "topo" é a borda de onde o texto começa.
  let cx: number
  let cy: number
  if (vertical) {
    cy = meioY
    if (ancora === 'centro') cx = meioX
    else if (ancora === 'topo') cx = x0 + MARGEM_TOPO_ROTULO + blocoAltura / 2
    else cx = x0 + w - MARGEM_TOPO_ROTULO - blocoAltura / 2
  } else {
    cx = meioX
    if (ancora === 'centro') cy = meioY
    else if (ancora === 'topo') cy = y0 + MARGEM_TOPO_ROTULO + blocoAltura / 2
    else cy = y0 + h - MARGEM_TOPO_ROTULO - blocoAltura / 2
  }

  return {
    linhas,
    x: cx,
    y: cy - ((linhas.length - 1) * entrelinha) / 2,
    entrelinha,
    fonte,
    // -90° deixa o texto lido de baixo para cima, a convenção de planta; +90 sairia de
    // cabeça para baixo para quem lê o mapa na mesa.
    transform: vertical ? `rotate(-90 ${cx} ${cy})` : '',
  }
}
