# Rotina de NPC no programa: R1 a R3, provas para o conselho

Folha: [`rotina-r1-r3.png`](rotina-r1-r3.png). Fotos de 15/12/2026, tiradas do app de verdade (o mestre em modo Tauri com o disco de mentira; a jogadora Bia no `player.html`, pela LAN de mentira). Os gestos são só cliques e arrastos, sem setState. Spec: `client/e2e/prova-rotina-fotos.spec.ts` (`PROVA_ROTINA_FOTOS=1`); ele segue os gestos das jornadas que já passam (`prova-gente-de-fundo`, `prova-dia-do-npc`, `prova-guarda-em-6-gestos` e `rotina-ruido-do-mestre`).

Commits mostrados: R1 `703814f0c`, `5641d2d74`, `e870b6f45`; R2 `0cabd04c0`, `f47173df0`, `941fd0605`, `28d5f86de`, `408dbfc00`; R3 `2a378055a`, `daa6938f5`, `cdf982629`.

## As fotos e o que cada uma prova

| Foto | O que mostra | O que prova |
|---|---|---|
| 1a | A ficha da Sala, "Gente de fundo" em Média, com os Ajustes abertos (o painel foi fotografado numa tela de 1700 px de altura para caber inteiro; o mapa voltou a 1280 x 800 antes do próximo clique) | R1.4: o painel da gente mora na ficha da Sala, com Pouca/Média/Cheia e os ajustes por área |
| 1b | A legenda de 3 linhas no canto do mapa do mestre | R1.4: cor = jeito, hachura vermelha = área proibida, figura pequena = figurante |
| 1c | A gente andando no mapa do mestre e na tela da Bia, ao mesmo tempo | R1.1: a mesma gente nas duas telas |
| 1d | "Falo com aquele ali" e o clique: o figurante virou ficha, com o aviso | R1.2: o figurante vira ficha no mesmo lugar, com nome |
| 2a | O cartão "O dia dele" do Guarda: o que faz de Dia, Tarde e Noite | R2.1 a R2.3: o dia de cada um |
| 2b | Período Noite: "Noite: N vão mudar de lugar. [Ir andando] [Já estar lá]" | R2.3: a troca de hora pergunta antes de mover |
| 3a | O Acervo: os 5 jeitos e "Meus jeitos" com a cor | R2.2 e R2.4 |
| 3b | O lápis da ronda com 3 pontos no chão | R2.4 |
| 3c | O cone só no Guarda; a Trabalhadora sem cone | R2.4: de fábrica, só o Guarda olha com cone |
| 4a | A linha "Ruído do mestre" (Não / Me avisa / Ouvem) na página Cena | R3.3 |
| 4b | O aviso "Guarda Rui ouviu claro e vai ver. Bia ouviu." | R3.3: o aviso diz quem ouviu, fiel à onda |
| 4c | O "?" sobre o guarda, no mestre e na Bia | R3.1 e R3.3: a marca vai a ela porque ela ouviu o barulho |
| 5 | O mestre (a gente e um guarda no Cofre, sala secreta; os cones; a ronda do Tomé com o lápis aberto) e a Bia ao mesmo tempo, com o painel dela recolhido | Segredo: nada da sala secreta chega a ela (nem a gente, nem o guarda, nem o cone dele) e a ronda não vai |

## O que as fotos mostraram fora do esperado

Consertados em 15/12/2026, sem refazer as fotos (ordem do dono: o conselho da rotina não roda mais): 1 (a ficha com vida ganha o aro na cor do jeito no mapa do mestre, regra em `client/src/regras/vida/corDoJeito.ts`), 2 (a ronda do dia aparece no mapa do mestre com o lápis fechado, em `pixi/drawNpcPatrol.ts`) e 3 (a legenda fica no mapa, depois do Livro e acima da barra do pé, em `components/gente/gente.css`). O 4 fica como está.

1. **A cor do jeito não aparece na ficha do mapa do mestre.** O Tomé, Guarda e com cor própria (`#2e86de`, a bola azul de "Guarda do Tomé" no Acervo), continua cinza no mapa (fotos 3b, 3c e 5). A cor só existe no cartão e no Acervo: `corDaFicha` (`components/vida/JeitoNaFicha.tsx:36`) não tem leitor no `pixi/`. A legenda do mapa promete "Cor da ficha: o jeito dela".
2. **A ronda do R2 só aparece no mapa com o lápis aberto.** Fechado o lápis, o mapa do mestre não mostra a ronda: `pixi/drawNpcPatrol.ts` desenha só a patrulha antiga (`tokenPatrolOf`), e o `LapisDaRonda` desenha só durante a edição. Por isso a foto 5 sai com o lápis aberto.
3. **A legenda do mapa fica por cima do Livro do mestre.** No canto de baixo à esquerda, ela cobre o fim do painel; na 1ª corrida, tampou a linha "Foge com barulho / Volta em 60 s" dos Ajustes da gente.
4. **O cone do guarda que ela vê chega à jogadora.** Isso segue a regra do R0.3 (`lib/nevoa/vidaParaJogador.ts`: o cone vai cortado pela vista dela). O pedido das fotos dizia "ela não vê cone": vale para o guarda que ela não vê (o do Cofre), não para o Tomé.

## Os números já medidos

- Gente por área: Pouca 12, Média 24, Cheia 40; por hora, Dia 100%, Tarde 60%, Noite 10% (`lib/vida/gente/area.ts`).
- O susto: a gente foge do barulho e volta aos poucos em 60 s (R1.2).
- Um guarda completo (jeito, ronda de 3 pontos e atenção) em 6 gestos (`prova-guarda-em-6-gestos.spec.ts`, R2.4).
- A onda do som: cada casa custa 1, a porta fechada mais 4 e a parede mais 8 (`regras/vida/onda.ts`, R3.1).
- A suspeita do guarda enche em 3 s até a metade do alcance e em 10 s da metade até a borda (`lib/vida/suspeita.ts`, R3.2).
- Com o guarda fora da tela da jogadora, a suspeita para em 99: só flagra quem podia vê-lo (R3.2).
