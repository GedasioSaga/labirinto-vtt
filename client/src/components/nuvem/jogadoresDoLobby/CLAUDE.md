# jogadoresDoLobby

Os pedaços da aba "Jogadores do Lobby" do Configurar pasta (`components/nuvem/JogadoresDoLobby.tsx`), tirados dela na Fase 3 da arrumação (`docs/planos/arrumacao-2026-12/PLANO.md`). A aba continua dona do estado (os envios, o dono das fichas, o desfazer e o arrasto); aqui moram só peças que recebem tudo por props.

- `situacao.ts`: o envio ao Lobby e a situação da linha do jogador, com a pastilha e o texto de cada uma.
- `publicarNoLobby.tsx`: o bloco "Publicar no Lobby" (o porquê do bloqueio, o progresso e o relatório).
- `linhaDoJogador.tsx`: a linha de cada conta, com o "Trocar o e-mail" e a pergunta do "Tirar do Lobby".
- `fichaNoQuadro.tsx`: o cartão da ficha com o "Dono" (o arrasto o acha por `data-ficha`).
- `conviteDeJogador.tsx`: o convite pelo e-mail Google (nome sugerido do e-mail, PIN só com números).
- `caracterizacao.test.tsx`: o HTML da aba gravado antes de partir, fora do app.

Nenhum arquivo daqui importa `net/` (muro tela-sem-rede): o tipo do "publicou" vem de `usePastaPublicada`.
