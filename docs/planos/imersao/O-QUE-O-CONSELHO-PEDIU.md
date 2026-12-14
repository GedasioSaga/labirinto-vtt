# O que o conselho pediu, e entra na construção

Em 14/12/2026 o dono jogou os cinco protótipos, gostou de todos e pediu para parar de fazer protótipo e construir no programa. Os protótipos ficaram como estavam, em `docs/design/imersao/`. A última volta do conselho tinha achado defeitos em quatro deles. Esses defeitos não ficam no protótipo: viram requisito da versão no programa, e o conselho confere cada um quando ela chegar (item 10 do goal: igual ou melhor que o protótipo).

Arquivo, linha e foto citados abaixo são do protótipo.

## Rotina de NPC e gente de fundo (ideias 11 e 12)

Protótipo: `docs/design/imersao/rotina/index.html`. Veredito da última volta: Não. A rotina está perto, mas na travessia o programa decide a captura antes do mestre. A Ana lê "foi pega" enquanto o cartão do mestre ainda espera a escolha, e os números de dificuldade medem essa regra errada.

- Alcançar não pode decidir a partida (docs/design/imersao/rotina/app.js:60-62, função jogada). Hoje o evento 'alcancou' já grava q.fim='pega', soma no placar e chama mostrarFim. Com o alcance, a tela do jogador mostra só 'Tomé te alcançou…' e espera. 'Foi pega' só aparece depois de Prender ou Abrir batalha, e 'Deixar escapar' deixa a partida seguir. Está pronto quando uma prova em provas.js clicar 'Deixar escapar' em 200 alcances e der 0 telas 'foi pega' e 200 partidas que continuam.
- Medir de novo a dificuldade com a regra nova (provas.js:42 conta todo alcance como 'pego'; provas.js:78 clica em 2,5 s). O robô do mestre passa a decidir com atraso de gente, entre 5 e 15 s, além dos 250 ms do jogador. Está pronto quando o resumo e o DESENHO.md trouxerem os novos números das três formas de andar e do grupo, ditos como 'medidos com o mestre decidindo'.
- O painel do fim conta só os olhares que a jogadora viu (app.js:59 soma todo 'flagrou'; vida.js:574 dispara o evento mesmo com o guarda fora da tela dela). Está pronto quando, em 200 partidas, o número 'Viram a Ana N vezes' for igual ao de vezes que 'Te viram' apareceu na tela dela, com 0 diferença.
- Pôr no resumo e no DESENHO.md o núcleo da ideia 11 com número, porque a prova já conta e o resumo esconde (provas.js:57 e 77-88). Entram: guardas que voltaram ao posto e os que não voltaram, segundos até voltar, e uma prova de barulho em que o guarda vai ao ponto, procura e volta à ronda. Os '6 gestos' viram contagem automática numa prova, ou a frase diz que foram contados à mão. Está pronto quando os quatro números aparecerem e puderem ser repetidos rodando provas.js.
- Nada em massa pode se perder com um clique errado. 'Voltar ao começo' (app.js:276, que limpa o Desfazer na linha 28) e 'Devolver todos' (mestre.js:230) pedem o mesmo segundo clique de 'Todos esquecem'. O Desfazer deixa de sumir em 10 s (comum.js:168-170) e fica até a próxima mudança. Está pronto quando um clique em qualquer um dos dois não mudar nada e quando o Desfazer ainda funcionar 60 s depois.
- A tela tem de se explicar sozinha. Entram uma legenda de 3 linhas no mestre (cor = jeito, hachura vermelha = área proibida, figura pequena = figurante) e figurante desenhado como gente, com cabeça e ombros e cores variadas, no lugar do oval com ponto (arte.js:168-171). Na foto 7, 'Escondida' passa a ser 'Ana, escondida'. Está pronto quando as fotos 1, 3 e 7, refeitas, mostrarem a multidão como pessoas, os nomes sem se cobrir e a legenda visível.

O que o conselho mandou cortar:
- Tirar a frase 'Te viram: a 4 casas, no claro, correndo.' da tela do jogador. Ela vira opção do mestre, desligada no começo. O jogador vê só 'Te viram'.
- Não criar o botão 'Medir esta travessia' que a E propôs: ele publicaria números da regra errada e está fora do pedido.
- Dobrar 'Sempre igual, o dia todo' e 'Testar com um boneco' para que não apareçam no primeiro olhar.

## Som pela porta (ideia 7)

Protótipo: `docs/design/imersao/som-pela-porta/index.html`. Veredito da última volta: Não, ainda não: a ideia está certa e a tela já convence, mas a página congela quando ele põe som na Galeria ou na Entrada, e a linha "Você ouve" desmente o que sai da caixa de som. São consertos pequenos; com eles, pode ir ao dono.

- A página congela ao dar som à Galeria ou à Entrada. Onde: painel.js:80 e 96; as duas salas não são o lado 'a' de nenhuma porta, 'porta.id' é lido de algo vazio e o relógio (app.js:329) morre. Conserto mais simples: tirar da ficha o botão 'Fechar a porta e ouvir', que também engana na Cisterna (tem duas portas e ele só mexe em uma). Pronto quando: cada uma das 7 salas recebe um som, troca e perde o som, só com cliques, as fichas continuam andando e o console fica sem erro.
- 'Você ouve' diz uma coisa e a caixa toca outra. Onde: fotos 1 e 6, e telas.js:172-173; a página abre com 'Tela da Ana' e 'Só a cena' acesos juntos, e a linha de baixo lista só a cena enquanto saem marteladas. Juntar os dois controles num só, com três escolhas: 'Só a cena', 'O que a Ana ouve' e 'Nada'. A página abre em 'O que a Ana ouve'. Pronto quando: em todas as escolhas, e ao trocar de Ana para Bia, a linha 'Você ouve' lista exatamente o que está tocando.
- Porta que o jogador nunca viu se anuncia, com o lado. Onde: contaDaPorta (ouvir.js:114), que só cala a passagem secreta; o programa hoje só toca porta à vista (quandoTocarSom.ts:200). Porta que a ficha nunca viu fica calada por padrão; na página Cena, junto do som das portas, o mestre pode ligar 'portas que ele ainda não viu também soam'. Pronto quando: a Ana, sem ter visto a porta do Depósito, não recebe som, texto nem lado quando o mestre a abre, e embaixo do mapa aparece 'Fica com você: Porta do Depósito (a Ana nunca viu)'.
- A regra do segredo está cortada e incompleta. Onde: ficha da Câmara selada em 1280 (foto 4), onde se lê 'não sabe da sala: nada sa'. Mostrar a frase inteira, quebrando a linha. Dizer ali quando a sala fica calada: sala escondida dos jogadores ou passagem secreta ainda não achada, qualquer uma das duas. Em 'Deixar vazar', avisar que sai o próprio som da sala, abafado, e que o ouvido pode reconhecer o coração mesmo com o texto 'Algo atrás da parede'. Pronto quando: as três frases aparecem inteiras em 1280 e 1920.
- Pausar a cena não cala a cena. Onde: pílula 'Da cena' em cima do mapa (app.js:253 e ouvir.js:132); ela mostra 'parada', mas o vento e a pedra rolando continuam. O botão tem de pausar a música e os efeitos de vez em quando, e religar os dois. Pronto quando: com as duas pílulas pausadas, espera-se um minuto e não sai nada para a Ana nem para a Bia; um clique em cada uma traz tudo de volta.

O que o conselho mandou cortar:
- Botão 'Fechar a porta e ouvir' na ficha da sala: clicar na porta no mapa já faz isso, e é ele que congela a página.
- O seletor 'A caixa de som toca' no topo: vira um controle só, junto com 'Você ouve'.
- Botão 'Menos movimento' no topo: basta seguir a preferência do computador.
- A frase 'clicou, você assume' no topo: trocar por 'Clique em qualquer coisa para parar o exemplo e mexer você mesmo'.

## O jogador muda o mundo (ideia 8)

Protótipo: `docs/design/imersao/mundo/index.html`. Veredito da última volta: Ainda não, mas falta só uma volta curta: a ideia está clara e a montagem não muda. Só que, no primeiro exemplo, a Lara lê "Uma porta trancou" e continua vendo a porta aberta, e o botão Fingir trava o puzzle e entrega que a ordem das alavancas estava certa.

- A porta na tela do jogador tem de obedecer. Na foto 8, a Lara lê 'Uma porta trancou' e a Bia lê 'Uma porta fechou', mas as duas ainda veem a porta aberta: a luz apaga e a lembrança antiga aparece por baixo (desenho.js:810-843). Conserto: a porta que a ficha VIU mudar é redesenhada na lembrança dela. Porta só ouvida e passagem secreta não entram. Pronto quando: em 'Chave geral', depois de Deixar, a Porta da cozinha aparece fechada na tela da Lara e a Porta de ferro na da Bia, e a tela do Téo não mostra nada que ele só ouviu.
- O Fingir tem de cumprir o que promete. No puzzle, o painel fica gasto e ninguém pode tentar de novo (mundo.js:254 e 829). Em 'Em ordem', errar ou recusar derruba todas as alavancas e fingir não, então o grupo descobre que acertou. Conserto: não mostrar o Fingir nesses dois casos. Nos outros, trocar o texto do botão por 'a alavanca fica puxada, nada muda' (paineis.js:331). Pronto quando: 'O puzzle religa' e 'Três em ordem' mostram só Deixar e Recusar, e, recusado o puzzle, o Téo consegue resolver de novo.
- Puxar de novo enquanto o mestre decide não pode deixar a alavanca ao contrário. Hoje o segundo puxão levanta a alavanca (mundo.js:678), o pedido continua valendo (769-773) e o Deixar apaga o prédio com ela para cima. Conserto: ao Deixar, as alavancas do pedido vão para a posição do puxão que o mestre aprovou, também no conjunto. Pronto quando: em 'Chave geral', a Lara puxa duas vezes antes da resposta, o mestre clica em Deixar, a alavanca termina embaixo, e o Desfazer devolve a alavanca e o prédio.
- A frase do topo tem de acompanhar o que está na tela. (a) Foto 2: no meio do 'Juntar', ela ainda diz 'Depois clique em Jogar', e obedecer apaga a escolha sem aviso (tela.js:368-371). Ela deve dizer o próximo clique: a coisa, o lugar ou 'Pôr na lista'. Ir para Jogar e voltar deve guardar a escolha. (b) Foto 5: se chega um pedido novo no meio de um caso guiado, a frase deve falar do pedido e só depois retomar o guia (tela.js:169). Pronto quando: a Dora continua escolhida depois de ir a Jogar e voltar, e na cena da foto 5 o topo fala do Téo.
- Dizer de onde vem a lista. Na foto 1, as 14 linhas já nascem marcadas e nada explica por quê. Pôr uma frase curta em cima da lista do Montar, quando a alavanca muda um estado: 'Esta lista vem da Energia Desligada, que você já monta nos estados da aventura. Aqui você só tira ou junta.' Pronto quando: a frase aparece na Chave geral, acompanha o valor escolhido (Emergência, Ligada) e some na alavanca que não muda estado nenhum.

O que o conselho mandou cortar:
- 'O que eles percebem' na ficha de cada alavanca: os três ajustes valem para o prédio todo, e o dono vai achar que muda só aquela. Tirar da ficha e pôr na página Aventura.
- 'Se errarem a ordem: Só não conta' (paineis.js:103): é ajuste fino de puzzle. Deixar fixo em 'Recomeça', que é o que o resto da página já conta.
- 'ficam para a ideia 11' (foto 2): numeração interna dentro da tela. Deixar só 'Aqui é só um lugar, sem horários.'
- 'ninguém foi avisado' no cartão Desfeito (paineis.js:355): confunde, porque os recados somem da tela. Trocar por 'os recados dessa mudança saíram da tela deles'.

## A vista do jogador: retrato do prédio, lado de fora e olhar para baixo (ideias 3, 4 e 5)

Protótipo: `docs/design/imersao/vista/index.html`. Veredito da última volta: Ainda não: a ideia das três abas já convence, mas a tela do mestre diz que o segredo está guardado quando não está. Conferi no código: o contorno de Olhar para baixo marca menos do que a Bia vê, e o aviso do andar secreto se cala com nomes como SUB, SOLO ou N07. Fico com o Contrário e, nos nomes e na altura do prédio, com o Expansionista. A volta 3 é curta: só os itens abaixo, sem redesenhar.

- CONTORNO VERDADEIRO (Olhar para baixo, mapa do andar de baixo do mestre; baixo.js: desenharAbertura encolhe o fundo a 60%, mas contorno() desenha em tamanho cheio). Manter a linha do encaixe e pintar em volta dela a área que dá para ver de qualquer ponto permitido em 'De onde a ficha vê', não só de onde a Bia está, com a legenda 'Daqui os jogadores podem ver'. Pronto quando: em Baixa, Média e Alta, nas duas aberturas e com a ficha em toda a volta, nada fora da área pintada aparece na tela da Bia; e a brasa da foto 8 fica dentro da área.
- CONSERTO DO SECRETO IGUAL PARA TODOS (Retrato, situação 'Secreto no meio'). Hoje, depois de 'Trocar os nomes', a Bia lê 3 e o Caio lê 4 no mesmo andar, e a conversa por voz entrega o segredo. O botão do aviso passa a ser 'Mostrar sem números', valendo para os três. O verde 'nem sinal dele' vira 'Os números não entregam. Confira a emenda do desenho na tela ao lado'. Pronto quando: um clique no aviso e, trocando em 'ver como' entre Bia, Caio e Nina, nenhum vê número e nenhum texto garante que o desenho esconde o andar.
- NOMES E ALTURA DE PRÉDIO DE VERDADE (Retrato; retrato.js: nivelDe só entende '3', 'T', 'S' e 'B1', e MAX_ANDARES é 12). O programa de hoje usa nomes de até 4 letras, como SUB, SOLO e N07: o aviso e o 'sem número' têm de entender esses nomes, e o limite sobe para 20. Criar a situação pronta 'Prédio alto', com 13 andares inventados (SUB, SOLO, N01 a N11) e um secreto no meio. Pronto quando: nela o aviso aparece em vermelho (pula de N06 para N08), o conserto funciona e os 13 nomes se leem sem encavalar nas duas telas, em 1280 de largura.
- IMAGEM DO DONO SEM SE PERDER (Retrato, 'Enviar a minha' e 'Ajustar a imagem no quadro'). Hoje a imagem nasce com 4 faixas genéricas, as divisas somem durante o ajuste e, na foto 3, o 'T' caiu na estrada. A imagem enviada deve nascer com os mesmos andares e nomes do prédio que estava aberto; as divisas ficam à vista durante o ajuste; e o 'Pronto' diz 'Agora arraste cada linha até o andar dela'. Pronto quando: em 'Prédio alto', enviar uma imagem traz os 13 nomes sem digitar nada, e as linhas seguem visíveis do começo ao fim do ajuste.
- REGRA ENTRE AS ABAS (Olhar para baixo, em 'Qual andar fica embaixo'). Falta dizer o que acontece quando a sacada dá para um andar que ninguém visitou ou que é secreto. Regra: ver de cima não conta como visitar, e o retrato continua em fumaça. Escrever isso em uma linha no painel e marcar a Adega como andar secreto. Pronto quando: escolher a Adega mostra em vermelho 'Este andar é secreto: pela abertura os jogadores vão vê-lo', e voltar para o Salão apaga o aviso.
- A PERGUNTA QUE ELE TEM DE RESPONDER (Olhar para baixo, ao lado de 'Imagem parada' e 'Ao vivo'). 'Desenha dois mapas' não ajuda quem não programa. Dizer o que muda na mesa: parada = cenário bonito, nunca mostra quem está lá; ao vivo = mostra o guarda andando, pesa mais no computador do jogador. Trazer do rodapé para ali que o programa já faz isso entre pisos da mesma cena, e que a novidade é entre cenas diferentes. Marcar uma das duas como 'Recomendado', com o motivo em uma linha. Pronto quando: as duas frases, a recomendação e o motivo aparecem sem rolar o painel em 1280 de largura.

O que o conselho mandou cortar:
- O modo 'Sem pulo' em 'Nomes na tela do jogador' e o botão 'Trocar os nomes na tela do jogador': renumerar só para quem não achou cria outra pista. Ficam 'Iguais aos seus' e 'Sem número'.
- A frase verde 'Ninguém vai tentar pisar', no Lado de fora: o programa só confere os ajustes, não a imagem. Trocar por 'Os ajustes estão bons. Confira na tela da Bia'.
- As palavras 'Abismo' e 'Escolhido' no painel de Olhar para baixo: usar só 'Abertura'.
- Não entram nesta volta: nome de andar com mais de 4 letras (o programa de hoje já limita a 4), 'usar a paisagem no prédio inteiro' e Desfazer. Os dois últimos ficam anotados para a construção.

## Tiro de canhão (ideia 18)

Protótipo: `docs/design/imersao/canhao/index.html`. O conselho aprovou depois da conferência dos seis consertos (14/12). Entram na construção:
- O pedido do dono (14/12 14:46): o canhão visto de cima que saiu "muito estranho" (corpo redondo e boca grande virada para quem olha, sobre estrado com dois parafusos dourados) é redesenhado para ler como canhão visto de cima. O resto ele aprovou.
- Achado da conferência: o aviso em faixa do canhão inimigo era desenhado na tela da jogadora mesmo quando ela não vê o canhão. Ela só vê o pedaço da faixa que cai na luz dela.
- Achado da conferência: o tiro marcado "Não valeu" não mostra mais "Desfazer o tiro" na carta do mestre.
- Achado da conferência, de propósito no protótipo e a decidir na construção: o canhão órgão ignora o tremor do painel na queda.

## O mundo que muda: pedido do dono

"sobre esse prototipo da Alavanca, coloque o pino, mas tambem coloque objetos podem fazer fazer isso, existem varios objetos que servem para isso." Quem dispara a mudança pode ser o pino de alavanca e também objetos do mapa (alavanca de parede, roda de válvula, painel, disjuntor, manivela).
