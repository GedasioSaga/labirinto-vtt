# Canhão que atira no programa (ideia 18), 15/12/2026

Para o conselho comparar com o protótipo aprovado (`docs/design/imersao/canhao/`).

## As folhas

- `canhao-lado-a-lado.png`: protótipo × programa em três linhas (canhão de cima, mira, queda).
- `canhao-folha-de-contato.png`: 14 quadros do tiro do morteiro no app do mestre, com o tempo de cada um (0,01 s a 2,00 s).
- `canhao-04-a-bia-ve-a-queda-1280.png`: a tela da jogadora logo depois da queda.

As três saem da jornada `client/e2e/canhao-jornada.spec.ts` com `LAB_PRINTS` apontando para esta pasta.

## O que o mestre faz e vê

1. Seleciona um objeto-canhão do catálogo. A ficha do objeto ganha a seção "Canhão que atira": a chave liga, e há as 6 especialidades do protótipo, o alcance, o dano por bala, o tremor (Nada, Leve, Médio, Andar inteiro), o lado (grupo ou inimigo), quem usa e "Voltar ao padrão".
2. "Pegar o canhão" mostra a barra com o nome, a dica e "Largar" (Esc). O alcance aparece no chão, e a mira entra girando e segue o mouse com o peso do canhão. Ela firma quando o mouse para e recusa o ponto fora do alcance ou da abertura.
3. O clique no mapa (ou Espaço/Enter) atira: a bala voa em arco com a sombra, cai, clareia, deixa o anel, a fumaça e a marca, e a tela treme conforme o tremor escolhido.
4. A carta do tiro lista quem foi atingido com o dano proposto. O dano só sai em "Aplicar", com Ctrl+Z. "Não vale" descarta. "Desfazer o tiro" devolve a vida.

## O que a jogadora vê

A bala e a queda que caem na luz dela, com o tremor pela distância da ficha dela. Ela não recebe a boca de um canhão no escuro, a faixa de aviso fora da luz nem a ficha do canhão.

## Decisões do Claude (pelo recomendado)

- O dano não sai sozinho: no protótipo, aplicar era o padrão. Aqui a carta pede a decisão do mestre, como pede o brief.
- O tremor que o mestre escolhe vale para todos os canhões, inclusive o órgão: um tremor só para a rajada inteira. No protótipo, o órgão ignorava o tremor do painel.
- O canhão de cima: o morteiro de cerco do programa subiu de 77 para 50 graus, para ser visto de comprido (culatra, barriga com os munhões e boca oval). Antes, visto de cima, era quase só a boca. A arte do protótipo (corpo redondo e boca grande sobre o estrado com dois parafusos dourados) não entrou no programa.

## Provas

- Regra: `client/src/regras/canhao.test.ts` (4 casos: alcance e recusa, especialidades, onde cai, quem pega e a luz).
- Vazamento: `client/src/net/hostSession.canhaoNoEscuro.test.ts`. Com o filtro da luz desligado, o teste deu vermelho (`expected { x: 1250, y: 250 } to be undefined`, a boca vazou); com o filtro ligado, deu verde.
- Jornada só por cliques: `client/e2e/canhao-jornada.spec.ts`, verde em 39,8 s.

## O que ficou de fora

- A jogadora pegar o canhão do grupo: a ficha já guarda "O mestre e as jogadoras perto", mas ainda não há o pedido da jogadora ao mestre.
- O dano do canhão no balanceador.
- O som do tiro.
