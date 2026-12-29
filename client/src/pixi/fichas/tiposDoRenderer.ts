import type { Container, Ticker } from 'pixi.js'
import type { MarcaDaFichaNoCampo } from '../../lib/batalha/marcasNoCampo'
import type { AparenciaDasFichas } from './aparenciaDasFichas'
import type { Token, WatchAlert } from '../../types/map'
import type { VidasDaCena } from '../../lib/vidaDaFicha'
import type { FotosDaForma, SelosNasFichas } from '../tokenPhotoSprite'

/*
 * O CONTRATO DO RENDERER DAS FICHAS (saiu de `tokensRenderer.ts` na Fase 3
 * da arrumação, 11/12/2026): o movimento que ele recebe, quem pode deslizar e
 * o que ele devolve. O `tokensRenderer.ts` reexporta os três.
 */

/**
 * O que o renderer precisa para animar. Sem isto (exportação de imagem,
 * testes), nada anima: a ficha vai direto ao estado final.
 */
export interface TokensMotion {
  /** O relógio de quadros do Pixi (`app.ticker`): o renderer só se inscreve enquanto alguma ficha anima. */
  ticker: Pick<Ticker, 'add' | 'remove'>
  /** `prefers-reduced-motion`, lido quando uma animação vai começar — a pessoa pode mudar com o app aberto. */
  reducedMotion: () => boolean
  /** Agora, em ms. Padrão `performance.now()`, o relógio do deslize (`player/tokenGlide.ts`). */
  now?: () => number
  /**
   * AURA DA FICHA (`pixi/auras/`): o relógio CRU (`app.ticker`, não o do
   * desenho sob pedido) e o tamanho da tela. A aura bate nele só enquanto
   * alguma ficha tem aura acesa, e só pinta a que está à vista: fora da tela
   * nada muda, e a tela não desenha por causa dela. Omitidos = a aura fica no
   * quadro parado da página de prova.
   */
  quadros?: Pick<Ticker, 'add' | 'remove'>
  tela?: () => { width: number; height: number }
}

/**
 * Quem pode deslizar neste desenho. A ficha que o JOGADOR andou desliza do
 * lugar antigo ao novo, como na tela dele; a que o MESTRE mexeu (arrasto,
 * setas, desfazer) continua indo direto, porque foi a mão dele que a pôs lá.
 */
export interface TokenGlideContext {
  /** Identidade da cena desenhada: troca de cena não atravessa a tela. */
  sceneId: string
  /** Fichas que o jogador acabou de mover (`lib/movimentoRemoto.ts`). */
  remoteMoveIds: ReadonlySet<string>
  /** ESTÁTUAS NO MAPA: as que empurram ou puxam uma estátua agora andam na curva da pedra, junto com ela. */
  pesadas?: ReadonlySet<string>
}

export interface TokensRenderer {
  /**
   * `cameraScale` omitido mantém o último zoom informado.
   * `awayTokenIds`: as fichas de quem está no Volto já, que levam o selo de
   * ausente; omitido = nenhuma (a exportação de imagem não leva estado da sessão).
   * `glide`: quem pode deslizar; omitido = tudo no lugar final, e deslize em
   * curso termina já (a exportação de imagem sai com as fichas paradas).
   * `pinos`: MAPA DE CONTINENTE — a cor (`#rrggbb`) de cada ficha de jogador,
   * que é desenhada como o pino no lugar do disco (`lib/marcadorDeContinente.ts`):
   * só o nome embaixo, sem vida nem condições. Omitido = nenhuma.
   * `vidas`: BARRA DE VIDA — a vida da ficha do sistema ligada a cada token
   * (`lib/vidaDaFicha.ts`, `vidasDaCena`); o mestre vê a de toda ficha ligada.
   * Omitido = nenhuma barra. `Token.health` (a vida antiga do token) não é lido.
   * `noDaFicha`: CAMADAS (fatia 3b) — o nó da pilha da camada de cada ficha; a
   * vista dela muda de nó (o cache segue um só). Omitido = tudo em `container`.
   * `vezTokenId`: BATALHA F1 — a ficha da vez, que ganha o anel da vez (e o
   * pulso, com `motion`). Omitido = nenhuma (fora de batalha, exportação).
   * `fotoDaForma`: BATALHA F3 — por tokenId, a imagem da forma ligada (src já
   * pronto: embutida ou URL da mídia), que vence a foto do token enquanto vale.
   * `selos`: BATALHA F3 — por tokenId, os selos da ficha ("ATORDOADO 2"),
   * escritos logo acima do disco. Omitidos = nenhum (fora de batalha, exportação).
   * `alertas`: OLHOS DO GUARDA — por tokenId do guarda, a marca "?" ou "!" de
   * quem tem ficha de jogador no olhar (`alertasNoEditor`), no balão do alto à
   * direita. Omitido = nenhuma (exportação: a imagem é do mapa, não da sessão).
   * `campo`: CAMPO DE BATALHA (19/11) — por tokenId, o lado (anel fino na cor do
   * time e o sinal no nome), o anel tracejado de quem espera o contra-ataque e
   * os cantos do alvo (`lib/batalha/marcasNoCampo.ts`). Omitido = nenhuma.
   * `aparencia`: MOLDURA E SEGUNDA BARRA (22/12/2026, `fichas/aparenciaDasFichas.ts`) — o que a ficha veste além da
   * foto. Omitida = o aro liso e uma barra só.
   *
   * Só repinta a ficha cuja pintura mudou (`TokenPaint`); a outra só anda.
   * Devolve quantos nomes nasceram ou trocaram de texto neste desenho: só
   * então a resolução do texto precisa ser refeita (`syncWorldTextResolution`
   * percorre o mundo inteiro, e o arrasto chama `draw` a cada passo).
   */
  draw: (
    container: Container,
    tokens: Token[],
    gridSize: number,
    selectedTokenId?: string | null,
    cameraScale?: number,
    awayTokenIds?: ReadonlySet<string>,
    glide?: TokenGlideContext,
    pinos?: ReadonlyMap<string, string>,
    vidas?: VidasDaCena,
    noDaFicha?: (token: Token) => Container,
    vezTokenId?: string | null,
    fotoDaForma?: FotosDaForma,
    selos?: SelosNasFichas,
    alertas?: ReadonlyMap<string, WatchAlert>,
    campo?: ReadonlyMap<string, MarcaDaFichaNoCampo>,
    aparencia?: AparenciaDasFichas,
  ) => number
  /** Só o zoom mudou: reescala e mostra/esconde os nomes e o tamanho dos pinos, sem redesenhar os tokens. */
  setCameraScale: (cameraScale: number) => void
  /**
   * A ficha na mão do mestre (`null` = soltou): ela cresce até
   * `TOKEN_LIFT_SCALE` e, solta, assenta. Chamar no primeiro passo em que a
   * ficha anda, nunca no apertar: clique de seleção não pulsa. A ficha na mão
   * também nunca desliza atrás do ponteiro.
   */
  levantar: (tokenId: string | null) => void
  /** Desmonte: sai do relógio de quadros e esquece toda animação em curso. */
  cancelarAnimacoes: () => void
  /** D4 da batalha (`pixi/impactoNasFichas.ts`): o invólucro desenhado da ficha, para o recuo e o tombo. */
  involucroDe?: (tokenId: string) => Container | null
  /** O y, contado do centro da ficha, do que ela tem mais alto na tela (a cabeça que sai da moldura, a marca, o selo, o balão); `null` = pino. */
  altoDe?: (tokenId: string) => number | null
  /**
   * CAMPO DE BATALHA: a ficha sob o mouse (`null` = nenhuma). Na batalha a
   * barra de vida só aparece com o mouse em cima ou logo depois de mudar.
   */
  mostrarVidaDe?: (tokenId: string | null) => void
  /** As fichas com a marca "?" ou "!" da vida agora (`pixi/gente/`): o balão da fala não a tapa (`falasNaCena.ts`). */
  definirMarcasDaVida?: (ids: ReadonlySet<string>) => void
}
