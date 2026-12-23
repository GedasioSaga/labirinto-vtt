# Mesa de alquimia: o desenho

Pedido do dono em 22/12/2026, com a primeira versão reduzida por ele a duas poções: "Por enquanto de só para fazer Porção de Cura e Antidoto, depois vamos trabalhar em todas as combinações".

**Estado:** segunda versão do protótipo. O dono jogou a primeira e respondeu: "não conseguir passar nenhuma vez, coloque um botão de ver como é". Nada disto está no programa ainda. O plano de encaixe está em `ENCAIXE.md`, os ícones em `ICONES.md`, e as combinações guardadas para depois em `COMBINACOES-RASCUNHO.md`.

## As duas poções

| Poção | Ingredientes | Preparo | Efeito |
|---|---|---|---|
| Antídoto | Raiz Purifica + Lírio Amarelo | Moer a raiz, extrair o lírio, misturar | Tira a condição Envenenado |
| Fórmula de Recuperação | Flor Vitalis + água | Extrair a flor, misturar com a água | Cura 150 de vida |

Nome, ingredientes e números são do dono. As duas são conhecidas desde o começo, e a mochila só mostra os quatro ingredientes delas.

**Veneno de potência média** é o Envenenado de fábrica. O programa tira condição pelo nome exato: um veneno mais forte é uma condição que o mestre cria com outro nome, como `Veneno Forte`, e o Antídoto não a tira.

## Como se joga

1. O personagem chega à mesa. A bancada se lê como conta: prato mais prato igual a frasco.
2. Ele põe os dois ingredientes nos pratos, clicando, arrastando ou tocando a receita no livro. O frasco que vai sair aparece no fim da conta, com o efeito escrito em cima. Dois que não combinam dizem isso na hora, e nada se gasta.
3. Ele prepara com as mãos, uma etapa por vez. Toda etapa abre **parada**: a ferramenta já segue a mão, e o relógio e os perigos só andam depois que ele aperta. Dá para ler sem pressa. Trocar de janela para tudo de novo.
4. Uma dica fica na tela a etapa inteira. No Fácil e no Normal ela muda com o que a mão faz: "Redemoinho fraco, empelota: dê mais voltas", "Chiou: solte o botão!".
5. A etapa que dá certo termina com uma palavra (Cristalino ou Limpo) e segue sozinha. A que falha (Turvo ou Sujo) **espera**: diz em uma frase o que houve e o que fazer, com "Tentar de novo", "Ver como é" e "Seguir assim".
6. Sai o frasco, com a qualidade e o efeito. O Antídoto leva uns 36 segundos de mão, e a Fórmula, uns 26.

### Ver como é

Botão na bancada, em cada etapa e no aviso de falha. Uma mão desenhada joga a etapa do começo ao fim, na mesma tela, com as regras e os números da dificuldade escolhida. Não é vídeo: ela joga na mesma simulação, por um caminho certo, em ritmo calmo. A cena para um instante e mostra uma frase na hora de cada gesto: "segure e esfregue", "este é o caroço, desvie", "abriu: segure para despejar", "chiou, solte". Dá para pular e ver de novo. No fim, "Agora eu" recomeça a etapa do zero.

Da bancada, mostra o preparo inteiro da poção que está nos pratos. Ver não gasta ingrediente nem conta como tentativa, em qualquer dificuldade. Receita nova na tabela já nasce com demonstração.

### Os três gestos

| Gesto | O que a mão faz | O erro, e como ele avisa |
|---|---|---|
| Moer | Segura e esfrega o pilão nos pedaços. Parado não mói. | Caroço esmagado amarga o pó. Ele estala, treme e mostra a rachadura. No Fácil, um caroço não estraga a etapa; no Normal e no Difícil, estraga. |
| Extrair | Leva o frasco até os pingos limpos dos três bicos do alambique. | Pingo turvo suja o extrato. A cor e os grumos aparecem enquanto ele incha no bico, antes de cair. |
| Misturar | Gira para abrir o redemoinho e segura para despejar. Volta grande, pequena ou fora do centro vale igual. | Redemoinho fraco empelota, e a bola pequena desmancha se ele seguir girando. Quando a mistura chia, é soltar e seguir girando: a borda acende antes. |

Nenhum é apertar na hora certa, repetir sequência ou parar uma barra. Em cada um, a ganância é que estraga.

### O que sai no frasco

A pureza é metade a média das etapas e metade a pior delas. Ela aparece também na cor do líquido, o tempo todo.

| Qualidade | O que muda |
|---|---|
| Obra-prima | Os mesmos números, e rende dois frascos |
| Boa | O efeito inteiro |
| Fraca | A Fórmula cura 75. O Antídoto continua tirando o veneno, mas gasta a Ação Completa |
| Borra | Não sai frasco, e nada é gasto |

## Regras de mesa

- **Gasto:** só com o frasco pronto. Largar no meio (Esc), ver como é, tentar de novo ou cair da sala não custa nada.
- **Vários na mesma mesa:** cada um prepara o seu, ao mesmo tempo, com os ingredientes da própria mochila.
- **Dentro e fora da batalha:** as duas poções se usam sempre. A mesa fica fechada durante a batalha.
- **O mestre controla:** dificuldade (Fácil, que é a de abertura, Normal ou Difícil), jogar o preparo ou a poção sair Boa na hora, quais receitas a mesa aceita e, no Acervo, o efeito e o número de cada poção.

## Pronta para crescer

Receita é uma linha de tabela: nome, ingredientes, gesto de cada um, efeito com número e o ícone do frasco. Ingrediente é outra linha. O número de pratos, os gestos usados, o livro e a mochila saem da tabela. Foi provado com uma terceira linha, o Gás Paralisante: ela virou receita jogável, com o gesto de ferver, sem mudar mais nada.

## Por que ele não passou

O ponteiro estava certo e segurar não se perdia: 9 combinações de tela e zoom, abertas pelo arquivo, com o rato andando sem pular. O defeito estava na regra e no que a tela não dizia.

1. **Misturar dava zero para mãos boas.** Só valia girar entre meia volta e uma volta e meia por segundo, em torno do centro da tigela, e a tela não dizia isso. Fazendo todo o resto certo, uma volta a cada 1,5 segundo dava nota 0,02. Duas voltas por segundo davam 0,00. Círculo pequeno fora do centro dava 0,00. Uma etapa em zero vira Borra, seja o resto como for.
2. **O tempo não tinha folga.** Misturar perfeito levava 13,2 dos 14 segundos. Moer levava 7,4 segundos só de esfrega, em 9,5.
3. **A instrução sumia no clique que ligava o relógio**, e a etapa que falhava passava sozinha em menos de 2 segundos.
4. **Em janela baixa a página rolava**, e na tela de 1280 x 720 com zoom de 125% ou 150% o botão Preparar ficava fora da janela.
5. **O robô não era gente.** Já sabia as regras. O perfil iniciante, posto na versão que ele jogou, passa 0 em 1.000 preparos.

## Provas do protótipo

Três pessoas de mentira, com semente fixa. **Iniciante:** 450 ms de atraso, mira ruim, não repara em um terço dos caroços e, na primeira tentativa, não reconhece o chiado. **Bom:** 220 ms, mira firme. **Médio:** o meio exato entre os dois, em todos os números. Foram 500 preparos de cada poção, e só a primeira tentativa de cada etapa conta.

| Quem joga | Poção boa ou melhor | Meta | Antídoto | Fórmula | Com até 3 tentativas por etapa |
|---|---|---|---|---|---|
| Iniciante no Fácil | 92,0% | 80% ou mais | 94,6% | 89,4% | 100% |
| Iniciante no Normal | 54,6% | 45 a 65% | 44,8% | 64,4% | 92% |
| Médio no Normal | 86,5% | 70 a 90% | 74,4% | 98,6% | 99% |
| Médio no Difícil | 45,3% | 35 a 60% | 42,4% | 48,2% | 78% |

A meta vale para as duas poções juntas. No Normal, o Antídoto fica bem mais difícil que a Fórmula, porque só ele tem o pilão.

- **Quem não joga não ganha:** mão parada, botão sempre apertado, ou girar e apertar sem parar dão 0% de poção boa nas três dificuldades.
- **Movimento:** 18 de 18 propriedades. O pingo mostra se é turvo 1,0 s antes do frasco no Fácil (0,9 no Normal, 0,8 no Difícil). O chiado avisa 0,8 s antes (0,5 e 0,4).
- **Ver como é:** a mão tira nota cheia nas três etapas, nas três dificuldades. No Fácil, a demonstração leva 15 segundos em Moer, 25 em Extrair e 20 em Misturar.
- **Jornada só de cliques, arrasto e teclado:** 28 de 28. Inclui ler sem pressa, ver, ver de novo, pular, "Agora eu", falhar, tentar de novo, largar sem gastar, e as duas poções até o frasco.
- **Janela:** 1280, 1536 e 1920 de largura, com zoom de 100, 125 e 150%, aberto pelo arquivo. Tudo cabe, e o desenho fica debaixo do ponteiro (erro menor que 1 px).
- **Quadro:** 16,8 ms no p95, no jogo e na demonstração. A tarefa mais longa levou 69 ms (o limite é 200).
- **Som:** o mesmo da primeira versão (-18,4 LUFS, pico de -3 dBTP, sem corte nem clique). Medir não é ouvir.

**O que as provas não dizem:** se é gostoso, se o som cansa, e se os três perfis parecem com alguém. Só o dono jogando diz.

## Decisões do Claude

São propostas. O dono muda qualquer uma.

1. "Tentar de novo" não tem limite nem custo, em qualquer dificuldade. Por isso os números contam só a primeira tentativa.
2. Uma etapa falha quando sai Turva ou Suja. "Seguir assim" aceita o resultado e continua.
3. A partida da demonstração não é a mesma que a pessoa joga depois: os pedaços e os pingos mudam de lugar.
4. No Difícil a dica não muda com a mão. Fica só a frase da etapa.
5. A água é um item da mochila, gasto como os outros.
6. Obra-prima rende dois frascos em vez de aumentar o número.
7. Antídoto fraco ainda tira o veneno, mas gasta a Ação Completa.
8. Borra não gasta nada.
9. Mesa fechada durante a batalha.
