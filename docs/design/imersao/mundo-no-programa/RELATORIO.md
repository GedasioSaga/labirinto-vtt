# O mundo que muda no programa (ideia 8): relatório para o conselho

16/12/2026, 02:19. O protótipo aprovado está em `docs/design/imersao/mundo/`. A regra fica em `client/src/regras/mundoQueMuda.ts`.

## O que entrou

- **O mestre liga.** Na ficha do pino de alavanca e na de 7 objetos (alavanca de parede e de chão, painel de alavancas, manivela de válvula, painel de válvulas, quadro de disjuntores, roda de empurrar), há uma seção "Muda o mundo". Ela tem quatro escolhas:
  - "Muda o estado": um estado da aventura, ou Nenhum.
  - "Para": o valor que o estado vai ganhar.
  - "Perguntar antes": liga ou desliga.
  - "Puxar de novo": "Volta ao que era" ou "Não faz nada (vale uma vez)".

  O que muda junto com o estado continua vindo dos estados da aventura, montados no lugar de sempre. A ficha diz isso com a frase "O que muda vem de Energia Desligada, que você já monta nos estados da aventura", que o conselho pediu.
- **A jogadora puxa.** Ela toca o pino (o cartão de sempre, com "Puxar a alavanca") ou o objeto direto, como faz com um baú. A resposta é sempre a mesma: "Você puxou a alavanca". Isso vale para qualquer objeto desses, ligado ou não, e para a porta, trancada ou não. Ela nunca lê o nome do estado nem o valor.
- **O mestre decide.**
  - Com "Perguntar antes" ligado, o pedido entra em Pedidos: "Bia puxou Chave geral. Deixar mudar? Energia: Ligada → Desligada", com os botões Deixar e Recusar. Cada gatilho tem um pedido só.
  - Com "Perguntar antes" desligado, a mudança acontece na hora, e um aviso com Desfazer fica na tela por 12 s.
  - A conta é refeita com o mundo da hora do Deixar.
- **O mundo muda.** A mudança passa por `trocarEstadoDoMundo`, o mesmo caminho da troca manual, em todas as cenas carregadas. A jogadora recebe só o mundo depois da mudança, pelo recorte de sempre.
- **Correções que o conselho pediu no protótipo:**
  - A porta que a jogadora vê obedece à mudança. A jornada prova isso pelo desenho.
  - Puxar de novo não inverte a mudança. "Volta" leva ao valor de antes, guardado no gatilho; sem ele, leva à outra ponta da lista. "Uma vez" fica gasto.

## Animação

A folha de contato mostra a tela da Bia depois do Deixar, com 14 quadros entre 0,02 s e 2,65 s. A porta já está fechada no quadro de 0,25 s, bem abaixo do teto de 5 s.

## As folhas

- `folha-lado-a-lado.png`: o protótipo e três telas do programa (o mestre liga, o pedido em Pedidos, a tela da Bia com a porta trancada).
- `folha-de-contato.png`: os 14 quadros com o tempo.
- Os prints soltos são `programa-*-1280.png`, `prototipo-1280.png` e `quadro-NN.png`. Todos saem do mesmo teste, `client/e2e/mundo-que-muda-jornada.spec.ts`, rodado com `LAB_PRINTS`.

## O que ficou de fora (decisão do Claude, para caber nesta entrega)

- Os recados em texto para quem está perto ("Uma porta trancou", "A luz apagou"), o bloco "O que eles percebem" na página Aventura e o Desfazer que recolhe os recados.
- O Fingir, os conjuntos de alavancas (puzzle, "Em ordem", "Se errarem a ordem: Recomeça") e o vão da porta.
- A alavanca que volta na mão quando o mestre recusa e o gesto de 600 ms do protótipo. Hoje a resposta vem na hora.
