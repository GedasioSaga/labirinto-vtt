# Logo da pistola e do girassol (protótipo, v2)

Quarta logo do RPG, em série com o [dragão em chamas negras](../logo-dragao-chamas-negras/README.md), a [katana em chamas](../katana-em-chamas/README.md) e a forja com a bandana. Uma pistola roxa de dois canos e um girassol, cruzados em X, surgem **pretos** (`#0b0b0d`) no escuro, com um fio frio de luz roxa no contorno. Uma lâmina de tinta voa de fora da tela, como um balde jogado, e bate macia no cruzamento. Dali a tinta escorre como **óleo grosso**: a poça se espalha com dedos e respingos, a cor sobe pelo X seguindo cada peça e a poça gira devagar até se acomodar nos quatro anéis do alvo. É **suave**: sem tremor, sem clarão e sem impact frame. São 7 s de pintura; depois a logo **respira em loop sem emenda** (o trecho de 7 a 10 s repete), e o som segue o loop. A cena mora em `client/src/animacoes/logo/pistola-girassol.ts`, com o `.json` e o `.test.ts` ao lado. **Ainda não está registrada no app.**

Composição (igual à v1): o cano aponta para cima, à esquerda; a haste do girassol passa por cima da arma; a flor fica grande, no alto, à direita. A corrente, o pingente e a borla pendem da argola do guarda-mato pela gravidade. Paleta: arma em laca roxa, ouro rosê e prata; girassol amarelo-ouro com miolo marrom; haste e folhas verdes; alvo roxo, creme, ouro e roxo escuro (de fora para dentro); fundo preto.

## O que mudou desde a v1

A v1 foi recusada pelo usuário ("Acho que pode ser mais fluido como um balde de tinta e pintura a oleo"). Ela está guardada, com a fonte, em `%USERPROFILE%\Animações\saida\pistola-girassol-v1\`. As escolhas do usuário para a v2 foram: óleo grosso e fluido, a mesma duração sem paradas, uma arma mais ornada e um som que acompanha o loop.

- **Pintura:** a v1 pintava por pinceladas retas, em três camadas (base, cor e detalhe), com bordas paradas. Na v2 a tinta parte do ponto do impacto e escorre numa frente contínua. O detalhe vem 0,6 s atrás, na mesma onda, e o brilho molhado seca sozinho.
- **Alvo:** na v1 o alvo era pintado por voltas de pincel, como um relógio. Na v2 é a própria poça que vira os anéis, sem corte reto.
- **Arma:** ganhou uma moldura de filigrana de ouro rosê em volta da placa, com folhas e volutas, e uma crista de três lobos de acanto. Ganhou também uma voluta atrás da fecharia e dois canos legíveis, com fresta entre eles, cintas e duas bocas com furo escuro. A espiral da placa, a rosa do cabo, a corrente com o pingente de rosa e a borla continuam.
- **Som:** na v1 o som se apagava entre 9,45 e 9,9 s. Na v2 o trecho de 7 a 10 s é periódico em 3 s e emenda sem clique.

## O que acontece, segundo a segundo

Os tempos são a constante `LINHA_DA_PISTOLA`, no topo da cena. Para ajustar o ritmo, mude-os ali.

| Tempo | O que se vê | O que se ouve |
|---|---|---|
| 0 a 0,6 s | O X surge preto do escuro (a cortina abre até 0,25 s), com o fio roxo no contorno. | Um sopro grave entrando (0 a 1,1 s). |
| 0,5 a 1,3 s | **O balde.** Uma lâmina de tinta voa em arco de fora da tela, embaixo à esquerda. São listras torcidas de roxo, ouro e creme, com gotas. A cabeça chega ao cruzamento em 1,1 s e a cauda em 1,3 s. A lâmina passa atrás do X. | Um assobio que acompanha o voo (0,5 a 1,16 s). |
| 1,1 a 2,2 s | **O impacto.** É macio, sem clarão. A poça nasce do impacto e escorrega para o centro do alvo. Ela se espalha com 11 dedos, que crescem até 1,6 s. Os respingos voam, freiam e pousam (1,1 a 1,85 s). | Uma chapada abafada, sem clique (1,1 a 1,62 s). Cada respingo maior faz uma gota leve quando pousa. |
| 1,2 a 5,0 s | **A pintura em óleo.** A cor sobe pelo X a partir do impacto: na arma de 1,2 a 4,6 s, no girassol de 1,25 a 5,0 s. Ela segue cada peça: ao longo dos canos, do cabo e das folhas, em volta da placa e do guarda-mato, subindo pela haste e saindo do centro da flor para as pontas. O detalhe vem 0,6 s atrás, e o brilho molhado seca. A corrente, o pingente e a borla ganham cor entre 2,5 e 3,6 s. Enquanto isso a poça gira devagar, com o meio mais rápido que a borda. | A textura contínua de tinta grossa (1,15 a 5,25 s), nove bolhas espalhadas e uma gota em cada peça pendurada. |
| 3,8 a 6,6 s | **A poça vira o alvo.** Cada ponto da poça desliza, de forma contínua, da faixa do mármore para a faixa do seu anel, do centro para fora. Os dedos alisam e somem quando a poça chega ao raio do alvo. A escorrida desce do anel de fora (5,4 a 6,95 s). As pétalas e as peças começam a balançar em 5,0 s. O giro da poça freia e para em 6,6 s. | Um redemoinho baixo (3,8 a 6,6 s). |
| 6,6 a 7,0 s | **A tinta assenta.** O brilho molhado seca. | Um acorde suave entra (de 6,6 a 6,98 s). |
| 7,0 a 10,0 s | **Respira.** Fica um brilho úmido leve. As pétalas, a corrente, o pingente e a borla oscilam com período de 3 s. Como `estado(7) == estado(10)`, o trecho repete sem emenda. | O acorde segue em loop. Cada frequência fecha um número inteiro de ciclos em 3 s, e o ruído é um trecho de 3 s em loop. A respiração e o brilho do som têm período de 3 s. A envoltória é constante. |

**Por que o fim não escurece.** O fade é 0 do fim da cortina (0,25 s) até 10 s. A logo termina nela mesma, respirando em loop. Escurecer em 10 s quebraria a emenda entre 10 s e 7 s.

**Movimento reduzido.** Não há voo do balde: a poça esmaece no lugar, já redonda e sem dedos. A pintura e os anéis entram em fade. Não há giro, balanço nem brilho, e o som fica só com o sopro, a tinta, o redemoinho e o loop.

## A logo parada

Em `docs/design/logo-pistola-girassol/`:

- `silhueta.svg` (26,5 KB, só caminhos): a silhueta preta numa cor só;
- `emblema.png` (1024 px) e `emblema-2048.png` (2048 px): a logo como fica no fim da animação, com o alvo, a escorrida e as peças penduradas.

As três estão copiadas em `%USERPROFILE%\Animações\logo\` como `pistola-girassol.svg`, `pistola-girassol.png` e `pistola-girassol-2048.png`. Saem do mesmo desenho da cena (`silhuetaSvg`, `pintarEmblemaFinal`), então a logo parada e a animada não divergem. Conferida em 1024, 64 e 32 px.

## Como abrir e regenerar

- **Abrir:** `prototipo.html` direto no navegador. Precisa de internet, porque o three@0.186.1 vem da CDN jsdelivr.
  - Os controles são Repetir, Som, Câmera lenta, Tela cheia e Movimento reduzido. A página segue o tema claro ou escuro do sistema.
  - Antes de ligar o relógio, a página compila os shaders, desenha alguns instantes-chave e espera o render assentar, para o começo não pular.
  - Depois de 10 s, o relógio repete o trecho de 7 a 10 s, e o som do loop segue sozinho.
- **Remontar o protótipo** depois de mexer na cena: `node docs/design/pistola-girassol/montar.cjs`, rodado da raiz do repo.
- **Logo parada:** `node docs/design/logo-pistola-girassol/desenhar.cjs`.
  - Com `--folha <png>`, gera uma folha em 560, 128, 64 e 32 px.
  - Com `--mapas <pasta>`, salva os mapas: a chegada da tinta, a altura do impasto e a cor do balde.
- **Gravar vídeo, GIF e som:** `node scripts/gravar-cena.cjs logo/pistola-girassol --saida "%USERPROFILE%\Animações\saida\pistola-girassol"`.
- **Medir:** `node docs/design/pistola-girassol/medir.cjs` (ou `--so video|som|prototipo`). Grava `suavidade.json`, `som.json`, `prototipo.json` e os prints na pasta de saída. A medida do loop do vídeo usa os `quadros/` da gravação; apague a pasta depois de medir.
- **Provar que a v1 reprova na régua da borda dura:** `node docs/design/pistola-girassol/prova-borda-v1.cjs`.
  - Lê a fonte da v1 no backup, sem alterar nada, e calcula o mapa dela no Edge.
  - Mede a v1 e a v2 com a mesma `bordaDura` e grava `borda.json` na pasta de saída.
  - Sai com código 1 se a v1 não reprovar ou se a v2 não passar.

## Como a pintura funciona

- **Mapa de chegada**, calculado uma vez, sem canvas:
  - parte de uma máscara analítica do X;
  - calcula uma geodésica anisotrópica a partir do impacto (Dijkstra com 16 vizinhos, em grade de 512);
  - cada peça tem um fluxo próprio: ao longo do eixo (canos, cabo, folhas), em volta de um centro (placa, guarda-mato, argola), radial (pétalas e miolo) ou pela haste;
  - estrias de ruído dão a textura de óleo;
  - o mapa é reamostrado para 1024 e equalizado por objeto, para a área pintada seguir a mesma curva lisa do estado.
- **Textura do mapa:** R guarda o instante da chegada, na janela de 1,15 a 5,05 s. G guarda a altura do impasto e B a cor do balde que chega ali.
- **Shader do emblema:** pela idade da tinta em cada pixel, calcula a cobertura, a mistura das cores do balde para a cor final, o detalhe (0,6 s depois) e o molhado. As normais do impasto dão relevo à tinta fresca, e o brilho seca com a idade.
- **Shader da poça e do alvo:**
  - a borda com dedos usa a mesma conta de `bordaDaPoca` do TypeScript;
  - o mármore é a faixa dos anéis mais um desvio contínuo: uma faixa a mais no meio do raio, três lobos torcidos e ruído;
  - a poça gira devagar: 0,9 rad no centro, freando em ease-out cúbico de 1,1 a 6,6 s;
  - a transição para o alvo é uma mistura contínua entre a faixa do mármore e a do anel, e a arte pronta entra no fim.
- **Lâmina do balde:** um arco desenhado por SDF, com gotas unidas por `smin` e listras torcidas.
- **Por quadro, nada é criado:** os mesmos objetos e uniforms do começo ao fim.

## O que foi verificado (05/11/2026)

- **Tipos:** `rtk proxy npx tsc --noEmit` (em `client/`) saiu com código 0, sem erro no projeto inteiro.
- **Testes:** `npx vitest run src/animacoes/logo/pistola-girassol.test.ts` deu 30 de 30 aprovados. Os limites são constantes nomeadas no topo do teste. Eles cobrem:
  - os metadados;
  - o estado puro: determinismo, fade, X preto até o impacto, **BALDE**, a tinta que nunca sai, a pintura a partir do impacto com o detalhe atrás, **POÇA VIRA ALVO**, **FLUIDEZ** (tudo se mexe em cada janela de 0,1 s, sem trancos na velocidade), o molhado e o balanço, o loop sem emenda e o movimento reduzido;
  - o mapa: cobre o X, parte do impacto, segue a curva lisa e passa no **SEM BORDA RETA**;
  - o som: **SOM EM LOOP** (frequências, ruído e envoltória periódicos; nada do pré-loop soa dentro do loop, nem a cauda da sala) e o som acompanhando a imagem;
  - a cena: determinismo, nada criado por quadro, loop na GPU, ordem de desenho, balde na GPU, gravidade das peças, câmera nos dois formatos, emblema sem salto e movimento reduzido na GPU.
- **Borda dura** (`borda.json`, mesma régua para as duas versões, limites de média 0,02 e máximo 0,04):
  - a v1 reprova em todas as camadas: médias de 0,057 a 0,39, máximos de 0,085 a 0,86;
  - a v2 passa: arma com 0 de média e 0 de máximo, girassol com 0,0057 de média e 0,0182 de máximo.
- **Vídeo** (`ffprobe`): 1920x1080, 60 fps, h264 + aac, 600 quadros, 10 s. A GPU é Intel UHD (D3D11), não software.
- **Suavidade** (YAVG de cada quadro do MP4): o maior salto entre quadros vizinhos é 0,736 (quadro 93, 1,55 s), contra o limite de 7,65. Não há clarão.
- **Loop do vídeo:** a diferença média entre o quadro 420 (7,0 s) e o 599 é 0,00018, contra o limite de 0,02.
- **Som** (`ebur128`):
  - −19,9 LUFS integrado (meta de −22 a −18) e true peak de −4,5 dBTP (limite −1,5);
  - `detectarCliques` achou 0 cliques, 0 ataques e 0 trens;
  - **costura do loop:** o trecho de 7 a 10 s, colado duas vezes, dá 0 cliques; o salto na emenda é 0,0037, contra 0,028 do maior salto entre amostras vizinhas dentro do trecho.
- **Protótipo** (Edge headless com `--use-angle=d3d11`, três voltas do loop):
  - quadro com p50 de 8,3 ms, p95 de 8,5 ms e máximo de 8,8 ms;
  - nenhuma tarefa longa depois de compilado;
  - no primeiro segundo, o maior salto do relógio é de 0,0086 s;
  - na emenda do loop, `irPara(7)` e `irPara(10)` dão imagens idênticas;
  - em 390 px, a página não rola na horizontal.
- **Prints** (em `prints/` na pasta de saída): 1920x1080 em 0,95 s (balde), 3,0 s no tema escuro (pintura) e 7,0 s (logo); 390x844 em 1,5 s (impacto) e 5,4 s (poça virando alvo). Os cinco foram vistos.
- **Folha de contato:** comparada com a da v1. A v2 mostra a poça desde 1,33 s, o mármore girando, a pintura subindo pelo X e os anéis se formando sem corte.
- **Movimento reduzido:** gravado em 960x540, num rascunho fora da pasta de saída, e conferido em seis quadros. Não há lâmina; a poça é redonda e esmaece; a pintura e os anéis entram em fade; o fim fica parado.

## Revisão de movimento (`review-animations`, 05/11/2026)

| Antes | Depois | Por quê |
| --- | --- | --- |
| `FRAG_ALVO`: cada pixel ia do mármore ao anel pelo caminho mais curto no ciclo das 4 cores (`dd -= 4.0 * floor(dd / 4.0 + 0.5)`) | o mármore é a faixa do anel mais um desvio contínuo, e a transição é `mix(bm, br, separa)` | No meio da transição, o caminho mais curto trocava de lado de repente e cortava a poça em linhas duras (visto nos quadros de 5,25 a 5,75 s) |
| a poça ficava parada de 2,2 a 3,8 s | um giro viscoso de 0,9 rad no centro, em ease-out cúbico de 1,1 a 6,6 s, desligado no movimento reduzido | O pedido era "sem paradas": 1,6 s de poça imóvel lia como pausa |
| as estrias do óleo usavam o ângulo (`th * 4.0`) no ruído | usam a direção como vetor (`2.5 * dirQ`) | O `atan` dá a volta à esquerda do centro e deixava uma emenda no ruído |

Veredito: **aprovado**, depois das três mudanças acima.

- **Curvas:** o que entra freia (o freio viscoso do impacto, os respingos em ease-out, o giro em ease-out cúbico). O que se transforma na tela usa ease-in-out (os anéis em easeInOutSine). Não há `ease-in` em nada.
- **Nada surge do nada:** a poça nasce no ponto em que a lâmina encolhe ao bater, então a tinta passa de uma para a outra.
- **Duração:** 7 s de pintura é animação de marca, vista raramente, fora da regra de 300 ms de interface.
- **Acessibilidade:** o movimento reduzido tira o voo, o giro, os dedos e o balanço, e mantém os fades.
- **Ver em câmera lenta:** a borda irregular da poça se mistura com o círculo do alvo de 5,6 a 6,6 s. Nos quadros de 5,6 e 6,0 s não apareceu borda dupla, mas vale conferir em câmera lenta.

## O que NÃO foi verificado

- **O som não foi ouvido, só medido.** O `.wav` está na pasta de saída.
- **Ninguém viu em tempo real.** Foram conferidos os quadros gravados, as folhas de contato, os mosaicos e os prints. Se o giro da poça e a respiração parecem vivos ou lentos demais, só vendo se decide.
- Só no Edge headless com a GPU Intel UHD. Não foi testado em celular de verdade, Safari, Firefox nem GPU fraca.
- **Não foi testado dentro do app**, porque a cena não está registrada (por ordem da tarefa). Atenção ao registrar: o motor fecha o áudio em 10 s. Na v1 o som já tinha se apagado nesse ponto. Na v2 o acorde do loop ainda soa, então é preciso conferir no app se o corte faz clique. O motor ficou fora do escopo desta tarefa.
- A semelhança com a referência (`1.png`) é julgamento meu.
- Fotossensibilidade não foi medida com ferramenta (como o PEAT). O maior salto de luminância entre quadros é 0,736 de 255.
