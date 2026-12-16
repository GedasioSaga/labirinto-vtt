# Canhão que atira no programa (ideia 18), volta 3 do conselho, 16/12/2026

Para o conselho comparar com o protótipo aprovado (`docs/design/imersao/canhao/`). A volta 2 (commits d4d31806c e fddf62f99) foi negada por 3 pontos que impediam: a mira não fechava, a marca do anel não girava e a jogadora não via onde a bala ia cair. Esta volta mexe só nesses 3 pontos, na carta depois de "Não vale" e em dois números do tiro.

## As folhas

Todas saem da jornada `client/e2e/canhao-jornada.spec.ts`, com `LAB_PRINTS` apontando para esta pasta (só cliques, nenhum estado forçado). A rodada desta volta também refez a folha de contato, o lado a lado e o canhão de cima.

- `canhao-folha-da-mira.png`: 19 quadros de 150 em 150 ms depois de "Pegar o canhão", de 0,10 s a 2,89 s, até o anel parar de mudar. A mira entra girando, vai até a Lara e para em cima dela. Parada, ela fecha de ~2,8 casas (aberta) a ~1 casa (2,12 s). De 2,12 s a 2,89 s os quadros ficam iguais, com o anel claro de "fechou". A seta corre em volta do anel: à esquerda aos 0,10 s, embaixo à direita aos 0,42 s, em cima à direita aos 0,57 s, embaixo à esquerda aos 1,03 s, em cima à esquerda aos 1,19 s. Ela some quando o anel fecha. O último quadro tem o mouse além das 14 casas: a mira para na beira, fica vermelha e mostra "Longe demais".
- `canhao-05-a-ana-no-escuro.png`: o canhão inimigo atira do escuro, atrás da parede. São 6 quadros do mapa da Ana, de 0,01 s a 0,79 s. O círculo vermelho com os cantos de alvo está no ponto da queda desde 0,01 s, e o vermelho de dentro enche até a borda. A placa vermelha "Vai cair aqui. Corra!" fica presa em cima dele até o impacto (0,79 s). A faixa continua só no pedaço que cai na luz dela, e a boca do canhão nunca aparece.
- `canhao-07-carta-depois-de-nao-vale.png`: a carta depois de "Não vale". O fundo é opaco: a grade e o arco não passam mais por trás do texto. O "Lara −130" fica cinza e riscado, e a carta diz "Não valeu.", sem "Desfazer o tiro".
- `canhao-06-carta-antes-de-nao-vale.png`, `canhao-folha-de-contato.png`, `canhao-lado-a-lado.png`, `canhao-04-a-lara-ve-a-queda-1280.png` e `canhao-de-cima-agora.png`: as mesmas da volta 2, refeitas nesta rodada.

## O que mudou nesta volta

1. **A mira fecha** (`client/src/lib/canhao/desenhoDoTiro.ts`, `desenharMira`). Antes, o raio do anel era o espalho somado à meia área do tiro. No morteiro, isso dava ~3,8 casas com a mira aberta e ~1,7 com ela fechada (a 8,6 casas da boca), e na folha quase não mudava. Agora o raio é o espalho, com a meia área de piso (1,05 casa no morteiro). Ele cai de ~2,8 casas a ~1 casa enquanto a mira firma, como no protótipo (`mira.js:291`). A jornada agora mira em cima da Lara (antes mirava 1,5 casa à esquerda dela), então a cruz termina sobre ela.
2. **A mira gira** (`seta` em `desenhoDoTiro.ts`; `MiraNaTela.giro`, que `client/src/doApp/canhaoNoEditor.tsx` vai somando). É a seta do protótipo (`mira.js:169-180`): a ponta aponta para o meio do anel e um rastro apaga atrás dela. Ela corre a 1,25 volta/s com a mira aberta (~67° a cada 150 ms) e cai até 0,35 volta/s quase fechada. Também rola 0,9 rad a cada casa que a mira anda. Some em 0,08 de firmeza antes de fechar, e o anel claro de "fechou" toma o lugar.
3. **A área da queda na tela da jogadora** (`desenharAreaDaQueda` e `placaDoAviso` em `desenhoDoTiro.ts`). O desenho é o do protótipo (`efeitos.js:163-180`): círculo vermelho de 20% com o vermelho de 42% que enche do meio na hora da queda, o anel escuro, o anel vermelho e quatro setas nas diagonais (os cantos de alvo). O raio é a área do tiro, com piso de 1 casa (o protótipo usa 0,6, que de longe fica do tamanho de uma ficha). A placa é vermelha, com bico para o círculo (`tela.js:257`), e fica embaixo dele quando em cima não cabe. Ela é desenhada por último, para a bala não tapar a frase. Só sai quando o tiro tem faixa (o canhão que ela não manda) e só nas quedas que vieram. A queda fora da luz dela não viaja, então o círculo é cortado pela luz do mesmo jeito que a faixa. O recorte (`net/canhaoNoHost.ts`) não mudou.
4. **A carta depois de "Não vale"** (`client/src/components/canhao/canhao.css`). O fundo ficou opaco. O `opacity: 0.7` da carta inteira saiu, e a linha e o dano ficaram cinza, com o dano riscado.
5. **Dois números do tiro** (`desenhoDoTiro.ts`). A nuvem da boca ficou mais densa, com alfa 0,86 e queda 1,05 (antes 0,6 e 1,3): de 0,15 a 0,45 s ela fica entre 0,71 e 0,42, e antes ficava entre 0,47 e 0,24. Cada raio da cratera agora vai escuro perto do miolo e some até a ponta.

## O que não mudou (por ordem do brief)

A carta com Aplicar e Não vale, e o dano só no clique. O recorte pela luz e a boca escondida. O fogo na boca, o rastro, a cratera e a fumaça que some. O desenho do morteiro de cima. A barra "Largar Esc" e o "Longe demais".

## Provas

- Jornada só por cliques, `client/e2e/canhao-jornada.spec.ts`: 2 testes verdes em 57,8 s (o morteiro com a carta, e o canhão inimigo no escuro), num Vite de descarte na porta 1489.
- `tsc --noEmit` do app e do e2e (`tsconfig.e2e.json`): zero erro. `node scripts/guarda-do-codigo.cjs`: GUARDA OK.

## O que ficou de fora

- **A munição.** Não há estado de recarga. O `FOLEGO_MS` é só o intervalo entre dois tiros. Fica anotada no `PEDIDOS.md`.
- **As fotos do tiro ainda mostram as alças do morteiro selecionado.** Com o canhão pego, o clique no mapa atira, então não dá para tirar a seleção sem largar o canhão. Mudar isso é decisão do dono.
- **O aviso do canhão inimigo de arco.** O círculo só sai com a faixa, como manda o brief. O morteiro inimigo não tem faixa, então ainda não mostra o círculo na tela da jogadora.
- A jogadora pegar o canhão do grupo, o dano do canhão no balanceador e o som do tiro, como na volta 1.
