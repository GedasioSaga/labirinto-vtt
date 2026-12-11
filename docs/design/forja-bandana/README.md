# Logo da forja e bandana em chamas (protótipo)

Terceira logo do RPG, em série com o [dragão em chamas negras](../logo-dragao-chamas-negras/README.md) e a [katana em chamas](../katana-em-chamas/README.md). Um martelo e uma bigorna **pretos** (`#0b0b0d`), de perfil, surgem no escuro com um fio roxo no contorno. O martelo bate três vezes, cada vez mais rápido, e cada golpe solta faíscas laranja, anéis de eletromagnetismo e raios roxos maiores que os do golpe anterior. O terceiro golpe vira um **estouro de raio roxo** gigante e a forja some. No lugar dela surge uma **bandana preta** com uma cruz vazada, nó e duas pontas soltas longas, que balançam como pano ao vento. Cada golpe, o estouro e a ignição têm **impact frames** de anime em preto e branco invertido (ver abaixo). A bandana pega fogo de uma vez, as pontas dão um chicote para cima e para trás, com raios roxos estalando dentro do fogo, e o fogo sobe e toma a tela: **o vídeo termina com a tela inteira em chamas.** São **4,5 s, sem loop.** O desenho é original. A cena mora em `client/src/animacoes/logo/forja-bandana.ts`, com o `.json` e o `.test.ts` ao lado. **Ainda não está registrada no app.**

## O que acontece, segundo a segundo

Os números são constantes nomeadas no topo da cena: `GOLPES_S`, `ESTOURO_S`, `ROTEIRO_DA_FORJA`, `FORCA_DOS_RAIOS`, `ALTURA_DO_MARTELO_GRAUS`, `IMPACTO_CURTO`, `IMPACTO_LONGO` e `IMPACTOS`. As do balanço das pontas (`VENTO_NA_PONTA`, `FOGO_NA_PONTA`, `CHICOTE_DA_PONTA`) ficam na seção das pontas. Para ajustar o tempo, mude-os ali.

| Tempo | O que se vê | O que se ouve |
|---|---|---|
| 0 a 0,3 s | Martelo e bigorna, pretos, surgem do escuro com um fio roxo no contorno e uma névoa roxa atrás. | Zumbido elétrico baixo entrando. |
| 0,5 s | **1º golpe.** O martelo sobe devagar (antecipação), cai acelerando em 0,085 s e para 0,045 s colado na bigorna (hit-stop). No contato, impact frame curto (A branco 0,025 s, B negativo 0,03 s). Depois saem faíscas laranja, um anel de eletromagnetismo e raios roxos curtos, e a câmera dá um tranco. | Clang de metal com um estalo elétrico. |
| 0,95 s | **2º golpe**, com o martelo erguido mais alto e impact frame curto. Os raios são mais longos e em maior número, o anel é maior e os arcos rastejam pela bigorna entre um golpe e outro. | Clang mais forte; o zumbido sobe. |
| 1,35 s | **3º golpe**, com intervalo menor que o anterior e impact frame longo (A 0,04 s, B 0,07 s). Os raios ramificados sobem acima do martelo. | Clang, estalo e zumbido mais alto. |
| 1,7 s | **Estouro de raio roxo**, aberto por um impact frame longo: 16 raios gigantes saem do ponto do golpe até as bordas da tela, com clarão roxo-branco e onda de choque. A forja se desfaz com uma borda roxa e some. | Clang final, arco grande e a descarga do raio. |
| 1,9 a 2,3 s | A **bandana** surge no meio dos anéis residuais, com contorno roxo e arcos curtos correndo pela borda. O corpo é preto. As pontas começam a ondular, presas no nó, com a onda correndo até a ponta. | Surgimento elétrico subindo. |
| 2,4 a 2,8 s | **Ignição:** impact frame longo e a bandana pega fogo de uma vez. As pontas dão um chicote para cima e para trás e passam a tremular forte, erguidas pelo fogo, com a borda acesa e o fogo em volta acompanhando. O fogo vai a 1,45 em 0,06 s, assenta e volta a crescer. A bandana treme inteira, a câmera dá um tranco, vêm uma onda de choque laranja e um clarão curto, e 10 raios roxos saem da borda **para fora** (nunca por cima do corpo). | Whoomp grave, 8 arcos elétricos e crepitar. |
| 2,8 a 4,2 s | O **fogo sobe e toma a tela.** Primeiro um salto curto das línguas no chão, depois a parede acelerando, com línguas pontudas e faixas chapadas (vermelho na borda, laranja no corpo, miolo em três tons). Raios roxos estalam dentro do fogo em qualquer ponto dele. A bandana fica à vista queimando até ~3,6 s. | Rugido do fogo e 22 estalos de crepitar. |
| 4,2 a 4,5 s | A tela inteira é fogo, em línguas verticais subindo. Os raios param 0,14 s antes do fim. Fade = 0 o tempo todo depois da entrada. | Tudo desce em rampa até quase o silêncio. |

A miniatura do app (`quadroDaMiniaturaS`) é o quadro de 2,75 s: a bandana preta em chamas, antes de o fogo tomar a tela.

O corpo das silhuetas é preto fixo (`uCorpo`) do começo ao fim: o calor e o brilho ficam só na borda e no fogo em volta. Os raios são desenhados com alfa pré-multiplicado. No escuro eles somam luz; sobre o fogo, o halo violeta cobre o laranja em vez de somar e virar rosa-branco.

## Impact frames

Cada impacto (os 3 golpes, o estouro e a ignição) começa exatamente no contato, junto com o hit-stop e o clang, e tem dois quadros de anime em preto e branco invertido. A câmera continua tremendo neles.

- **Quadro A:** a tela inteira branco-gelo (`#f4f2ee`) e todas as silhuetas em preto chapado: martelo, bigorna, bandana, pontas, faíscas, raios, anéis, ondas de choque e as chamas.
- **Quadro B:** a tela preta e as mesmas silhuetas pretas por dentro, com um contorno branco fino e nítido. Linhas de velocidade brancas e radiais convergem para o ponto do impacto, finas por dentro, e deixam o centro livre. O desenho das linhas sai de uma semente fixa e troca a cada 0,034 s.
- **O interior das silhuetas é sempre preto**, também no quadro B.
- Depois do B, a cena volta ao normal com o clarão e a onda que já existiam.

| Impacto | A (branco) | B (negativo) | Quadros a 60 fps |
|---|---|---|---|
| 1º e 2º golpes (`IMPACTO_CURTO`) | 0,025 s | 0,03 s | 2 A + 2 B |
| 3º golpe, estouro e ignição (`IMPACTO_LONGO`) | 0,04 s | 0,07 s | 3 A + 4 B |

A 30 fps, cada impacto ainda tem pelo menos 1 A e 1 B. Nada é criado por quadro: o contorno do B é uma cópia de cada malha com o mesmo shader, desenhada antes de todos os interiores, e um só uniform (`uImpacto`) liga os dois modos.

## As pontas da bandana

- **Tamanho:** cerca de 2x o comprimento do desenho anterior (o teste exige pelo menos 1,8x as medidas antigas de 248,6 e 246,4) e mais largas no nó (88 e 82 contra 62 e 58). Elas caem em curva e terminam num corte em V.
- **Malha própria:** subdividida em 44x72 e deformada no vertex shader. Cada vértice gira em volta do nó pelo ângulo da ponta no ponto dele (17 amostras por ponta). A borda acesa, o brilho e o fogo em volta usam o mesmo ângulo, então acompanham a ponta.
- **Ao surgir (1,9 s):** ondulação leve de pano ao vento (`VENTO_NA_PONTA`: 0,075 rad a 1,5 Hz), presa no nó e crescendo até a ponta.
- **Na ignição (2,4 s):** um chicote forte para cima e para trás (`CHICOTE_DA_PONTA`: 0,78 rad, 3 Hz, caindo em 0,13 s), que chega à ponta 0,07 s depois de sair do nó. Em seguida as pontas tremulam forte até o fogo tomar a tela (`FOGO_NA_PONTA`: 0,16 rad a 3,4 Hz, erguidas 0,24 rad).
- **Tela estreita:** o chicote joga as pontas para a direita. O enquadramento calcula até onde elas chegam (`ALCANCE_DAS_PONTAS_NO_MUNDO`) e abre a largura para isso (`MEIA_LARGURA_DA_VISTA`). Em 16:9 nada muda. Em 390x844, a cena inteira fica menor do que antes (cerca de 65% do tamanho) para as pontas não saírem da tela.

## Movimento reduzido

Nada treme e não há clarão, onda de choque nem **impact frame**. Os golpes viram pulsos de brilho no ponto do golpe, com o martelo parado. Os raios são curtos e parados. A bandana acende no lugar, sem salto, e as pontas ficam paradas, sem balanço nem chicote. As chamas ficam paradas e o fogo cobre a tela esmaecendo, passando pelo laranja. O som é o mesmo, mais baixo.

## A logo parada

- `docs/design/logo-forja/forja.svg` e `forja.png`: a bigorna de perfil, com chifre cônico, e o martelo erguido a 50° sobre ela.
- `docs/design/logo-bandana/bandana.svg` e `bandana.png`: a faixa curvada com o nó e as duas pontas soltas longas, caindo em curva e cortadas em V. Elas foram redesenhadas em 04/11/2026 com o dobro do comprimento. A bandana ainda se lê como bandana com a cruz em 64 px. A cruz, de braços que alargam e com entalhes em meia-lua, fica separada do tecido por um contorno vazado. As dobras são cortes finos.

Os quatro arquivos são silhuetas pretas numa cor só, com o PNG em 1024 px e fundo transparente. Eles também são copiados para `%USERPROFILE%\Animações\logo\`. O SVG sai do mesmo desenho da cena (`caminhoDaBigorna`, `caminhoDoMartelo`, `caminhoDaFaixa`, `caminhoDaCruz`, `caminhoDasDobras`), então a logo parada e a animada não divergem.

## Como abrir e regenerar

- **Abrir:** `prototipo.html` direto no navegador. Precisa de internet, porque o three@0.186.1 vem da CDN jsdelivr.
  - Os controles são Repetir, Som, Câmera lenta, Tela cheia e Movimento reduzido.
  - A página compila os shaders e faz o 1º render antes de ligar o relógio, para o começo não pular.
- **Remontar o protótipo** depois de mexer na cena: `node docs/design/forja-bandana/montar.cjs`, rodado da raiz do repo.
- **Logos paradas:** `node docs/design/logo-forja/desenhar.cjs` e `node docs/design/logo-bandana/desenhar.cjs`.
  - Gravam na própria pasta e copiam para `%USERPROFILE%\Animações\logo\`.
  - Com `--folha <png>`, geram também uma folha com a logo sobre fundo claro e laranja, em 560, 128, 64 e 32 px.
- **Gravar vídeo, GIF e som:** `node scripts/gravar-cena.cjs logo/forja-bandana --saida <pasta>`.

## O que foi verificado (04/11/2026, impact frames e pontas)

- **Tipos:** `rtk proxy npx tsc --noEmit` (em `client/`) passou sem erro no projeto inteiro.
- **Testes:** `npx vitest run src/animacoes/logo/forja-bandana.test.ts` deu 15 de 15 aprovados. Os 11 de antes continuam passando, e eles cobrem:
  - o `.json` (duração igual ao roteiro) e a miniatura com a bandana em chamas;
  - 3 golpes com intervalos decrescentes e o índice do golpe no estado;
  - o martelo: hit-stop, queda acelerando e cada subida mais alta que a anterior;
  - determinismo (uniforms, malhas visíveis e buffers dos raios e das fagulhas);
  - fade em [0, 1] e 0 da entrada até o fim;
  - raios crescentes: força, quantidade e alcance maiores a cada golpe e no estouro, e tiras desenhadas pelo `drawRange`;
  - a forja some no estouro e a bandana aparece depois dele;
  - o corpo da bandana, das pontas, da bigorna e do martelo é preto em todo instante;
  - a ignição: fogo 0 até 2,4 s e acima de 1,3 em 0,06 s, tremor, clarão, onda de choque e raios vivos no fogo até o fim;
  - a cobertura do fogo: 0 antes, crescente, no mínimo 0,999 no fim, e a frente acima do topo da tela em 16:9 e em 390:844;
  - movimento reduzido: sem tremor nem clarão, raios parados e cobertura esmaecendo.
- **Os 4 testes novos:**
  - **Estado do impacto** (0, 1 ou 2): A e B em cada um dos 5 impactos, durações curtas e longas, nada fora das janelas, nada no movimento reduzido. O teste também confere os quadros a 60 e a 30 fps.
  - **A cena no impacto:**
    - `uImpacto` em cada peça e o corpo preto em A e em B;
    - as luzes (clarão, brilho do golpe, descarga, contraluz) apagadas;
    - os contornos e as linhas de velocidade visíveis só no B, com o centro das linhas perto do ponto do golpe e a semente mudando;
    - nada disso no movimento reduzido.
  - **As pontas:** pelo menos 1,8x o comprimento antigo, mais largas, e a bandana inteira cabe em 16:9 e em 390x844. Isso vale em repouso e no retângulo por onde as pontas passam balançando. Com o enquadramento antigo, esse teste falha: a ponta chega a 1,49 na coordenada da tela, e o limite é 1.
  - **O balanço:** 0 antes de a bandana surgir; entre 0,03 e 0,25 (mundo) até a ignição; mais de 3x isso no fogo; pico do chicote acima de 0,4 rad, chegando à ponta depois do meio dela. O movimento reduzido fica sem balanço, e a malha recebe exatamente esses ângulos.
- **Gravação:** 1920x1080, 60 fps, h264 + aac, com 4,500 s pelo `ffprobe`.
  - Feita no Edge com uma RTX 3050 via ANGLE D3D11.
  - O render por quadro ficou em p50 de 6,0 ms, p95 de 10,5 ms e máximo de 25,6 ms.
- **Impact frames nos quadros gravados:** os 5 impactos mostram A e depois B, e em seguida a cena normal.
  - 1º golpe: quadros 30-31 A e 32-33 B.
  - 2º golpe: quadros 57-58 A e 59-60 B.
  - 3º golpe: quadros 81-83 A e 84-87 B.
  - Estouro: quadros 102-104 A e 105-108 B.
  - Ignição: quadros 144-146 A e 147-150 B.
- **Pontas nos quadros gravados:** onda leve em 2,10 s, chicote para cima e para trás em 2,53 s e tremular no fogo em 2,70 e 3,00 s, com o fogo e a borda acesa acompanhando.
- **A frente do fogo:** perto de 3,9 s ela não tem mais as gotas escuras penduradas. A causa era a torção da frente, que dependia da altura e fazia a borda voltar para baixo. Agora a frente sobe sem voltar.
- **Último quadro:** a tela inteira em fogo laranja e amarelo, com luma mínima de 139 em 255 (`ffmpeg signalstats`). Nenhum pixel escuro.
- **Som renderizado offline:**
  - -20,2 LUFS integrado;
  - pico verdadeiro de -1,7 dBTP pelo `ffmpeg ebur128` (o mestre baixou de 0,4 para 0,32);
  - `detectarCliques` (de `scripts/som/medidas.cjs`) achou 0 cliques;
  - os últimos 50 ms ficam em -70,3 dBFS de pico.
- **Protótipo ao vivo** no Edge headless com GPU (ANGLE D3D11, RTX 3050), com o `t` lido direto da cena:
  - 271 quadros da animação, com p50 de 16,7 ms, p95 de 17,0 ms e máximo de 17,4 ms;
  - nenhuma tarefa longa depois do relógio ligado;
  - o relógio começa em 0 e o maior passo até 0,6 s é 0,017 s (um quadro);
  - nenhum erro no console.
- **Movimento reduzido**, conferido no protótipo em 0,5, 1,36, 1,72, 2,42, 2,6 e 4,5 s: nenhum impact frame, pontas paradas e o fim em fogo laranja.
- **Tela estreita** (390x844, a cena em tela cheia): a forja e a bandana cabem, e as pontas ficam dentro da tela no chicote e no fogo (2,5 a 3,0 s).
- **Prints de layout:** 5 prints em `%USERPROFILE%\Animações\saida\forja-bandana\prints\`, nenhum com rolagem horizontal:
  - a página em 1920x1080 no quadro A e no quadro B do 3º golpe, e com as pontas no fogo;
  - a página em 390x844 com a bandana surgindo;
  - a cena em tela cheia em 390x844 com as pontas no fogo.

## O que NÃO foi verificado

- **O som não foi ouvido, só medido.**
- **Não foi visto por gente em tempo real.** Os quadros conferidos foram os gravados e os prints.
- **Fotossensibilidade: provavelmente acima do limite.** A medida foi aproximada, pelo brilho médio de cada quadro gravado. Nenhuma ferramenta como o PEAT foi usada.
  - O pior trecho tem **4 clarões de tela cheia em 1 s** (de 0,98 a 1,92 s): os impact frames do 2º golpe, do 3º golpe e do estouro, mais o clarão roxo depois do estouro.
  - O limite da WCAG 2.3.1 é 3 por segundo.
  - Para ficar dentro dele, dá para tirar o quadro A do 2º golpe ou baixar o clarão depois do estouro. Fica para o usuário decidir.
  - O movimento reduzido não tem nenhum clarão.
- Antes do relógio ligar, a montagem tem 1 tarefa longa (230 ms): o desenho das máscaras e campos em canvas e a compilação. No app, o motor monta a cena antes de tocar.
- Não foi testado em GPU fraca, Safari nem celular de verdade.
- Não foi testado dentro do app, porque a cena não está registrada.
- No movimento reduzido, o fogo fica parado (o relógio dos shaders é 0): a tela clareia até um fogo estático. Se isso lê como fogo ou como estampa só se decide vendo.
- Os raios dentro do fogo leem como lilás sobre o amarelo e roxo sobre o laranja. Se o roxo precisa ser mais forte só se decide vendo em tamanho real.
- **Detalhes vistos nos quadros e ainda abertos:**
  - no quadro A, uma costura fina de antialiasing entre o martelo e a bigorna;
  - no quadro B da ignição, um tracinho branco onde as pontas cruzam o fogo da faixa;
  - o fogo da faixa encosta nas pontas sem folga.
