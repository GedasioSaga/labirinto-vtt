# C1: névoa com cor, luz que pulsa e objeto que faz som

Bloco da 0.6.41. Cobre as ideias 1 e 2 do `PLANO.md`, com o acréscimo do dono: "Eu quero tambem Objetos que fazem isso que emitem som e pulsam em vermelho". A ideia 15 saiu deste bloco: o /goal de 14/12 deixou as outras ideias para depois.

## O que o dono vai perceber

1. A névoa e o gás têm cor. Em Ambiente, e no pincel, ele escolhe entre seis cores prontas ou uma cor própria.
2. A luz tem ritmo: parada, crepita, pulsa, sirene ou falha como lâmpada velha. Ele regula a velocidade e o quanto ela escurece.
3. Qualquer objeto do mapa pode brilhar, pulsar e fazer som. No painel do objeto aparecem duas chaves, "Brilha" e "Faz som". Um modelo pronto, "Alarme", liga as duas em vermelho com um clique.

## Contrato

Todo campo novo é opcional. Ausente quer dizer o comportamento de hoje, e o mapa antigo abre igual. Valor torto no arquivo sai na leitura, sem derrubar o resto.

### Névoa e gás
- `cor?: '#rrggbb'` em `NeblinaDoMapa`, `PinceladaDeNeblina`, no efeito de fumaça do mapa e na pincelada de fumaça, e em `Hazard` (o perigo que avança pelas portas).
- Cores prontas: branca, roxa, rosa, verde, cinza-escura e âmbar.
- A ficha continua legível dentro da névoa mais forte, em qualquer cor. A cor não muda a opacidade máxima de hoje.
- Duas pinceladas de cores diferentes se misturam na beira, sem linha dura.

### Luz com ritmo
- `ritmo?: { tipo: 'crepita' | 'pulsa' | 'sirene' | 'falha'; velocidade?: 'lenta' | 'media' | 'rapida'; minimo?: number; juntas?: boolean }` em `Light` (`client/src/lib/ritmoDaLuz.ts`). `minimo` vai de 0 a 100 e diz quanto sobra de luz no ponto mais fraco. Os fogos, carimbos e itens que já crepitavam têm a conta deles (`tremorDoFogo`) e não mudaram.
- Nenhum ritmo passa de 2 clarões por segundo, nem em "rápida".
- Pulsa, Sirene e Falha nascem com "Bate junto" ligado: três soltas no mesmo lugar passavam de 2 clarões por segundo. A Crepita nasce solta, porque fica acima de 50% e não escurece forte. O mestre pode soltar qualquer uma; a dica da chave avisa.
- O que bate junto só escurece nas batidas de um relógio comum, duas por segundo (`BATIDA_COMUM_MS`): o meio da descida da pulsa e da sirene, e o começo da queda da falha. Por isso luzes de ritmos e velocidades diferentes, todas de fábrica, no mesmo lugar, nunca passam de 2 clarões por segundo. O teste de regra confere todas as misturas de três luzes.
- Fica de fora dessa conta: luz solta de propósito e a Crepita com brilho mínimo abaixo de 50%. É escolha do mestre, avisada na dica.
- O ritmo sai do relógio de cada computador, a partir do id da luz. Não viaja mensagem por batida. Computador com a hora errada bate um pouco fora dos outros.
- "Menos movimento" deixa a luz parada no brilho médio.
- A luz que pulsa não pode custar mais que a que crepita: nada de refazer sombra a cada quadro.

### Objeto que brilha e faz som
- `brilho?: { cor; alcance; forca; ritmo?; desligado? }` e `som?: { fonte; volume; alcance; aCada?: { min; max }; nome?; desligado? }` no objeto do mapa (`client/src/types/mapa/objetos.ts`, leitura e padrões em `client/src/lib/brilhoESomDoObjeto.ts`).
- `fonte` é um dos dez sons prontos, gerados por código (`pronto:alarme`), ou um arquivo da biblioteca de sons de até 3 MB (`midia:<id>`). O YouTube fica de fora. O alcance é em casas, e o volume cai com a distância da ficha.
- O brilho vira luz de verdade, no meio do objeto, junto com as luzes dos itens (`lib/luzDoItem.ts`): passa pela mesma visão e pela mesma névoa.
- **O jogador só ouve o objeto que a tela dele já recebe** e que está ao alcance da ficha. Ouvir através da porta é a ideia 7, que está em protótipo e não entra aqui.
- O mestre ouve os objetos perto do meio da tela dele, pelo volume geral, e tem a chave "Ouvir neste computador".
- Cada tela mistura o que ela ouve (`lib/sons/sonsDosObjetos/`); nenhuma mensagem nova viaja. O servidor da sala libera os arquivos dos objetos que a tela leva (`net/liberacaoDosSons.ts`, até 24 por tela).
- Objeto copiado leva o brilho e o som. Objeto escondido, quebrado (virou destroço) ou apagado do mapa cala e apaga, nas duas telas.
- Teto por cena: 8 sons tocando ao mesmo tempo por tela, os mais altos, com a distância já contada (um alarme alto a duas casas passa à frente de oito baixinhos colados).
- TINGE O OBJETO (`brilho.tinge`, de 10% a 100%): no pico do brilho, o próprio objeto toma a cor dele, por um disco do tamanho do objeto que multiplica a cor (`pixi/drawLights.ts`, o mesmo desenho nas duas telas). De dia era o que faltava: o halo sozinho era um rosado no chão. À noite o mapa de luz já tinge, e o disco sai. O "Virar alarme" e o primeiro "Brilha" nascem com Pulsa, mínimo 0% e tinge 80%.
- O Alarme e a Sirene prontos crescem junto com a luz deles: o laço começa na mesma fase da Pulsa e da Sirene que batem junto (`inicioDoLaco`).

## Segurança do recorte
- A cor da névoa, o ritmo da luz e o brilho do objeto só vão ao jogador junto com a névoa, a luz ou o objeto que ele já receberia.
- O nome do arquivo de som não vai ao jogador. Vai o que o transporte de sons de hoje já manda.

## Como sabemos que ficou pronto
1. Mapa salvo na 0.6.40 abre igual, e mapa novo aberto na 0.6.40 não perde o resto da cena.
2. Testes de regra: no máximo 2 por situação (leitura do campo, recorte do jogador, ritmo no relógio).
3. Teste da campanha inteira verde.
4. Uma jornada só de cliques: pintar gás roxo, ligar a sirene numa luz, pôr o "Alarme" num objeto, e a jogadora vê e ouve.
5. Passeio num mapa grande com 20 luzes pulsando: 95% dos quadros abaixo de 20 ms.
6. Conselho olha as telas e o pedido literal.

## Andamento
- **Parte 1, névoa e gás com cor: aprovada pelo conselho na 4ª volta, 14/12 13:35.** As três primeiras negaram: piso pintado no lugar de gás, bola de chão limpo em volta da ficha, gás que tapava baú e porta a 2 casas. Receita para ver as duas cores juntas: perigo Fumaça na cor Rosa na sala e Fumaça do clima na cor Roxa no mapa inteiro, a partir de 50% de intensidade.
- **Parte 2, luz com ritmo:** o conselho negou a 1ª volta (14/12 13:55): a Crepita quase não se via nem se ajustava, e várias sirenes soltas podiam piscar rápido demais. Consertado: a Crepita ganhou Velocidade, Brilho mínimo e "Bate junto"; a sirene nasce batendo junto; o "?" do Ritmo aparece em todos.
- A 2ª volta (14/12 14:27) negou de novo, por pouco: a Falha tinha o mesmo risco e ninguém mediu. Medido: três Falhas soltas na rápida davam 2,03 clarões por segundo, e a pior mistura de fábrica chegava a 4. Consertado pela raiz, com o relógio comum acima. Também: o botão escolhido não fica mais cinza com o mouse em cima (vale para todos os botões desse tipo no painel), e a conta da jornada não tem mais a folga de meia volta.
- **Parte 2 aprovada pelo conselho na 3ª volta, 14/12 14:46.** Ajustes que não impediam, feitos: a dica da Falha diz que, batendo junto, as falhas caem juntas como um circuito só; a Crepita solta abaixo de 50% mostra um aviso fixo; a jornada lê a cor do botão escolhido com e sem o mouse em cima.
- Parte 3, objeto que brilha e faz som: o conselho negou a 1ª volta (14/12 14:39). De dia o baú continuava marrom e o pulso era um rosado; a Sirene estalava na emenda; faltavam a foto do "Virar alarme" e as provas do contrato (vinte objetos num mapa grande, objeto escondido ou quebrado, mapa antigo, teto de 8). Consertado: "Tinge o objeto"; a troca de tom da Sirene agora é suave também na emenda; testes de regra para os quatro itens do contrato; a jornada mede o vermelho no próprio baú.

## Limites que o dono precisa saber
- O arquivo de som da biblioteca não viaja com o mapa para outro computador; os sons prontos viajam, porque são feitos por código.
- A TV da mesa ouve os objetos perto das fichas do grupo. A Visão de jogador toca só os sons prontos.
- Quem não vê o objeto não o ouve. Ouvir atrás da porta é o protótipo "som pela porta".
- À noite, na tela do mestre, a luz vermelha sai mais rosada e apagada do que na dos jogadores, porque o mestre enxerga o mapa claro.

## Decisões do Claude
- A ideia 2 vira três ritmos, não um campo livre: cobre sirene, batida e lâmpada velha sem tela complicada.
- O som do objeto é separado do som do lugar (ideia 6). Os dois vão usar o mesmo tocador, para não brigarem depois.
