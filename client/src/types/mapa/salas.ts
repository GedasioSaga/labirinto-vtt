/** O ponto de região e os dados da sala (saíram do `types/map.ts`, Fase 3). */

import type { CamadaId } from './camadas'
import type { PredioDaSala } from './predios'

export interface RegionPoint {
  x: number
  y: number
}

export interface RoomMeta {
  /** 'rect' = 4 vértices ortogonais (ferramenta Sala). 'polygon' = Sala
   *  Circular / Polígono Regular. Resize por canto e largura/altura
   *  numérica só valem para 'rect'. */
  shape: 'rect' | 'polygon'
  /** Rótulo editável. Distinto de `tag`, que é genérico e hoje não tem UI. */
  name: string
  /** Deslocamento do rótulo, em px de mundo, relativo a `roomLabelAnchor`
   *  (`pixi/drawRoomNames.ts`). `undefined` = centro da sala, sem migração.
   *  Vai junto para o jogador: `PlayerView` desenha com o mesmo renderer. */
  labelOffset?: { x: number; y: number }
  /**
   * Quanto a sala já foi girada, em graus, na faixa (−180, 180] — positivo é
   * sentido horário na tela, como `Token.rotation`. É SÓ a leitura: o giro de
   * verdade está gravado nos pontos (`lib/mapFactory.ts` → `rotateRegion`), e
   * parede, névoa e colisão nem olham este número. Serve ao campo "Rotação"
   * do painel e à alça de girar, que usa o ângulo para saber onde é o "em
   * cima" da sala. `undefined` === 0 (sala nunca girada) — sem linha de
   * migração: mapa salvo antes do campo abre igual. `lib/mapFile.ts` descarta
   * valor que não é número finito.
   */
  rotation?: number
  /** A5 — o jogador recebe a Sala com `name = ''` (`lib/fogFilter.ts`).
   *  `undefined` === false (jogadores veem o nome), sem migração. */
  nameHiddenFromPlayers?: boolean
  /** ESTILO DO TÍTULO — `false` tira a plaquinha clara de trás do nome.
   *  `undefined` === com plaquinha (o visual de sempre), sem migração. */
  labelPlate?: boolean
  /** Multiplicador da fonte do título (`ROOM_LABEL_SCALE_MIN`..`MAX` em
   *  `lib/roomLabelStyle.ts`). `undefined` === 1. */
  labelScale?: number
  /** Cor do texto do título, `#rrggbb`. `undefined` === o grafite de sempre. */
  labelColor?: string
  /** `true` escreve o título de baixo para cima, girado 90°.
   *  `undefined` === horizontal. `lib/mapFile.ts` descarta valor inválido
   *  dos quatro campos. */
  labelVertical?: boolean
  /** TETO DE CONSTRUÇÃO — "Teto fechado para jogadores". Com o teto ligado o
   *  jogador recebe só o POLÍGONO da Sala (a silhueta do prédio, pintada
   *  chapada por `player/PlayerView.tsx`) e NADA do interior: prop, desenho,
   *  escada, pino, luz, token alheio e o chão de dentro ficam fora do pacote,
   *  com o mesmo rigor da sala secreta (`lib/fogFilter.ts`). O teto ABRE
   *  sozinho para o jogador que tem um token dentro do polígono e fecha
   *  quando ele sai — inclusive apagando o que ele já tinha visto. O mestre vê
   *  tudo, sempre. Distinto de `Region.secret` ("Oculto para jogadores"), que
   *  apaga a Sala inteira do jogador; os dois convivem.
   *
   *  `undefined` === false (sem teto, comportamento idêntico ao de hoje) —
   *  sem linha de migração: a Sala de todo mapa já salvo continua aberta. */
  roof?: boolean
  /** MODELO DO TELHADO (`lib/telhado/paletas.ts`): telha colonial ou tábuas de
   *  madeira, desenhado por `texturas/telhado.ts`. Só vale com `roof` ligado.
   *  `undefined` === 'telhas' (o padrão da casa), sem migração; o setter grava
   *  só 'madeira' e `lib/mapFile.ts` descarta valor desconhecido. */
  modeloDoTeto?: import('../../lib/telhado/paletas').ModeloDoTeto
  /** COR DO TELHADO, `#rrggbb`: uma das 6 do modelo ou cor livre.
   *  `undefined` === a primeira cor do modelo (telha barro `#8a5a46`), sem
   *  migração; `lib/mapFile.ts` descarta cor inválida. */
  corDoTeto?: string
  /** CAMADA DO TELHADO (`lib/camadas`): ausente = Telhados, como o resto do mapa de antes. */
  camadaDoTelhado?: CamadaId
  /** CHAMINÉ (Meio-Termo, retoque Q): o telhado da Sala ganha chaminé. Só
   *  DESENHO e só com `roof` ligado. Só `true` é gravado e lido (`lib/mapFile.ts`,
   *  `definirChamine` em `lib/mapFactory.ts`); ausente = sem chaminé, sem
   *  migração. Atravessa ao jogador junto do modelo e da cor: só com o teto
   *  fechado (`lib/fogFilter.ts`). O desenho é da MT10. */
  chamine?: true
  /** FORMA E ENFEITES DO TELHADO (30/12/2026, `./telhados`). Só com `roof`; ausente = quatro águas, como sempre foi. Atravessa ao jogador junto da chaminé. */
  telhado?: import('./telhados').TelhadoDaSala
  /**
   * SÓ NO RECORTE DO JOGADOR, nunca no arquivo (22/12/2026, item 20): a Sala tem telhado e ele está aberto para esta
   * pessoa. `salaDoFormato8` o tira de um arquivo mexido à mão.
   */
  tetoAberto?: true
  /**
   * CÔMODO LEMBRADO — "Cômodo: aparece só depois de visto". O jogador NÃO
   * recebe a Sala (nem silhueta, nem nome, nem pino, desenho ou escada de
   * dentro) até vê-la: com a ficha estritamente dentro, ou olhando para dentro
   * dela (pela porta aberta). A partir daí ela é LEMBRADA por ele — a Sala
   * inteira, não só o pedaço que a linha de visão alcançou: a névoa levanta no
   * cômodo todo (desenhado mais apagado, como todo explorado) e os pinos de lá
   * continuam tocáveis depois que ele sai. Ficha, luz e objeto continuam
   * exigindo visão ATUAL: lembrar do quarto não é espiar quem está nele agora.
   * Quem decide e lembra é `lib/fogFilter.ts` + `net/hostSession.ts`.
   *
   * O teto de prédio (`roof`) VENCE: Sala com os dois se comporta como teto
   * (`lib/roomOps.ts` → `roomIsComodo`), e o painel nunca deixa os dois
   * ligados (`lib/mapFactory.ts`). O prédio de teto por fora e os cômodos
   * lembrados por dentro convivem.
   *
   * `undefined` === false (a Sala de hoje) — sem linha de migração: mapa
   * salvo antes do campo abre igual.
   */
  comodo?: boolean
  /**
   * TEXTO DA SALA — "Ao entrar, o jogador lê". Na PRIMEIRA vez que a ficha de
   * um jogador entra na Sala, só ele recebe o cartão (`room.text`,
   * `net/hostSession.ts`); depois, tocar no rótulo reabre. Só atravessa no
   * recorte (`lib/fogFilter.ts`) de quem está ou já esteve dentro — nunca no de
   * quem está fora. Sala secreta, sob teto fechado ou em zona oculta não dispara.
   * `undefined` === sem texto, sem migração.
   */
  textoAoEntrar?: string
  /**
   * "Nota do mestre": lembrete só dele sobre o cômodo. NUNCA sai no recorte do
   * jogador (`lib/fogFilter.ts`). `undefined` === sem nota, sem migração.
   */
  notaDoMestre?: string
  /** SALA ESCURA — dentro do polígono o jogador só vê a casa em volta da
   *  ficha e o que uma Luz ilumina (`lib/darkness.ts`, aplicado em
   *  `lib/fogFilter.ts`). Regra do mestre: não sai no recorte do jogador.
   *  `undefined` === false (sala clara, como sempre) — sem linha de migração;
   *  só `true` escurece, valor torto vindo do disco não. */
  dark?: boolean
  /**
   * FACÇÃO — quem manda nesta sala ou distrito (`lib/faccoes.ts`). Sala sem
   * facção dentro de outra (`Region.parentId`) herda a da sala de fora. Pinta
   * o filtro "Quem manda aqui" do editor. NUNCA sai no recorte do jogador
   * (`lib/fogFilter.ts`). `undefined` === ninguém manda, sem migração.
   */
  faccao?: string
  /**
   * "Raio de visão aqui", em px de mundo: enquanto a ficha de um jogador está
   * dentro desta Sala, ele vence o raio do jogador — maior num mirante, menor
   * num caracol. Vale a Sala mais de dentro que tiver o campo; Sala secreta ou
   * oculta não conta. O número não sai para o jogador (`lib/fogFilter.ts`).
   * `undefined` (ou valor que não é número positivo) === raio do jogador.
   */
  raioDeVisao?: number
  /**
   * VER ATRAVÉS DAS PAREDES DA SALA — "De dentro, vê lá fora". Ficha de
   * jogador ESTRITAMENTE dentro da Sala (em cima do muro é fora) enxerga
   * através das paredes ligadas à borda dela (`Wall.regionId`), portas
   * fechadas inclusive: a parede some só do raycast DESSA ficha. O passo não
   * muda — a parede segue barrando o movimento —, o raio é o de sempre e as
   * outras paredes continuam segurando o olhar. Regra do mestre: não sai no
   * recorte do jogador (`lib/fogFilter.ts`). `undefined` === false, sem
   * migração; só `true` volta do disco (`lib/mapFile.ts`).
   */
  dentroVeFora?: boolean
  /**
   * VER ATRAVÉS DAS PAREDES DA SALA — "De fora, vê aqui dentro". Ficha de
   * jogador FORA da Sala enxerga para dentro através das paredes dela, nas
   * mesmas regras de `dentroVeFora`. O teto (`roof`) VENCE: Sala com teto
   * fechado continua sem mostrar nada do interior a quem está fora, ligado
   * ou não. `undefined` === false, sem migração.
   */
  foraVeDentro?: boolean
  /**
   * PRÉDIO (Cidade viva, A0, `types/mapa/predios.ts`): a sala com teto vira prédio com andares e fachada. Só vale com
   * `roof` ligado (ligar o prédio liga o teto, `lib/fabricaDoMapa/predios.ts`). `undefined` = sala sem prédio, sem
   * migração. Torto sai pelo leitor (`lib/doMapFile/predioDoArquivo.ts`) e a sala fica.
   */
  predio?: PredioDaSala
}
