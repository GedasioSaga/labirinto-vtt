# Plataformas e elevadores na mesma cena (mecânica 3b)

16/12/2026. Item 6 do goal, última parte. Commit da mecânica: `4e32c31d0`.

## O que o mestre faz

- Escolhe a Sala e, no bloco **Plataforma** do painel da Sala, clica em **Pôr plataforma**: nasce uma de 2 x 2 casas no meio da sala, parada no piso da sala, com parada também no piso de cima. Se o nome da sala cai em cima dela, o nome sobe para logo acima da plataforma (ou desce para logo abaixo, se em cima não couber), no mesmo passo do Ctrl+Z. O nome que o mestre já arrastou fica onde está.
- O painel diz o piso pelo mesmo nome do seletor de pisos: "Parada no térreo.", "Subindo para o 1º piso.".
- Ajusta no mesmo bloco: **Para nos pisos** (lista, por exemplo `-1, 0, 2`), **Tempo da viagem** (1 a 5 s), **Largura** e **Altura** (1 a 8 casas), as setas que movem a plataforma uma casa, **Aparência** (madeira, metal ou gaiola) e **Oculta para jogadores**.
- Clica em **Subir** ou **Descer**. Quem está com o centro em cima vai junto para a parada seguinte, na mesma casa. É um passo só do Ctrl+Z. Com uma viagem andando, os dois botões esperam.
- No piso em que a plataforma não está, a área dela é um **vão**: a jogadora não anda por cima nem atravessa (a recusa é a do abismo). O mestre continua arrastando livre.
- **Tirar a plataforma** apaga. A plataforma é salva no arquivo do mapa; a viagem não (é da sessão).

## O que a jogadora vê

- No piso dela: a plataforma, com as setas de que ainda sobe (triângulo na beira de cima) ou desce (na beira de baixo), ou o vão, um poço escuro com trilhos.
- Na viagem, a plataforma desce encolhendo e escurecendo, ou sobe crescendo e sumindo; no piso de chegada, o contrário. Com movimento reduzido, pula para o fim.
- A ficha em cima vai na mesma pose da plataforma (volta 2 do conselho): encolhe ou cresce em volta do meio dela, escurece e some junto, e na chegada aparece junto com ela. A ficha nunca fica sobre o poço sem a plataforma embaixo. O mestre, olhando o piso de partida, vê a ficha ir embora com a plataforma (no Subir, a Lara não some mais do térreo aos 0,26 s). A conta é uma só nos dois lados (`pixi/fichasNaPlataforma.ts`) e não manda nada novo à jogadora: ela anima as fichas que já recebe, com a viagem que já vinha na vista.
- Ela nunca recebe a plataforma oculta, a de sala secreta fechada, a de zona oculta, a de outro piso nem a que fica fora do que ela conhece. Também não recebe as paradas, o piso em que a plataforma está, a sala nem o id do mestre (vai `plataforma-N`).

## As provas

- Regra: `client/src/regras/plataforma.test.ts` (leva quem está em cima, de piso para piso e na mesma casa; o vão barra só no piso sem ela e não a secreta).
- Vazamento: `client/src/lib/fogFilter.plataformas.test.ts`. Ficou vermelho antes do conserto (a lista inteira do mestre, com as paradas e a plataforma secreta e a distante, chegava à jogadora) e verde depois.
- Jornada só por cliques: `client/e2e/task-jornada-plataformas.spec.ts`.
- Fotos (1280): `01-mestre-poe-a-plataforma-1280.png`, `02-bia-de-pe-na-plataforma-1280.png`, `03-mestre-o-poco-no-terreo-1280.png`, `04-bia-chegou-no-piso-de-cima-1280.png` (refeitas na volta 2: o nome "Elevador" acima da plataforma, a seta à vista, "Parada no térreo.").
- Folha de contato: `folha-de-contato.png` (16 quadros, viagem de 5 s, Subir e Descer, com o tempo de cada quadro; o mestre em cima e a jogadora embaixo). Refeita na volta 2 (16/12/2026, 04h35): no Subir o mestre vê a Lara partir com a plataforma e sumir junto dela (0,44 a 3,96 s); no Descer a Lara chega junto com a plataforma, sem quadro sobre o poço preto (mestre de 5,94 a 8,09 s, jogadora de 6,66 a 8,76 s); na subida da jogadora a ficha nasce pequena e escura em cima da plataforma (1,85 a 3,26 s).

## O p95 do quadro

Com a rotina ligada (24 figurantes e um guarda no pátio) e a plataforma subindo e descendo em 5 s, janela de 10,5 s nas duas telas ao mesmo tempo (`medida-p95.json`, LAB_MEDIR=1):

Volta 2 (commit 2713e4c8b, medida refeita em 16/12/2026 às 04h47, com a pose da ficha mexendo em 4 campos de cada ficha levada a cada quadro da viagem):

- Mestre: p95 de 16,8 ms (parada: 16,8 ms). Maior tarefa longa na janela andando: 126 ms (parada: 110 ms).
- Jogadora: p95 de 16,8 ms (parada: 16,8 ms). Maior tarefa longa na janela andando: 119 ms (parada: nenhuma).

Volta 1, para comparar: 16,8 ms nas quatro janelas; tarefa longa máxima andando de 123 ms no mestre e 83 ms na jogadora.

Abaixo do teto de 17 ms e sem tarefa de 200 ms ou mais: a mecânica nasce ligada. A campanha inteira também passou com a volta 2: 4/4 em `client/src/lib/campanhaInteira.idaEVolta.test.ts` (vitest, 16/12/2026, 04h41).

## O que ficou de fora

- Uma ferramenta de arrastar a plataforma no mapa. Hoje ela nasce no meio da sala e anda pelas setas do painel.
- O jogador chamar o elevador. O campo é lido do arquivo, mas não aparece no painel nem tem pedido no fio.
- Girar a plataforma.
- O vão não barra o NPC da rotina (`lib/vida/sala.ts`), só a jogadora.
- A outra jogadora que fica no piso de partida vê a plataforma ir embora vazia: a ficha levada já está noutro piso e não vai a ela (nada novo pela rede).
- Na subida, a tela da jogadora ainda mostra por um instante o chão do térreo antes das tábuas do piso de cima (na folha: escuro até 1,85 s, calçamento aos 2,56 s, tábuas aos 3,26 s). A pose da ficha não mudou isso: o provável é o chão do piso novo sendo pintado aos poucos (o terreno, `player/vista/redesenho.ts`, primeiro o calçamento que fica embaixo e depois as tábuas), o que valeria para qualquer troca de piso; não foi provado com a escada. Ficou de fora desta volta.
- A cabine (3c) não foi mexida.
