import type { DrawingTool, SelectionKind } from '../types/tools'
import type { BlockedMoveReason } from '../lib/moveValidation'
import type { MotivoDaAbertura, MotivoSemCorredor } from '../lib/abrirCorredor'
import { TETO_DE_CARIMBOS } from '../lib/carimbos'
import { FEATURES } from '../lib/features'

/**
 * Textos visíveis da interface do editor.
 *
 * ATENÇÃO: `TOOL_LABELS` e `deleteSelectionLabel` são lidos pelos testes e2e por
 * nome acessível / textContent exato (`getByRole('button', { name, exact: true })`
 * e `toHaveText('Apagar parede selecionada')`). Estilo, ícone e estrutura ao
 * redor podem mudar à vontade; estas strings, não.
 */
// Partial, não Record<DrawingTool, string>: assim uma futura extensão de
// DrawingTool não força entrada aqui antes do rótulo existir.
export const TOOL_LABELS: Partial<Record<DrawingTool, string>> = {
  select: 'Selecionar',
  wall: 'Parede',
  door: 'Porta',
  light: 'Luz',
  region: 'Região',
  room: 'Sala',
  roomCircle: 'Sala Circular',
  roomPolygon: 'Polígono Regular',
  roomFree: 'Sala livre',
  stair: 'Escada',
  token: 'Token',
  // A aba "Imagem" do botão Objeto: "peça" saiu da tela, é objeto em tudo (caça 12/11, E20).
  prop: 'Objeto de imagem',
  brush: 'Pincel',
  line: 'Linha',
  circle: 'Círculo',
  ellipse: 'Elipse',
  rect: 'Retângulo',
  polygon: 'Polígono',
  curve: 'Curva',
  text: 'Texto',
  measure: 'Medir',
  eraser: 'Borracha',
  floor: 'Chão',
  path: 'Caminho',
  concealZone: 'Zona oculta',
  revealBrush: 'Pincel de revelar',
  penhasco: 'Penhasco da costa',
  barranco: 'Barranco de terra',
  relevo: 'Relevo',
  abismo: 'Abismo',
  trilhos: 'Trilhos',
  // 31/12/2026: o botão da barra é o Construtor; as criações de um clique moram nele, em 'Cidade pronta'. O id continua 'bairro'.
  bairro: 'Cidade pronta',
  construtor: 'Cidade',
  caverna: 'Caverna',
  texturas: 'Texturas',
  // 16/11/2026 (decisão do mestre, Fase 6): "Ambiente vira Clima" — "Ambiente da cena" é a luz do
  // período, e o mesmo nome para as duas confundia. O id continua 'neblina' (arquivos abrem igual).
  neblina: 'Clima',
  agua: 'Água',
  poca: 'Poça',
  gas: 'Gás',
  zona: 'Zona',
  conjunto: 'Conjunto',
  carimbos: 'Carimbos',
  pin: 'Pino',
  mobilia: 'Objeto',
  construcao: 'Construção',
}

export interface SelectionNoun {
  noun: string
  gender: 'm' | 'f'
}

/**
 * Nome e gênero de cada tipo selecionável. `Record<SelectionKind, …>` (não
 * `Record<string, …>`): um tipo novo em `SelectionKind` sem entrada aqui é
 * erro de tsc — a escada ficou de fora e o botão dizia
 * "Apagar undefined selecionada(o)" (auditoria 14/09).
 */
export const SELECTION_LABELS: Record<SelectionKind, SelectionNoun> = {
  token: { noun: 'token', gender: 'm' },
  wall: { noun: 'parede', gender: 'f' },
  light: { noun: 'luz', gender: 'f' },
  region: { noun: 'região', gender: 'f' },
  stair: { noun: 'escada', gender: 'f' },
  prop: { noun: 'objeto', gender: 'm' },
  drawing: { noun: 'desenho', gender: 'm' },
  floor: { noun: 'peça de chão', gender: 'f' },
  carimbo: { noun: 'carimbo', gender: 'm' },
  pin: { noun: 'pino', gender: 'm' },
  zone: { noun: 'zona oculta', gender: 'f' },
  agua: { noun: 'água', gender: 'f' },
  barranco: { noun: 'risco de barranco', gender: 'm' },
  abismo: { noun: 'abismo', gender: 'm' },
  trilho: { noun: 'trilho', gender: 'm' },
  poca: { noun: 'poça', gender: 'f' },
  plataforma: { noun: 'plataforma', gender: 'f' },
  gente: { noun: 'área de gente', gender: 'f' },
}

/** "Apagar sala selecionada", "Apagar token selecionado". */
export function deleteSelectionLabel(kind: SelectionKind): string {
  const { noun, gender } = SELECTION_LABELS[kind]
  return `Apagar ${noun} ${gender === 'f' ? 'selecionada' : 'selecionado'}`
}

export const TOOL_HINTS: Partial<Record<DrawingTool, string>> = {
  // F4 (integrador I8): documenta os dois gestos novos desta fase — resize
  // por canto/ponta (B3, "mover e redimensionar") e seleção de área (N3).
  // Sem ferramenta dedicada na barra para N3 (ver relatório do integrador —
  // arquivos de Toolbar.tsx/types/tools.ts fora do escopo desta tarefa):
  // Shift+arraste é o caminho de UI até a capacidade, documentado aqui para
  // não ficar "pronta e inalcançável" (lição do ROADMAP.md, dívida D5).
  select: 'Clique para selecionar. Arraste o corpo do item para mover, os cantos/pontas para redimensionar. Shift+arraste numa área vazia para selecionar vários itens de uma vez e movê-los juntos.',
  wall: 'Clique e arraste para desenhar uma parede. Perto de outra, a ponta encosta nela sozinha; segure Ctrl para deixar solta e Alt para inverter o encaixe na grade.',
  door: 'Clique em cima de uma parede para criar uma porta alinhada com ela.',
  light: 'Clique para colocar uma luz.',
  region: 'Clique para adicionar vértice. Duplo clique fecha (mín. 3 pontos). Esc cancela.',
  // A sala nasce fechada e o jogador não entra sem porta (P10): a dica diz aqui
  // como abrir a entrada, em vez de só na ferramenta Porta já ativa.
  room: 'Clique e arraste para criar uma sala: uma região preenchida com paredes na borda. Para a entrada, use Porta (D) e clique na parede.',
  roomCircle: 'Clique no centro e arraste até a borda para criar uma sala circular.',
  roomPolygon: 'Clique no centro e arraste até a borda para criar um polígono regular — ajuste o número de lados no painel.',
  // Mesma gramática de traçado da Região (é o mesmo rascunho ponto a ponto),
  // mais o que a Região não tem e é o motivo desta ferramenta existir: o
  // resultado é Sala, com parede em todo lado e porta possível.
  roomFree:
    'Clique canto a canto para desenhar uma sala com o formato que quiser. Duplo clique ou Enter fecha (mín. 3 cantos), Backspace/Ctrl+Z tira o último canto, Esc cancela. Nasce com parede em todos os lados — para a entrada, use Porta (D). As paredes que param perto dela encostam sozinhas; segure Ctrl no clique para deixar solta.',
  stair: 'Clique e arraste para desenhar um lance de escada.',
  token: 'Clique no mapa para colocar um token — escolha uma imagem depois no painel, ou deixe o círculo genérico.',
  prop: 'Clique no mapa e escolha uma imagem — vira um objeto que pode ser arrastado depois (ferramenta Selecionar).',
  brush: 'Clique e arraste para desenhar um traço livre.',
  line: 'Clique e arraste para desenhar uma linha reta.',
  circle: 'Clique no centro e arraste para definir o raio.',
  ellipse: 'Clique no centro e arraste para definir os dois raios.',
  rect: 'Clique e arraste de um canto ao outro para desenhar um retângulo.',
  polygon: 'Clique para adicionar vértice. Duplo clique fecha (mín. 3 pontos). Esc cancela.',
  curve: 'Clique e arraste para desenhar uma curva suave.',
  text: 'Clique para colocar um texto — edite no painel.',
  measure: 'Clique e arraste para medir a distância entre dois pontos.',
  eraser: 'Clique ou arraste sobre um item do mapa para apagá-lo.',
  path: 'Escolha a cor DESTE caminho no painel e clique ponto a ponto. Duplo clique ou Enter termina; Backspace tira o último ponto; Esc cancela. Cada caminho guarda a cor dele.',
  floor: 'Arraste para criar uma peça de chão (forma e Somar/Subtrair na setinha). Corredor e forma livre: clique ponto a ponto, duplo clique ou Enter termina, Esc cancela.',
  concealZone: 'Arraste para marcar uma área que os jogadores não veem. Clique numa zona para editar o nome ou revelá-la.',
  revealBrush:
    'Arraste sobre uma zona oculta para mostrar aos jogadores só o pedaço pintado. Segure Alt (ou escolha Esconder no painel) para esconder de volta.',
  texturas:
    'Escolha uma textura no painel e pinte por cima do mapa: o pincel arrasta, o balde enche com um clique uma área fechada por paredes, uma região ou um desenho, a borracha tira. Segure Alt para apagar, com o pincel ou no clique do balde.',
  neblina:
    'Neblina, chuva, brasas, neve, folhas e cinzas e fumaça: escolha o efeito no painel e pinte por cima do mapa, ou ligue no mapa inteiro. A chuva de fogo é só no mapa inteiro, com dano e fogo opcionais. O vento é um só para a cena. Chuva, neve, folhas e pedras de fogo não caem dentro de casa de teto fechado. Segure Alt para apagar.',
  gas:
    'Pinte o gás no chão com o pincel (o tamanho e a cor no painel). Quando a ficha de um jogador entra no gás, a Caixa pergunta: dano, condição ou nada. Segure Alt, ou escolha Apagar no painel, para tirar o gás; Ctrl+Z desfaz a pincelada.',
  zona:
    'Escolha a zona no painel (as zonas nascem na aba População do Livro). Fora das salas, pinte a rua, a praça ou o cais: a gente da zona anda ali. Numa Sala, clique ou arraste: a sala inteira segue a zona, e a vazia ganha a gente dela. Segure Alt, ou escolha Apagar no painel, para tirar; Ctrl+Z desfaz a pincelada inteira.',
  conjunto:
    'Escolha no painel um conjunto que você salvou: o clique põe um; segure e arraste para pôr vários. Segure Alt para soltar fora da grade. Ctrl+Z desfaz a pincelada inteira.',
  // O painel da Poça (`PocaControls.tsx`) mostra esta mesma dica: um texto só, aqui.
  poca:
    'Clique no chão para pôr uma poça de líquido (água, sangue, óleo, lama, ácido ou lava); arraste para abrir o raio. Clique numa poça para escolher: arraste o meio para mover e a beira para mudar o raio. No painel: a cor, Oculta para jogadores e os efeitos ao pisar. Alt+clique ou Delete apaga, Esc solta.',
  agua:
    'Escolha Rio, Lago ou Mar no painel. Rio: arraste o traço, ou clique ponto a ponto, no sentido da correnteza. Lago e Mar: escolha a forma (à mão, retângulo ou ponto a ponto); o que passa da borda do mapa fica na borda. Clique numa água para escolhê-la: arraste as bolinhas para mudar a forma, ou use o pincel de água ou de areia do painel. Delete apaga, Esc solta. Em Líquido, Lava faz o rio, o lago ou o mar de lava, que nasce barrando a passagem.',
  carimbos:
    'Escolha um objeto no painel: o clique solta um; segure e arraste para espalhar vários (começando na terra, o spray fica na terra). Segure Alt (ou escolha Borracha no painel) para tirar.',
  barranco:
    'Dê parte alta e parte baixa ao mapa. Risco: arraste a beira e escolha o lado alto (F vira). Área alta: pinte o platô, e a borda vira barranco; começar dentro sobe mais um degrau, Alt desce. Rampa: clique no barranco para abrir a passagem. O barranco segura a ficha; a visão passa por cima.',
  relevo:
    'Dê altura ao chão, de -5 a +20. Montanha: aperte e puxe até o tamanho que quiser. Subir e descer: pinte para erguer o chão, Alt desce. Penhasco: puxe a beira, F troca o lado alto. Passagem: puxe escada, rampa ou ponte de um andar ao outro; é só por elas que a ficha muda de andar. A pedra segura a ficha e a visão de quem está embaixo; do alto se vê longe.',
  trilhos:
    'Desenhar: arraste à mão, ou clique ponto a ponto; a curva sai suave. Comece na ponta de uma linha para continuá-la, ou no meio dela para fazer um desvio. Um clique numa linha a escolhe; ponto a ponto, o clique seguinte nela puxa um ramal. Ponte, Túnel e Apagar trecho: arraste ao longo da linha. Delete apaga a escolhida. Os trilhos não seguram a ficha.',
  bairro:
    'Escolha o tipo de cidade no painel e clique num dos botões: ela nasce pronta no mapa. Para fazer aos poucos, Bairro, Rua e Muralha ficam no alto do painel. Em A cidade, o clique escolhe a casa, a rua ou o bairro, e Delete apaga.',
  construtor:
    'Desenhe um bairro no mapa e ele se enche de ruas e casas. Clique nele para mudar: de novo pega o quarteirão, e de novo a casa. Cidade pronta faz uma inteira num clique.',
  caverna:
    'Cavar: arraste na rocha e ela abre na hora; segure Alt para encher, e as teclas [ e ] mudam o pincel. Salão: contorne o tamanho e solte. Túnel: puxe de um lugar a outro. Níveis e Abismo: pinte o chão mais alto, mais fundo ou o buraco, e Alt volta. Ponte: arraste de uma ponta à outra. Clicar ponto a ponto também vale: duplo clique ou Enter termina, Backspace tira o último, Esc desiste. A rocha segura a ficha, a visão e a luz.',
  abismo:
    'Contornar: arraste em volta do buraco e nasce um abismo com a parede descendo para o escuro; clique nele para escolher, Delete apaga. Pincel: pinte para cavar, e segure Alt para tapar (tapar no meio deixa uma ilha). No painel, o fundo pode brilhar em brasa ou verde. Segura a ficha do jogador; a visão passa por cima.',
  penhasco:
    'Risque por cima da costa onde quer rochedo: a parede de pedra nasce na beira entre a terra e o mar, descendo para a água. Segure Alt (ou escolha Apagar no painel) para apagar um trecho.',
  // O Pino não tem dica aqui: quem ensina é a bandeja dele, logo acima da barra (`pinos/BandejaDePinos.tsx`), e as duas dividiam o mesmo lugar.
  mobilia: 'Escolha o objeto e clique no mapa para pôr; em cima de tapete, píer ou palco ele já nasce por cima (outro tapete, píer ou palco, não), e Ctrl + clique o põe em cima de qualquer objeto. Clique num objeto posto abre a ficha dele; o botão direito o põe por cima ou por baixo.',
  construcao:
    'Escolha a construção e clique no mapa para pôr: torre, moinho, poço, estátua... A maioria barra a passagem dos jogadores (você sempre atravessa). Clique numa construção posta abre a ficha dela.',
}

/**
 * Dica da Sala livre quando a setinha está em "Criar: Parede". O traçado é o
 * mesmo da Sala livre, mas o fim é outro: 2 pontos já bastam, a linha pode
 * ficar aberta e nada de sala nasce — a dica de `TOOL_HINTS.roomFree` ("mín. 3
 * cantos", "para a entrada, use Porta") ensinaria o gesto errado.
 */
export const ROOM_FREE_WALL_HINT =
  'Clique ponto a ponto para traçar a parede. Duplo clique ou Enter termina (mín. 2 pontos); termine no primeiro ponto para fechar o contorno. Perto de outra parede, a ponta encosta nela sozinha; segure Ctrl no clique para deixar solta. Backspace/Ctrl+Z tira o último ponto, Esc cancela.'

/**
 * A dica curta da cabeça da ficha da ferramenta (página Ficha, fatia 7 do
 * design consolidado), embaixo do nome: o gesto em uma linha. A instrução
 * inteira continua no balão da barra (`TOOL_HINTS`); aqui ela seria um
 * parágrafo em cima dos campos. Os textos são os do protótipo, acertados para
 * o gesto que o app faz de verdade (a escada e a zona se arrastam).
 */
export const DICAS_DA_FICHA: Partial<Record<DrawingTool, string>> = {
  wall: 'Clique e arraste no mapa para traçar.',
  door: 'Clique numa parede para abrir a porta nela.',
  light: 'Clique no mapa para acender uma luz.',
  region: 'Clique ponto a ponto; duplo clique fecha.',
  room: 'Arraste no mapa para desenhar a sala.',
  roomCircle: 'Arraste do centro até a borda.',
  roomPolygon: 'Arraste do centro até a borda.',
  roomFree: 'Clique canto a canto; duplo clique fecha.',
  stair: 'Arraste no mapa para desenhar o lance.',
  token: 'Clique no mapa para pôr um token.',
  prop: 'Clique no mapa e escolha a imagem.',
  brush: 'Desenhe à mão sobre o mapa.',
  line: 'Arraste de um ponto ao outro.',
  circle: 'Arraste do centro para fora.',
  ellipse: 'Arraste do centro para fora.',
  rect: 'Arraste de um canto ao outro.',
  polygon: 'Clique vértice a vértice; duplo clique fecha.',
  curve: 'Arraste para desenhar a curva.',
  text: 'Clique no mapa para pôr o texto.',
  measure: 'Arraste no mapa para medir.',
  eraser: 'Clique ou arraste sobre o que quer apagar.',
  floor: 'Pinte o chão direto no mapa.',
  path: 'Clique ponto a ponto; duplo clique termina.',
  concealZone: 'Arraste a área que os jogadores não veem.',
  revealBrush: 'Pinte o mapa durante o jogo.',
  penhasco: 'Risque a costa onde quer o rochedo.',
  barranco: 'Risque a beira ou pinte a parte alta.',
  relevo: 'Erga montanhas e penhascos, e ligue os andares com escadas e pontes.',
  abismo: 'Contorne o buraco ou cave com o pincel.',
  trilhos: 'Arraste para traçar a linha; clique nela para escolher.',
  bairro: 'Uma cidade pronta num clique, ou bairro a bairro.',
  construtor: 'Desenhe no mapa, ou clique numa coisa para mudar.',
  caverna: 'Arraste na rocha e ela abre na hora, em qualquer curva.',
  texturas: 'Pinte a textura por cima do mapa.',
  neblina: 'Pinte o efeito do clima por cima do mapa.',
  agua: 'Trace a água ou a lava; clique nela para mexer.',
  poca: 'Clique para pôr uma poça; arraste para abrir o raio.',
  gas: 'Pinte o gás; Alt apaga.',
  zona: 'Pinte a rua ou as salas; Alt apaga.',
  conjunto: 'Clique para pôr o conjunto; arraste para pôr vários.',
  carimbos: 'Clique para soltar; arraste para espalhar.',
  pin: 'Clique no mapa para fincar o pino.',
  mobilia: 'Clique no mapa para colocar.',
  construcao: 'Clique no mapa para colocar.',
}

/** A Sala livre em "Criar: Parede" (a setinha ou a ficha): o mesmo traçado, com outro fim. */
export const DICA_DA_FICHA_SALA_LIVRE_PAREDE = 'Clique ponto a ponto; duplo clique termina.'

/**
 * PENHASCO FORA DO CONTINENTE (pedido de 28/10/2026): num mapa comum não há
 * costa nem mar, e a parede nasce na beira de baixo de uma região preenchida
 * (sala, praça) e desce para fora dela. As dicas e os avisos do Penhasco
 * trocam "costa, terra e mar" por região; no continente ficam os de sempre.
 */
export const PENHASCO_HINT_FORA_DO_CONTINENTE =
  'Risque a beira de uma região onde quer rochedo: a parede de pedra desce para fora dela. Segure Alt (ou escolha Apagar no painel) para apagar um trecho.'
export const DICA_DA_FICHA_PENHASCO_FORA_DO_CONTINENTE = 'Risque a beira de uma região.'
export const DICA_DO_PENHASCO_FORA_DO_CONTINENTE = 'Risque a beira de uma região: a parede desce para fora dela. Segure Alt para apagar.'
export const AVISO_PENHASCO_LONGE_DA_BEIRA = 'O penhasco nasce na beira de uma região. Risque por cima dela: a parede desce para fora.'
export const AVISO_PENHASCO_BEIRA_ESCONDIDA =
  'Nesta beira a parede ficaria escondida atrás da região. O penhasco aparece na beira voltada para baixo do mapa.'

/**
 * Botão da barra que agrupa várias ferramentas (plano de 15/09/2026, fatia 2).
 * O nome acessível é fixo (`label`); o ícone e o `data-tip` mostram a forma
 * que o clique vai ativar.
 */
export interface ToolCluster {
  label: string
  tools: DrawingTool[]
}

export type ToolClusterId = 'drawing' | 'sala' | 'objeto' | 'desnivel' | 'perigo'

/** A Cidade (`construtor`) só aparece com a chave dela ligada (`lib/features.ts`). */
const BOTAO_DA_CIDADE: ToolbarSlot[] = FEATURES.bairro ? ['construtor'] : []
const FERRAMENTA_DA_CAVERNA: DrawingTool[] = FEATURES.caverna ? ['caverna'] : []

export const TOOL_CLUSTERS: Record<ToolClusterId, ToolCluster> = {
  // Ordem do usuário. Cada forma continua sendo uma ferramenta própria, com a
  // sua letra (P/L/U/C/O/R/A em lib/keymap.ts).
  drawing: { label: 'Desenho', tools: ['brush', 'line', 'curve', 'circle', 'ellipse', 'rect', 'polygon'] },
  // Design consolidado, fatia 6: as quatro formas de sala e a Região dividem um
  // botão. Cada uma segue ferramenta própria, com a mesma letra (N/J/Q/G).
  // ZONA (Cidade viva, B4, 19/12/2026, decisão do Claude): o pincel de zona age sobre as salas e mora no botão Sala,
  // como o Gás entrou no botão da Poça: botão novo na barra pede refazer os degraus da largura (barraDeFerramentas.degraus.test.ts).
  sala: { label: 'Sala', tools: ['room', 'roomCircle', 'roomPolygon', 'roomFree', 'region', 'zona', ...FERRAMENTA_DA_CAVERNA] },
  // O móvel desenhado e a imagem (Peça, B) são as duas maneiras de pôr um objeto. TRILHOS (28/12/2026) mora aqui: botão novo na
  // barra pede refazer os degraus da largura (barraDeFerramentas.degraus.test.ts).
  objeto: { label: 'Objeto', tools: ['mobilia', 'prop', 'trilhos'] },
  // DESNÍVEL (Fase 6, 16/11/2026, decisão do mestre "Penhasco + Barranco"): uma ferramenta de desnível com
  // duas caras. Cada uma segue ferramenta própria, com o seu dado e a sua letra: o mapa salvo abre igual.
  // ABISMO (16/11/2026): a terceira cara, o buraco fundo (`lib/abismo.ts`).
  // RELEVO (29/12/2026): no lugar do Barranco, que fica no fim porque se arma por dentro do cartão dele e o botão continua marcado.
  desnivel: { label: 'Desnível', tools: ['relevo', 'penhasco', 'abismo', 'barranco'] },
  // PERIGO (pedido do dono de 15/12/2026): a Poça e o Gás pintado num botão só, no lugar do botão Poça.
  perigo: { label: 'Perigo', tools: ['poca', 'gas'] },
}

/** Uma posição da barra: uma ferramenta, ou um grupo (`cluster:<id>`). */
export type ToolbarSlot = DrawingTool | `cluster:${ToolClusterId}`

/** Um grupo da barra: o nome (que o balão de cada botão mostra) e as posições. */
export interface ToolbarGroup {
  nome: string
  slots: ToolbarSlot[]
}

/**
 * Posições da barra agrupadas por intenção, na ordem do protótipo consolidado
 * (fatia 6) — a barra desenha um separador entre grupos. `token` fica fora de
 * propósito (FEATURES.tokenTool).
 */
export const TOOLBAR_GROUPS: ToolbarGroup[] = [
  { nome: 'Escolher', slots: ['select'] },
  // CHÃO E CAMINHO (12/11/2026, decisão do mestre): a ferramenta Caminho saiu da barra; o
  // Chão traça o caminho (forma Caminho, com material, curva suave e borda). Caminho antigo
  // continua no mapa e ganha material pelo botão "Dar material" da ficha dele.
  // CONSTRUÇÕES (12/11/2026, decisão do mestre): a Construção tem botão próprio, colado no Objeto.
  // CIDADE (31/12/2026, pedido do dono): botão próprio ao lado da Sala; escondida no menu dela, ninguém a achava.
  { nome: 'Construir', slots: ['wall', 'door', 'cluster:sala', ...BOTAO_DA_CIDADE, 'floor', 'stair', 'cluster:objeto', 'construcao', 'light'] },
  // Decisão 6 do plano: o terreno aparece em todo mapa (Texturas serve em qualquer um).
  { nome: 'Terreno', slots: ['cluster:desnivel', 'texturas', 'agua', 'cluster:perigo', 'carimbos', 'neblina'] },
  // O Pincel de revelar mora colado na Zona oculta: só age dentro de uma, e é
  // ali que o mestre procura "como mostro só um pedaço".
  { nome: 'Esconder e revelar', slots: ['concealZone', 'revealBrush'] },
  // Pino fica com Texto/Medir: os três são anotação por cima da planta, não construção.
  { nome: 'Anotar', slots: ['cluster:drawing', 'text', 'pin', 'measure', 'eraser'] },
]

/** As posições de cada grupo, na ordem da barra. */
export const TOOLBAR_SLOTS: ToolbarSlot[][] = TOOLBAR_GROUPS.map((grupo) => grupo.slots)

type ClusterSlot = `cluster:${ToolClusterId}`

/** Record exaustivo: um grupo novo em `ToolClusterId` sem entrada aqui é erro de tsc. */
const CLUSTER_OF_SLOT: Record<ClusterSlot, ToolClusterId> = {
  'cluster:drawing': 'drawing',
  'cluster:sala': 'sala',
  'cluster:objeto': 'objeto',
  'cluster:desnivel': 'desnivel',
  'cluster:perigo': 'perigo',
}

function isClusterSlot(slot: ToolbarSlot): slot is ClusterSlot {
  return slot.startsWith('cluster:')
}

/** Id do grupo quando a posição é um grupo, `null` quando é uma ferramenta. */
export function clusterIdOf(slot: ToolbarSlot): ToolClusterId | null {
  return isClusterSlot(slot) ? CLUSTER_OF_SLOT[slot] : null
}

const CLUSTER_IDS: readonly ToolClusterId[] = ['drawing', 'sala', 'objeto', 'desnivel', 'perigo']

/** O grupo de ferramentas que contém esta ferramenta, ou `null` se ela é avulsa. */
export function clusterOfTool(tool: DrawingTool): ToolClusterId | null {
  return CLUSTER_IDS.find((id) => TOOL_CLUSTERS[id].tools.includes(tool)) ?? null
}

/** Ferramentas de uma posição, na ordem: o grupo expande, a ferramenta vale por si. */
export function toolsOfSlot(slot: ToolbarSlot): DrawingTool[] {
  return isClusterSlot(slot) ? TOOL_CLUSTERS[CLUSTER_OF_SLOT[slot]].tools : [slot]
}

/**
 * O que a tela diz quando o token do mestre NÃO passa (P10, "não consigo
 * entrar na casa"). Cada texto responde duas perguntas, nesta ordem: por que
 * parou, e o que fazer agora. Nada acende na tela (o porquê está em
 * `stores/mapa/moverFicha.ts`), então o texto não promete realce: quem mostra
 * ONDE é a ficha, que para encostada no que a segurou.
 *
 * PALAVRA PROIBIDA: nenhum destes textos diz "parede". O caminho que a
 * mensagem ensina é seguido lendo a tela — quem lê procura na mensagem o nome
 * de um botão visível —, e "Parede" é o nome do botão VIZINHO ao de "Porta" na
 * barra. Dizer "parede" aqui manda o mestre para a ferramenta de desenhar
 * parede, que é o oposto de abrir uma passagem. O nome citado é sempre o do
 * controle que resolve: `TOOL_LABELS.door`.
 */
export const BLOCKED_MOVE_TEXT: Record<BlockedMoveReason, string> = {
  wall:
    'Caminho bloqueado: não tem passagem por aqui. Para abrir a entrada, escolha a ferramenta Porta e clique na borda que segurou a ficha.',
  // Só aparece quando abrir a porta NÃO resolveria (outra coisa também barra):
  // a porta que sozinha destranca o caminho abre no próprio arrasto.
  door_closed:
    'A porta do caminho está fechada e segurou o movimento. Ligue "Aberta" no painel, ou tire o que mais estiver barrando o vão.',
  door_locked:
    'A porta do caminho está trancada: com o cadeado ligado ninguém passa, nem o mestre. Desligue "Trancada" no painel para liberar.',
  // Porta secreta barra mesmo aberta (`collision.isDoorPassable`): mandar
  // ligar "Aberta" repetiria o aviso no próximo arrasto.
  door_secret:
    'A porta do caminho é secreta: enquanto ela estiver escondida, ninguém passa, nem com ela aberta. Clique em "Revelar passagem" no painel da porta para liberar.',
  // O vão entre duas pontas (`regras/fresta.ts`). Quem o deixou de propósito passa com o Ctrl, como em toda borda.
  fresta: 'A passagem aqui é estreita demais para a ficha. Segure Ctrl ao arrastar para atravessar.',
}

/**
 * O barranco segurou o arrasto do mestre. O texto de parede mandaria abrir uma
 * Porta, que no barranco não existe: a passagem é a rampa ou a ponta do risco.
 */
export const RELEVO_SEGURA_A_FICHA_TEXT = 'A pedra segurou a ficha: ela sobe e desce por escada, rampa ou ponte. Segure Ctrl ao arrastar para atravessar.'

export const ABISMO_DA_CAVERNA_SEGURA_A_FICHA_TEXT = 'O abismo segurou a ficha: falta uma ponte. Segure Ctrl ao arrastar para atravessar.'

export const BARRANCO_SEGURA_A_FICHA_TEXT =
  'O barranco segurou a ficha: a parede de terra não se sobe. Ela passa por uma rampa ou pela ponta do risco; para abrir uma rampa, use o Relevo, em Barranco de terra, no modo Rampa.'

/**
 * L7 (MUR): a Muralha da batalha segurou o arrasto do mestre. O texto da parede mandaria abrir uma Porta, que na
 * Muralha não existe: ela some sozinha quando a técnica acaba, e o Ctrl leva a ficha por cima, como em toda parede.
 */
export const MURALHA_SEGURA_A_FICHA_TEXT =
  'A Muralha da batalha segurou a ficha: as casas dela são parede até a técnica acabar. Dê a volta, ou segure Ctrl para atravessar.'

/**
 * Arrastar o token PARA DENTRO do vão de uma porta fechada e destrancada abre
 * a porta e deixa passar — o gesto é o de empurrar a porta. O aviso existe
 * porque isso muda o mapa (o jogador passa a enxergar pelo vão): mudança de
 * mapa que o mestre não pediu por botão tem de aparecer escrita, e dizer como
 * voltar atrás.
 */
export const DOOR_OPENED_BY_MOVE_TEXT = 'A porta estava fechada e abriu na passagem. Ctrl+Z desfaz.'

/**
 * "Abrir vão aqui" / "Desabar parede" na divisa com uma sala SECRETA: o lado de
 * cá abre, a parede da sala secreta fica (é ela que guarda o segredo dos
 * jogadores — `lib/abrirVao.ts`). O aviso diz por que não se passa e o que fazer.
 */
export const SALA_SECRETA_SEGURA_O_VAO_TEXT =
  'Do outro lado há uma sala secreta: a parede dela continua de pé para os jogadores não verem lá dentro. Revele a sala e abra o vão de novo.'

/**
 * Toast do mesmo gesto quando uma parede do trecho — a clicada ou a do outro
 * lado da divisa — está travada (ela ou a camada). Trava vale para o gesto
 * inteiro: nada é cortado (`lib/abrirVao.ts`). O aviso diz por que e o que fazer.
 */
export const PAREDE_TRAVADA_SEGURA_O_VAO_TEXT =
  'Uma parede nesse trecho está travada, deste lado ou do outro: nada foi aberto. Destrave a parede (ou a camada dela) e tente de novo.'

/**
 * "Abrir para o corredor" (pedido 4 de 30/09/2026, `lib/abrirCorredor.ts`)
 * recusado porque uma porta está onde o corredor encosta: o corte apagaria a
 * porta em silêncio, e quem decide tirar porta é o mestre.
 */
export const PORTA_NO_ENCOSTE_TEXT =
  'Tem porta onde o corredor encosta: nada foi aberto. Tire a porta ou mova o corredor e tente de novo.'

/**
 * O mesmo botão numa Sala travada, ela ou a camada Salas. Separado do aviso da
 * parede travada porque o conserto é outro: o "Travado" da própria Sala.
 */
export const SALA_TRAVADA_NAO_ABRE_TEXT =
  'A sala está travada, ela ou a camada Salas: nada foi aberto. Desligue Travado no painel da sala (ou destrave a camada) e tente de novo.'

/**
 * O mesmo botão numa Sala secreta, ou dentro de sala secreta ou oculta: o vão
 * furaria o disfarce (`disguisedSecretBorderWalls`, fogFilter.ts) e mostraria
 * aos jogadores onde fica o esconderijo.
 */
export const SALA_SECRETA_NAO_ABRE_TEXT =
  'A sala é secreta, ou fica dentro de uma sala secreta ou oculta: nada foi aberto, para o vão não mostrar o esconderijo aos jogadores. Revele a sala e tente de novo.'

/**
 * Aviso de que a Sala abriu para os corredores. Concorda com "vão", nunca com
 * o nome: o mestre chama sala de "Porão" ou "Salão", e "Porão aberta" sairia
 * errado. Diz quantos abriram porque com três ou mais linhas perto a conta é o
 * jeito de o mestre notar um par errado (e o Ctrl+Z desfaz tudo de uma vez).
 */
export function avisoDoCorredorAberto(nomeDaSala: string, corredores: number): string {
  const nome = nomeDaSala.trim()
  const sala = nome === '' ? 'a sala' : nome
  if (corredores === 1) return `Vão aberto entre ${sala} e o corredor. Ctrl+Z desfaz.`
  return `${corredores} vãos abertos entre ${sala} e os corredores. Ctrl+Z desfaz.`
}

/**
 * Por que "Abrir para o corredor" não abriu, ou `null` quando não há o que
 * dizer: 'nada' é corredor nenhum com trabalho, e aí o botão nem aparece.
 * `salaTravada` separa a trava da própria Sala (ou da camada Salas) da trava
 * de uma parede no caminho: a lib devolve 'travada' para as duas.
 */
export function avisoDaSalaQueNaoAbriu(motivo: Exclude<MotivoDaAbertura, 'ok'>, salaTravada: boolean): string | null {
  switch (motivo) {
    case 'nada':
      return null
    case 'porta':
      return PORTA_NO_ENCOSTE_TEXT
    case 'secreta':
      return SALA_SECRETA_NAO_ABRE_TEXT
    case 'travada':
      return salaTravada ? SALA_TRAVADA_NAO_ABRE_TEXT : PAREDE_TRAVADA_SEGURA_O_VAO_TEXT
  }
}

/**
 * A linha "Abrir para o corredor" do painel da Sala. A conta aparece mesmo com
 * um corredor só: é o que o mestre confere antes de clicar (a imagem 4 tem
 * duas linhas e é UM corredor), e com três ou mais linhas perto é como ele vê
 * que o par saiu certo. Concorda com o número, como o aviso do clique. Sem
 * corredor (a linha desabilitada de `MOTIVO_SEM_CORREDOR`), vai sem conta: o
 * "(0)" repetiria o que a frase embaixo já explica.
 */
export function rotuloAbrirParaOCorredor(corredores: number): string {
  if (corredores === 0) return 'Abrir para o corredor'
  return corredores === 1 ? 'Abrir para o corredor (1)' : `Abrir para os corredores (${corredores})`
}

/**
 * Por que a linha "Abrir para o corredor" está desabilitada, escrito embaixo
 * dela. Curto, porque mora no painel; o aviso longo (`SALA_*_NAO_ABRE_TEXT`) é
 * o do clique recusado. A trava pode ser da Sala ou da camada Salas
 * (`bloqueioDaSala` não separa as duas), então a frase nomeia as duas.
 */
export const MOTIVO_SALA_TRAVADA_SEM_VAO = 'Sala travada, ela ou a camada Salas: destrave para abrir o vão.'

/** O mesmo, numa Sala secreta ou dentro de sala secreta ou oculta (`bloqueioDaSala`). */
export const MOTIVO_SALA_SECRETA_SEM_VAO =
  'Sala secreta, ou dentro de sala secreta ou oculta: o vão mostraria o esconderijo aos jogadores. Revele a sala para abrir.'

/**
 * Por que a linha "Abrir para o corredor" está desabilitada numa Sala com
 * parede solta encostando, mas sem corredor nenhum (`motivoSemCorredor`,
 * lib/abrirCorredor.ts). Relato de 01/10/2026, "ainda não consigo ver": a
 * linha sumia, e o mestre não tinha como saber que faltava acertar o desenho.
 * Curto como os `MOTIVO_SALA_*`: o que está errado e o que fazer. Fala
 * "parede" de propósito: é com a ferramenta Parede que o corredor se desenha.
 * `Record`: motivo novo na lib sem frase aqui não compila.
 */
export const MOTIVO_SEM_CORREDOR: Record<MotivoSemCorredor, string> = {
  'uma-linha': 'Só 1 parede solta encosta na sala: leve as 2 paredes do corredor até a borda.',
  opostas: 'As paredes que encostam saem para lados opostos da sala: as 2 do corredor saem para o mesmo lado.',
  'nao-paralelas': 'As paredes que encostam na sala não são paralelas: deixe as 2 do corredor quase paralelas.',
  coladas: 'As paredes que encostam estão coladas uma na outra, como traço repetido: afaste-as ou apague a cópia.',
  longe: 'As paredes que encostam estão longe demais uma da outra para serem um corredor: aproxime-as.',
  // Vale também para o corredor largo a 45°-60°: o vão passa das 16 células sem a linha estar deitada.
  rente: 'As paredes chegam de lado na borda, e o vão ficaria grande demais para um corredor: traga-as mais de frente.',
  canto: 'Uma quina da sala fica fora das 2 paredes do corredor: leve-as até a borda dos dois lados da quina.',
}

/**
 * Aviso do "Endireitar" (pedido 5: Alt tocado com uma linha selecionada) quando
 * parte da seleção ficou como estava. Sem aviso no sucesso: a linha reta já
 * está na tela, e um balão a cada Alt seria barulho. Preso nas duas pontas não
 * endireita de propósito — soltaria uma emenda, e parede solta da emenda deixa
 * a luz e o jogador passarem (`lib/endireitar.ts`). `null` = nada a dizer.
 */
export function avisoDoEndireitar(ignorados: { presas: number; travados: number }): string | null {
  const { presas, travados } = ignorados
  const frases: string[] = []
  if (presas === 1) frases.push('1 item ficou como estava: está preso nas duas pontas, e endireitar soltaria uma das emendas.')
  else if (presas > 1) frases.push(`${presas} itens ficaram como estavam: estão presos nas duas pontas, e endireitar soltaria uma das emendas.`)
  if (travados === 1) frases.push('1 item travado ficou como estava: destrave o item (ou a camada dele) para endireitar.')
  else if (travados > 1) frases.push(`${travados} itens travados ficaram como estavam: destrave os itens (ou a camada deles) para endireitar.`)
  return frases.length === 0 ? null : frases.join(' ')
}

/**
 * Clique parado com a Escada armada (relato de 18/09/2026). A Escada precisa de
 * um lance — dois pontos —, mas as duas vizinhas de barra (Porta e Luz) nascem
 * com UM clique, então o gesto errado é o gesto óbvio. Até aqui o clique parado
 * não produzia nada: nem escada, nem contorno, nem mensagem; a pessoa repetia o
 * mesmo clique achando que não tinha "pegado".
 *
 * Não repete `TOOL_HINTS.stair` palavra por palavra de propósito, e o teste ao
 * lado prende isso: a dica da barra JÁ estava na tela quando a pessoa clicou, e
 * reexibi-la seria dizer de novo o que ela leu e não a ajudou. Este texto diz o
 * que a dica não diz — que o gesto FALHOU, e por quê.
 */
export const STAIR_CLICK_WITHOUT_DRAG_TEXT =
  'Não deu para criar a escada: um clique parado não tem lance. Segure o botão e arraste até onde a escada termina.'

/**
 * Pincel de revelar arrastado fora de qualquer zona oculta ativa: não revela
 * nada, e a tela diz por quê e onde está a saída (o nome citado é o do botão
 * que resolve, `TOOL_LABELS.concealZone`).
 */
export const AVISO_PINCEL_SEM_ZONA =
  'O Pincel de revelar só age dentro de uma zona oculta. Marque a área com a ferramenta Zona oculta e pinte por dentro dela.'

/**
 * PENHASCO (`lib/penhasco.ts`): o que a tela diz quando o risco não fez nada.
 * Cada texto diz por que e o que fazer, como o aviso do Pincel de revelar.
 */
export const AVISO_PENHASCO_LONGE_DA_COSTA =
  'O penhasco nasce na costa. Risque por cima da beira entre a terra e o mar.'
/** A beira de cima de uma terra: o mapa é visto de cima e um pouco de frente, e a parede ficaria atrás dela. */
export const AVISO_PENHASCO_COSTA_ESCONDIDA =
  'Nesta beira a parede ficaria escondida atrás da terra. O penhasco aparece na costa voltada para baixo do mapa.'
export const AVISO_PENHASCO_NADA_A_APAGAR = 'Não há penhasco aqui para apagar.'

/**
 * TEXTURAS (`lib/texturas.ts`): o que a tela diz quando o gesto não fez nada.
 * Cada texto diz por que e o que fazer, como os avisos do penhasco.
 */
export const AVISO_TEXTURA_NADA_A_APAGAR = 'Não há textura aqui para apagar.'
export const AVISO_TEXTURA_BALDE_FORA = 'Essa área não está fechada por paredes. O balde enche uma área fechada por paredes, uma região ou um desenho pintado.'
export const AVISO_TEXTURA_AREA_GRANDE = 'Essa área tem paredes e pilares demais para o balde. Divida-a com paredes ou pinte com o pincel.'
export const AVISO_TEXTURA_BALDE_IGUAL = 'Esta forma já está com esta textura e esta força.'
export const AVISO_TEXTURA_AUSENTE = 'A textura escolhida não está nesta cena. Voltei para a Floresta; escolha outra na biblioteca, se quiser.'

/**
 * CARIMBOS (`lib/carimbos.ts`): o que a tela diz quando o gesto não fez nada
 * (ou fez só em parte). Cada texto diz por que e o que fazer.
 */
export const AVISO_CARIMBO_NADA_A_APAGAR = 'Não há objeto aqui para apagar.'
export const AVISO_CARIMBO_AUSENTE = 'O carimbo escolhido não está nesta cena. Voltei para o Pinheiro; escolha outro na biblioteca, se quiser.'
export const AVISO_CARIMBO_TETO = `Esta cena chegou ao limite de ${TETO_DE_CARIMBOS.toLocaleString('pt-BR')} objetos. Apague alguns com a borracha para soltar mais.`
/** Riscou com o relevo desligado: o risco fica guardado, mas só aparece com a chave ligada. */
export const AVISO_PENHASCO_SEM_RELEVO =
  'Penhasco guardado. Ele faz parte do relevo, que está desligado nesta cena: ligue o Relevo no painel do Penhasco ou no Tipo de mapa.'

/**
 * Trocou de forma no menu do Chão com um Corredor de UM ponto só (achado 7 do
 * passeio de 20/09/2026). Um ponto não tem comprimento, então não há chão a
 * salvar — mas o rascunho estava na tela, e sumir sem dizer é o defeito. Com 2
 * pontos ou mais a troca FINALIZA o corredor e não precisa de aviso: o chão
 * fica à vista.
 */
export const CORRIDOR_DISCARDED_TEXT =
  'O traço do corredor foi descartado: com um ponto só ainda não havia chão. Escolha Corredor e clique pelo menos dois pontos.'
export const FORMA_LIVRE_DESCARTADA_TEXT = 'A forma livre foi descartada: ela só vira chão com três cantos. Escolha Livre e clique pelo menos três pontos.'

/**
 * Ferramentas que expõem os controles de cor/espessura/preenchimento.
 * `rect`/`ellipse`/`polygon` entram junto de `circle`: os quatro produzem um
 * `Drawing` com `filled`/`fillAlpha` no schema (types/map.ts). `text` fica de
 * fora de propósito — tem seus próprios controles (fonte/tamanho), não estes.
 */
export const DRAWING_TOOLS: DrawingTool[] = ['brush', 'line', 'circle', 'ellipse', 'rect', 'polygon', 'curve']

/**
 * Famílias de fonte oferecidas no seletor de rótulo de texto — nomes
 * cross-platform seguros pra navegador/webview (sem depender de fonte
 * customizada instalada). Sem aspas: PIXI.TextStyle já aspeia nomes com
 * espaço sozinho (ver fontStringFromTextStyle em pixi.js), então guardar
 * o nome cru aqui evita escapar aspas no value do <option> e no Drawing.
 * Compartilhada entre o controle de "próximo texto" (DrawingStyleControls)
 * e o de texto selecionado (TextLabelControls).
 */
export const TEXT_FONT_FAMILIES = [
  'Arial',
  'Georgia',
  'Times New Roman',
  'Courier New',
  'Verdana',
  'Trebuchet MS',
  'Comic Sans MS',
  'Impact',
]
