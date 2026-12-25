# Prelúdio: linha do tempo, fluxograma e teia de personagens (25/12/2026)

O dono: "no preludio seria legal ter tipo um linha do tempo, e desse para fluxogramas, além disso conexões entre personagens e afins."

## O que já existe, e ele não achou

- **Linha do tempo**: página própria no menu do lado, com eras e eventos por campanha, e "O que aconteceu" da sessão põe eventos nela.
- **Ligações**: arrastar uma seta de um cartão ao outro no quadro pergunta o tipo ("aliado de", "inimigo de", "família de", "mentor de", "deve favor a", "mora em"...), e a ligação fica no verbete. Pode ser secreta.
- **Fluxograma**: não existe. Dá para desenhar caixas e setas soltas no quadro, sem significado nenhum para o programa.

Se ele pede o que já existe, o defeito é estar escondido ou não parecer o que é. Primeiro conferir, com foto, por que não se acha; depois construir por cima, sem criar uma segunda linha do tempo.

## 1. Linha do tempo que se lê de longe

- Hoje é uma lista. Ganha a vista de **faixa**: eventos na horizontal, na ordem, com zoom de eras até o dia; arrastar muda a data; faixas separadas por personagem, lugar ou facção.
- O evento liga a verbetes e a sessões, e abre deles. O calendário da campanha dá a data, e o "hoje" do mapa aparece na faixa.
- Dá para pôr a faixa dentro do quadro, como um cartão grande, sempre em dia.

## 2. Fluxograma da sessão

- No quadro, um modo **Fluxo**: caixas de Cena, Escolha, Encontro, Pista e Fim, que se ligam por setas com rótulo ("se confiarem no capitão"). Puxar uma seta para o vazio cria a próxima caixa. "Arrumar" alinha tudo sozinho.
- A caixa Cena liga a um mapa e abre na mesa; a Pista liga a um verbete e revela.
- Durante o jogo, marcar por onde o grupo passou: o caminho fica aceso, e o que não aconteceu, apagado. O roteiro da sessão mostra a próxima caixa.
- O que foi jogado vira evento na linha do tempo com um clique.

**Onde ele mora (DECISÃO DO CLAUDE, 25/12/2026): tela própria, na terceira aba da sessão, e não um modo do quadro.**

1. Quem nunca viu encontra cinco caixas com nome, e não quinze ferramentas de desenho: a folha vazia é uma caixa para clicar.
2. O programa precisa ler o fluxo (o caminho aceso, a próxima caixa no Livro do mestre) sem abrir o quadro nem carregar o tldraw na janela do mapa.
3. A folha usa a mesma base de gestos da Teia (`preludio/parede/controleDaVista.ts`), que já segura 200 peças e 300 fios em 60 quadros por segundo.

## 3. Teia de personagens

- Página **Teia**: todos os personagens, facções e lugares como retratos ligados por linhas, montada sozinha a partir das ligações que já existem. Cor e traço pelo tipo; a secreta, tracejada.
- Clicar num rosto traz os ligados para perto e apaga o resto. Filtro por campanha, facção e tipo. Puxar de um rosto ao outro cria a ligação, com a mesma pergunta do quadro.
- "Como a jogadora vê": só o que foi revelado, para o mestre conferir o que elas já sabem. Mandar a teia revelada para a tela delas é opção, desligada.

## Vale para os três

O oculto nunca sai, nem pelo nome nem pela seta. Uma informação, um lugar: ligação e evento continuam guardados onde estão. Cada um com a jornada só de cliques e outro agente para quebrar. Abre liso com 200 verbetes e 300 ligações.

Ordem: achar o que está escondido, a teia (os dados já existem), o fluxograma, a faixa do tempo. Depois do P7 (o quadro ao lado do mapa), ou antes, se ele preferir.
