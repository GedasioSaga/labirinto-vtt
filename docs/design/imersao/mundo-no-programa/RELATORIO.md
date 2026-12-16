# O mundo que muda no programa (ideia 8): relatório para o conselho, volta 2

16/12/2026. O protótipo aprovado está em `docs/design/imersao/mundo/`. A regra fica em `client/src/regras/mundoQueMuda.ts`. A volta 1 está no histórico do git (f721b9abe).

## O que a volta 2 consertou

1. **Os recados de quem viu ou ouviu** (foto 8). Depois do Deixar, cada jogadora recebe só o que as fichas dela perceberam:
   - viu a porta abrir ou fechar (a porta estava na luz dela antes da troca): "Uma porta trancou.", "Uma porta abriu.", "Uma porta fechou.";
   - só ouviu (até 6 casas em linha reta, como o "Ouvem portas até 6 casas" do protótipo): "Você ouve uma tranca.", "Você ouve uma porta abrir.", "Você ouve uma porta bater.";
   - está no raio de uma luz que apagou ou acendeu: "A luz apagou.", "A luz voltou.";
   - quem puxou continua lendo "Você puxou a alavanca", a resposta de sempre.

   O recado nunca traz o nome do estado, o valor nem qual porta. Passagem secreta, zona e pino nunca viram texto. O teste de vazamento (`net/hostSession.mundoQueMuda.test.ts`) confere agora a Lara, que vê a porta, e o Caio, que só ouve a porta escondida atrás de um biombo.
2. **O Desfazer recolhe os recados.** O recado sai da tela e do caderno de cada jogadora que o recebeu (mensagem `notes.recolher`). O aviso diz "Os recados dessa mudança saíram da tela deles", a troca de texto que o conselho pediu.
3. **O pedido conta o que muda** (foto 4). A linha em Pedidos diz "Energia: Ligada → Desligada · 2 coisas mudam". O botão "Ver a lista (2)" abre a lista na mesma linha, sem tela nova. A lista vem dos estados da aventura (a mesma troca do painel de estados, em todas as cenas carregadas): "Porta entre Salão e Cozinha tranca · Porta entre Entrada e Salão fecha". Quando a troca tranca a única saída de alguém, a linha avisa: "Téo fica presa na Cozinha". Porta só fechada não prende, porque abre com a mão.
4. **As provas na tela da jogadora:** a folha de contato começa com um quadro de ANTES: pelo vão aberto a Lara vê o chão da Cozinha, cinza e aceso. Do primeiro quadro depois do Deixar (0,00 s) em diante esse chão fica escuro: a porta fechou. Os 9 quadros de depois são iguais, porque a troca é na hora, sem animação da folha. A porta fechada se reconhece pelo escuro além do vão; o desenho da folha no vão quase não muda. A folha dos recados traz ainda a Bia tocando a Chave geral ("Você puxou a alavanca") e as duas jogadoras em salas diferentes, cada uma com o seu recado, ao lado da foto 8.
5. **"Liga a: Nenhuma"**: a ajuda não fala mais de abrir ou fechar uma porta que não existe. Ela diz "Sem porta nem água. Para mudar um estado da aventura, use "Muda o estado" logo abaixo." A frase "O que muda vem de Energia Desligada…" é o balão do "?" da linha "Para": abre quando o mestre para o ponteiro em cima (print `programa-mestre-liga`). O print rolado mostra a seção até "Puxar de novo", com o balão fechado e a ajuda "Sem porta nem água" inteira.
6. **O aviso do Desfazer diz quem puxou:** "Energia: Ligada → Desligada, da Bia".

## As folhas

- `folha-recados.png`: a foto 8 do protótipo; a Bia tocando a Chave geral ("Você puxou a alavanca"); a tela da Bia ("Uma porta trancou.") e a do Caio ("Você ouve uma tranca."); e as duas depois do Desfazer, sem recado (na da Bia a porta abriu de novo).
- `folha-lado-a-lado.png`: a foto 4 do protótipo; o pedido com a conta, o preso e a lista aberta; o balão "O que muda vem de Energia Desligada…"; a ficha rolada até "Puxar de novo"; o aviso "Energia: Ligada → Desligada, da Bia." com Desfazer; e o Desfeito.
- `folha-de-contato.png`: o quadro de antes e 9 quadros depois do Deixar (0,00 s a 2,04 s), recortados perto da porta, com o tempo.
- Os prints soltos são `programa-*-1280.png`, `prototipo-1280.png` e `quadro-00.png` a `quadro-09.png`. Todos saem do teste `client/e2e/mundo-que-muda-jornada.spec.ts`, rodado com `LAB_PRINTS` (passou em 27,9 s em 16/12/2026).

## O que as imagens mostram e merece olho

- A troca é na hora: a folha da porta não anima, só o chão além do vão escurece.
- O aviso do preso é sempre no feminino: "Téo fica presa na Cozinha".
- Depois da tranca, a Bia ainda vê "Espiar pela porta" e "Trancar deste lado" na porta: o menu dela não sabe que a porta já trancou.
- O recado chega com o título "Recado do mestre", embora venha do mundo.

## O que ficou para depois (já no PEDIDOS)

O Fingir, o gesto de 600 ms, a alavanca que volta na mão, o vão da porta, os conjuntos ("Em ordem", "Recomeça"), o "Ver como fica", o painel de Cenas e o bloco "O que eles percebem" na Aventura.
