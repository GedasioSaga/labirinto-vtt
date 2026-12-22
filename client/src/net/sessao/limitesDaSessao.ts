// OS LIMITES DA SESSÃO: tetos e intervalos mínimos por jogador. Saiu de
// hostSession.ts (Fase 3); hostSession.ts reexporta todos.

/** Faixa do "Raio de visão" por jogador, em px de mundo. */
export const VISION_RADIUS_MIN = 50

export const VISION_RADIUS_MAX = 2000

export const VISION_RADIUS_STEP = 50

/**
 * Teto de lotes de laser por jogador a cada `PLAYER_LASER_WINDOW_MS`; o
 * excesso morre em silêncio. O cliente manda um a cada
 * `LASER_SEND_INTERVAL_MS` (50 ms), 20 por segundo: o dobro dá folga para a
 * rede que atrasa uns e entrega vários juntos (um intervalo mínimo entre dois
 * lotes jogaria fora justamente esses), e ainda segura quem inunda.
 */
export const PLAYER_LASER_MAX_PER_WINDOW = 40

/**
 * COMPARTILHAR COM O MESTRE: teto de medidas por jogador a cada
 * `MEDIDA_JANELA_MS`. O cliente manda no máximo ~10 por segundo
 * (`MEDIDA_ENVIO_INTERVALO_MS`); o dobro dá folga à rede que atrasa e
 * entrega várias juntas. O excesso morre em silêncio.
 */
export const MEDIDA_MAX_POR_JANELA = 20

export const MEDIDA_JANELA_MS = 1000

export const PLAYER_LASER_WINDOW_MS = 1000

/**
 * FECHADURA COM SEGREDO: uma tentativa por jogador nesta janela, de qualquer
 * fechadura. Sem isto, um jogador em laço varreria as 10 mil combinações de um
 * cadeado de 4 volantes em segundos. A que vem cedo demais volta `too_soon` e
 * nem é conferida.
 */
export const LOCK_ANSWER_MIN_INTERVAL_MS = 1500

/** PISOS NA MESMA CENA: uma troca de piso por jogador nesta janela; o excesso morre em silêncio. */
export const PISO_CHANGE_MIN_INTERVAL_MS = 500

/** VEÍCULO: intervalo mínimo entre dois "Subir"/"Descer" do mesmo jogador — o pedido monta o recorte dele, que é a parte cara. */
export const VEHICLE_ACTION_MIN_INTERVAL_MS = 300

/** JEITO DE ANDAR (22/12/2026, item 22): uma troca por jogador nesta janela; cada uma grava no mapa e sai para a mesa inteira. */
export const TOKEN_JEITO_MIN_INTERVAL_MS = 300

/** Um pedido de porta por jogador nesta janela; o excesso morre em silêncio (igual ao sinal). */
export const DOOR_TOGGLE_MIN_INTERVAL_MS = 250

/**
 * Uma troca de ficha ("Olhar por…") por jogador nesta janela; o excesso morre
 * em silêncio. Cada troca monta um recorte de névoa inteiro: o toque repetido
 * não pode virar trabalho sem fim para o mestre.
 */
export const VIEW_SWITCH_MIN_INTERVAL_MS = 300

/**
 * LOJA COM PREÇOS: um "Quero" por jogador nesta janela, de qualquer banca. O
 * recorte da névoa que confere o pedido é a parte cara, e o pedido interrompe
 * o mestre: quem toca em laço lê `too_soon`, e nada chega ao mestre.
 */
export const PEDIDO_LOJA_MIN_INTERVAL_MS = 1500

/**
 * Uma FOTO nova por jogador nesta janela. Só a foto: ela é o único campo caro
 * de `token.edit` (centenas de KB), e trocar o nome é texto de 32 caracteres —
 * estrangular os dois juntos faria o jogador que digita o nome e escolhe a
 * foto no mesmo gesto perder um dos dois em silêncio.
 */
export const TOKEN_PHOTO_MIN_INTERVAL_MS = 500

/**
 * FICHA DE PERSONAGEM: pedidos (criar, editar, imagem) por jogador nesta
 * janela. Um "Salvar" do jogador são poucas mensagens (as partes e uma por
 * imagem trocada); o teto segura quem manda em laço, e cada pedido custa ao
 * mestre um personagem regravado e o reenvio da ficha.
 */
export const PERSONAGEM_PEDIDOS_POR_JANELA = 20

export const PERSONAGEM_JANELA_MS = 10_000

/**
 * LIVRO DE REGRAS: pedidos do livro por jogador nesta janela. A tela do
 * jogador guarda o livro que chegou até o sistema mudar ou a conexão cair:
 * pedir de novo é raro, e cada pedido são ~127 KB (o One Piece, em 3 mensagens) saindo do mestre.
 */
export const LIVRO_PEDIDOS_POR_JANELA = 3

export const LIVRO_JANELA_MS = 60_000

/**
 * Um pedido de esconder-se por jogador nesta janela. O mestre disse "Não" e o
 * jogador insiste no toque: sem o intervalo, cada toque seria uma linha nova
 * na caixa de Pedidos do mestre.
 */
export const HIDE_REQUEST_MIN_INTERVAL_MS = 1500

/**
 * "Mostrar para…": uma pista mostrada por jogador nesta janela. Só conta o que
 * CHEGOU a alguém — é isso que abre um cartão na tela do colega, e um jogador
 * hostil em laço não pode enterrar a tela dele em cartões.
 */
export const CLUE_SHOW_MIN_INTERVAL_MS = 1000

/**
 * Caminho da régua: um traço mostrado por jogador nesta janela. Mesmo limite
 * da pista mostrada, e pelo mesmo motivo: cada traço aparece na tela do
 * colega, e um laço hostil não pode cobri-la de linhas.
 */
export const ROUTE_SHOW_MIN_INTERVAL_MS = 1000

/**
 * "Mostrar meu mapa a…": um mapa mostrado por jogador nesta janela. Cada um
 * dispara um broadcast (o snapshot de quem recebe muda), e um jogador em laço
 * não pode fazer o host remontar o recorte de todos sem parar.
 */
export const MAP_SHARE_MIN_INTERVAL_MS = 3000

/**
 * Um pedido de ação sobre ficha por jogador nesta janela, de qualquer ficha.
 * Conta a partir do último pedido, mesmo já respondido: o jogador que insiste
 * no toque não enche a Caixa do mestre. Um pendente por vez já segura o resto.
 */
export const TOKEN_ACTION_MIN_INTERVAL_MS = 1500

/**
 * Quantas cenas cada jogador lembra (exploração e portas vistas). Passou do
 * teto, esquece a cena visitada há mais tempo — menos a cena onde ele ainda
 * tem ficha, que nunca é esquecida: memória de host não pode crescer sem
 * limite numa aventura longa, mas 8 cenas era pouco (uma viagem de ida e
 * volta pela vila já apagava o começo).
 */
export const MAX_SCENE_MEMORIES_PER_PLAYER = 32

/**
 * CABINE DE TRANSPORTE: um "Chamar a cabine" por jogador nesta janela, de
 * qualquer parada. Cada chamada que vale vira um aviso na tela do mestre:
 * sem o limite, tocar de novo e de novo empilharia avisos (a fila já barra
 * a mesma parada, mas não quem troca de parada a cada toque).
 */
export const CABINE_CALL_MIN_INTERVAL_MS = 1000

/**
 * Um chamado NOVO por jogador nesta janela. Com a mão levantada ele já não
 * empilha (um chamado aberto por jogador); o intervalo segura quem baixa e
 * levanta a mão em série — cada chamado novo é um bipe na mesa do mestre.
 */
export const CALL_MIN_INTERVAL_MS = 3000

/** MEMÓRIA POR FICHA: o mesmo teto, contado por ficha. */
export const MAX_SCENE_MEMORIES_PER_TOKEN = MAX_SCENE_MEMORIES_PER_PLAYER

/**
 * Quantas cenas guardam o "último recado". O `sceneId` vem da tela do mestre
 * (confiável), mas memória de host não cresce sem limite: passou, esquece a
 * cena que recebeu recado há mais tempo.
 */
export const MAX_SCENE_NOTES = 100

/**
 * Uma rolagem de dado por jogador nesta janela; o excesso morre em silêncio
 * (igual ao sinal). Cada rolagem acende uma linha na tela de TODA a mesa: um
 * jogador em laço não pode enterrar a lista dos outros.
 */
export const DICE_ROLL_MIN_INTERVAL_MS = 400

/**
 * Depois de um "Não" do mestre, quem pediu a ficha espera isto antes de pedir
 * de novo: cada pedido é uma linha nova na caixa do mestre.
 */
export const SEAT_CLAIM_MIN_INTERVAL_MS = 3000

/**
 * Tamanho (caracteres do JSON) da tela INTEIRA a partir do qual a conexão
 * passa a receber `patch`. Abaixo disso a tela inteira é barata (uma sala com
 * duas fichas sem foto fica em ~5 mil) e o snapshot não tem o risco do patch
 * que não encaixa; o que pesa de verdade é a foto das fichas e a planta de uma
 * cena grande, e isso passa daqui folgado. Medida na última tela inteira que a
 * conexão recebeu: o patch não mede nada, então o passo não custa um
 * `JSON.stringify` do mapa.
 */
export const PATCH_MIN_SNAPSHOT_LENGTH = 16_384

/**
 * Quantos testes secretos o mestre guarda na lista. Passou, sai o encerrado ou
 * já respondido por todos mais antigo; sem nenhum, o mais antigo, encerrado.
 */
export const MAX_SECRET_CHECKS = 20
