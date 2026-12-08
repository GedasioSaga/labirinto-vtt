# Água: nível, cachoeira, canal e água parada (protótipo)

Pedido do mestre de 08/12/2026, literal: "eu preciso de uma sistema de fluxo de agua alto e baixo, colocar certa parte agua em cima da ponte e tal, eu gostaria que agua interagisse com o abismo, caindo como uma cachoreira, e tambem seria legal ter um canal de agua? não sei como isso funcionaria, ou deixar agua assim parada."

Respostas dele, que este protótipo segue:

1. Nível **Alta | Baixa** que o mestre troca rápido, "porque eu vou envolver isso com algumas valvolas".
2. **Cachoeira sozinha**: onde o rio encosta no abismo, a água cai pela beira.
3. **Canal** = rio com **Margem: Natural | Pedra**. Com Pedra: beira de pedra reta, sem areia nem espuma, água um pouco abaixo do chão.
4. **Cisterna com água** (Água: Seca | Com água; verde-escura, parada, mais baixa que a borda, escurecendo perto da pedra) e **Lago parado** (sem ondinha nem brilho mexendo, só a cor funda escurecendo na beira).

**Abrir:** dois cliques em `prototipo.html`. Funciona sem internet e precisa de WebGL2 (Chrome, Edge ou Firefox recentes). Nada aqui mexe no app.

## De onde vem o desenho

A água é a mesma conta do app (`client/src/pixi/aguaDoMapa.ts`): o mesmo ruído de 4 canais 256 x 256 (mesma semente), a correnteza do rio em dois tempos (linha 284 do app), o raso/base/fundo (`base x 1,17 + 0,03` e `base x 0,64`), o fio de espuma da margem natural, o barro e o grão do papel. Um shader só, num canvas WebGL fora da tela, copiado para cada quadro; por quadro só muda o tempo.

| Coisa | Valor | Fonte |
|---|---|---|
| Água de esgoto | `#3f5539` | `client/src/lib/agua/dados.ts` |
| Azul de rio | `#4b87a8` | idem |
| Lajotas do esgoto | 6 tons de `#7c735d` a `#90836a`, junta `#45402f`, limo `#56603a`, molhada `#575741` | `client/src/texturas/chaos/lajotasDoEsgoto.ts` |
| Limo da laje e da cisterna | `#5a633c` | `texturas/meioTermo/moveis/ponte.ts`, `cisterna.ts` |
| Água da cisterna | `#3a473c` | `texturas/meioTermo/moveis/cisterna.ts` |
| Alto da parede do abismo | `#70665c` (ardósia + 35% terra do barranco) | `client/src/pixi/drawAbismo.ts` |
| Fundo do abismo | `#17120f` | idem |
| Grama | `#8cbf80`, realce `#a2cc92`, sombra `#76ac6d` | `texturas/meioTermo/paleta.ts` |
| Válvula | ferro `#5d6164`, contorno `#2e3235`, punho `#8a4a2e` | a "Manivela de válvula" de `docs/design/objetos-alavancas/` |

Medidas em px de mundo com a casa de 40 px (o mesmo do app a 100%).

## 1. Nível da água (Alta | Baixa)

O que o mestre vê: um botão grande **Alta | Baixa** (teclas **A** e **B**), um aviso fixo "Na Alta a ponte fica debaixo d'água e o jogador não passa por ela" (acende em latão na Alta) e uma linha de estado que o leitor de tela anuncia.

O que acontece no mapa:

- **Baixa:** a água fica 13 px abaixo do chão: aparece a parede de pedra da beira de cima (vista de 3/4) e a laje da ponte fica de fora, com a sombra dela caindo na água a (3 + 0,35 x 13, 4 + 0,35 x 13) px, a 34%.
- **Alta:** a parede à vista cai para 3 px (a água sobe até quase o chão) e a laje some debaixo da água turva: a água por cima fica a 66% da cor (a silhueta escura), a beira da laje mais escura (72%) nos 3 px de dentro, a correnteza continua passando por cima (riscos claros a 20%), a água entorna pela beira de montante (espuma numa faixa de 6 px, 60%), junta espuma na frente da laje (8 px, 90%) e deixa uma esteira atrás (16 px, 50%). As pontas da laje, que apoiam no chão, ficam de fora.
- **A cobertura anda com a correnteza:** a laje começa a ser coberta com o nível em 0,35 e fica toda coberta perto de 0,95; a água entra pela beira de montante e vai para a de jusante (limiar `0,1 + 0,8 x posição na laje`, com ruído de ±0,15 para a frente não sair reta). Na descida, sai na ordem contrária.
- **Molhada:** a laje encharca enquanto a água sobe (cor x (0,66 ; 0,70 ; 0,64) a 85% e um brilho fosco de 3,5%), **só no trecho que ficou debaixo d'água**; as pontas em cima do chão continuam secas. A parede da beira guarda a marca escura (72%) até onde a água chegou. Quando a água termina de descer, as duas secam em **8 s** (só a cor muda; não é movimento).
- **Marca no mapa:** "Debaixo d'água: não passa" aparece em cima da ponte quando a água passa de 0,6 (quando a laje já está coberta, não quando o botão é clicado) e some na descida. Entra em 220 ms e sai em 150 ms.

**Tempo:** proposta de **1,2 s** para a água subir ou descer inteira, na curva `cubic-bezier(0.65, 0, 0.35, 1)` (devagar-rápido-devagar, para algo que se move na tela; a mais forte, `0.77, 0, 0.175, 1`, ficava parada nos primeiros 200 ms e o clique parecia não ter pego). O controle "Tempo da troca" vai de 0,4 a 2,0 s para ele escolher. **Trocar no meio volta de onde está**, e o tempo é proporcional ao que falta (meia subida = 0,6 s). Com "Parar o movimento" ligado, ou com o sistema pedindo menos movimento, a troca leva 200 ms.

**Regra para o app:** a da passagem é a do `PLANO.md` (seção 3 e pergunta aberta 1, sobre a água sem "Barra a passagem"). Este protótipo só mostra o caso em que a Alta barra a ponte. O `PLANO.md` também deixa a troca **na hora** por enquanto (pergunta 2) e diz que a animação seria pedido separado, com protótipo próprio: os 1,2 s daqui são essa proposta.

## 2. Válvula no mapa

A "Manivela de válvula" (objeto que já existe, `docs/design/objetos-alavancas/`) no chão, com um cano de ferro até a beira do canal. Clicar nela faz a mesma troca do botão, e o botão do painel acende junto. A roda gira **300 graus no mesmo tempo e na mesma curva da água** (abrir = anti-horário, subir a água; fechar = horário). É um botão de verdade: **Tab** chega nela, **Enter** ou **Espaço** giram, e o rótulo diz o que o clique vai fazer ("fechada: clique para subir a água"). No hover aparece um anel de latão; ao apertar, encolhe para 97%.

No app: o `PLANO.md` (seção 4) liga a água ao **pino Alavanca**, com o mesmo limite de cliques da porta. O desenho da manivela aqui vale para qualquer objeto que o mestre puser em cima do pino; o que importa é a roda girar junto com a água.

## 3. Cachoeira no abismo

Sozinha: onde o rio encosta na boca do abismo, a água cai pela parede de cima (a que aparece na vista de 3/4). Não tem controle.

- **Antes da beira:** a correnteza acelera até 2,7x nos últimos 110 px, a água alisa nos últimos 18 px (puxa 30% para o raso), junta manchas de espuma nos últimos 30 px (50%) e faz o brilho da lâmina na quina (3 px, raso x 1,25, 55%).
- **A cortina:** da largura do rio na beira, abrindo 12% até embaixo, com a beira rasgada (±12%). Os riscos descem acelerando, de uns 110 px/s na beira a uns 400 px/s embaixo (coordenada `11 x raiz(queda + 12) - 175 x t`). Fica mais branca descendo (nos riscos, a espuma vai de 35% na beira a 80% na metade de baixo), com fios finos nítidos, e escurece até o fundo do abismo (88% do `#17120f` em 1,15 da altura da parede). Some entre 0,7 e 1,3 da altura.
- **O rolo da beira:** espuma batendo nos primeiros 1 a 18 px da queda.
- **A névoa:** uma elipse no pé da cortina (0,95 da altura; 2,2 larguras do rio por 0,45 da altura), subindo a 10 px/s, até 48%, na cor da espuma puxada para a água e escurecida (55%). Some no escuro.
- **A pedra dos lados** fica molhada (75%) até meia largura além da cortina; no esgoto puxa 30% para o limo.
- **Esgoto x rio azul:** na água escura (luminância abaixo de 0,32) a espuma é encardida (`#ccd1b8` puxado 30% para a água) e o reflexo do sol cai 65%. O rio azul usa a espuma de sempre.
- Altura da parede à vista no protótipo: 150 px (3,75 casas). No app, a do próprio abismo.

## 4. Canal: Margem Natural | Pedra

**Natural** é a margem de hoje (barro, tufos de grama entrando na água, fio de espuma). **Pedra**:

- **Meio-fio:** 9 px de largura dos dois lados, blocos de 34 px com ±22% de comprimento, cada um do seu tom (`#aaa494` ±8%), contorno no tom escuro da própria pedra (50%), juntas de 1 px, beira gasta. As juntas ficam retas em relação ao canal, também na curva.
- **A água abaixo do chão:** aparece a parede da beira que olha para quem vê (10 px; 13 na Baixa e 3 na Alta da parte 1), `#686356`, escurecendo até 72% na linha d'água, a metade de baixo molhada, juntas a cada 28 px em fiadas desencontradas. A beira do lado da luz (cima e esquerda) faz sombra na água: largura `(parede + 4) x 0,95`, 32%. Onde a água encosta na pedra, uma linha escura de 2 px (62%).
- **Sem** areia, barro, tufos nem fio de espuma. A água já é funda na beira (passo de profundidade de 0,58 a 0,92, contra 0 a 0,85 na natural).
- **Limo** na beira de dentro do meio-fio e na linha d'água quando a água é escura (esgoto); no azul não tem.
- O chão encostado no meio-fio fica úmido (86%) numa faixa de 6 px.

## 5. Água parada

**Cisterna, Água: Seca | Com água**

- **Com água:** a água verde-escura `#3a473c` sobe até 0,86 do raio da boca: cobre as duas fiadas de baixo e deixa a de cima seca, à vista. Escurece até 50% nos 26 px junto da pedra. A sombra da borda cai em meia-lua na água (desloca de 13 px para 7 px conforme ela sobe). Manchas de limo boiando (`#4a5434`, 50%) perto da beira. Nada mexe.
- **Seca:** o poço escuro (de `#2c2a24` a `#100f0d`) com pedrinhas no fundo.
- **Trocar** usa o mesmo tempo e a mesma curva do nível (1,2 s): o disco da água cresce de 0,40 até 0,86 da boca. Pelo `PLANO.md` (seção 8 e pergunta 3) a cisterna é só desenho e a válvula não a enche: aí a troca no painel pode ser na hora, e a animação só serve se um dia a válvula encher a cisterna.
- **Diferença do desenho de hoje:** o `cisterna.ts` põe a água bem no fundo (0,52 da boca) com um brilho fraco. Aqui ela está mais alta (0,86), sem brilho, e escurece perto da pedra, como o mestre descreveu. O `PLANO.md` diz que "Com água" é o desenho de hoje; se o mestre aprovar este, o `cisterna.ts` muda.

**Lago, Parada (liga/desliga)**

- A cor é a funda (base puxada 45% para o fundo), com uma variação parada de ±2,5% para não virar tinta lisa, escurecendo até 58% nos 24 px da beira.
- **Sem** a beira que lambe, sem o fio de espuma, sem as duas camadas de ondinha, sem o brilho do sol e sem o céu andando. A margem natural (barro e tufos) continua.
- Desligado, é o lago de hoje.
- **Diferença do `PLANO.md` (seção 7):** lá a água parada congela o tempo (`t * (1 - f4.a)`). Isso para o movimento, mas deixa as ondinhas e os pontos de brilho desenhados, parados. O mestre pediu "só a cor funda escurecendo na beira": aqui as ondinhas, o brilho, o céu, a beira que lambe e o fio de espuma saem de todo, e a cor vira a funda. No shader é desligar esses termos pelo mesmo `f4.a`, não só o tempo.

## Provas (`provas/`)

Feitas com `node docs/design/agua-niveis/provas/prova.cjs`, no Chromium headless deste PC (placa Intel UHD, ANGLE D3D11), com o Playwright que já estava em `node_modules`.

- `1-baixa.png`: partes 1 e 2 em Baixa.
- `2-alta-pela-valvula.png`: depois de um clique de verdade na válvula: Alta, aviso aceso, marca em cima da ponte.
- `3-cachoeira-e-canal.png`: partes 3 e 4.
- `4-agua-parada.png`: parte 5 (cisterna com água, lago e lago parado).
- `5-folha-de-contato.png`: 8 quadros de cada: a subida, a descida (a laje sai molhada), a cachoeira de esgoto e a cisterna enchendo, com o tempo real embaixo de cada quadro.
- `relato.txt`: as conferências (válvula, teclas A e B, Enter na válvula, aviso, marca, Parada, menos movimento, nada vazando a 1440 e a 1280 px) e o tempo entre quadros.

**Fluidez:** nenhuma tarefa longa (o portão é 200 ms) em nenhuma das medidas. O tempo entre quadros variou muito porque a máquina estava ocupada com outros agentes (CPU a 81%): numa medida calma, p95 de 8,5 a 8,8 ms em todos os trechos da página; com a máquina cheia, p95 de 28 a 55 ms (é o que está no `relato.txt`) e, numa medida, uma parada de 1,7 s que não se repetiu na seguinte. Falta medir num PC sem carga. O desenho de um quadro custou de 2 a 6 ms a 1x numa medida calma (`window.prototipo.custo()` no console). Por isso a densidade dos quadros vai no máximo a 1,5x: a 2x a parte 1 passava de 20 ms nesta placa.

## O que ficou de fora

- O nível na margem natural, no lago e no mar (subir alargaria a água sobre a margem). Aqui só o canal de pedra sobe e desce.
- Rio chegando no abismo **de lado ou por baixo**: na vista de 3/4 essas paredes ficam escondidas, então ali a água acabaria na beira com espuma, sem cortina (é o que o `PLANO.md`, seção 5, já prevê). Não desenhado.
- Os **Degraus para o canal** cobertos na Alta (o `PLANO.md` cobre a ponte e os degraus). Aqui só a ponte.
- A cachoeira roda aqui a 60 quadros por segundo; o `PLANO.md` pede 30 no app. Não comparei os dois.
- Abismo com brilho (brasa ou verde) atrás da cachoeira, cachoeira de lava, noite e visão do jogador.
- Som da água, da cachoeira e da válvula.
- As correntes cruzando por cima da cisterna (são a "Corrente pendurada", que o mestre já põe).
- Quem pode clicar na válvula no app: só o mestre, ou o jogador também? Fica para ele decidir.
- Nada foi testado no app: é só o protótipo.
