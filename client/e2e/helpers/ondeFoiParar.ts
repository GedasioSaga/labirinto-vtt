/**
 * ONDE FOI PARAR CADA CONTROLE (fatia 0 do design consolidado,
 * docs/design/consolidado/PLANO.md §2).
 *
 * Uma linha por controle do inventário (docs/design/consolidado/inventario.md):
 * o nome acessível do controle e o caminho de cliques que o mestre (ou o
 * jogador) faz até ele, a partir do estado do bloco. Nasce com o layout de
 * HOJE; cada fatia do redesenho troca o caminho (e o `vai` vira o `hoje`).
 * Nenhuma linha pode sumir: controle que some da tela é controle perdido.
 *
 * É só DADO (sem import de valor) para duas pontas lerem a mesma lista:
 * `e2e/ui-onde-foi-parar.spec.ts` (alcança cada linha no app de verdade) e
 * `scripts/onde-foi-parar-doc.mjs` (gera `docs/ui-onde-foi-parar.md`).
 *
 * Nome entre barras (`/^Cripta, 1 token/`) é expressão regular; o resto é
 * nome EXATO.
 */

export type Papel =
  | 'alertdialog' | 'button' | 'checkbox' | 'combobox' | 'dialog' | 'group' | 'heading' | 'img' | 'list' | 'menuitem' | 'radio' | 'radiogroup'
  | 'region' | 'searchbox' | 'separator' | 'slider' | 'spinbutton' | 'switch' | 'tab' | 'textbox' | 'toolbar'

/** [papel ARIA, nome acessível]. */
export type Alvo = readonly [Papel, string]

export interface Linha {
  /** O controle, nas palavras do inventário. */
  readonly controle: string
  /** O que o dedo faz até ele, a partir do estado do bloco. Seção recolhível que já está aberta não é clicada de novo. */
  readonly caminho: readonly Alvo[]
  /** Tecla apertada depois do caminho (atalho que leva ao controle). */
  readonly tecla?: string
  /** O controle em si: tem de estar visível (e focado, com `focado`). */
  readonly alvo: Alvo
  readonly focado?: boolean
  /** O alvo mora num pop aberto pelo caminho (Som, Convidar, Rede do topo da Sala) ou na bandeja de pinos em cima do mapa: procurado na tela inteira, e Esc fecha depois. */
  readonly noPop?: boolean
  /** Destino no design consolidado, quando difere do destino do bloco. */
  readonly vai?: string
}

/**
 * Onde o caminho começa a procurar. Desde a fatia 2, `esquerda` é o livro do
 * mestre (lombada + página aberta) e `acoes` é o topo dele; desde a fatia 3,
 * `chip` é o chip da cena no alto do mapa (Voltar, nome e menu de cenas); desde
 * a fatia 4, `direita` é o livro da mesa (lombada, topo da Sala e a página
 * aberta). Item de menu (`menuitem`) e diálogo (`dialog`, `alertdialog`) são
 * procurados na tela inteira, porque abrem por cima de tudo.
 */
export type Escopo = 'esquerda' | 'barra' | 'acoes' | 'chip' | 'direita' | 'pagina'

export type Tela = 'mestre' | 'mestre-sala-aberta' | 'mestre-com-jogadores' | 'jogador'

/** Estado de partida do bloco, refeito antes de CADA linha. */
export interface Preparo {
  /** Botão da barra de ferramentas que fica armado. */
  readonly ferramenta?: string
  /** Item selecionado no mapa (o clique no item, feito pela store: o mapa é um canvas). */
  readonly selecao?: { readonly tipo: 'token' | 'wall' | 'light' | 'region' | 'stair' | 'prop' | 'drawing' | 'floor' | 'pin' | 'zona'; readonly id: string }[]
  /** Clique que abre o diálogo do bloco, quando ele não está aberto. */
  readonly abrir?: Alvo
  /** Antes do `abrir`, o clique que o põe à vista: o gatilho do menu (item de menu) ou o marcador da página onde ele mora, procurado no escopo dado. */
  readonly abrirDe?: { readonly escopo: Escopo; readonly gatilho: Alvo }
  /** Escape depois de cada linha (fecha o menu que a linha abriu). */
  readonly escape?: boolean
}

export interface Bloco {
  readonly tela: Tela
  readonly titulo: string
  /** De onde o bloco parte, em palavras. */
  readonly estado: string
  readonly escopo: Escopo
  /** O alvo é procurado DENTRO deste elemento do escopo (a ficha aberta de um jogador), depois do caminho: o mesmo nome em outro cartão não conta. */
  readonly dentro?: Alvo
  readonly preparo?: Preparo
  /** Para onde o bloco vai no design consolidado (protótipo, ONDE + PLANO §1). */
  readonly vai: string
  /** Fatia do PLANO que muda o caminho. */
  readonly fatia: string
  readonly linhas: readonly Linha[]
}

const b = (nome: string): Alvo => ['button', nome]
/** Marcador da lombada do livro do mestre (Ficha, Cena, Aventura, Acervo). */
const marcador = (nome: string): Alvo => ['tab', nome]
const menu = (nome: string): Alvo => ['menuitem', nome]
const cx = (nome: string): Alvo => ['checkbox', nome]
const rg = (nome: string): Alvo => ['radiogroup', nome]
const l = (controle: string, alvo: Alvo, ...caminho: Alvo[]): Linha => ({ controle, alvo, caminho })

/** Cada controle de uma lista, todos no mesmo caminho. */
const todos = (alvos: readonly Alvo[], ...caminho: Alvo[]): Linha[] => alvos.map((alvo) => ({ controle: alvo[1], alvo, caminho }))

const PAREDE_ESTILO: Alvo[] = [cx('Parede interna'), b('Pegar do mapa a cor da parede'), ['textbox', 'Cor da parede'], rg('Espessura da parede'), ['slider', 'Ajuste fino'], b('Avançado')]
const REGIAO_ESTILO: Alvo[] = [['textbox', 'Cor'], cx('Hachurado'), rg('Espessura do contorno'), ['slider', 'Ajuste fino'], cx('Preenchido'), b('Avançado')]
// FICHA DO OBJETO (fatia 16a): "No mapa" nasce aberta (trava e visibilidade à vista); "Para os jogadores" nasce fechada.
// A camada saiu daqui para o seletor "Camada" do topo da ficha (fase 3 das camadas, fatia 8).
const OBJETO_NO_MAPA: Alvo[] = [['spinbutton', 'Rotação'], cx('Travado'), cx('Oculto no editor'), cx('Oculto para jogadores')]
const OBJETO_JOGADORES: Alvo[] = [['textbox', 'Rótulo para jogadores'], cx('Mostrar imagem ao jogador')]
const TRANSICAO = (titulo: string): Alvo[] => [['heading', titulo], b('Nenhuma Chega direto'), b('Procurar animações novas')]
// FICHA DO PINO (fatia 12): o essencial à vista, a aparência na ficha recolhida e os recursos pelo "+ Adicionar ao pino".
const PINO_ESSENCIAL: Alvo[] = [rg('Tipo do pino'), ['textbox', 'Nome do local'], ['textbox', 'Descrição · o jogador lê'], cx('Oculto para jogadores'), cx('Marco: todos veem'), cx('Ler só de perto')]
// COR E TAMANHO DO PINO (fatia 14): a paleta com "Outra cor…" e "Cor padrão", e o deslizante com o "Padrão" dele.
const PINO_APARENCIA: Alvo[] = [rg('Cor do pino'), ['textbox', 'Outra cor…'], b('Cor padrão'), ['slider', 'Tamanho'], b('Tamanho padrão'), cx('Só o círculo, sem haste'), cx('Travado'), b('Escolher imagem...')]
// ANIMAÇÃO DO CENÁRIO (fatia 13): as câmeras só de ícone (o nome vai no leitor de tela) e os efeitos que ligam e desligam.
const CENARIO_CAMERAS = ['De baixo para cima', 'De cima para baixo', 'Da esquerda para a direita', 'Da direita para a esquerda', 'Aproximar']
const CENARIO_EFEITOS = ['Névoa', 'Raios de sol', 'Partículas', 'Som do vento']
const PINO_RECURSOS: Alvo[] =['Animação do cenário', 'Item pegável', 'Fechadura com segredo', 'Peça de coleção', 'Loja com preços', 'Cabine contínua'].map((nome) => menu(nome))

const sel = (tipo: NonNullable<Preparo['selecao']>[number]['tipo'], id: string): Preparo => ({ selecao: [{ tipo, id }] })
const ferramenta = (nome: string): Preparo => ({ ferramenta: nome })
/**
 * Móvel: o que ele é (Tipo, Vista, Forma) no essencial; os materiais na ficha Aparência, fechada (o nome do cabeçalho
 * leva o resumo). Desde o MT12 (27/10, `d0173febb`, o Meio-Termo ligado para todos) os 11 móveis de antes saem com
 * textura: a Aparência é um grupo de amostras por lugar do móvel (`MaterialDaPeca.tsx`, `LUGARES_DE_MATERIAL`), e o
 * Preencher, a Cor, as cores da cama e a Cor da linha ficaram só no desenho em linhas (FORA_DO_ESPECIFICADO).
 */
const MOVEL = (id: string, essencial: Alvo[], materiais: string[]): Bloco => ({
  tela: 'mestre', titulo: `Ficha do objeto: ${id.replace('m-', '')}`, estado: `objeto "${id}" selecionado no mapa`, escopo: 'esquerda', preparo: sel('prop', id),
  vai: 'Página Ficha do objeto: Tipo, Vista e Forma no essencial; No mapa aberta; Aparência (os materiais, MT12) e Para os jogadores fechadas (feito)', fatia: '16a',
  linhas: [
    ...todos([['combobox', 'Tipo'], ...essencial, ...OBJETO_NO_MAPA]),
    ...todos(materiais.map(rg), b('/^Aparência/')),
    ...todos(OBJETO_JOGADORES, b('/^Para os jogadores/')),
  ],
})

export const BLOCOS: readonly Bloco[] = [
  // ─── Coluna da esquerda ────────────────────────────────────────────────
  {
    tela: 'mestre', titulo: 'Cabeçalho da esquerda', estado: 'editor aberto, Selecionar, nada selecionado', escopo: 'esquerda',
    vai: 'Topo do livro do mestre (feito)', fatia: '2',
    linhas: [
      l('Logo e nome do app', ['heading', 'Labirinto']),
      l('+ Token', b('Adicionar token')),
      l('Campo do novo token', ['textbox', 'Nome do novo token'], b('Adicionar token')),
      l('Adicionar (novo token)', b('Adicionar'), b('Adicionar token')),
      l('Cancelar (novo token)', b('Cancelar'), b('Adicionar token')),
      l('Engrenagem (Configurações do mapa)', b('Configurações do mapa')),
      { ...l('Faixa "Nada selecionado"', b('Nada selecionado'), marcador('Ficha')), vai: 'Página Ficha, vazio com atalhos (feito, fatia 7)' },
      { ...l('Neste mapa: um exemplo de cada tipo da cena', b('/^Goblin/'), marcador('Ficha')), vai: 'Página Ficha, vazio: "Neste mapa" (novo, fatia 7)' },
    ],
  },
  {
    tela: 'mestre', titulo: 'Ações do mapa', estado: 'editor aberto', escopo: 'acoes',
    vai: 'Topo do livro do mestre (ícones) e menu Arquivo (feito)', fatia: '2',
    linhas: [
      l('Desfazer', b('Desfazer')),
      l('Refazer', b('Refazer')),
      l('Salvar', b('Salvar')),
      l('Abrir...', menu('Abrir…'), b('Arquivo')),
      l('Imagem de fundo (sem imagem: importar)', menu('Importar imagem de fundo…'), b('Arquivo')),
      l('Exportar mapa (pasta)', menu('Exportar mapa (pasta)…'), b('Arquivo')),
      l('Exportar imagem (PNG)', menu('Exportar imagem (PNG)…'), b('Arquivo')),
      l('Importar mapa (pasta)', menu('Importar mapa (pasta)…'), b('Arquivo')),
      l('Início', menu('Voltar ao início'), b('Arquivo')),
      l('Atalhos do teclado (?)', b('Atalhos do teclado')),
    ],
  },
  {
    tela: 'mestre', titulo: 'Chip da cena', estado: 'editor com aventura (Cripta, cena inicial)', escopo: 'chip',
    vai: 'Chip da cena no alto do mapa (feito)', fatia: '3',
    linhas: [
      l('Nome da cena aberta (abre o menu de cenas)', b('/^Cripta/')),
      l('Menu de cenas por pasta: a cena', menu('Cripta'), b('/^Cripta/')),
      l('Ver todas as cenas (antigo ícone de expandir)', menu('Ver todas as cenas'), b('/^Cripta/')),
    ],
  },
  {
    tela: 'mestre', titulo: 'Grupo Aventura', estado: 'editor com aventura, nada selecionado', escopo: 'esquerda',
    vai: 'Página Aventura do livro do mestre: fichas Pinos, Agenda e Estado do mundo, recolhidas com o resumo (feito)', fatia: '2 (casca) e 18a (fichas)',
    linhas: [
      l('Pinos: busca', ['searchbox', 'Buscar pino'], marcador('Aventura'), b('Pinos')),
      l('Pinos: pino da lista (abre a cena)', b('Altar Cripta'), marcador('Aventura'), b('Pinos')),
      l('Agenda: Próximo apito', b('Próximo apito'), marcador('Aventura'), b('Agenda')),
      l('Agenda: Próximo dia', b('Próximo dia'), marcador('Aventura'), b('Agenda')),
      l('Agenda: nome do evento', ['textbox', 'Evento'], marcador('Aventura'), b('Agenda')),
      l('Agenda: dia', ['spinbutton', 'Dia'], marcador('Aventura'), b('Agenda')),
      l('Agenda: apito', ['combobox', 'Apito'], marcador('Aventura'), b('Agenda')),
      l('Agenda: Soar alarme ao disparar', cx('Soar alarme ao disparar'), marcador('Aventura'), b('Agenda')),
      l('Agenda: Marcar', b('Marcar'), marcador('Aventura'), b('Agenda')),
      l('Estado do mundo: Novo estado', b('Novo estado'), marcador('Aventura'), b('Estado do mundo')),
    ],
  },
  {
    tela: 'mestre', titulo: 'Grupo Esta cena', estado: 'editor com aventura, Selecionar, nada selecionado', escopo: 'esquerda',
    vai: 'Página Cena do livro do mestre: a busca no topo, e as fichas Objetos do mapa, Locais, Marcas, Território, Chão do mapa e Camadas (com as camadas do chão aninhadas na linha Chão), com o resumo (feito)', fatia: '2 (casca), 18a (fichas) e 18b (busca no topo)',
    linhas: [
      { ...l('Objetos do mapa: busca', ['searchbox', 'Buscar objeto'], marcador('Cena')), vai: 'Busca do topo do marcador Cena, à vista com a ficha Objetos do mapa fechada; digitar abre a lista, com os achados das outras cenas (feito)' },
      { controle: 'Objetos do mapa: Ctrl+K põe o cursor na busca', caminho: [], tecla: 'Control+k', alvo: ['searchbox', 'Buscar objeto'], focado: true, vai: 'Ctrl+K foca a busca do topo da página Cena e abre Objetos do mapa' },
      l('Objetos do mapa: item da lista (Ir até lá)', b('Goblin'), marcador('Cena'), b('Objetos do mapa')),
      l('Locais: sala da árvore (enquadra)', b('Salão'), marcador('Cena'), b('Locais')),
      l('Território: Quem manda aqui', cx('Quem manda aqui'), marcador('Cena'), b('Território')),
      l('Chão do mapa: Cor do chão', ['textbox', 'Cor do chão'], marcador('Cena'), b('Chão do mapa')),
      l('Chão do mapa: conta-gotas da cor', b('Pegar do mapa a cor do chão'), marcador('Cena'), b('Chão do mapa')),
      l('Chão do mapa: Contorno', cx('Contorno'), marcador('Cena'), b('Chão do mapa')),
      l('Camadas: Grudar Token no centro', cx('Grudar Token no centro'), marcador('Cena'), b('Camadas')),
      l('Camadas: Grudar Parede na grade', cx('Grudar Parede na grade'), marcador('Cena'), b('Camadas')),
      l('Camadas: Grudar Objeto na grade', cx('Grudar Objeto na grade'), marcador('Cena'), b('Camadas')),
      // Fatia 6 das camadas: as 13 da lista, cada uma com os dois olhos, a trava e a opacidade (que abre pelo NOME da linha).
      ...(['Telhados', 'Anotações', 'Tokens', 'Iluminação', 'Decoração', 'Objetos', 'Escadas', 'Portas', 'Paredes', 'Terreno', 'Desenhos', 'Salas', 'Chão'].flatMap((c) => [
        l(`Camadas: olho de ${c}`, b(`Ocultar ${c}`), marcador('Cena'), b('Camadas')),
        l(`Camadas: olho dos jogadores de ${c}`, b(`Ocultar ${c} dos jogadores`), marcador('Cena'), b('Camadas')),
        l(`Camadas: trava de ${c}`, b(`Travar ${c}`), marcador('Cena'), b('Camadas')),
        l(`Camadas: opacidade de ${c}`, ['slider', `Opacidade de ${c}`], marcador('Cena'), b('Camadas'), b(`${c}, opacidade`)),
      ])),
      l('Camadas: Telhados Transparente', cx('Transparente'), marcador('Cena'), b('Camadas')),
    ],
  },
  {
    tela: 'mestre', titulo: 'Camadas do chão', estado: 'peça de chão selecionada', escopo: 'esquerda', preparo: sel('floor', 'f1'),
    vai: 'Marcador Cena, ficha Camadas, aninhada na linha Chão (nota "ir: cena" com a ferramenta Chão)', fatia: '7, 18 e 6 das camadas',
    linhas: [l('Camadas do chão: lista das peças', ['heading', 'Camadas do chão'])],
  },
  {
    tela: 'mestre', titulo: 'Acervos', estado: 'editor aberto', escopo: 'esquerda',
    vai: 'Marcador Acervo: o seg "O que mostrar" troca entre Tokens e Itens; o "+" da linha ou do cartão põe no centro da vista (feito)', fatia: '2 (casca) e 18b (seg)',
    linhas: [
      l('Acervo de tokens', ['heading', 'Acervo de tokens'], marcador('Acervo'), ['radio', 'Tokens']),
      l('Acervo de tokens: + Pasta', b('Nova pasta'), marcador('Acervo'), ['radio', 'Tokens']),
      l('Acervo de itens', ['region', 'Itens'], marcador('Acervo'), ['radio', 'Itens']),
      l('Acervo de itens: + Pasta', b('Nova pasta'), marcador('Acervo'), ['radio', 'Itens']),
      l('Acervo de itens: Novo item', b('Novo item'), marcador('Acervo'), ['radio', 'Itens']),
    ],
  },

  // ─── Barra de ferramentas ──────────────────────────────────────────────
  {
    tela: 'mestre', titulo: 'Botões da barra', estado: 'editor aberto', escopo: 'barra',
    vai: 'Barra no pé do mapa: Escolher / Construir / Terreno / Esconder e revelar / Anotar (feito na fatia 6)', fatia: '6',
    linhas: [
      // A barra de TOOLBAR_GROUPS (components/labels.ts): o Caminho saiu em 12/11 (251ac3d69, vai no Chão), o Penhasco mora
      // no botão Desnível desde 16/11 (ac4939cf6), e a Construção, a Água e o Clima ganharam botão próprio.
      ...todos(['Selecionar', 'Parede', 'Porta', 'Luz', 'Sala', 'Chão', 'Construção', 'Desnível', 'Texturas', 'Água', 'Carimbos', 'Clima', 'Escada', 'Objeto', 'Zona oculta', 'Pincel de revelar', 'Desenho', 'Texto', 'Pino', 'Medir', 'Borracha'].map(b)),
      // Desde a fatia 6 as salas e a Região moram no botão Sala, e o móvel e a Peça no botão Objeto.
      ...['Retângulo', 'Circular', 'Polígono', 'Livre', 'Região'].map((o) => l(`Sala: Forma ${o}`, ['radio', o], b('Opções de Sala'))),
      ...['Móvel', 'Imagem'].map((o) => l(`Objeto: Colocar ${o}`, ['radio', o], b('Opções de Objeto'))),
    ],
  },
  {
    tela: 'mestre', titulo: 'Variantes da barra (setinhas)', estado: 'editor aberto', escopo: 'pagina', preparo: { escape: true },
    vai: 'Cantinho do botão (clique direito ou segurar) + ficha da ferramenta', fatia: '6',
    linhas: [
      l('Parede: Tipo de parede', rg('Tipo de parede'), b('Opções de Parede')),
      l('Porta: Tipo de porta', rg('Tipo de porta'), b('Opções de Porta')),
      // Forma do botão Sala: o rádio arma e fecha o menu; reabrir mostra as opções da forma armada.
      l('Região: Preenchimento', rg('Preenchimento'), b('Opções de Sala'), ['radio', 'Região'], b('Opções de Sala')),
      l('Sala: Preenchimento', rg('Preenchimento'), b('Opções de Sala'), ['radio', 'Retângulo'], b('Opções de Sala')),
      l('Sala Circular: Preenchimento', rg('Preenchimento'), b('Opções de Sala'), ['radio', 'Circular'], b('Opções de Sala')),
      l('Polígono Regular: Lados do polígono', rg('Lados do polígono'), b('Opções de Sala'), ['radio', 'Polígono'], b('Opções de Sala')),
      l('Sala livre: Criar (Sala / Parede)', rg('Criar'), b('Opções de Sala'), ['radio', 'Livre'], b('Opções de Sala')),
      l('Sala livre: Arredondar', rg('Arredondar'), b('Opções de Sala'), ['radio', 'Livre'], b('Opções de Sala')),
      l('Chão: Forma', rg('Forma'), b('Opções de Chão')),
      l('Chão: Tinta', rg('Tinta'), b('Opções de Chão')),
      l('Chão: Tamanho do pincel', rg('Tamanho do pincel'), b('Opções de Chão')),
      l('Chão: Operação', rg('Operação'), b('Opções de Chão')),
      l('Escada: Tamanho', rg('Tamanho'), b('Opções de Escada')),
      ...['Barril', 'Caixa', 'Baú', 'Cama', 'Mesa', 'Mesa quadrada', 'Mesa redonda', 'Cadeira', 'Cerca', 'Jardineira', 'Armário de cozinha', 'Aparador', 'Fogueira', 'Tapete', 'Tapete longo', 'Lápide', 'Vaso de planta', 'Lampião', 'Quadro de avisos', 'Carroça', 'Placa de seta'].map((o) => l(`Objetos: ${o}`, ['radio', o], b('Opções de Objeto'), ['radio', 'Móvel'], b('Opções de Objeto'))),
      // Poço, Barraca de feira e Arco do portão moram no botão Construção desde 12/11 (lib/mobilia/construcoes.ts).
      ...['Poço', 'Barraca de feira', 'Arco do portão'].map((o) => l(`Construção: ${o}`, ['radio', o], b('Opções de Construção'))),
      // O atalho da árvore (16/11, a natureza mora no Carimbo) chama-se 'Árvores, pedras e tocos' (lib/toolVariants.ts).
      l('Objetos: Atalho Árvores, pedras e tocos (arma o Carimbo)', b('Árvores, pedras e tocos'), b('Opções de Objeto'), ['radio', 'Móvel'], b('Opções de Objeto')),
      l('Desenho: Forma (7 formas)', rg('Forma'), b('Opções de Desenho')),
      l('Desenho: Modo (Traço livre / Balde)', rg('Modo'), b('Opções de Desenho')),
      l('Desenho: Textura do traço', rg('Textura do traço'), b('Opções de Desenho')),
      l('Borracha: Modo', rg('Modo'), b('Opções de Borracha')),
    ],
  },

  // ─── Ficha da ferramenta (nada selecionado) ───────────────────────────
  // Fatia 7: a cabeça (heading "Ferramenta · X", com "X" à vista) e, no
  // cartão, os controles de sempre mais as variantes que só moravam no
  // cantinho da barra (Forma, Tinta, Modo...). O "Chão do mapa" saiu da Ficha:
  // a nota "Ir para Cena" leva até ele (última linha do bloco, que muda a página).
  ...([
    ['Parede', [['heading', 'Ferramenta · Parede'], cx('Parede interna'), rg('Espessura da parede'), ['slider', 'Ajuste fino'], b('Avançado')]],
    ['Porta', [['heading', 'Ferramenta · Porta'], rg('Abrir na parede'), rg('Tipo de porta')]],
    ['Luz', [['heading', 'Ferramenta · Luz']]],
    ['Região', [['heading', 'Ferramenta · Região'], rg('Fazer com'), rg('Forma'), ...REGIAO_ESTILO]],
    ['Sala', [['heading', 'Ferramenta · Sala'], rg('Forma'), ...REGIAO_ESTILO]],
    ['Chão', [['heading', 'Ferramenta · Chão'], rg('Forma'), rg('Tinta'), rg('Operação')]],
    ['Penhasco', [['heading', 'Ferramenta · Penhasco da costa'], rg('Ao riscar'), rg('Largura do pincel'), rg('Altura do penhasco'), b('Ligar o relevo')]],
    ['Texturas', [['heading', 'Ferramenta · Texturas'], rg('Ao pintar'), rg('Fazer com'), rg('Textura'), ['region', 'Colar ou soltar a imagem da nova textura'], b('Escolher imagem…'), b('Procurar texturas novas'), ['slider', 'Tamanho do pincel'], ['slider', 'Força']]],
    ['Carimbos', [['heading', 'Ferramenta · Carimbos'], rg('Ao clicar'), rg('Fazer com'), rg('Objeto'), ['radio', 'Árvore'], ['region', 'Colar ou soltar a imagem do novo carimbo'], b('Escolher imagem…'), b('Procurar carimbos novos'), ['slider', 'Tamanho'], ['slider', 'Largura do spray'], ['slider', 'Densidade do spray']]],
    ['Escada', [['heading', 'Ferramenta · Escada'], rg('Tamanho')]],
    ['Peça', [['heading', 'Ferramenta · Objeto de imagem'], rg('Colocar')]],
    ['Zona oculta', [['heading', 'Ferramenta · Zona oculta'], rg('Fazer com')]],
    ['Pincel de revelar', [['heading', 'Ferramenta · Pincel de revelar'], rg('Ao pintar'), rg('Fazer com'), rg('Largura do pincel')]],
    // Desde 10/11 (3ecd84b1c) o Objeto da ficha é a busca "Procurar objeto" com os grupos (EscolhaDoObjeto.tsx).
    ['Objetos', [['heading', 'Ferramenta · Objeto'], rg('Colocar'), ['searchbox', 'Procurar objeto']]],
    ['Desenho', [['heading', 'Ferramenta · Pincel'], rg('Forma'), rg('Modo'), rg('Textura do traço'), ['textbox', 'Cor'], ['slider', 'Espessura'], rg('Ponta da linha')]],
    ['Texto', [['heading', 'Ferramenta · Texto'], ['textbox', 'Cor'], ['slider', 'Tamanho da fonte'], ['combobox', 'Fonte']]],
    // Desde 31/12 o próximo pino se escolhe na bandeja de cima; a ficha fica com o que está aberto.
    ['Pino', [['heading', 'Ferramenta · Pino'], ['toolbar', 'Pinos']]],
    ['Medir', [['heading', 'Ferramenta · Medir']]],
    ['Borracha', [['heading', 'Ferramenta · Borracha'], rg('Modo')]],
  ] as const).map(([nome, alvos]): Bloco => ({
    tela: 'mestre', titulo: `Ficha da ferramenta: ${nome}`, estado: `ferramenta ${nome} armada, nada selecionado`, escopo: 'esquerda', preparo: ferramenta(nome),
    vai: nome === 'Penhasco' || nome === 'Texturas' || nome === 'Carimbos' ? 'Página Ficha, ficha da ferramenta com a biblioteca em grade de cartões (feito)' : 'Página Ficha, ficha da ferramenta: cabeça com dica e tecla (feito)', fatia: '7',
    linhas: nome === 'Chão'
      ? [...todos(alvos), { ...l('Chão do mapa', b('Chão do mapa'), b('Ir para Cena')), vai: 'Página Cena, pela nota "Ir para Cena" da ficha do Chão (feito, fatia 7)' }]
      : nome === 'Luz'
        // Desde 09/11 (dd3079608) o botão Luz da barra abre a "Luz da cena"; a ferramenta arma pela tecla H (lib/keymap.ts),
        // a mesma do "Pôr uma luz no mapa" de lá.
        ? todos(alvos).map((linha) => ({ ...linha, tecla: 'h' }))
        : todos(alvos).map((linha) => (linha.alvo[0] === 'toolbar' ? { ...linha, noPop: true } : linha)),
  })),

  // ─── Ficha da seleção ─────────────────────────────────────────────────
  {
    tela: 'mestre', titulo: 'Cabeça da ficha da seleção', estado: 'token selecionado no mapa', escopo: 'esquerda', preparo: sel('token', 't1'),
    vai: 'Cabeça da ficha: retrato ou medalha, nome, tipo, Apagar e "Mais ações" (feito)', fatia: '8',
    linhas: [l('Apagar', b('Apagar token selecionado')), l('Mais ações', b('Mais ações'))],
  },
  {
    tela: 'mestre', titulo: 'Ficha do token', estado: 'token selecionado no mapa', escopo: 'esquerda',
    // Esc depois de cada linha: na sub-ficha de um cartão ele volta à ficha (o cartão seguinte fica à vista); fora dela, larga a seleção, que o preparo refaz.
    preparo: { ...sel('token', 't1'), escape: true },
    vai: 'Página Ficha: Tipo de ficha, Nome, Condições, No mapa, Enviar para cena, cartões de Comportamento (feito)', fatia: '9',
    linhas: [
      ...todos([cx('Ficha de NPC'), cx('Ficha de jogador')]),
      ...todos([['textbox', 'Nome'], rg('Nome para os jogadores')]),
      // Condições nasce aberta (protótipo): as pastilhas à vista, sem clique.
      ...['Envenenado', 'Caído', 'Dormindo', 'Atordoado', 'Invisível'].map((c) => l(`Condição: ${c}`, b(c))),
      // "No mapa" nasce fechada; o nome do cabeçalho leva o resumo ("No mapa 1 quadrado") enquanto ela está fechada.
      // Trava e visibilidade: botões de ícone (cadeado, floco, olho fechado), como no protótipo.
      ...todos([b('Travado'), b('Congelado'), b('Oculto para jogadores'), rg('Tamanho da ficha'), rg('Cor da ficha'), b('Escolher imagem...'), b('Salvar no acervo')], b('/^No mapa/')),
      l('Avançado: Rotação', ['spinbutton', 'Rotação'], b('/^No mapa/'), b('Avançado')),
      l('Avançado: Oculto no editor', cx('Oculto no editor'), b('/^No mapa/'), b('Avançado')),
      // Os cartões de Comportamento abrem a sub-ficha; o nome do cartão leva o resumo ("Anda e vigia Não anda nem vigia").
      l('Personagem', ['combobox', 'Personagem'], b('/^Personagem/')),
      l('Anda e vigia: Esta ficha vigia', cx('Esta ficha vigia'), b('/^Anda e vigia/')),
      l('Patrulha: Marcar ponto aqui', b('Marcar ponto aqui'), b('/^Anda e vigia/')),
      l('Patrulha: Patrulhar sozinha', b('Patrulhar sozinha'), b('/^Anda e vigia/')),
      l('Patrulha: Avançar patrulha', b('Avançar patrulha'), b('/^Anda e vigia/')),
      l('Veículo: Esta ficha é um veículo', cx('Esta ficha é um veículo'), b('/^Veículo/')),
      l('Piso', ['spinbutton', 'Piso'], b('/^Piso/')),
      l('Voltar da sub-ficha', b('Voltar para Goblin'), b('/^Anda e vigia/')),
    ],
  },
  {
    tela: 'mestre', titulo: 'Ficha do pino (!)', estado: 'pino de exclamação selecionado', escopo: 'esquerda', preparo: sel('pin', 'pin-e'),
    vai: 'Página Ficha do pino: essencial + "+ Adicionar ao pino" + Aparência, Na mesa (feito)', fatia: '12',
    linhas: [
      // O essencial, sem clique; o Excluir mora na cabeça da ficha.
      ...todos([...PINO_ESSENCIAL, b('Apagar pino')]),
      // A ficha recolhida "Aparência" (o nome do cabeçalho leva o resumo, daí a expressão).
      ...todos([...PINO_APARENCIA, rg('Ícone no mapa')], b('/^Aparência/')),
      // Cada recurso entra pelo menu "+ Adicionar ao pino" e ganha ficha própria, com "Tirar do pino".
      ...todos(PINO_RECURSOS, b('Adicionar ao pino')),
    ],
  },
  {
    tela: 'mestre', titulo: 'Ficha do pino (!) com cenário', estado: 'pino de exclamação com imagem e animação do cenário selecionado', escopo: 'esquerda', preparo: sel('pin', 'pin-c'),
    vai: 'Ficha "Animação do cenário" na ficha do pino: prévia viva no topo (Assistir/Parar, Ver grande, duração), Estilo, Câmera, Efeitos, Duração e Quando (feito)', fatia: '13',
    linhas: [
      // A ficha do recurso nasce recolhida; o nome do cabeçalho leva o resumo (o nome da câmera ou do estilo).
      ...todos(
        [
          b('Assistir'), b('Ver grande'), ['img', 'Prévia da animação do cenário'],
          ['combobox', 'Estilo'], b('Procurar animações novas'),
          rg('Câmera dentro da moldura'), ...CENARIO_CAMERAS.map((nome): Alvo => ['radio', nome]),
          ...CENARIO_EFEITOS.map((nome) => b(nome)),
          ['textbox', 'Duração (segundos)'], ['combobox', 'Quando o jogador vê'], b('Tirar do pino'),
        ],
        b('/^Animação do cenário/'),
      ),
      // "Ver grande" abre a janela com o mesmo palco; Esc fecha e o foco volta ao botão.
      { ...l('Ver grande: janela "Animação do cenário · <local>"', ['dialog', '/^Animação do cenário/'], b('/^Animação do cenário/'), b('Ver grande')), noPop: true },
      { ...l('Ver grande: Esc fecha e o foco volta', b('Ver grande'), b('/^Animação do cenário/'), b('Ver grande')), tecla: 'Escape', focado: true },
      // Por último: tocando, o "Assistir" vira "Parar" (e volta sozinho no fim, em até 5 s).
      l('Assistir: vira Parar', b('Parar'), b('/^Animação do cenário/'), b('Assistir')),
    ],
  },
  {
    tela: 'mestre', titulo: 'Ficha do pino de viagem', estado: 'pino de viagem selecionado', escopo: 'esquerda', preparo: sel('pin', 'pin-v'),
    vai: 'Página Ficha do pino: destino e Passagem no essencial, o resto na ficha "Mais da viagem" (feito)', fatia: '12',
    linhas: [
      ...todos([b('Leva a…'), rg('Passagem'), b('Apagar pino de viagem')]),
      ...todos(
        [...TRANSICAO('Transição ao atravessar'), ['combobox', 'Preso à ficha'], ['combobox', 'Cabine (elevador, cesto)'], ['textbox', 'Nova cabine'], b('Criar cabine aqui')],
        b('/^Mais da viagem/'),
      ),
    ],
  },
  {
    tela: 'mestre', titulo: 'Ficha da alavanca', estado: 'alavanca selecionada', escopo: 'esquerda', preparo: sel('pin', 'pin-a'),
    vai: 'Página Ficha do pino (alavanca com "Acionar agora") (feito)', fatia: '12',
    // 08/12/2026: a lista virou "Liga a" (portas e depois águas).
    linhas: todos([['combobox', 'Liga a'], b('Apagar alavanca')]),
  },
  {
    tela: 'mestre', titulo: 'Ficha da porta', estado: 'porta selecionada no mapa', escopo: 'esquerda', preparo: sel('wall', 'd1'),
    vai: 'Página Ficha da porta: Estado, Trancada, Secreta, Espiar + Quem abre, Aparência, Parede em volta, Depende do estado (feito)', fatia: '11',
    linhas: [
      // O essencial, sem clique: o Estado é um seg (Aberta/Fechada com ícone) e os interruptores de sempre.
      ...todos([rg('Estado'), ['radio', 'Aberta'], cx('Trancada'), cx('Secreta'), cx('Jogador pode espiar')]),
      // As fichas nascem fechadas; o nome do cabeçalho leva o resumo ("Quem abre Os dois lados").
      l('Quem abre: Abre por', rg('Abre por'), b('/^Quem abre/')),
      // COR DA PORTA (fatia 22): a paleta com "Outra cor…" e "Cor padrão", entre o tipo e a animação.
      ...todos([rg('Tipo de porta'), rg('Cor da porta'), ['textbox', 'Outra cor…'], b('Cor padrão'), ['combobox', 'Animação ao abrir'], b('Procurar animações novas')], b('/^Aparência/')),
      ...todos(PAREDE_ESTILO, b('/^Parede em volta/')),
      // "Mais ações" da cabeça: abrir, trancar e virar parede (o menu fica aberto entre as linhas).
      ...todos([menu('Abrir agora'), menu('Trancar'), menu('Virar parede sólida')], b('Mais ações')),
    ],
  },
  {
    tela: 'mestre', titulo: 'Ficha da parede', estado: 'parede selecionada no mapa', escopo: 'esquerda', preparo: sel('wall', 'w1'),
    vai: 'Página Ficha da parede: Cor, Espessura, Ajuste fino e Avançado no essencial; O que a parede deixa e Tipo fechadas (feito)', fatia: '16a',
    linhas: [
      ...todos([b('Pegar do mapa a cor da parede'), ['textbox', 'Cor da parede'], rg('Espessura da parede'), ['slider', 'Ajuste fino'], b('Avançado')]),
      // As fichas nascem fechadas; o nome do cabeçalho leva o resumo ("O que a parede deixa Nada", "Tipo Externa").
      ...todos([cx('Janela (vê, não passa)'), cx('Deixa passar (a ficha atravessa)'), cx('Deixa ver (a visão atravessa)')], b('/^O que a parede deixa/')),
      l('Parede interna', cx('Parede interna'), b('/^Tipo/')),
      // "Virar porta" muda a forma do item: mora no "Mais ações", como o "Virar parede sólida" da porta.
      { ...l('Virar porta', menu('Virar porta'), b('Mais ações')), vai: '"Mais ações" da cabeça da ficha (feito, fatia 16a)' },
    ],
  },
  {
    tela: 'mestre', titulo: 'Ficha da escada', estado: 'escada selecionada no mapa', escopo: 'esquerda', preparo: sel('stair', 's1'),
    vai: 'Página Ficha da escada: Sentido, Forma, Tamanho, Comprimento, Largura, Curva e Oculto no essencial, na gramática do Grimório (seg, número e deslizante; restilo da 17); Para onde leva fechada (feito na 16b; as alças no mapa são da 17)', fatia: '16b e 17',
    linhas: [
      ...todos([rg('Sentido da escada'), rg('Forma da escada'), rg('Tamanho da escada'), ['spinbutton', 'Comprimento'], b('Diminuir o comprimento'), b('Aumentar o comprimento'), ['spinbutton', 'Largura'], b('Diminuir a largura'), b('Aumentar a largura'), ['slider', 'Curva'], cx('Oculto para jogadores')]),
      // "Para onde leva" nasce fechada; o nome do cabeçalho leva o resumo ("Para onde leva Lugar nenhum", "Piso 2").
      ...todos([['combobox', 'Leva a'], rg('Passagem da escada'), b('Criar andar de cima'), ['spinbutton', 'Piso'], ['spinbutton', 'Leva ao piso'], ...TRANSICAO('Transição ao trocar de piso')], b('/^Para onde leva/')),
      // Por último (a escada fica curvada): o "Endireitar" só vem com curva; End no deslizante leva a curva ao máximo.
      { ...l('Curva: Endireitar', b('Endireitar'), ['slider', 'Curva']), tecla: 'End' },
    ],
  },
  {
    tela: 'mestre', titulo: 'Ficha da sala', estado: 'sala selecionada no mapa', escopo: 'esquerda', preparo: sel('region', 'sala1'),
    vai: 'Página Ficha da sala: Sala, O que os jogadores veem e Acrescentar abertas; Aparência, Medidas e título e Trava fechadas (feito)', fatia: '15',
    linhas: [
      // Ficha "Sala", aberta: o nome e o texto ao entrar sempre à vista (o texto deixou de ser um "+").
      ...todos([['textbox', 'Nome'], ['textbox', 'Ao entrar, o jogador lê']]),
      ...todos([cx('Jogadores veem o nome'), cx('Teto fechado para jogadores'), cx('Cômodo: aparece só depois de visto'), cx('Sala escura'), cx('De dentro, vê lá fora'), cx('De fora, vê aqui dentro')]),
      // "Acrescentar", aberta: cada chip "+" leva o nome do campo que abre; "Criar sala dentro" age na hora.
      ...todos([b('Nota do mestre'), b('Facção'), b('Raio de visão aqui'), b('Perigo'), b('Esteira'), b('Criar sala dentro')]),
      // As outras três nascem fechadas; o nome do cabeçalho leva o resumo ("Aparência Sólido", "Medidas e título 600 × 500 px").
      ...todos([['textbox', 'Cor'], cx('Hachurado'), cx('Preenchido'), cx('Pintar parte da sala de outra cor'), b('Avançado')], b('/^Aparência/')),
      // A Espessura do contorno e o "Criar parede na borda" moram no Avançado da Aparência, como no protótipo.
      ...todos([rg('Espessura do contorno'), ['slider', 'Ajuste fino'], b('Criar parede na borda')], b('/^Aparência/'), b('Avançado')),
      ...todos([['spinbutton', 'Largura'], ['spinbutton', 'Altura'], ['spinbutton', 'Rotação'], b('−90°'), b('+90°'), cx('Fundo do título'), ['slider', 'Tamanho do título'], ['textbox', 'Cor do título'], rg('Orientação do título')], b('/^Medidas e título/')),
      ...todos([cx('Travado'), cx('Oculto para jogadores')], b('/^Trava$/')),
      { ...l('Mais ações: levar ao piso', ['menuitem', '/^Levar ao/'], b('Mais ações')), vai: '"Mais ações" da cabeça da ficha (feito, fatia 8)' },
    ],
  },
  {
    tela: 'mestre', titulo: 'Ficha da região (não sala)', estado: 'região selecionada no mapa', escopo: 'esquerda', preparo: sel('region', 'r1'),
    vai: 'Página Ficha da região: Cor, Hachurado, Preenchido e Avançado no essencial (a Aparência da sala); Trava aberta; Gatilho fechada (feito)', fatia: '16b',
    linhas: [
      ...todos([['textbox', 'Cor'], cx('Hachurado'), cx('Preenchido'), b('Avançado')]),
      // A Espessura do contorno e o "Criar parede na borda" moram no Avançado, como na Aparência da sala.
      ...todos([rg('Espessura do contorno'), ['slider', 'Ajuste fino'], b('Criar parede na borda')], b('Avançado')),
      // "Trava" nasce aberta (travar é gesto de mesa); "Gatilho" nasce fechada, com o resumo ("Gatilho Nenhum").
      ...todos([cx('Travado'), cx('Oculto para jogadores')], b('/^Trava/')),
      l('Gatilho da área', rg('Gatilho da área'), b('/^Gatilho/')),
    ],
  },
  {
    tela: 'mestre', titulo: 'Ficha da luz', estado: 'luz selecionada no mapa', escopo: 'esquerda', preparo: sel('light', 'l1'),
    vai: 'Página Ficha da luz: Cor, Intensidade e Vista de longe no essencial; Presa a uma ficha aberta; Depende do estado fechada (feito)', fatia: '16a',
    // A ficha "Presa a uma ficha" nasce aberta (prender a tocha é gesto de mesa): nenhum clique.
    linhas: todos([['textbox', 'Cor'], ['slider', 'Intensidade'], cx('Vista de longe'), ['combobox', 'Prender na ficha']]),
  },
  {
    tela: 'mestre', titulo: 'Ficha da peça (imagem)', estado: 'peça de imagem selecionada', escopo: 'esquerda', preparo: sel('prop', 'p-img'),
    vai: 'Página Ficha do objeto: No mapa aberta; Para os jogadores fechada; a imagem solta não tem essencial (feito)', fatia: '16a',
    linhas: [...todos(OBJETO_NO_MAPA), ...todos(OBJETO_JOGADORES, b('/^Para os jogadores/'))],
  },
  MOVEL('m-barril', [], ['Madeira', 'Aros']),
  MOVEL('m-catre', [], ['Madeira', 'Cobertor', 'Travesseiro']),
  MOVEL('m-cerca', [], ['Mourões', 'Entre os mourões']),
  MOVEL('m-armario', [rg('Vista')], ['Madeira', 'Puxadores']),
  MOVEL('m-aparador', [rg('Vista')], ['Madeira', 'Puxadores']),
  MOVEL('m-fogueira', [rg('Vista')], ['Pedras', 'Lenha']),
  MOVEL('m-tapete', [rg('Vista'), rg('Forma')], ['Tecido']),
  {
    tela: 'mestre', titulo: 'Ficha do desenho', estado: 'linha desenhada selecionada', escopo: 'esquerda', preparo: sel('drawing', 'dr1'),
    vai: 'Página Ficha do desenho: Cor, Espessura, Formato da linha e Oculto no essencial; Traço e Paredes fechadas; Endireitar no "Mais ações" (feito)', fatia: '16b',
    linhas: [
      { ...l('Endireitar', menu('Endireitar'), b('Mais ações')), vai: '"Mais ações" da cabeça da ficha (feito, fatia 8)' },
      ...todos([['textbox', 'Cor'], ['slider', 'Espessura'], rg('Formato da linha'), cx('Oculto para jogadores')]),
      // As fichas nascem fechadas; o nome do cabeçalho leva o resumo ("Traço Contínua", "Paredes Desligadas").
      ...todos([rg('Estilo do traço'), rg('Ponta da linha')], b('/^Traço/')),
      l('Paredes ao redor', cx('Paredes ao redor'), b('/^Paredes/')),
    ],
  },
  {
    tela: 'mestre', titulo: 'Ficha do caminho', estado: 'caminho selecionado', escopo: 'esquerda', preparo: sel('drawing', 'pa1'),
    vai: 'Página Ficha do desenho, variante do caminho: Cor, Espessura e Oculto no essencial, sem Paredes (feito)', fatia: '16b',
    linhas: todos([['textbox', 'Cor'], ['slider', 'Espessura'], cx('Oculto para jogadores')]),
  },
  {
    tela: 'mestre', titulo: 'Ficha do texto', estado: 'texto selecionado', escopo: 'esquerda', preparo: sel('drawing', 'tx1'),
    vai: 'Página Ficha do texto: o campo do texto (com nome, "Texto"), Cor, Tamanho da fonte, Fonte e Oculto no essencial (feito)', fatia: '16b',
    linhas: todos([['textbox', 'Texto'], ['textbox', 'Cor'], ['slider', 'Tamanho da fonte'], ['combobox', 'Fonte'], cx('Oculto para jogadores')]),
  },
  {
    tela: 'mestre', titulo: 'Ficha da peça de chão', estado: 'peça de chão (retângulo) selecionada', escopo: 'esquerda', preparo: sel('floor', 'f1'),
    vai: 'Página Ficha da peça de chão: Travar, Operação e Cor no essencial; Medidas aberta; Borda e Ordem fechadas (feito)', fatia: '16b',
    linhas: [
      ...todos([b('Apagar peça de chão selecionada'), b('Mais ações')]),
      ...todos([cx('Travar peça'), rg('Operação da peça de chão'), ['textbox', 'Cor desta peça']]),
      // "Medidas" nasce aberta (mexer no tamanho é o gesto comum); "Borda" e "Ordem" nascem fechadas, com o resumo ("Borda Reta", "Ordem 1 de 1").
      ...todos([['spinbutton', 'Centro X (px)'], ['spinbutton', 'Centro Y (px)'], ['spinbutton', 'Largura (px)'], ['spinbutton', 'Altura (px)'], ['spinbutton', 'Rotação (graus)']], b('/^Medidas/')),
      ...todos([['spinbutton', 'Arredondar (px)'], cx('Borda irregular')], b('/^Borda/')),
      ...todos([b('Descer'), b('Subir'), b('Apagar peça de chão')], b('/^Ordem/')),
    ],
  },
  {
    tela: 'mestre', titulo: 'Ficha da zona oculta', estado: 'zona oculta selecionada', escopo: 'esquerda', preparo: sel('zona', 'z1'),
    vai: 'Página Ficha da zona: cabeça com o Apagar zona; Nome, Revelar para jogadores e Revelar para… no essencial; Depende do estado fechada (feito)', fatia: '16a',
    // O "Excluir zona" agora é o Apagar da cabeça, com o mesmo nome acessível.
    linhas: todos([['textbox', 'Nome'], cx('Revelar para jogadores'), b('Apagar zona')]),
  },
  {
    tela: 'mestre', titulo: 'Seleção múltipla', estado: 'token e parede selecionados juntos', escopo: 'esquerda', preparo: { selecao: [{ tipo: 'token', id: 't1' }, { tipo: 'wall', id: 'w1' }] },
    vai: 'Página Ficha com 2 ou mais itens: cabeça que conta quantos e o essencial com o que vale para todos (feito)', fatia: '8',
    linhas: todos([b('Apagar 2 itens selecionados'), b('Agrupar (Ctrl+G)'), b('Limpar seleção de área'), b('Alinhar à esquerda'), b('Alinhar ao centro'), b('Alinhar à direita'), b('Alinhar ao topo'), b('Alinhar ao meio'), b('Alinhar à base'), b('Distribuir na horizontal'), b('Distribuir na vertical'), cx('Oculto para jogadores (1)')]),
  },

  // ─── Diálogos ─────────────────────────────────────────────────────────
  {
    tela: 'mestre', titulo: 'Configurações do mapa', estado: 'diálogo aberto pela engrenagem', escopo: 'pagina', preparo: { abrir: b('Configurações do mapa') },
    vai: 'Mesmo diálogo, casca nova com navegação vertical', fatia: '20',
    linhas: todos([cx('Mostrar grade'), rg('Formato da grade'), ['textbox', 'Cor da grade'], ['slider', 'Opacidade'], ['slider', 'Espessura'], rg('Estilo da linha da grade'), ['heading', 'Alinhar grade à imagem'], ['spinbutton', 'Unidades por casa'], ['textbox', 'Unidade'], ['spinbutton', 'Casas decimais'], ['combobox', 'Modo de medição'], ['spinbutton', 'Passo máximo (casas)'], cx('Fichas ocupam espaço'), ['spinbutton', 'Largura (casas)'], ['spinbutton', 'Altura (casas)'], b('Aplicar 30 × 20'), ['textbox', 'Texto de chegada'], cx('Rostos só de perto'), ['spinbutton', 'Casas'], b('Escolher sistema…')]),
  },
  {
    tela: 'mestre', titulo: 'Configurar cena', estado: 'diálogo aberto pela engrenagem da cena (livro da mesa, página Cenas)', escopo: 'pagina', preparo: { abrir: b('Configurar Cripta'), abrirDe: { escopo: 'direita', gatilho: marcador('Cenas') } },
    vai: 'Configurar cena com navegação vertical; Relevo, Nomes dos lugares e Nuvens na seção "Mapa vivo"', fatia: '20',
    linhas: [
      ...todos([['spinbutton', 'Visão nesta cena (casas)'], cx('Cena escura'), rg('Tipo de mapa'), cx('Relevo'), cx('Nomes dos lugares'), cx('Nuvens')]),
      l('Grupo anda junto (caravana), em mapa Continente', cx('Grupo anda junto (caravana)'), ['radio', 'Continente']),
    ],
  },
  {
    tela: 'mestre', titulo: 'Configurar cena pela página Cena', estado: 'diálogo aberto pelo "Configurar" da nota "Mapa vivo" (livro do mestre, página Cena)', escopo: 'pagina',
    preparo: { abrir: b('Configurar'), abrirDe: { escopo: 'esquerda', gatilho: marcador('Cena') } },
    vai: 'Nota "Mapa vivo: ligado/desligado" no topo da página Cena; o "Configurar" abre o Configurar cena já na seção Mapa vivo', fatia: '20',
    // O foco na primeira chave da seção prova que o link abriu o Mapa vivo, e não a janela do começo.
    linhas: [{ ...l('Mapa vivo pela nota da página Cena', cx('Relevo')), focado: true }],
  },
  {
    tela: 'mestre', titulo: 'Todas as cenas', estado: 'aberto pelo menu do chip da cena, "Ver todas as cenas"', escopo: 'pagina',
    preparo: { abrir: menu('Ver todas as cenas'), abrirDe: { escopo: 'chip', gatilho: b('/^Cripta/') } },
    vai: 'Chip da cena, "Ver todas as cenas" (feito); a janela muda na 20', fatia: '3 e 20',
    linhas: [l('Miniatura da cena', b('/^Cripta, 1 token/'))],
  },
  {
    tela: 'mestre', titulo: 'Atalhos do teclado', estado: 'aberto pelo "?"', escopo: 'pagina', preparo: { abrir: b('Atalhos do teclado') },
    vai: 'Diálogo Atalhos com a lista nova', fatia: '20',
    linhas: [l('Lista de atalhos', ['dialog', 'Atalhos do teclado'])],
  },

  // ─── Livro da mesa (direita) ──────────────────────────────────────────
  {
    tela: 'mestre', titulo: 'Livro da mesa, sala fechada', estado: 'app do mestre, sala fechada', escopo: 'direita',
    vai: 'Livro da mesa: topo da Sala (sala fechada), páginas Grupo e Mesa (feito); Personagens (Jogadores desde 21/11) e Contas viram fichas recolhidas no fim do Grupo (fatia 5, feito)', fatia: '4 e 5',
    linhas: [
      l('Marcador Grupo (a aba Jogo de antes)', marcador('Grupo')),
      l('Abrir mesa online', b('Abrir mesa online')),
      l('Visão de jogador', b('Visão de jogador')),
      { ...l('Rede local (a dica do firewall)', ['dialog', 'Rede local'], b('Rede')), noPop: true },
      // 21/11 (`7d0e9d706`): a ficha recolhida "Personagens" virou "Jogadores" (as de NPC moram no Acervo, "Mostrar no Acervo").
      l('Jogadores: + Jogador', b('+ Jogador'), marcador('Grupo'), b('Jogadores')),
      l('Jogadores: Importar personagens', b('Importar personagens…'), marcador('Grupo'), b('Jogadores')),
      l('Jogadores: Mostrar no Acervo (as fichas de NPC)', b('Mostrar no Acervo'), marcador('Grupo'), b('Jogadores')),
      l('Contas: Só com conta', cx('Só com conta'), marcador('Grupo'), b('Contas dos jogadores')),
      l('Contas: nome da nova conta', ['textbox', 'Nome do jogador'], marcador('Grupo'), b('Contas dos jogadores')),
      l('Contas: PIN', ['textbox', 'PIN'], marcador('Grupo'), b('Contas dos jogadores')),
      l('Contas: + Conta', b('+ Conta'), marcador('Grupo'), b('Contas dos jogadores')),
      l('Mesa: Teste secreto (sem jogadores, Pedir teste apagado)', b('Pedir teste'), marcador('Mesa')),
      l('Mesa: Visão de jogador', b('/^Visão de jogador.*Teste/'), marcador('Mesa')),
      l('Mesa: Som da mesa (volume)', ['slider', 'Volume'], marcador('Mesa'), b('/^Som da mesa/')),
      l('Mesa: Som da mesa (mudo)', b('Mudo'), marcador('Mesa'), b('/^Som da mesa/')),
      { ...l('Recolher a página (Esconder a coluna da direita de antes)', b('Recolher a página')), vai: 'Seta no pé da lombada (feito)' },
    ],
  },
  {
    tela: 'mestre', titulo: 'Chat do mestre', estado: 'sala fechada', escopo: 'direita', vai: 'Marcador Chat do livro da mesa (feito)', fatia: '4',
    linhas: [{ ...l('Chat sem sala: o convite com Abrir mesa online (no lugar do "Ir para Jogo")', ['region', 'Chat dos jogadores'], marcador('Chat')), vai: 'Página Chat, "O chat abre junto com a mesa online" + Abrir mesa online' }],
  },
  {
    tela: 'mestre', titulo: 'Cenas', estado: 'aventura aberta, livro da mesa', escopo: 'direita',
    vai: 'Marcador Cenas do livro da mesa (feito)', fatia: '4',
    linhas: [
      ...todos([b('Cripta'), b('Configurar Cripta'), b('+ Nova cena'), b('Revisar aventura')], marcador('Cenas')),
      // Renomear e Mover saíram da linha da cena aberta para o menu "…" (lista de cenas, ideia 5);
      // a Planta também, quando a faixa do hover passou a ter no máximo quatro botões.
      ...['Renomear…', 'Mover para…', 'Mostrar a planta aos jogadores…', 'Duplicar', 'Subir', 'Descer', 'É a cena inicial', 'Apagar cena…'].map((m) =>
        l(`Mais ações da cena: ${m}`, ['menuitem', m], marcador('Cenas'), b('Mais ações de Cripta')),
      ),
    ],
  },
  {
    tela: 'mestre-sala-aberta', titulo: 'Livro da mesa, sala aberta', estado: 'sala aberta (código ONDE01), página Grupo', escopo: 'direita',
    vai: 'Livro da mesa: topo da Sala (código, Mais da mesa online, Laser, Som, Convidar) e página Mesa (feito)', fatia: '4',
    linhas: [
      l('Código da mesa online (copia ao clicar)', b('/^Código da mesa online ONDE01/')),
      l('Laser do mestre', b('Laser')),
      { ...l('Som da mesa (pop do botão Som)', ['slider', 'Volume'], b('Som')), noPop: true },
      l('Grupo', ['heading', 'Grupo'], marcador('Grupo')),
      { ...l('Convidar jogadores: Tornar pública', b('Tornar pública'), b('Convidar')), noPop: true },
      { ...l('Convidar jogadores: o pop com o QR, os endereços na rede local e a dica do firewall', ['dialog', 'Convidar jogadores'], b('Convidar')), noPop: true },
      l('Mais da mesa online: Visão de jogador', menu('Visão de jogador…'), b('Mais da mesa online')),
      l('Mais da mesa online: Fechar mesa online', menu('Fechar mesa online…'), b('Mais da mesa online')),
      { ...l('Fechar mesa online: a confirmação', ['alertdialog', 'Fechar a mesa online?'], b('Mais da mesa online'), menu('Fechar mesa online…')), noPop: true },
      l('Mesa: Teste secreto', b('/^Teste secreto/'), marcador('Mesa')),
      l('Mesa: Ruído', b('Ruído'), marcador('Mesa'), b('/^Ruído/')),
      l('Mesa: Alcance do ruído', ['combobox', 'Alcance do ruído'], marcador('Mesa'), b('/^Ruído/')),
      l('Mesa: Diário de viagens', b('/^Diário de viagens/'), marcador('Mesa')),
      l('Mesa: Tela da mesa, Cena na tela', ['combobox', 'Cena na tela'], marcador('Mesa'), b('/^Tela da mesa/')),
    ],
  },

  // ─── Grupo com jogadores (fatia 5) ────────────────────────────────────
  {
    tela: 'mestre-com-jogadores', titulo: 'Grupo: alto, Chegando, cena e linha', estado: 'sala aberta; Ana na Cripta, Bruno chegando sem ficha, Caio fora', escopo: 'direita',
    vai: 'Busca com o chip Pedindo; Chegando aberto; cena com Ir à cena, Congelar e Pausar no título; linha com Ir lá e Recado; Congelar todos no pé', fatia: '5',
    linhas: [
      l('Buscar jogador', ['searchbox', 'Buscar jogador']),
      l('Pedindo (chip do alto)', b('/^Pedindo/')),
      l('Chegando: Atribuir a ficha livre', b('/Atribuir Goblin$/')),
      l('Chegando: lista Atribuir token', b('Atribuir token')),
      l('Chegando: Emprestar como ajudante', b('Emprestar como ajudante…')),
      l('Chegando: Expulsar', b('Expulsar')),
      l('Cena: recolher e abrir', b('/^Cripta.*jogadores/')),
      ...todos([b('Ir à cena Cripta'), b('Congelar a cena Cripta'), b('Pausar a cena Cripta')]),
      ...todos([b('Ir lá: Ana'), b('Recado para Ana')]),
      l('Congelar todos (pé)', b('Congelar todos')),
      ...todos([['switch', 'Quem faltou recebe a névoa que o grupo abriu'], b('Reiniciar a névoa de todos')]),
    ],
  },
  {
    tela: 'mestre-com-jogadores', titulo: 'Grupo: ficha de Ana, cada parte do seg', estado: 'Ana jogando na Cripta, ficha aberta', escopo: 'direita', dentro: ['group', 'Ficha de Ana'],
    vai: 'Seg Ações · Mochila · Visão · Ficha dentro da ficha aberta', fatia: '5',
    linhas: [
      ...todos([b('Seguir'), b('Enviar para cena'), b('Ver tela de Ana'), b('Dar o que o grupo viu'), ['combobox', 'Passar o mapa de Ana a'], b('Dar um mapa a Ana'), b('Emprestar como ajudante…'), b('Expulsar')], b('/Ana — jogando/'), ['radio', 'Ações']),
      ...todos([b('Dar item a Ana'), b('Moedas de Ana'), b('Propor troca a Ana')], b('/Ana — jogando/'), ['radio', 'Mochila']),
      ...todos([['slider', 'Raio de visão'], ['slider', 'Fator de visão'], b('Revelar planta'), b('Reiniciar a névoa')], b('/Ana — jogando/'), ['radio', 'Visão']),
      ...todos([b('Remover Guerreira'), b('Atribuir token')], b('/Ana — jogando/'), ['radio', 'Ficha']),
    ],
  },
  {
    tela: 'mestre-com-jogadores', titulo: 'Grupo: ficha de Caio, fora da mesa', estado: 'Caio desconectado com ficha na Cripta, ficha aberta', escopo: 'direita', dentro: ['group', 'Ficha de Caio'],
    vai: 'Parte Ações, blocos Ficha e Sair da mesa; parte Ficha', fatia: '5',
    linhas: [
      ...todos([b('Guardar ficha'), ['combobox', 'Emprestar ficha a'], ['combobox', 'Passar fichas e mapa a'], b('Dispensar')], b('/Caio — jogando/'), ['radio', 'Ações']),
      l('Remover Ladino', b('Remover Ladino'), b('/Caio — jogando/'), ['radio', 'Ficha']),
    ],
  },
  {
    tela: 'mestre-com-jogadores', titulo: 'Grupo: pé depois de congelar', estado: 'a mesa congelada pelo Congelar todos', escopo: 'direita',
    vai: 'Descongelar todos no pé do Grupo', fatia: '5',
    linhas: [l('Descongelar todos', b('Descongelar todos'), b('Congelar todos'))],
  },

  // ─── Tela do jogador ──────────────────────────────────────────────────
  {
    tela: 'jogador', titulo: 'Jogador: barra de cima e cantos', estado: 'jogador no celular (390 px), painel fechado', escopo: 'pagina',
    vai: 'Faixa de couro com 4 atalhos + mão flutuante de latão', fatia: '19',
    linhas: todos([b('Painel'), b('Centralizar em mim'), b('Aproximar'), b('Afastar'), b('Som'), b('Chamar o mestre')]),
  },
  {
    tela: 'jogador', titulo: 'Jogador: aba Jogo', estado: 'jogador no celular, painel aberto', escopo: 'pagina', preparo: { abrir: b('Painel') },
    vai: 'Folha com abas: "No mapa" (4 peças), 2 linhas, fichas Inventário (era "Comigo" até 04/12), Grupo, Meu personagem, Visão; Sair no rodapé', fatia: '19',
    linhas: [
      ...todos([['tab', 'Jogo'], ['tab', 'Lugares'], ['tab', 'Dados'], ['tab', 'Chat']]),
      ...todos([b('Centralizar em Heroi'), b('Sinalizar'), b('Marcações'), b('Medir'), b('Laser'), b('Mostrar meu mapa a…'), b('Volto já'), b('Sair')]),
      ...todos([['heading', 'Inventário'], ['textbox', 'Nome'], b('Foto'), b('Esconder')]),
      ...todos([['slider', 'Brilho do explorado 45%'], cx('Grade'), cx('Nomes'), cx('Câmera segue minha ficha'), cx('Efeitos do mapa')]),
    ],
  },
]

/** Controles do inventário que este estado de teste NÃO monta, e por quê (vão para a tabela do doc). */
export const FORA_DO_ESPECIFICADO: readonly (readonly [string, string])[] = [
  ['Voltar à cena anterior (seta do chip da cena, fatia 3)', 'só aparece depois de viajar entre cenas; ChipDaCena.test.tsx cobre'],
  ['Menu Arquivo com imagem de fundo (Trocar imagem, Chão a partir da imagem, Linhas e portas, Recriar minimapa)', 'só com imagem de fundo; sem ela o item é "Importar imagem de fundo…" (coberto); LivroDoMestre.test.tsx cobre os quatro'],
  ['Caminho (a ferramenta própria, na barra e na Ficha da ferramenta)', 'saiu da barra em 12/11 (251ac3d69): o Chão desenha o caminho (Forma Caminho), com material, largura, borda e "Conta como Chão" (TerrenoControls.tsx)'],
  ['Objetos: Sebe', 'saiu do menu Objeto em 16/11 (e214d4de6): a natureza mora no Carimbo, e a sebe virou o carimbo "Sebe aparada"; a sebe dos mapas antigos continua Objeto'],
  [
    'Ficha do objeto, Aparência dos 11 móveis de antes: Preencher, Cor, Cor do travesseiro e do cobertor (com as paletas) e Cor da linha',
    'só no desenho em linhas: desde o MT12 (27/10, d0173febb, o Meio-Termo ligado para todos) o móvel sai com textura e a Aparência é o material de cada lugar (Madeira, Aros, Puxadores…, MaterialDaPeca.tsx), que o estado de teste confere; MobiliaControls.desenho.test.tsx e PropertiesPanel.mobilia.test.tsx cobrem os campos do desenho em linhas',
  ],
  ['Acervo de itens: Categorias', 'aposentado em 18/11 (747669a99, pedido do mestre): as categorias viraram pastas, e o "+ Pasta" do acervo de itens está no bloco Acervos'],
  ['Configurações do mapa: "Esconder Aventura e Esta cena ao usar ferramenta" (Categorias do painel)','aposentada na fatia 2: Aventura e Cena viraram páginas do livro, e quem tinha a escolha salva não quebra (a chave sai do aparelho)'],
  ['Endireitar na sala ou parede solta', 'só com traço torto; coberto no desenho'],
  [
    'Abrir para o corredor (no "Mais ações" da ficha da sala desde a fatia 15)',
    'só com corredor a abrir ou parede encostando na borda da sala; task-abrir-para-o-corredor.spec.ts abre o vão pelo item do menu, e CabecaDaSelecao.abrirCorredor.test.tsx cobre o item apagado com o motivo (sala travada, secreta, uma linha só)',
  ],
  ['Marcas dos jogadores (MarcasDaCena)', 'só com marcas deixadas por jogadores'],
  ['Visto por / Ninguém vê (abaixo do tipo de ficha), Enviar para cena (ficha), Rotina (no cartão "Anda e vigia") e Luzes (cartão de Comportamento) do token', 'pedem sala aberta, outra cena ou Estado do mundo com valores; PropertiesPanel.ficha.test.tsx abre Rotina e Luzes'],
  [
    'Vida do token (Vida atual, Vida máxima, Jogadores veem a barra)',
    'saiu da ficha do token na fatia 9 (D); desde a fatia 10 a barra no mapa lê o HP da ficha do sistema ligada no cartão "Personagem" (o ajuste é na própria ficha: "Abrir ficha" > HP). Mestre vê sempre; jogador vê a das fichas de jogador e das que controla, só a proporção. A vida antiga fica no arquivo sem uso. task-jornada-barra-de-vida.spec.ts cobre',
  ],
  ['Livro de regras (página Mesa; e Grupo com a sala fechada)', 'só com sistema de RPG que tem livro'],
  ['Divisor "Altura das Cenas" (coluna da direita)', 'saiu na fatia 4: as Cenas viraram uma página do livro da mesa e não há mais altura a repartir; a chave guardada sai do aparelho'],
  [
    'Grupo do mestre (fatia 5): sob o título de cada cena, o pedido de passagem ("Deixar ir: <nome>", "Não: <nome>")',
    'pede um jogador que viajou até um pino de passagem ligado a outra cena; GrupoCompacto.test.tsx e PartySection.test.tsx alcançam os dois botões sob o título da cena (o resto do Grupo com jogadores está no estado "mestre com jogadores")',
  ],
  ['Teste secreto com jogadores (Teste, Para quem, Pedir teste, Encerrar), na ficha Teste secreto da página Mesa', 'só com jogadores na mesa online; sem eles a ficha mostra o aviso e o Pedir teste apagado (coberto)'],
  ['Pausa geral dos NPCs (faixa no alto da página Grupo e "Pausar todos os NPCs" no "Mais da mesa online")', 'só com NPC andando; TopoDaSala.test.tsx cobre o item do menu'],
  ['Depende do estado (porta, luz, zona, pino)', 'só com Estado do mundo criado'],
  [
    'Item no chão (essencial da ficha do objeto: Nome do item, Quantidade, Pega sem pedir ao mestre)',
    'só com objeto que é item pegável (o estado de teste não tem); ItemNoMapaControls.test.tsx cobre os campos. Desde a fatia 16a o item fica no essencial, e "No mapa" (aberta) segue com Rotação, Travado, Oculto e Camada',
  ],
  ['Jogador: Ficha, Grupo, Meus personagens em outra cena, abas Lugares/Dados por dentro', 'pedem sistema de RPG, colegas ou histórico; as abas estão cobertas'],
  [
    'Ficha do desenho (fatia 16b): Preenchido e Opacidade da forma (retângulo, elipse) no essencial; com "Paredes ao redor" ligado, Aparência das paredes, cor, Passagem pelas paredes e Soltar, na ficha Paredes',
    'o estado de teste só tem a linha dr1, com as paredes desligadas; FichasDosItens16b.test.tsx cobre a forma e ParedesAoRedorControls.test.tsx cobre as paredes ligadas',
  ],
  [
    'Ficha da peça de chão (fatia 16b): Voltar à cor do chão, os campos da Borda irregular ligada (Intensidade, Tamanho do dente, Semente) e as medidas das outras formas (raios, Lados, largura em cada ponto, vértices; blocos sem Rotação)',
    'o estado de teste só tem o retângulo f1, sem cor própria nem borda irregular; FichasDosItens16b.test.tsx cobre a cor própria e a borda irregular',
  ],
  ['Ficha da região (fatia 16b): "Mostrar aos jogadores", na ficha Gatilho', 'só aparece com um gatilho escolhido (a região r1 não tem); AreaTriggerControls.test.tsx cobre'],
  [
    'Acervo (fatia 18b): o "+" que põe no centro da vista ("Pôr <nome> no centro do mapa"), na linha do token e no cartão do item',
    'pedem um token guardado no acervo do disco do app e um item no acervo de itens, que o estado de teste não tem; TokenLibraryPanel.linhas.test.tsx e AcervoDeItensPanel.test.tsx alcançam os dois botões, e task-jornada-item-do-acervo-no-mapa.spec.ts põe o item no mapa por ele e confere na tela',
  ],
  ['Ficha da escada (fatia 16b): o Diâmetro da espiral e o "Revelar para" da escada secreta', 'pedem escada espiral, ou escada secreta com a sala aberta; FichasDosItens16b.test.tsx e StairControls.tamanho.test.tsx cobrem o Diâmetro, RevealToControls.test.tsx cobre o Revelar para'],
]
