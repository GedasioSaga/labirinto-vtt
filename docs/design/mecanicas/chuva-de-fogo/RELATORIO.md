# Chuva de fogo (mecânica 7): provas

Data: 15/12/2026. Plano: `docs/planos/mecanicas-novas/PLANO.md`, seção 7.

## O que foi feito

- Dado: `AmbienteDoMapa.chuvaDeFogo { ligada, intensidade 0-100, acende?, dano? }` (`types/mapa/ambiente.ts`). O formato do mapa vai a 2 só no mapa que usa a chuva (`lib/versaoDoFormato.ts`).
- Regra pura: `lib/ambiente.ts` (leitura, padrões, nomes, recorte do jogador) e `regras/chuvaDeFogo.ts` (o movimento das pedras, o abrigo, o dano a céu aberto, a Sala que acende). É a mesma para o mestre e o jogador.
- Desenho: `pixi/ambiente/chuvaDeFogo.ts`. O `drawAmbiente.ts` só chama.
- Painel: a seção "Chuva de fogo" no Clima (`components/ChuvaDeFogoControls.tsx`). A chave, a intensidade e as duas chaves de jogo nascem desligadas.
  - **Acende o chão**: a Caixa propõe "Pôr fogo" numa Sala a céu aberto onde a pedra caiu (`doApp/useVigiaDaChuvaDeFogo.ts`). Nada acende sem o mestre confirmar.
  - **Dano a céu aberto**: na batalha, quem começa a vez fora de abrigo perde o valor (`condicoesDaVez.ts`, `mesa.danoDoCeu`). No "Comparar e balancear", vira a opção "Chuva de fogo", com o dano da cena aberta.
- O jogador recebe só `{ ligada, intensidade }`. `acende` e `dano` nunca saem do mestre (teste de vazamento: `lib/fogFilter.chuvaDeFogo.test.ts`).

## Provas

Os números saem do `e2e/prova-chuva-de-fogo.spec.ts` (`PROVA_CHUVA_DE_FOGO=1`) e ficam em `relato.txt`.

| Prova | Arquivo |
|---|---|
| Regra: nada cai no abrigo; "Dano" desligado não tira vida | `client/src/regras/chuvaDeFogo.test.ts` |
| Gráfico do movimento (a cada 0,1 s, sem renderizar): a queda inclina com o vento | `grafico-do-movimento.svg`, `grafico-amostras.json`, e o teste acima |
| Folha de contato (14 quadros, com o tempo) | `3-folha-de-contato.png` |
| Mestre com o painel ao lado da tela da jogadora | `4-mestre-e-ana-lado-a-lado.png` (e `1-`, `2-`) |
| Jornada só por cliques: o mestre liga, a jogadora vê | `relato.txt` (pixels de fogo antes e depois) |
| p95 e tarefas longas com a rotina andando | `relato.txt` |

## Volta 2 do conselho (15/12/2026)

A volta 1 foi negada pelo que a jogadora via: a 100%, umas 4 pedras pequenas no pátio, com cara de brasa solta. Só números e desenho mudaram; a regra ficou.

- Densidade (`regras/chuvaDeFogo.ts`, `AJUSTE_DA_CHUVA_DE_FOGO`):
  - vagas por ladrilho: 12 para 40;
  - teto de identidade da vaga: 16 para 64 (`vagasNoLadrilhoNoMaximo`);
  - teto de vagas na tela: 150 para 640;
  - descanso: 0,5-3,4 s para 0,2-1,2 s;
  - marca: 2,6 s para 2,0 s.
- Desenho (`DESENHO_DA_CHUVA_DE_FOGO`):
  - pedra: 0,30 para 0,48 casa;
  - brilho: 1,05 para 1,5 casa;
  - rastro: 0,26 para 0,42 de largura e 0,7-2,3 para 1,3-3,4 casas de comprimento;
  - alfas do rastro, do brilho e do miolo: 0,75/0,38/0,5 para 0,92/0,55/0,8.
- A marca de queimado virou chão chamuscado: miolo de fuligem, anel avermelhado, respingos em estrela e cinza clara na beira. Ela não lê mais como a sombra redonda dos bonecos.
- Folha de contato nova, `3-folha-de-contato.png`: 16 quadros, de 0,06 a 2,49 s, a chuva já cheia há vários segundos. Cobre a vida de uma marca (2,0 s), com faíscas de batida e marcas sumindo.

## Números (15/12, máquina com outros agentes rodando)

- A régua do e2e conta o fogo só dentro do chão do mapa na tela aproximada da Ana, em 5 quadros, e todo quadro tem de passar: pelo menos 12 manchas e 1.500 px.
  - Números da volta 1: VERMELHO, com o pior quadro em 8 manchas e 168 px.
  - Números da volta 2: VERDE, com o pior quadro em 50 manchas e 2.353 px.
- p95 com a rotina andando, com a chuva a 100%: 8,5 ms no mestre e 8,4 ms na Ana. Sem chuva: 8,5 ms e 8,5 ms. O teto é 17 ms, então a chuva sai ligável.
  - Na última medida sem chuva, o mestre deu 16,8 ms. Era a máquina ocupada, sem a chuva.
- Maior tarefa longa: 62 ms no mestre com a chuva e 111 ms sem ela. Nenhuma chega a 200 ms, e a Ana não teve nenhuma.
- Gráfico: sem vento, a queda é reta (0 px de lado); com vento, ela inclina para o lado dele; nenhuma pedra cai dentro da casa.

## Fora

- Som: a chuva de fogo não tem som nesta entrega, então não há `.wav`.
- O fogo aceso pela chuva vai pela zona de perigo da Sala; o chão fora de Sala não pega fogo.
