# Mesa de alquimia: o desenho

Pedido do dono em 22/12/2026, com a primeira versão reduzida por ele a duas poções: "Por enquanto de só para fazer Porção de Cura e Antidoto, depois vamos trabalhar em todas as combinações".

**Estado:** protótipo para o dono jogar. Nada disto está no programa ainda. O plano de encaixe está em `ENCAIXE.md`, os ícones em `ICONES.md`, e as combinações guardadas para depois em `COMBINACOES-RASCUNHO.md`.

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
3. Ele prepara com as mãos, uma etapa por vez, com uma frase curta antes de cada uma.
4. Cada etapa termina com uma palavra (Cristalino, Limpo, Turvo ou Sujo) e o motivo do erro: "2 caroços amargaram o pó".
5. Sai o frasco, com a qualidade e o efeito. O Antídoto leva uns 37 segundos de mão, e a Fórmula, uns 27.

### Os três gestos

| Gesto | O que a mão faz | O erro, e como ele avisa |
|---|---|---|
| Moer | Segura e esfrega o pilão nos pedaços. Parado não mói; rápido demais escorrega. | Caroço esmagado amarga o pó. Antes de quebrar ele estala, treme e mostra a rachadura. De raspão, ele só rola. |
| Extrair | Leva o frasco até os pingos limpos dos três bicos do alambique. | Pingo turvo suja o extrato. A cor e os grumos aparecem enquanto ele incha no bico, antes de cair. |
| Misturar | Gira para abrir o redemoinho e segura para despejar. | Redemoinho fraco empelota, forte demais respinga. Quando a mistura chia, é soltar e seguir girando: a borda acende antes. |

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

- **Gasto:** só com o frasco pronto. Largar no meio (Esc) ou cair da sala não custa nada.
- **Vários na mesma mesa:** cada um prepara o seu, ao mesmo tempo, com os ingredientes da própria mochila.
- **Dentro e fora da batalha:** as duas poções se usam sempre. A mesa fica fechada durante a batalha.
- **O mestre controla:** dificuldade (Normal ou Difícil), jogar o preparo ou a poção sair Boa na hora, quais receitas a mesa aceita e, no Acervo, o efeito e o número de cada poção.

## Pronta para crescer

Receita é uma linha de tabela: nome, ingredientes, gesto de cada um, efeito com número e o ícone do frasco. Ingrediente é outra linha. O número de pratos, os gestos usados, o livro e a mochila saem da tabela. Foi provado com uma terceira linha, o Gás Paralisante: ela virou receita jogável, com o gesto de ferver, sem mudar mais nada.

## Provas do protótipo

Robô que joga como gente: 250 ms de atraso, tremor, distração e leitura errada de vez em quando, com semente fixa. Foram 500 preparos de cada poção em cada dificuldade.

| | Normal (meta 70 a 90%) | Difícil (meta 40 a 65%) |
|---|---|---|
| Antídoto sai Bom ou melhor | 86,2% | 50,8% |
| Fórmula de Recuperação sai Boa ou melhor | 85,0% | 58,8% |
| As duas juntas: obra-prima, boa, fraca, borra | 8,0 / 77,6 / 14,2 / 0,2% | 0,5 / 54,3 / 44,7 / 0,5% |

- **Quem não joga não ganha:** mão parada, botão sempre apertado ou girar e apertar sem parar dão 0% de poção boa.
- **Movimento:** 12 de 12 propriedades. O pingo mostra se é turvo 0,8 s antes de chegar ao frasco, o chiado avisa 0,38 s antes (0,32 s no Difícil), e sempre dá tempo de sair de um pingo limpo e pegar o seguinte.
- **Quadro:** 16,8 ms no p95 durante a jornada, e a tarefa mais longa levou 134 ms (o limite é 200).
- **Jornada só de cliques, arrasto e teclado:** as duas poções do começo ao frasco, largar no meio sem gastar, combinação que não reage, fechar e abrir de novo.
- **Som:** -18,4 LUFS, pico de -3 dBTP, sem corte nem clique. Medir não é ouvir.

**O que as provas não dizem:** se é gostoso, e se o som cansa. O robô nunca esmaga um caroço, então só gente vai dizer se esse perigo é justo.

## Decisões do Claude

São propostas. O dono muda qualquer uma.

1. A água é um item da mochila, gasto como os outros.
2. Obra-prima rende dois frascos em vez de aumentar o número.
3. Antídoto fraco ainda tira o veneno, mas gasta a Ação Completa.
4. Borra não gasta nada.
5. Mesa fechada durante a batalha.
