# Plano do esgoto grande (versão 2, 19/12/2026)

Versão 2, depois do veredito do conselho (rodada 1 de no máximo 3). O veredito foi "sim, se a diversão for testada primeiro". A versão 1 (commit `a859216`) deixava o teste de diversão para a última fase; esta o põe no começo.

O dono pediu (19/12, por voz) um esgoto grande, complexo como labirinto, com água alta e baixa, pontes, válvulas que abrem e fecham, névoa, o portão que faz a água parar (a comporta), partes alagadas que se drenam para passar e o NPC Tri perdido na sala que está prestes a inundar. Deu liberdade total ("pode fazer o que deixa o labirinto mais legal", "quero só que seja realmente divertido") e pediu para decidir uma coisa por vez, só o que é dele.

Base: os seis documentos desta pasta. `01-mecanicas.md` (o que o app já faz e as lacunas de código), `02-catalogo-e-estudio.md` (objetos, texturas e arte), `03-referencias-mapas.md` e `06-referencias-do-dono.md` (padrões de layout), `04-esgoto-real-e-design.md` (esgoto de verdade, princípios, estrutura e riscos), `05-esgoto-do-dono.md` (o mapa dele, lido do disco).

## 1. Em uma frase

Um esgoto novo, em cena nova, onde o grupo chega no meio de uma cheia que já está acontecendo, gira válvulas que mudam a água em outro lugar e corre contra um relógio de 8 segmentos para tirar o Tri da sala que inunda, sem nunca travar o próprio jogo. **Primeiro se testa uma fatia pequena com jogadores de verdade; só se for divertido o resto é construído.**

## 2. Regras que não mudam

- O mapa do dono (cena "Castelo: Dentro, subsolo 1" da Tasmaturi Village) **não é editado**. O esgoto novo é arquivo e cena novos.
- Toda válvula tem volta (há sempre um jeito de desfazer) e toda ação tem consequência visível em outro lugar.
- Quase toda trava tem mais de um jeito de passar. Só a Grande Comporta é trava dura (um jeito só).
- Referências são só para aprender padrão; nada é copiado.
- Regras do repo: arquivo de lógica até 1.000 linhas; regra do jogo em `client/src/regras/`; `CLAUDE.md` da pasta atualizado na mesma tarefa; guarda do código passa; o que toca dado do grupo entra no teste da campanha inteira; efeito novo é opção liga/desliga com valor.
- Testes: só os do aceite de cada fase (a regra "testes só quando pedir" vale para o resto).
- Publicar só com a palavra do dono.

## 3. Decisões do Claude (o dono pode trocar qualquer uma)

| # | Decisão | Por quê |
|---|---|---|
| D1 | O tamanho do mapa **não está fixado**. A meta é 12 a 18 lugares com conteúdo; o tamanho em casas sai da fatia | O que pesa no tempo de sessão é o número de lugares, não as casas; mapa maior só aumenta a caminhada (conselho) |
| D2 | Destino da água: **cisterna de pilares** no lugar do abismo da direita, com uma comporta-mestra que solta a água num rio subterrâneo; o poço do octógono vira ralo de cena | Dá um nível para mexer, o que abismo e rio não dão |
| D3 | A cheia **já está acontecendo** quando o grupo chega; o grupo não a dispara. O mestre aperta Começar ao abrir a cena | Armadilha que ninguém previa vira culpa, não tensão |
| D4 | **Um relógio só**, de 8 segmentos, à vista dos jogadores, que anda por ação do grupo ou por decisão do mestre. A água do bolsão do Tri não anda em tempo real: ela sobe um degrau quando o relógio chega a 4, a 6 e a 8 (gesto do mestre). Se zerar, o Tri é arrastado para a grade e o resgate fica mais caro; ele não morre | Numa mesa o grupo conversa 10 minutos antes de girar uma válvula; água em tempo real puniria a conversa, que é o puzzle |
| D5 | Destino da água, relógio e o resto do desenho (seção 5) valem **sem código novo** na fatia: o mestre faz as ligações na mão | A fatia custa pouco e a pergunta decisiva sai mais barata |
| D6 | Saída do esgoto: poço de visita para a cidade; o bueiro do setor A é a volta ao Castelo | Fecha o laço pela superfície |
| D7 | Código novo só depois do sim da fatia, e só as lacunas 1, 2, 3 e 6 (detalhe na F2). Ficam de fora o gatilho de área (lacuna 5), a ponte que baixa por estado (9), o motor genérico, o botão "conferir se trava" e o relógio como peça geral do app | A D3 dispensa o gatilho; o resto amplia o escopo sem tocar no risco de não divertir |
| D8 | Arte: **nenhuma das 11 peças antes do sim da fatia**. Depois, começar pelas 3 ou 4 que mudam a leitura (grade de canal, válvula de registro, leito seco, régua de nível), cada uma aprovada pelo dono numa amostra antes da próxima | A arte por código teve mau histórico nesta semana (mobília, quartos por riqueza) |
| D9 | Um trecho opcional de grade de câmaras 3 x 3 no setor C, só depois do resto funcionar | Vem dos mapas de referência; é o trecho mais "labirinto", mas aumenta o escopo |

## 4. O que é do dono decidir (uma por vez, em palavras simples)

1. **Quando o grupo joga a fatia**, com ele como mestre. É o único teste que mede diversão: ele conhece a solução, então só jogadores de verdade mostram onde dá dúvida, tédio ou raiva.
2. **Se o jogador pode girar a roda da Grande Comporta** (hoje só o mestre mexe na comporta, decisão de 14/12). Só se decide **depois** da fatia; a fatia usa a regra de hoje.
3. **Aprovar cada amostra de arte** antes da próxima peça.

Tudo o mais é decisão do Claude (seção 3), anotada e reversível.

## 5. O desenho em resumo (o centro do plano)

Detalhes e fontes em `04-esgoto-real-e-design.md` §3 a §5; aqui só o que o plano precisa que esteja à mão.

**Setores.** H, a câmara de junção (o octógono do dono), com 3 manômetros (A, B, cisterna) e a Grande Comporta sem a roda. A, as galerias velhas, secas, apertadas, com a Válvula de B, o beco do tanque (diário de um operário do esgoto) e o bueiro para o Castelo. B, o coletor grande, em água alta; na água baixa aparecem a ponte baixa e a grade do fundo. C, a casa das máquinas, com névoa e gás, a roda da Grande Comporta, a válvula de desvio e o sifão afogado. D, a cisterna de pilares e o bolsão do Tri, com a comporta-mestra.

**Os 10 passos.** 1) Descer ao hub e ver os manômetros e o Tri gritando ao longe. 2) Tentar a porta emperrada de C (arrombar dá barulho e adianta o relógio). 3) Explorar A: placas de rua, ratos, o diário com o esquema das válvulas. 4) Girar a Válvula de B: B baixa, o manômetro da cisterna sobe, o relógio anda 1. 5) Atravessar B pela ponte baixa; no beco da caixa de areia, a lanterna e as pegadas do Tri. 6) Chegar aos fundos de C (névoa e gás: andar na banqueta ou no canal seco). 7) Em C: pegar a roda e decidir a válvula de desvio (mandar a água ao vertedouro faz o relógio recuar 2); quem nada vai pelo sifão. 8) Abrir por dentro a porta de ferro e voltar ao hub (atalho). 9) Pôr a roda e fechar a Grande Comporta: a água para, o relógio congela, o leito seca até a cisterna. 10) Na cisterna, abrir a comporta-mestra, correr 4 rodadas, soltar o Tri e sair pelo poço.

**Dica em 4 degraus**, uma por vez, quando a mesa travar uns 10 minutos reais: 1) o mundo fala (som de água para o lado certo, o manômetro mexendo, o Tri gritando); 2) um teste dá a resposta (ofício de engenharia lê o esquema); 3) um personagem diz (o Tri grita onde está a roda); 4) o mestre diz direto, e o relógio não anda nesse minuto.

**A cola do mestre** (uma página, obrigatória em todas as fases): o estado de cada água e de cada válvula, o que cada válvula muda e onde, em que segmento o relógio está e o que acontece em 4, 6 e 8, a escada de dicas e as ligações que o mestre faz na mão.

**O que torna divertido:** laços e atalhos (nenhum setor é ponta de árvore), becos sem saída com prêmio, a água baixa que muda o lugar (voltar só vale se o lugar mudou), o relógio à vista com cabo de guerra (drenar B ajuda e custa; o desvio alivia; a Grande Comporta congela) e a falha que piora a cena sem acabar a aventura.

## 6. Fases, quem faz e o que prova

Cada fase fecha com commit só dos próprios caminhos. Uma fase só começa quando a anterior passou no seu aceite. A ordem é esta, e a **fatia vem antes de qualquer arte, de qualquer código novo e do mapa grande**.

### F0. Sondagem (1 agente, leitura e medida; meio dia)

- Descobrir como carregar um mapa novo sem tocar na campanha do dono e como montá-lo por script com as funções de `client/src/lib/fabricaDoMapa/` (que já existem: salas, paredes, portas, pinos, objetos).
- Medir o peso de uma cena grande com água em 3 níveis, gás pintado, neblina e fumaça verdes e uma enchente: **no mestre e no navegador da jogadora** (sincronia da água e do relógio entre navegadores, mesma regra nos dois lados), no PC, no Chromium 1243 (`LAB_NAVEGADOR`), sem Tauri.
- **Aceite:** uma página com o caminho de carga, a medida de p95 do quadro e de tarefa longa de 200 ms ou mais dentro de `docs/desempenho/limites.json` (55 fps com a ficha andando), e se o tamanho da fatia e do mapa cheio cabe.

### F1. A fatia jogável (1 dono; depende da F0)

- Cena nova de cerca de 40 x 30 casas (o tamanho final sai daqui): o hub, a Válvula de B (com um pedaço de A e de B) e a cisterna com o bolsão do Tri, o relógio de 8 segmentos à vista e 2 válvulas com volta.
- **Só peças que já existem** (comporta, rio seco, nível Alta/Baixa, sala que inunda, cronômetro, gás, neblina, ponte, cano, cisterna, bueiro), com arte provisória. As ligações que o app ainda não faz sozinho o mestre faz na mão (a cola do mestre diz como).
- Entrega: a cena, a cola do mestre de uma página e um roteiro de 6 linhas para a sessão ("se o grupo girar X, faça Y no mapa e marque o relógio").
- **Aceite, escrito antes:** abre no navegador sem erro; do hub se chega ao Tri por pelo menos 2 caminhos; as 2 válvulas desfazem; o relógio à vista anda e a água do bolsão sobe em 4, 6 e 8; a cola do mestre cabe numa página; p95 do quadro dentro de `limites.json`; no máximo 3 prints, lidos por mim.

### Portão: o dono joga com o grupo

- O dono mestra a fatia com os jogadores, em 1 sessão (a data é dele). Três perguntas depois: foi justo ou deu raiva (em que momento)? algo lento, rápido ou estranho? algo cansou?
- Resultado possível: segue; muda o desenho (o plano aceita mudar o desenho, não só os números); ou para. Só segue com o "sim" dele.

### F2. As lacunas de código (1 escritor, `programador-frontend`; só depois do sim)

- Lacuna 1: o estado da aventura passa a mexer na água (Alta/Baixa), na comporta e na enchente. Lacuna 2: uma válvula move várias águas. Lacuna 3: o jogador gira a roda da comporta com "perguntar ao mestre" ligado (**só se o dono disser sim à decisão 2 da seção 4**). Lacuna 6: drenar o setor de uma vez.
- Cada efeito novo é opção liga/desliga com valor; mestre e jogadora desenham igual (a regra mora em `regras/`).
- **Aceite:** o caso novo no teste da campanha inteira (válvula, comporta e enchente ligadas ao estado: grava, reabre e confere igual); um teste por lacuna (girar muda as águas ligadas, desfazer volta, o jogador vê o mesmo que o mestre); tsc e guarda passam. Um commit por lacuna.

### F3. A arte (depois do sim; até 5 desenhistas em arquivos novos, 1 integrador)

- Começa por 3 ou 4 peças (grade de canal que sobe, válvula de registro aberta ou fechada, leito seco, régua de nível). **Cada uma numa amostra que o dono aprova antes da próxima.** As outras (ralo grande, boca de galeria, passarela de ferro, porta estanque, comporta larga, parede de cantaria, luz do bueiro) só se a leva inicial passar.
- Objetos, chão e carimbo como código do app; parede por Python; porta animada pelo pacote assinado. O integrador faz sozinho os registros que cruzam tudo.

### F4. Os outros setores (1 dono, um setor por vez)

- Depois da fatia, monta-se um setor de cada vez (A, B, C, e o resto de H e D), cada um jogado pelo dono antes do seguinte. O mapa grande é o conjunto.
- Prova mínima: o mestre percorre os 10 passos; a medida de peso de F0 se repete no mapa cheio. Um resolvedor pequeno que percorre o grafo de estados só entra quando houver 3 ou mais setores ligados.

### F5. A entrega

- Rascunho para o dono jogar; depois, só ajuste de números. Publicar só com a palavra dele.

## 7. Quem faz o quê, e o limite de agentes

- Até 5 agentes nesta frente, além dos 3 das outras. F0 e F1 têm 1 agente cada; F2 tem 1 escritor; F3 até 5 em arquivos disjuntos; F4 tem 1 dono. Tudo direto na main, commit só dos próprios caminhos; todo agente de escrita em Opus xhigh.

## 8. O que pode dar errado

Os riscos R1 a R8 de `04` (labirinto que cansa, confusão de nível, volta chata, mestre sobrecarregado, grupo dividido, peso na máquina, relógio punitivo, fila indiana). Mais estes, do conselho:

- **O dono é o mestre:** quem conhece a solução não mede a dúvida de quem joga. Por isso a fatia é jogada com o grupo.
- **A arte por código:** o maior risco de retrabalho; por isso nada de arte antes do sim e uma amostra por vez.
- **Mestre sobrecarregado:** por isso a cola de uma página e as ligações à mão limitadas a 2 válvulas na fatia.
- **Escopo:** nenhuma fase começa sem a anterior passar no aceite.
