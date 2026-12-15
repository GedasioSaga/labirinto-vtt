# client/src/lib/vida: a cabeça da rotina de NPC e da gente de fundo

O plano é `docs/planos/imersao/ROTINA-ARQUITETURA.md` (R0 a R5). O protótipo que o passo copia é `docs/design/imersao/rotina/` (`gente.js`, `vida.js`).

## A regra de pureza
- Sem React, Pixi, Tauri, rede nem store. O muro `vida-pura` de `scripts/guarda-do-codigo.config.json` confere (`node scripts/guarda-do-codigo.cjs`).
- Mapa, relógio (ms) e sorte entram por parâmetro. Quem roda o relógio e guarda o estado vivo é `stores/vidaStore.ts`.
- Caminho: reaproveite `lib/caminhamento/` (a agenda, o `TiqueDosNpcs`), nunca copie.

## Módulos (R0.1)
- `tipos.ts`: `Figurante`, `CenaDaVida`, os números (tique de 200 ms, a gente a cada 400 ms (`PASSO_DA_GENTE_MS`), teto de 80 por cena, velocidades, corpo).
- `sala.ts`: a sala de quem tem vida, as barreiras (parede, porta fechada ou trancada, objeto que barra, beira de abismo), o ponto livre sorteado e o `passoPassa`.
- `gente/passo.ts`: o passo do figurante ("passeia"): nasce, anda até um ponto sorteado da sala, espera, empurra quem está perto por uma grade de casas. Nunca sai da sala nem cruza parede, nem na reta de um tique ao outro (a tela do jogador desliza nela).
- `fichas.ts`: a ficha com vida passeia na sala dela pelo `TiqueDosNpcs` (o motor da rotina e da patrulha).
- `naCena.ts`: quem tem vida numa cena; o pulo da rotina e da patrulha (`paradasComAsFichasComVida`).

## Módulos (R0.3)
- `cones.ts`: o cone de cada ficha com vida (80°, 9 casas, parando na parede: `watchConePolygon` de `lib/npcWatch.ts`). Os segmentos de visão ficam em cache por paredes e piso, e só os perto da ficha entram na conta. No R0 toda ficha com vida tem cone (o pior caso); o R2 restringe ao jeito que vigia. O ângulo é o do último passo (`FichaComVida.ang`).
- `ouvir.ts`: a onda do barulho, casa por casa (Dijkstra em 8 vizinhos; parede custa 8, porta fechada 4, porta aberta 0, porta secreta conta como parede; diagonal que raspa parede é barrada; o tiro chega a 24 casas). `quemOuviu`: o custo até cada um e se ouviu claro (custo até a metade do alcance).
- `gente/susto.ts`: quem ouviu foge para o ponto mais longe da origem entre 6 sorteados da sala, a 4 casas/s (`Figurante.fogeAte`, `VELOCIDADE_DA_FUGA`).
- `tiro.ts` (`tiroNaCena`): o pico "tiro no pátio". Onda, quem ouviu, a gente foge, a ficha que ouviu claro vai ver (marca "!"), a que ouviu de longe para e olha (marca "?"). Marcas duram 4 s e ondas 2,5 s (`avisosQueValem`). `performance.now()` só para a medida (`ouvirMs`).

## Módulos (R1.3, a arte final da gente)
- `gente/aparencia.ts`: o número da aparência no fio = cara (0 a 39, hash do id) + 40 × lugar + 280 × força do balanço (`FORCAS_NO_FIO`: 1, 0,5, 1,5, 0). De 0 a 39 é a cara da cidade com o balanço do protótipo (a página do R0.3 lê igual). `lerAparencia` dá a volta e nunca lança.
- `gente/lugar.ts`: a ROUPA DO LUGAR. O lugar de uma área (`LUGARES_DA_GENTE`: cidade, porto, oficina, templo, militar, castelo, campo), nesta ordem: a escolha do mestre (`AreaDeGente.roupaDoLugar`; desligada = cidade); os objetos da sala pelo grupo do catálogo (`LUGAR_DO_GRUPO`, pelo menos 2; empate com a cidade fica com o lugar de cara própria); palavras do nome da sala; cidade. `desenhoDasAreas(mapa)` dá lugar e força por área, em cache pelo array `gente`.
- O balanço de cada área é opção liga/desliga com força (`AreaDeGente.balanco`, 0,5 a 1,5; `types/mapa/vida.ts`). O desenho e o passo moram em `pixi/gente/` (`desenhoDoBoneco.ts`, `passoDoBoneco.ts`). A tela das duas opções é o painel da gente (R1.4, Ajustes).

## Módulos (R1.1, R1.2 e R1.4, a gente que o mestre monta)
- `types/mapa/genteDeFundo.ts`: os números. Pouca 12, Média 24, Cheia 40 (`QUANTIDADE_DO_NIVEL`); Dia 100%, Tarde 60%, Noite 10% (`GENTE_NA_HORA_PADRAO`); o susto volta em 60 s (10 a 180); os fazeres (passeia, assiste, trabalha, faz fila). Na `AreaDeGente`: `fazer`, `porHora`, `susto` (ausente = o padrão), lidos pelo leitor tolerante.
- `gente/area.ts`: a área é uma Sala (`comGenteNaSala`, `comAreaMudada`, `semArea`: a última que sai tira o campo `gente`), `quantosNaHora(area, periodo)`. Quem aplica com Ctrl+Z é `stores/mapa/fatiaDaGente.ts`.
- `gente/fazer.ts` (`alvoDoFazer`): para onde cada um vai pelo fazer. Assiste: meia roda olhando o objeto do meio; trabalha: ao lado da bancada; fila: na frente do balcão, 0,8 casa por pessoa. Sem o objeto, passeia.
- `gente/aVista.ts`: NINGUÉM NASCE À VISTA. `vistaDosJogadores` (linha livre de qualquer ficha de jogador, até 40 casas, mesmo piso) entra no `passoDaGente` (`aVista`): o nascimento tenta 8 pontos fora da vista e desiste no tique; quem sobra da hora só sai fora da vista. Sem jogador, nasce em qualquer lugar.
- `gente/susto.ts` (R1.2): `aosPoucos` dá a cada um a volta entre 30% e 100% do tempo; a área com o susto desligado não foge (vale também para o tiro e o barulho). Enquanto alguém da área foge, ninguém nasce nela. O botão é `assustarAArea` do `vidaStore`.
- `gente/virarFicha.ts` (R1.2, "Falo com aquele ali"): o figurante vira ficha no mesmo lugar, Morador pelo palpite, nome do protótipo, na sala da área. A cor da roupa e o clique no mapa são de `components/gente/faloComAqueleAli.ts`.
- Testes: `gente/area.test.ts`, `gente/sustoDaArea.test.ts`; o segredo, o bloco R1 do `net/hostSession.vidaSecreta.test.ts`; a jornada só por cliques, `e2e/prova-gente-de-fundo.spec.ts`.

## Módulos (R2, o jeito e o dia de cada um)
- `naFicha.ts` (R2.1): "Passar para o dia dele" e "Tirar do dia dele", puros (`comVidaNaFicha`, `semVidaNaFicha`). A rotina e a ronda antigas ficam guardadas na ficha: enquanto ela tem `vida`, as duas a pulam; tirada a vida, voltam sem nada a refazer. Quem aplica com desfazer é `stores/mapa/fatiaDaVida.ts`; o botão é `components/vida/DiaDaFichaControls.tsx` (cartão "O dia dele" da ficha do NPC).
- `jeitos/palpite.ts` (R2.2): o PALPITE. Ao receber um jeito, `palpiteDoDia` acha o lugar de cada hora: o móvel que serve mais perto (`jeitos/moveis.ts`, pelo tipo do catálogo: cama, balcão, bancada, banco), a até 20 casas em linha reta e com caminho de até 1,5 vez isso (`acharCaminhoNaMalha`), livre naquela hora; a ronda de até 5 pontos espalhados na sala dela, a até 9 casas; a sala dela para passear (o bicho: 6 casas em volta). Nunca escolhe sala secreta que não é a dela nem lugar atrás de porta trancada (o caminho não passa). Não achou: fica onde está, e `faltou` diz o quê. Sem sorteio. `vidaComJeito` monta a vida; quem aplica é `darJeito` (`stores/mapa/fatiaDaVida.ts`). Teste: `jeitos/palpite.test.ts` (robô de 24 lugares × 5 jeitos).
- `dia.ts` (R2.3): o DIA. A linha da hora (`linhaDoPeriodo`, com "Sempre igual") diz o que ela faz e onde; `fichas.ts` recebe `periodo` (`periodoDaSessao`, ausente = Dia) e, na ficha COM dia, troca o "para onde": ronda em ordem com 1,2 s em cada ponto, móvel ou ponto vai e fica (volta se a arrastarem), sala ou "perto" passeia; velocidade do jeito. A ficha SEM dia (R0, `vida: {}`) passeia na sala como antes. Hora trocada = linha nova (`chaveDaLinha`): ela larga o que fazia e vai andando. "Já estar lá" é `lugarDaHora` (aplicado por `porNaHora` do `vidaStore`, fora do Ctrl+Z); `quantosMudamNaHora` conta para a pergunta. Teste: `dia.test.ts`; a jornada só por cliques é `e2e/prova-dia-do-npc.spec.ts`.
- R2.4 (15/12/2026): `jeitos/palpite.ts` recebe um jeito de "Meus jeitos" (`palpiteDoDia(map, token, jeito, salvo)`): o que faz em cada hora é o dele, e a ronda desenhada anda o mesmo desenho a partir da ficha (cada ponto com caminho; senão, a do palpite). `vidaComJeito` guarda a sala e o cone da ficha; a atenção, a cor e o jeito guardado de antes saem (o de "Meus jeitos" traz os dele). `cones.ts` (`temCone`): só o Guarda tem cone, e a ficha liga ou desliga o dela (`vida.cone`); a vida sem jeito segue com cone, como no R0. A tela: `components/vida/` (`AcervoDosJeitos`, `LapisDaRonda`, `JeitoNaFicha`, `soltarJeito`, `BotaoQuePergunta`; textos e cores em `rotulosDosJeitos.ts`). Jornada: `e2e/prova-guarda-em-6-gestos.spec.ts`.
- O jeito e o dia moram no `Token.vida` (`types/mapa/diaDaFicha.ts`) e são lidos do disco por `regras/vida/diaNoArquivo.ts`. Nunca vão ao jogador: a prova é o bloco R2.1 do `net/hostSession.vidaSecreta.test.ts`.

## Módulos (R3, o barulho e os olhos)
- `ouvir.ts` virou fachada (R3.1): a onda mora em `regras/vida/onda.ts`, com os custos como opção e a sala secreta que segura o som.
- `barulho.ts` (R3.1, `barulhoNaCena`): um barulho numa cena com a linha da Cena (`ModoDoBarulho`: `nao`, `avisa`, `ouvem`). Em `ouvem`, dos guardas que ouviram, o mais perto que ouviu claro vai ver (`FichaComVida.vaiVer`), os outros olham; o terceiro no mesmo lugar deixa arisco (`OuvidosDoGuarda.ariscoAte`, 120 s); quem não é guarda vira o rosto (2,5 s). A marca é sempre "?" (barulho nunca flagra), com a causa `barulho` e os jogadores que ouviram. Barulho de 18 casas ou mais assusta a gente, nunca de dentro da sala secreta presa. A onda no ar leva `presaEm`. O tiro (`tiro.ts`) segue a regra do R0.3. Teste: `barulho.test.ts`.
- `fichas.ts` (R3.1): com `vaiVer`, o barulho manda mais que o dia: ela vai a 2,5 casas/s (`VELOCIDADE_DE_IR_VER`), olha em volta 2,5 s (`OLHANDO_EM_VOLTA_MS`) e volta ao que a hora pede.
- `suspeita.ts` (R3.2): a SUSPEITA de 0 a 100 de um guarda sobre um jogador (`passoDaSuspeita`). Cone de 80° e 9 casas (`distanciaNoCone`; encostado, a 1,1 casa, o cone não importa). Parado até a metade enche em 3 s, da metade à borda em 10 s; cada casa andada soma 9 ou 2; parado conta no máximo 4 s (salvo colado, 2,5 casas); sem ver por 2 s, cai 12/s. Multiplicam (`multiplicadorDaSuspeita`): devagar 0,5 (até 4 casas em 3 s, parado também, como no protótipo), escuro 0,3, gente 0,4 (o resultado fica entre 0,1 e 2), Atenção 0,6/1/1,5 (`VidaDaFicha.atencao`), e o maior entre arisco 1,5 e o alerta da cena (1, 1,5, 2). Quem estranha: `VidaDaCena.estranha` (todos ou só em `proibidas`). Com o guarda fora da tela do jogador, para em 99. Teste: `suspeita.test.ts`.
- `olhosNaCena.ts` (R3.2): um tique dos olhos de todos os guardas da cena sobre as fichas de jogador (a linha livre pelos segmentos de visão do piso, `segmentosDoPiso` de `cones.ts`; a gente em volta; a área proibida). "Ela vê o guarda": linha livre de volta, guarda à mostra (não escondido, camada visível) e fora de sala secreta que não é a dela. O escuro ainda entra como `false` (a luz do mapa espera o R5). Aos 30 ele estranha: "?" com a causa `ficha`, para e vira 2,5 s (`ESTRANHOU_MS`). O resto da máquina é do R4.
- `ruidoDoMestre.ts` (R3.3): o Ruído da Mesa numa cena com vida (`cenaComVida`: ficha com vida, gente ou `vidaDaCena`). Quem ouve é a onda (`ondaDoRuidoDoMestre`, com os custos e a trava da sala secreta da Cena; `fichasQueOuviram`, as fichas que dão visão, no piso do barulho), para a jogadora e para os NPCs, com o mesmo alcance. `comRuidoDaCena` grava a linha da Cena (o padrão sai do mapa). Quem chama: `net/sessao/avisosDoMestreNaSessao.ts` (`noise`, que devolve `ruidoOuvidoPor`), `stores/vidaStore.ts` (`barulho`) e `doApp/vidaNoEditor.tsx` (`ruidoDoMestre`, o aviso e o "Deixar ouvirem"). Os textos: `components/vida/rotulosDoRuido.ts`; a linha: `components/vida/LinhaDoRuidoDaCena.tsx` (página Cena).

## O que vai ao arquivo e ao jogador
- Arquivo: só `Token.vida` e `MapData.gente` (`types/mapa/vida.ts`), pelo leitor tolerante (`lib/doMapFile/vidaDoArquivo.ts`). Posição de figurante nunca vai.
- Arquivo (R3): `MapData.vidaDaCena` (o modo do Ruído do mestre, a sala secreta que segura, os custos do som, quem estranha e as salas proibidas) e `VidaDaFicha.atencao`, pelo mesmo leitor tolerante (`vidaDaCenaDoArquivo`). Suspeita, ouvidos e arisco são da sessão: nunca vão ao arquivo.
- Jogador (R0.2a): `Token.vida` fica fora do `tokenForPlayer` e `gente` é `fica` no recorte. Os figurantes chegam só
  pela `vida.gente` da tela (`[n, x, y, ang, aparência]`, `lib/nevoa/genteParaJogador.ts`): só os à vista dela, com
  número sorteado por aparição, nunca o id nem o total. O app põe a gente no mundo da sala (`mundoComAGenteDaVida`, em
  `stores/vidaStore.ts`) e avisa a ponte a cada tique; quem recorta é `net/vidaNoHost.ts`. A página guarda
  `state.gente` e desenha o boneco (`pixi/gente/`, R0.3). A aparência é o número de `gente/aparencia.ts` (R1.3).
- Jogador (R0.3): os cones, as marcas e as ondas vão na mesma `vida` (`cones`, `marcas`, `ondas`), cortados por
  `lib/nevoa/vidaParaJogador.ts`. A cena servida leva `HostScene.cones`/`avisos` (`mundoComAGenteDaVida`).

## Como testar
- `cd client; npx vitest run src/lib/vida/` e `npx vitest run src/stores/vidaStore.test.ts`.
