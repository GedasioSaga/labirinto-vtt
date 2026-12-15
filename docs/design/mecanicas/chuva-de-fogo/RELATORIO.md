# Chuva de fogo (mecânica 7): provas

Data: 15/12/2026. Plano: `docs/planos/mecanicas-novas/PLANO.md`, seção 7.

## O que foi feito

- Dado: `AmbienteDoMapa.chuvaDeFogo { ligada, intensidade 0-100, acende?, dano? }` (`types/mapa/ambiente.ts`). O formato do mapa vai a 2 só no mapa que usa a chuva (`lib/versaoDoFormato.ts`).
- Regra pura: `lib/ambiente.ts` (leitura, padrões, nomes, recorte do jogador) e `lib/chuvaDeFogo.ts` (o movimento das pedras, o abrigo, o dano a céu aberto, a Sala que acende). É a mesma para o mestre e o jogador.
- Desenho: `pixi/ambiente/chuvaDeFogo.ts`. O `drawAmbiente.ts` só chama.
- Painel: a seção "Chuva de fogo" no Clima (`components/ChuvaDeFogoControls.tsx`). A chave, a intensidade e as duas chaves de jogo nascem desligadas.
  - **Acende o chão**: a Caixa propõe "Pôr fogo" numa Sala a céu aberto onde a pedra caiu (`doApp/useVigiaDaChuvaDeFogo.ts`). Nada acende sem o mestre confirmar.
  - **Dano a céu aberto**: na batalha, quem começa a vez fora de abrigo perde o valor (`condicoesDaVez.ts`, `mesa.danoDoCeu`). No "Comparar e balancear", vira a opção "Chuva de fogo", com o dano da cena aberta.
- O jogador recebe só `{ ligada, intensidade }`. `acende` e `dano` nunca saem do mestre (teste de vazamento: `lib/fogFilter.chuvaDeFogo.test.ts`).

## Provas

Os números saem do `e2e/prova-chuva-de-fogo.spec.ts` (`PROVA_CHUVA_DE_FOGO=1`) e ficam em `relato.txt`.

| Prova | Arquivo |
|---|---|
| Regra: nada cai no abrigo; "Dano" desligado não tira vida | `client/src/lib/chuvaDeFogo.test.ts` |
| Gráfico do movimento (a cada 0,1 s, sem renderizar): a queda inclina com o vento | `grafico-do-movimento.svg`, `grafico-amostras.json`, e o teste acima |
| Folha de contato (14 quadros, com o tempo) | `3-folha-de-contato.png` |
| Mestre com o painel ao lado da tela da jogadora | `4-mestre-e-ana-lado-a-lado.png` (e `1-`, `2-`) |
| Jornada só por cliques: o mestre liga, a jogadora vê | `relato.txt` (pixels de fogo antes e depois) |
| p95 e tarefas longas com a rotina andando | `relato.txt` |

## Números (15/12, 11:58, máquina com outros agentes rodando)

- p95 com a rotina andando, mestre e Ana: 8,5 ms sem chuva, 8,5 ms com a chuva a 100%, 8,5 ms sem chuva de novo. O teto é 17 ms, então a chuva sai ligável.
- Maior tarefa longa: 90 ms no mestre sem chuva e 79 ms com a chuva; nenhuma chega a 200 ms. A Ana não teve nenhuma.
- Jornada: pixels de fogo na tela da Ana, 0 antes e 167 depois do clique.
- Gráfico: sem vento, a queda é reta (0 px de lado); vento leste, de +102 a +140 px; oeste, de -140 a -102 px. Nenhuma pedra cai dentro da casa.

## Para o dono ajustar (rascunho para jogar)

- Na tela aproximada da jogadora, as pedras ficam pequenas e esparsas sobre o chão claro, mesmo na Tempestade (folha de contato). Só número muda isso: `vagasPorLadrilho` (12) em `lib/chuvaDeFogo.ts` e os tamanhos em `DESENHO_DA_CHUVA_DE_FOGO` (`pixi/ambiente/chuvaDeFogo.ts`).
- As pedras também caem sobre a névoa preta. Elas mostram onde o mapa acaba, mas não o que tem dentro.

## Fora

- Som: a chuva de fogo não tem som nesta entrega, então não há `.wav`.
- O fogo aceso pela chuva vai pela zona de perigo da Sala; o chão fora de Sala não pega fogo.
