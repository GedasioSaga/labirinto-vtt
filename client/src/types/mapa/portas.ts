/** A porta: tipo, estado e lado (saíram do `types/map.ts`, Fase 3). */

import type { Fechadura } from '../../lib/fechaduras/tipos'
import type { EfeitoNaPorta, RegraDeEstado } from './estadoDoMundo'

/**
 * 3 tipos estruturais. Cada um muda render + comprimento do vão; a GRADE
 * ('gate') também deixa a visão passar fechada ou trancada — são barras, não
 * tábuas (`lib/visibility.ts`). O passo ela barra como qualquer porta fechada.
 */
export type DoorKind = 'normal' | 'double' | 'gate'

export interface DoorState {
  open: boolean
  locked: boolean
  /** OBRIGATÓRIO. Porta de mapa antigo migra para 'normal' (mesma
   *  aparência de hoje). Ver mapFile.ts. */
  kind: DoorKind
  /**
   * PORTA SECRETA — parece parede até o mestre revelar. Para o jogador ela sai
   * como parede comum, sem porta e sem este campo (`lib/fogFilter.ts`): sem
   * halo, sem toque, e a visão e o movimento não passam nem com ela aberta
   * (`lib/collision.ts`). O mestre a vê tracejada (`pixi/drawDoors.ts`);
   * "Revelar passagem" tira o campo desta porta e o oculto da sala ligada
   * (`mapFactory.revealSecretPassage`). `undefined` === porta comum, sem linha
   * de migração; do disco só `true` volta (`lib/mapFile.ts`).
   */
  secret?: boolean
  /**
   * ESTADO DO MUNDO — a porta obedece a um estado da aventura ("Maré"). Trocar
   * o valor grava o efeito em `open`/`locked` (`lib/estadoDoMundo.ts`); o resto
   * do app lê só esses dois. NUNCA sai no recorte do jogador (`lib/fogFilter.ts`).
   * Ausente = porta de sempre, sem migração.
   */
  porEstado?: RegraDeEstado<EfeitoNaPorta>
  /** CHAVE ABRE PORTA: nome do item da mochila que destranca e abre esta
   *  porta sem pedir ao mestre (`lib/doorKey.ts`). Só do mestre: o jogador
   *  nunca o recebe (`lib/fogFilter.ts`). `undefined` = só o mestre abre. */
  abreCom?: string
  /**
   * PORTA DE UM LADO — só o jogador com a ficha DESTE lado da parede abre a
   * porta; do outro lado o host recusa com `wrong_side` ("Não abre deste
   * lado"). Fechar vale dos dois lados: a regra é para abrir. O lado é
   * relativo ao sentido da parede, `lib/doorReach.ts:sideOfWall`. Regra do
   * mestre: nunca chega ao jogador (`lib/fogFilter.ts`), e o editor mostra uma
   * seta no lado que abre (`pixi/drawDoors.ts`). `undefined` === abre dos dois
   * lados (mapa salvo antes), sem linha de migração; do disco só
   * 'left'/'right' voltam (`lib/mapFile.ts`).
   */
  opensFrom?: DoorSide
  /**
   * PORTA QUE O JOGADOR NÃO ESPIA — o mestre desligou "Jogador pode espiar"
   * (`components/WallDoorControls.tsx`): a ficha encostada não espia por esta
   * porta. Quem recusa é o host (`net/hostSession.ts`, motivo `no_peek`), e
   * marcar no meio de uma espiada fecha o cone na hora. O recorte leva só o
   * `true`, e só na porta que o jogador já recebe, para a tela dele esconder o
   * "Espiar pela porta" (`lib/fogFilter.ts`); porta secreta sai como parede,
   * sem o campo. `undefined` === dá para espiar, como toda porta antes da
   * opção existir, sem linha de migração; do disco só `true` volta
   * (`lib/mapFile.ts`).
   */
  semEspiar?: boolean
  /**
   * FERROLHO DO JOGADOR — só existe no RECORTE, nunca no mapa do mestre nem no
   * disco: um jogador correu o ferrolho desta porta, e quem recebe está do
   * MESMO lado (o ferrolho mora na sessão do host, `net/hostSession.ts`). É o
   * que faz a tela dele oferecer "Tirar o ferrolho". Do outro lado a porta
   * chega como sempre, sem este campo (`lib/fogFilter.ts`). `undefined` ===
   * sem ferrolho deste lado; nunca vem do disco, então sem linha de migração.
   */
  ferrolhoDoMeuLado?: true
  /**
   * PORTA ANIMADA NO MAPA — id da animação de abrir/fechar
   * (`portas/animacoesDePorta.ts`: embutidas "girar" e "deslizar", e as do
   * pacote baixado). Só visual, então vai também ao jogador
   * (`lib/fogFilter.ts`). `undefined` === "Sem animação", a porta troca de
   * estado na hora como sempre, sem linha de migração; id que o app não
   * conhece também desenha sem animação. Do disco só volta id na forma
   * `ID_DE_ANIMACAO_DE_PORTA` (`lib/mapFile.ts`).
   */
  animacao?: string
  /**
   * COR DA PORTA (fatia 22): `#rrggbb` minúsculo, escolhido na Aparência da
   * ficha. Vale nos três estados: aberta (contorno), fechada e trancada
   * (cheia); a trancada com cor própria ganha cadeado e contorno vermelho, já
   * que a cor deixou de dizer "trancada" (`pixi/drawDoors.ts`). Ausente = o
   * laranja de sempre (trancada vermelha), sem linha de migração; do disco só
   * hex válido volta (`lib/mapFile.ts`). VAI ao jogador (`lib/fogFilter.ts`):
   * é aparência, não conta nada do outro lado; a secreta sai como parede, sem o campo.
   */
  cor?: string
  /**
   * FECHADURA (docs/design/fechaduras/PLANO.md): o minigame que abre esta porta
   * TRANCADA (lock pick, mecanismo, senha, cofre, selo rúnico, arrombar). Só
   * vale trancada. O jogador a recebe só enquanto trancada e sem o segredo
   * (`lib/fogFilter.ts`, `fechaduraParaOJogador`), e ganha "Tentar abrir". O
   * host confere e abre (`net/fechaduraNoHost.ts`). Ausente = porta de sempre,
   * só o mestre (ou a chave) abre, sem linha de migração; do disco só volta
   * fechadura bem formada (`lib/mapFile.ts`).
   */
  fechadura?: Fechadura
}

/**
 * Lado de uma parede para quem anda de (x1,y1) até (x2,y2) na tela (y cresce
 * para baixo): 'right' é a mão direita de quem anda, 'left' a esquerda.
 */
export type DoorSide = 'left' | 'right'
