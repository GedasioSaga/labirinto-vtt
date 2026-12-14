# Rotina de NPC e gente de fundo no programa (0.6.42)

O dono jogou o protótipo em 14/12/2026, disse "adorei tudo" e às 11h02 autorizou: "Sim pode construir". Começa depois da 0.6.41. O protótipo é `docs/design/imersao/rotina/index.html`; o desenho e os números estão no `DESENHO.md` da mesma pasta. Este arquivo diz a ordem, a prova e o que não pode quebrar.

## O que ele mais gostou

A gente de fundo, "só para dar imersão". Por isso ela vem logo depois da medida de peso, e o desenho dela tem de ficar igual ou melhor que o do protótipo.

## Ordem

| Etapa | Entrega | Pronto quando |
|---|---|---|
| R0. Peso | 80 pessoas de fundo, 30 NPCs e 5 jogadores andando no programa, sem acabamento | mestre e jogador com 95% dos quadros em até 17 ms, nenhuma tarefa de 200 ms, no máximo 5 envios por segundo, e o tamanho de cada envio anotado |
| R1. Gente de fundo | camada própria (não são fichas), quantidade por sala, hora do dia, susto, "falo com aquele ali"; desenho com passo, roupa do lugar, luz e sombra do mapa | o conselho compara com o protótipo lado a lado: igual ou melhor |
| R2. Jeitos e o dia de cada um | arrastar Guarda, Trabalhador, Vendedor, Morador ou Bicho; palpite do lugar; Dia, Tarde e Noite | guarda completo em até 6 gestos, por cliques, no programa |
| R3. Barulho e olhos | onda que respeita parede e porta, suspeita de 0 a 100 por jogador | os números da seção 3 do `DESENHO.md` em teste de regra |
| R4. Guarda completo e alarme | investiga, flagra, corre atrás, procura, volta; alarme em qualquer peça; luta e pausa | 200 perseguições: 0 parede atravessada, 0 guarda preso, todos voltam ao posto |
| R5. Furtividade do jogador | anel do passo, medidor, pedra, esconderijo, fôlego; ligada por cena | robô de 0,25 s: com cuidado 70% ou mais, andando direto de 35 a 60%, correndo reto até 15% |

Se o R0 não passar, diminui a quantidade ou muda o jeito de enviar, e o dono fica sabendo antes do R1.

## Não pode quebrar

- O jogador nunca recebe jeito, ronda, estado, suspeita, número de pessoas na cena nem nada de sala secreta. A gente de fundo passa pelo mesmo recorte de visão das fichas.
- Ficha antiga e ronda antiga continuam iguais até o mestre clicar em "Passar para o dia dele". Todo campo novo é opcional.
- Nada começa luta nem causa dano sozinho.
- Posição de gente de fundo não entra no desfazer nem no arquivo do mapa a cada passo.
- A regra mora em `client/src/regras/` e a cabeça em `client/src/lib/vida/`, com até 1.000 linhas por arquivo.
- Cada efeito é opção de liga e desliga, com valor (regra do dono).
- Recurso que toca dado do grupo entra no teste da campanha inteira.

## Decisões pelo recomendado, até o dono dizer outra coisa

1. O guarda corre sozinho atrás de quem flagrou. "Me pergunta" é uma das opções da ficha.
2. O fôlego vale sempre na cena com furtividade: foi a única regra que bateu as três metas do robô.
3. A furtividade começa desligada, e o mestre liga em cada cena.

## Antes do R1

O conselho ainda vai julgar o protótipo. O que ele apontar entra aqui, e a arquitetura (onde cada parte mora e o que vai pela rede) sai do `arquiteto-solucoes` com os números do R0 na mão.
