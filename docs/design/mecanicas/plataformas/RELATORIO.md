# Plataformas e elevadores na mesma cena (mecânica 3b)

16/12/2026. Item 6 do goal, última parte. Commit da mecânica: `4e32c31d0`.

## O que o mestre faz

- Escolhe a Sala e, no bloco **Plataforma** do painel da Sala, clica em **Pôr plataforma**: nasce uma de 2 x 2 casas no meio da sala, parada no piso da sala, com parada também no piso de cima.
- Ajusta no mesmo bloco: **Para nos pisos** (lista, por exemplo `-1, 0, 2`), **Tempo da viagem** (1 a 5 s), **Largura** e **Altura** (1 a 8 casas), as setas que movem a plataforma uma casa, **Aparência** (madeira, metal ou gaiola) e **Oculta para jogadores**.
- Clica em **Subir** ou **Descer**. Quem está com o centro em cima vai junto para a parada seguinte, na mesma casa. É um passo só do Ctrl+Z. Com uma viagem andando, os dois botões esperam.
- No piso em que a plataforma não está, a área dela é um **vão**: a jogadora não anda por cima nem atravessa (a recusa é a do abismo). O mestre continua arrastando livre.
- **Tirar a plataforma** apaga. A plataforma é salva no arquivo do mapa; a viagem não (é da sessão).

## O que a jogadora vê

- No piso dela: a plataforma, com a seta de que ainda sobe ou desce, ou o vão, um poço escuro com trilhos.
- Na viagem, a plataforma desce encolhendo e escurecendo, ou sobe crescendo e sumindo; no piso de chegada, o contrário. Com movimento reduzido, pula para o fim.
- Ela nunca recebe a plataforma oculta, a de sala secreta fechada, a de zona oculta, a de outro piso nem a que fica fora do que ela conhece. Também não recebe as paradas, o piso em que a plataforma está, a sala nem o id do mestre (vai `plataforma-N`).

## As provas

- Regra: `client/src/regras/plataforma.test.ts` (leva quem está em cima, de piso para piso e na mesma casa; o vão barra só no piso sem ela e não a secreta).
- Vazamento: `client/src/lib/fogFilter.plataformas.test.ts`. Ficou vermelho antes do conserto (a lista inteira do mestre, com as paradas e a plataforma secreta e a distante, chegava à jogadora) e verde depois.
- Jornada só por cliques: `client/e2e/task-jornada-plataformas.spec.ts`.
- Fotos (1280): `01-mestre-poe-a-plataforma-1280.png`, `02-bia-de-pe-na-plataforma-1280.png`, `03-mestre-o-poco-no-terreo-1280.png`, `04-bia-chegou-no-piso-de-cima-1280.png`.
- Folha de contato: `folha-de-contato.png` (16 quadros, Subir e Descer, com o tempo de cada quadro; o mestre em cima e a jogadora embaixo).

## O p95 do quadro

Com a rotina ligada (24 figurantes e um guarda no pátio) e a plataforma subindo e descendo em 5 s, janela de 10,5 s nas duas telas ao mesmo tempo (`medida-p95.json`, LAB_MEDIR=1):

- Mestre: p95 de 16,8 ms (parada: 16,8 ms). Maior tarefa longa na janela andando: 123 ms (parada: nenhuma).
- Jogadora: p95 de 16,8 ms (parada: 16,8 ms). Maior tarefa longa na janela andando: 83 ms (parada: nenhuma).

Abaixo do teto de 17 ms e sem tarefa de 200 ms ou mais: a mecânica nasce ligada.

## O que ficou de fora

- Uma ferramenta de arrastar a plataforma no mapa. Hoje ela nasce no meio da sala e anda pelas setas do painel.
- O jogador chamar o elevador. O campo é lido do arquivo, mas não aparece no painel nem tem pedido no fio.
- Girar a plataforma, e a ficha encolher junto na viagem (só a plataforma anima).
- O vão não barra o NPC da rotina (`lib/vida/sala.ts`), só a jogadora.
- A ficha não viaja desenhada junto: ela troca de piso no começo da viagem e a plataforma vem encontrá-la (na folha, a Lara fica sobre o poço escuro até a plataforma chegar, cerca de 2 s). Fazer a ficha subir junto pede animar a ficha, que hoje não anima.
- A cabine (3c) não foi mexida.
