# Imersão: 17 ideias para o mapa viver

Pedido do dono em 14/12/2026 às 07h55, em resposta à lista de ideias que ele pediu. O texto literal está em `PEDIDOS.md`. Cada número aqui é o número da lista dele.

Regra dele para tudo: **sempre passar pelo conselho**, para ver se está bom o bastante e se falta alguma coisa. Faltou, volta e ajeita.

## O que ele escolheu

| Nº | Ideia | Ordem dele |
|---|---|---|
| 1 | Névoa e gás com cor | construir |
| 2 | Luz que pulsa | construir, **e também objetos** que emitem som e pulsam em vermelho |
| 3 | Retrato do prédio para o jogador, com "vocês estão aqui" | protótipo primeiro |
| 4 | O lado de fora: paisagem além da borda | protótipo primeiro |
| 5 | Olhar para baixo: o andar de baixo no buraco | protótipo primeiro |
| 6 | O lugar tem som | construir **um sistema completo**: som da cena que começa sozinho, música ambiente por padrão, efeitos que tocam de vez em quando do jeito que ele configurar, e troca na hora |
| 7 | Som que vaza pela porta | protótipo primeiro, com a tela de configuração |
| 8 | O jogador muda o mundo | protótipo primeiro ("esse sistema é complexo") |
| 9 | Aviso com a frase do mestre depois da alavanca | construir |
| 10 | Gás que ameaça | construir |
| 11 | Guarda que investiga | **ultra protótipo**, junto com a rotina de NPC inteira: "essa mecânica tem que ser boa" |
| 12 | Multidão viva | entra no protótipo da rotina |
| 13 | Sala pronta | construir |
| 14 | Receita de lugar | construir |
| 15 | Revisor que acha mais erros | construir |
| 16 | "Olhem isto" | construir |
| 17 | Impacto na tela | construir **uma mecânica geral de efeitos**: bala de canhão que treme a tela, raio caindo, terremoto e outros |
| 18 | Tiro de canhão: o mestre ou um jogador pega o canhão, a mira aparece girando, escolhe onde atirar; cada canhão tem especialidade e alcance (pedida em 14/12 às 10:06) | protótipo primeiro |

## Blocos

O trabalho anda por bloco, porque as ideias de um bloco mexem no mesmo lugar do código.

| Bloco | Ideias | Saída |
|---|---|---|
| P1. Vista | 3, 4, 5 | três protótipos para ele abrir e mexer |
| P2. Mundo | 8 | protótipo: o jogador aciona, o mestre confirma, o prédio responde, e desfazer |
| P3. Rotina | 11, 12 | ultra protótipo da rotina de NPC, com guarda e multidão. **O dono aprovou e mandou construir em 14/12 às 11h02**: `ROTINA-NO-PROGRAMA.md`, depois da 0.6.41 |
| P4. Som pela porta | 7 | protótipo com a tela de configuração |
| P5. Canhão | 18 | protótipo: pegar, mirar, atirar, com 5 ou 6 canhões diferentes |
| C1. Atmosfera | 1, 2, 15 | no programa |
| C2. Som do lugar | 6 | no programa, pronto para receber a 7 se ele aprovar |
| C3. Efeitos | 17, 16, 9 | no programa |
| C4. Montagem | 13, 14 | no programa |
| C5. Gás | 10 | no programa; mexe na ficha e entra no balanceador |

## Como cada bloco anda

1. **Levantar** o que o programa já tem, com arquivo e linha.
2. **Desenhar** o contrato: dado gravado, o que vai pela rede, o que o jogador não pode receber, e a tela.
3. **Construir**: na main, um escritor por assunto, no máximo 3 ao mesmo tempo. Durante a construção, só `tsc`.
4. **Conselho**: 5 lentes, revisão às cegas e presidente, olhando imagens da tela e o pedido literal. Veredito "falta" volta para o passo 3. No máximo 3 voltas; o que sobrar vai para ele, escrito.
5. **Antes de publicar**: uma jornada só de cliques, o teste da campanha inteira, e conferir item por item contra o pedido literal.

Protótipo é uma página que ele abre e mexe, com a cara do programa. Nada de protótipo entra no código antes do sim dele.

## Regras que valem para as 17

- Nenhum efeito embutido: tudo liga, desliga e tem valor.
- O clique do mestre sempre vence o automático.
- O jogador só recebe o que a ficha dele já poderia ver ou ouvir. Som, paisagem, retrato e aviso não podem denunciar sala secreta.
- Tremor, clarão e luz que bate têm limite de velocidade e a opção de desligar em cada tela.
- Animação de ambiente termina em até 5 s.
- Programa antigo que abre mapa novo não pode perder o mapa: campo novo é opcional e tolerante.
- O repositório é público: nada do mapa dele nem dos segredos aqui.

## DECISÕES DO CLAUDE

- Protótipos primeiro: são o que espera por ele. A construção anda ao lado, à medida que os agentes do mapa novo liberam vaga (no máximo 5 ao todo).
- A 9 foi separada da 8: a frase do mestre depois da alavanca funciona sozinha, e a 8 só entra se ele aprovar o protótipo.
- A 12 vai junto da 11, porque ele disse que as duas cruzam com a rotina.
- Uma versão por grupo de blocos prontos, sem esperar os 9.
