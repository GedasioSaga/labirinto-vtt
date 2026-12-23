# Combinações de alquimia: RASCUNHO

**Rascunho para trabalhar com o dono depois. Nada disto está no protótipo nem no plano de encaixe.** Em 22/12/2026 ele reduziu a primeira versão a duas poções, a de cura e o Antídoto ("depois vamos trabalhar em todas as combinações"). Este arquivo guarda o que já tinha sido pensado e está parado.

O que é do dono: as três fórmulas em negrito e o tema das 15 plantas. As outras 32 receitas são proposta do Claude. As 35, e a versão reforçada de cada uma, foram aceitas pelo leitor de mecânicas do programa.

## A Flor Branca é uma regra, não uma receita

Palavra do dono, em 22/12/2026: "A flor branca ela potencializa os efeitos". Junto de qualquer receita, ela a deixa mais forte, com um número por tipo de efeito:

| Tipo de efeito | O que a Flor Branca faz | Valor proposto |
|---|---|---|
| Cura e SP | Multiplica | 1,5 (a Fórmula de Recuperação vai de 150 para 225) |
| Dano | Multiplica | 1,5 |
| Condição, boa ou ruim | Dura mais | 1 turno a mais |
| Teste para escapar | Fica mais difícil | 2 a mais |
| Tirar condição | Tira também a forma forte dela, como `Veneno Forte` | Sim |
| Remédio que só limpa | Cura junto | 50 de vida |
| Efeito de área em volta de quem usa | Alcança mais longe | 1 casa |

Os valores são do mestre. A cura reforçada é a exceção permitida ao teto de 150.

## As 35 receitas

| Receita | Ingredientes | Preparo | Efeito e duração | Com Flor Branca | Raridade | Por que faz sentido | Peça do programa |
|---|---|---|---|---|---|---|---|
| **Antídoto** | Raiz Purifica + Lírio Amarelo | moer, extrair, misturar | Tira Envenenado. | Cura 50 de vida e tira Envenenado e Veneno Forte. | comum | A raiz purifica e o lírio combate o veneno. | tirar condição |
| **Fórmula de Recuperação** | Flor Vitalis + Água | extrair, misturar | Cura 150 de vida. | Cura 225 de vida. | comum | O extrato da Vitalis, só com água. | cura |
| **Gás Paralisante** | Liana da Neblina + Água | ferver | Em todos a 1 casa de onde cair (até 5 casas): deixa Paralisado por 1 turno (perde a vez). | Em todos a 1 casa de onde cair (até 5 casas): deixa Paralisado por 2 turnos (perde a vez). | comum | A liana fervida solta a neblina que adormece o corpo. | condição de fábrica, área |
| Coagulante | Flor Rubra + Água | extrair, misturar | Cura 40 de vida e tira Sangrando. | Cura 60 de vida e tira Sangrando e Sangramento Forte. | comum | A Rubra fecha o sangue. | cura, tirar condição |
| Bálsamo Frio | Flor Aquática + Água | extrair, misturar | Cura 40 de vida e tira Queimando. | Cura 60 de vida e tira Queimando e Queimadura Forte. | comum | A Aquática apaga o calor da pele. | cura, tirar condição |
| Gotas do Sono | Flor do Sono + Água | ferver | Em um alvo a até 4 casas: deixa Dormindo por 2 turnos (perde a vez; um golpe acorda). Escapa com Resistência 12. | Em um alvo a até 4 casas: deixa Dormindo por 3 turnos (perde a vez; um golpe acorda). Escapa com Resistência 14. | comum | Só sono e sedação. Um golpe acorda. | condição de fábrica, teste de resistência |
| Sais Despertos | Flor Despertar + Água | ferver | Tira Dormindo e Paralisado. | Cura 50 de vida e tira Dormindo e Paralisado, também na forma forte. | incomum | A Despertar tira sono e paralisia. | tirar condição |
| Colírio Claro | Flor do Olho + Água | extrair, misturar | Tira Cego. | Cura 50 de vida e tira Cego e Cegueira Forte. | incomum | A flor do Olho devolve a vista. | tirar condição |
| Chá da Mente Clara | Lírio Azul + Água | extrair, misturar | Recupera 30 de SP e tira Silenciado. | Recupera 45 de SP e tira Silenciado e Silêncio Forte. | incomum | Concentração que volta, e a voz junto. | cura de SP, tirar condição |
| Casca de Pedra | Flor de Pedra + Água | moer, misturar | Dá Protegido por 2 turnos (30 de escudo e 20% menos dano). | Dá Protegido por 3 turnos (30 de escudo e 20% menos dano). | incomum | Resistência física por cima da pele. | condição de fábrica |
| Sangue Novo | Flor Vitalis + Flor Rubra | extrair, misturar | Cura 90 de vida e dá Regenerando por 3 turnos (15 de vida por vez). | Cura 135 de vida e dá Regenerando por 4 turnos (15 de vida por vez). | comum | Vida e vitalidade: cura menos agora e continua curando. | cura, condição de fábrica |
| Bálsamo Limpo | Flor Vitalis + Raiz Purifica | moer, extrair, misturar | Cura 75 de vida e tira Envenenado e Infectado. | Cura 113 de vida e tira Envenenado e Infectado, também na forma forte. | comum | Metade da cura, e a toxina sai junto. | cura, tirar condição |
| Orvalho Morno | Flor Vitalis + Flor Aquática | extrair, misturar | Cura 75 de vida e tira Queimando. | Cura 113 de vida e tira Queimando e Queimadura Forte. | comum | Metade da cura, e a queimadura sai junto. | cura, tirar condição |
| Fórmula Solar | Flor Vitalis + Flor Solar | moer, extrair, misturar | Cura 250 de vida. | Cura 375 de vida. | rara | A Fórmula de Recuperação com a energia do sol no lugar da água. | cura |
| Cinza Viva | Flor Vitalis + Flor de Cinzas | moer, extrair, misturar | Dá Cinza Viva por 4 turnos (50 de vida por vez). | Dá Cinza Viva por 5 turnos (50 de vida por vez). | rara | A planta que renasce do fogo ensina o corpo a renascer. | condição da própria peça |
| Água de Lua | Raiz Purifica + Flor Lunar | moer, ferver, misturar | Tira Confuso e Amedrontado. | Cura 50 de vida e tira Confuso e Amedrontado, também na forma forte. | incomum | Purificação virada para a mente. | tirar condição |
| Sangue Limpo | Lírio Amarelo + Flor Rubra | extrair, misturar | Tira Envenenado e Sangrando. | Cura 50 de vida e tira Envenenado e Sangrando, também na forma forte. | comum | O lírio limpa o veneno, a Rubra fecha a ferida. | tirar condição |
| Véu do Sono | Flor do Sono + Liana da Neblina | ferver, misturar | Em todos a 1 casa de onde cair (até 5 casas): deixa Dormindo por 2 turnos (perde a vez; um golpe acorda). Escapa com Resistência 13. | Em todos a 1 casa de onde cair (até 5 casas): deixa Dormindo por 3 turnos (perde a vez; um golpe acorda). Escapa com Resistência 15. | comum | A neblina da liana leva o sono pelo ar. | condição de fábrica, área, teste de resistência |
| Fumaça dos Sonhos | Flor do Sono + Flor Lunar | ferver, misturar | Em um alvo a até 4 casas: deixa Confuso por 2 turnos (só faz ação simples). Escapa com Intuição 12. | Em um alvo a até 4 casas: deixa Confuso por 3 turnos (só faz ação simples). Escapa com Intuição 14. | incomum | Sono na mente acordada: o alvo sonha de olho aberto. | condição de fábrica, teste de resistência |
| Língua Dormente | Flor do Sono + Lírio Azul | extrair, ferver, misturar | Em um alvo a até 4 casas: deixa Silenciado por 2 turnos (não usa técnica). Escapa com Determinação 13. | Em um alvo a até 4 casas: deixa Silenciado por 3 turnos (não usa técnica). Escapa com Determinação 15. | incomum | A concentração adormece antes do corpo, e a técnica não sai. | condição de fábrica, teste de resistência |
| Sangue Ralo | Flor Rubra + Flor Aquática | extrair, misturar | Em um alvo a até 4 casas: deixa Sangrando por 3 turnos (10 de vida por vez). Escapa com Resistência 12. | Em um alvo a até 4 casas: deixa Sangrando por 4 turnos (10 de vida por vez). Escapa com Resistência 14. | comum | A água desfaz o que a Rubra coagula. | condição de fábrica, teste de resistência |
| Guarda-Veneno | Lírio Amarelo + Flor de Pedra | moer, extrair, misturar | Dá Guardado do Veneno por 3 turnos (não envenena). | Dá Guardado do Veneno por 4 turnos (não envenena). | incomum | O lírio que combate veneno num corpo que não deixa entrar. | condição da própria peça |
| Clarão | Flor do Olho + Flor Solar | moer, extrair, misturar | Em um alvo a até 4 casas: deixa Cego por 2 turnos (Percepção 0). Escapa com Percepção 14. | Em um alvo a até 4 casas: deixa Cego por 3 turnos (Percepção 0). Escapa com Percepção 16. | rara | Vista demais e sol demais: o alvo só vê branco. | condição de fábrica, teste de resistência |
| Dose de Resguardo | Liana da Neblina + Flor Despertar | ferver, misturar | Dá Resguardado por 3 turnos (não paralisa nem dorme). | Dá Resguardado por 4 turnos (não paralisa nem dorme). | incomum | Um pouco do mal com o remédio dele: o corpo aprende a não travar. | condição da própria peça |
| Faísca | Flor Despertar + Flor Solar | moer, ferver, misturar | Dá Acelerado por 3 turnos (Velocidade +15 e Agilidade +10). | Dá Acelerado por 4 turnos (Velocidade +15 e Agilidade +10). | rara | Desperto e cheio de energia. | condição de fábrica |
| Frasco de Vapor | Flor Aquática + Flor Solar | moer, extrair, misturar | Em todos a 1 casa de onde cair (até 5 casas): 80 de dano e deixa Queimando por 2 turnos (10 de vida por vez). O alvo pode reagir. | Em todos a 1 casa de onde cair (até 5 casas): 120 de dano e deixa Queimando por 3 turnos (10 de vida por vez). O alvo pode reagir. | rara | Água e sol presos no mesmo vidro: vapor que escalda. | dano, condição de fábrica, área, reação do alvo |
| Pomada de Brasa Fria | Flor Aquática + Flor de Cinzas | moer, extrair, misturar | Cura 100 de vida, tira Queimando e dá Regenerando por 3 turnos (15 de vida por vez). | Cura 150 de vida, tira Queimando e Queimadura Forte e dá Regenerando por 4 turnos (15 de vida por vez). | rara | As duas flores da queimadura: uma apaga, a outra refaz a pele. | cura, tirar condição, condição de fábrica |
| Sangue de Pedra | Flor Rubra + Flor de Pedra | moer, extrair, misturar | Dá Fortalecido por 3 turnos (Força +20 e 10% mais dano). | Dá Fortalecido por 4 turnos (Força +20 e 10% mais dano). | incomum | Vitalidade no corpo duro. | condição de fábrica |
| Pele de Cinza | Flor de Pedra + Flor de Cinzas | moer, misturar | Dá Pele de Cinza por 3 turnos (não queima e toma metade do dano de fogo). | Dá Pele de Cinza por 4 turnos (não queima e toma metade do dano de fogo). | rara | Pele que já queimou uma vez não queima de novo. | condição da própria peça |
| Foco Azul | Lírio Azul + Flor do Olho | extrair, misturar | Dá Focado por 3 turnos (Percepção +15 e Intuição +10). | Dá Focado por 4 turnos (Percepção +15 e Intuição +10). | incomum | Concentração e percepção no mesmo olhar. | condição de fábrica |
| Coração Firme | Lírio Azul + Flor Lunar | extrair, ferver, misturar | Dá Inspirado por 2 turnos (Determinação +10 e 10% mais dano, também nos aliados a 2 casas). | Dá Inspirado por 3 turnos (Determinação +10 e 10% mais dano, também nos aliados a 2 casas). | incomum | Mente limpa contagia quem está perto. | condição de fábrica |
| Sopro de Volta | Flor Vitalis + Flor Despertar + Flor Solar | moer, extrair, ferver, misturar | Levanta quem caiu com 25% da vida. | Levanta quem caiu com 38% da vida. | rara | Vida, despertar e energia: quem caiu levanta. | reviver |
| Panaceia do Sol e da Lua | Raiz Purifica + Flor Lunar + Flor Solar | moer, ferver, misturar | Tira todas as condições ruins. | Cura 50 de vida e tira todas as condições ruins. | rara | As duas purificações com a força do sol. | tirar condição |
| Bruma Curativa | Flor Vitalis + Liana da Neblina + Flor Solar | moer, extrair, ferver, misturar | Em todos os aliados a 2 casas: cura 120 de vida. | Em todos os aliados a 2 casas: cura 180 de vida. | rara | A liana leva a cura pelo ar. | cura, área |
| Pó Revelador | Flor do Olho + Flor Lunar + Lírio Azul | extrair, ferver, misturar | Em todos os inimigos a 3 casas: tira Invisível. | Em todos os inimigos a 4 casas: tira Invisível. | incomum | Três jeitos de perceber: nada fica escondido por perto. | tirar condição, área |

## O que o programa ainda não faz

| Efeito | Receita | O que falta | Custo |
|---|---|---|---|
| Enxergar no escuro por um tempo | Flor do Olho + Flor Lunar | Visão no escuro por personagem, com prazo, dos dois lados da névoa | Médio |
| Gás que ocupa o chão por alguns turnos | Uma receita de gás com a Flor Branca | Ligar o item à nuvem de gás pintada, que já existe na cena | Médio |
| Tomar um tônico antes da luta | Casca de Pedra, Foco Azul e outros | O uso fora da batalha recusa efeito que dura turnos | Pequeno a médio |

## O que falta decidir

- Como se descobre receita: tentando, lendo uma folha, ouvindo um NPC.
- Se combinação que não reage gasta as plantas.
- Raridade de cada planta e onde ela nasce.
- Se o Gás Paralisante pega aliados e se dá teste para escapar.
