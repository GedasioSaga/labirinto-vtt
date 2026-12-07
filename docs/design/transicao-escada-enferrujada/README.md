# Transição "Escada enferrujada"

Pedido do dono em 07/12/2026: "uma animação de transição de escada estilo Resident Evil 3, esse tipo de escada enferrujado e a pessoa descendo devagar, isso tudo em um ambiente totalmente preto". A foto de referência mostra uma escada vertical de ferro, com longarinas chatas e degraus redondos, ferrugem laranja e marrom com manchas, num poço estreito de concreto cinza áspero, com musgo verde-escuro embaixo.

**Estado: rascunho para aprovar. Nada foi publicado** (nem artifact nem pacote). O protótipo é `prototipo.html`, gerado pelo `montar-prototipo.cjs` a partir de `prototipo.modelo.html` e do mesmo código que vai no pacote.

## Arquivos

| Onde | O quê |
|---|---|
| `client/src/animacoes/transicao/_escadaEnferrujada.ts` | a cena (as duas variantes), o roteiro em funções puras do tempo e o som |
| `client/src/animacoes/transicao/escada-enferrujada.ts` + `.json` | "Escada enferrujada subindo" (A, sem mãos), no pacote |
| `client/src/animacoes/transicao/escada-enferrujada-descendo.ts` + `.json` | "Escada enferrujada descendo" (A, sem mãos), no pacote |
| `client/src/animacoes/aprovadas.json` | as duas aprovadas pelo dono em 07/12/2026 |
| `client/src/animacoes/transicao/escada-enferrujada.test.ts` | 25 testes (roteiro, subida e descida, câmera sem mãos, fade, movimento reduzido, som) |

A B (vista de fora) não vai ao pacote e não tem módulo próprio. Ela só existe no protótipo, montada direto de `_escadaEnferrujada.ts`, e só desce.

## Subindo e descendo (aprovado em 07/12/2026)

O dono aprovou a A sem mãos com "Perfeito, faz a versão subindo e a versão descendo e pode aplicar". Os nomes seguem a convenção da escada de madeira: o id sem sufixo é a subida, e o `-descendo` é a descida.

- **A subida é o mesmo ritmo ao contrário.** São 7 degraus de 1,4 s, com mão, pé, mão e uma pausa em cada degrau. O olho sobe 0,3 m por degrau e só na janela do pé. O tranco, a cabeça baixa e a inclinação lateral são os mesmos da descida; a maior diferença medida entre as duas é 0°.
- **Olhar e luz na subida.** A câmera olha a escada 24° para cima. O olho começa em -0,4 m, no escuro, e termina 1,2 m abaixo da lâmpada; a luz que chega cresce 6,8 vezes do começo ao fim da parte visível. No fim há o fade para o preto.
- **Som.** É o mesmo nas duas (`criarSom` igual), e o `conferir-som` aprova as duas: -20,8 LUFS. O pico verdadeiro é -1,6 dBTP na subida e -2,3 dBTP na descida; a diferença vem do ruído aleatório de cada render. Nas duas, 0 cliques e 0 cortes.
- **Provas da subida.**
  - Folha de contato: `provas/folha-de-contato-subindo.png`.
  - Gráfico: `provas/grafico-movimento.png`, com a subida em laranja.
  - Prints: `provas/print-1-subindo.png` e `provas/print-2-descendo.png`.
  - Som: `provas/escada-enferrujada.wav`, com as medidas em `provas/som-medidas.json` (subindo) e `provas/som-medidas-descendo.json`.
| `docs/design/transicao-escada-enferrujada/prototipo.html` | protótipo autônomo: three 0.186.1 da CDN, sem fetch, localStorage nem iframe |
| `docs/design/transicao-escada-enferrujada/provas/` | provas (ver abaixo); `gerar-provas.cjs` refaz o gráfico, o desempenho e os prints |

## Decisões

- **Duração de 11,4 s.** O fade de entrada vai até 1,2 s. A descida vai de 0,8 a 10,6 s: 7 degraus de 1,4 s cada, e a câmera desce 0,3 m por degrau, 2,1 m no total, com média de 0,21 m/s. O fade de saída vai de 10,0 a 11,4 s.
- **"Devagar".** Cada degrau tem o ritmo mão, pé, mão, com uma pausa entre os gestos:
  - mão esquerda de 0 a 0,26 s do ciclo;
  - bota de 0,38 a 0,86 s;
  - mão direita de 1,0 a 1,26 s;
  - parado de 1,26 a 1,4 s.

  O corpo só desce na janela do pé. Mais rápido que 1,4 s por degrau, a descida ficava parecendo pressa; mais lento, os 7 degraus não cabiam nos 12 s.
- **Variante A, primeira pessoa, é a padrão.** Nela só a câmera desce, sem mão, luva nem braço na tela.
  - Na primeira versão havia luvas. O dono viu e respondeu: "estilo resident evil nada de mãos". Elas saíram, e um teste trava a volta: a A não pode ter nada com nome de mão ou braço, e nenhuma malha pode se mexer.
  - O corpo se sente pelo jeito da câmera:
    - enquanto o pé procura o degrau, ela abaixa a cabeça 1,3°;
    - a descida chega ao pouso ainda andando e para de uma vez, porque 30% do degrau vem acelerando;
    - nos 60 ms depois do pouso, a cabeça cede mais 1,1°, até 2,0°, e volta em 0,36 s;
    - pende de leve para a mão que desce, no máximo 1,2 cm e 0,46° de inclinação lateral;
    - na pausa volta ao centro.
  - A câmera ficou mais longe da escada, 60 cm em vez de 45 cm, com fov de 50° em vez de 56°. Assim as duas longarinas e uns cinco degraus cabem no quadro.
- **Variante B, vista de fora.** Uma figura escura desce. A câmera fica fora do poço e acompanha 82% da descida, só na janela do pé.
- **Luz.** Uma lâmpada fraca e quente (SpotLight `0xffc98c`, decaimento 2, com sombra) fica 1,6 m acima da cabeça no início. A cena também tem:
  - névoa preta;
  - escuridão nas laterais do poço, pintada nos vértices;
  - musgo e escorrido de ferrugem.

  Quem desce se afasta da lâmpada, e a luz que chega cai a 19% no fim da parte visível (A) e a 27% (B). O ambiente em volta é preto total.
- **Cor.** O motor desliga o gerenciamento de cor, por isso a ferrugem está escrita em valores lineares. Em sRGB, a ferrugem viraria madeira.
- **Movimento reduzido.** A câmera fica parada, sem balanço nem rolagem, e há um único corte seco aos 5,7 s, para a posição do fim. Os fades se mantêm.
- **Som.** Sai pelo `criarSom`, com o mesmo kit das cenas embutidas. Cada degrau tem:
  - uma batida abafada da bota (seno de 96 para 50 Hz, com os modos da barra de ferro filtrados);
  - um rangido do ferro (dente de serra em dois passa-faixa estreitos);
  - toques metálicos das luvas;
  - uma raspagem leve de ferrugem antes de cada contato.

  Por baixo de tudo há o ar grave do poço, com eco de três atrasos. O som cai em -30 dB antes do fim.

## Provas

- **Folhas de contato.** `provas/folha-de-contato-a.png` (A sem mãos) e `provas/folha-de-contato-b.png` têm 16 quadros cada, de 0 a 11,25 s, com o tempo embaixo. São 960x540, Edge na GPU (RTX 3050). Pelo `gravar-cena`, o render por quadro da A sem mãos fica em p50 1,9 ms, p95 2,8 ms e máximo 41 ms; 0 quadros com fade inválido.
- **Gráfico do movimento.** `provas/grafico-movimento.png` amostra a cena a cada 0,1 s sem renderizar, com os números em `provas/medidas.json`. Ele mostra quatro painéis no mesmo tempo:
  - altura de A e de B;
  - os ângulos da câmera A (cabeça baixa e inclinação lateral, em graus);
  - a luz que chega e a cortina;
  - a envoltória do som.

  Medido nas amostras de 0,01 s:
  - cada degrau desce exatamente -0,3 m (7 de 7, em A e em B);
  - a maior subida é 0 m (descida monotônica, também na câmera de B);
  - nenhuma amostra tem o corpo andando fora da janela do pé;
  - a cortina vai de 1 a 1;
  - no movimento reduzido, 1 corte aos 5,7 s, com desvio lateral 0 e rolagem 0.
- **Desempenho em tempo real.** O protótipo tocou no Edge, palco de 960x540 numa janela de 1280x900.
  - A sem mãos: intervalo p50 16,7 ms, p95 16,8 ms, máximo 16,9 ms, 0 quadros acima de 33 ms, 0 tarefas longas.
  - B: p50 16,7 ms, p95 16,8 ms. Ao trocar de variante a cena é remontada: 1 quadro de 167 ms e 2 tarefas longas, de 55 ms e de 135 ms.
  - Nenhuma tarefa ≥ 200 ms.
- **Som medido.** `provas/escada-enferrujada.wav` é o render offline do `conferir-som`, com as medidas em `provas/som-medidas.json` e o espectrograma em `provas/som-espectrograma.png`.
  - Pico verdadeiro -2,1 dBTP.
  - -20,8 LUFS integrado; a mediana das aprovadas é -18,6 LU, tolerância ±3.
  - 0 cliques, 0 cortes, equilíbrio L/R 0,1 dB.
  - Veredito "aprovado nas medidas". As escadas aprovadas `escada-madeira-descendo` e `escada-curva-descendo` também passam na mesma rodada.

  **Medir não é ouvir:** o dono precisa escutar o `.wav`.
- **Prints, só de layout (3).**
  - `provas/print-1-a.png`: A, sem mãos, tocando.
  - `provas/print-2-b.png`: B tocando.
  - `provas/print-3-escuro-pulado.png`: tema escuro depois do Esc. O tempo mostra "Pulado", a cortina fica em 1, o Pular some e o foco vai para "Tocar de novo".
  - Nenhum erro no console.
- **vitest.** Na primeira rodada, 3 dos 17 testes falharam. Dois motivos: `sin(π)` não dava zero exato, e o `rotation.z` do `lookAt` não é rolagem. Depois do conserto, 17 de 17 passam, e continuam passando depois do acerto do som. Na A sem mãos, saíram o teste das luvas e a conferência delas no teste de saltos, e entrou um que trava a volta delas: a A não pode ter objeto com nome de mão, luva ou braço, e nenhuma malha se mexe nos instantes 1,0, 1,43, 1,9, 2,1, 5,3 e 9,9 s. Com o código de antes ele falhou, achando `mao-esquerda` e `mao-direita`. Depois da mudança, 17 de 17 passam.

## Como refazer

```
node scripts/conferir-som.cjs escada-enferrujada escada-madeira-descendo escada-curva-descendo --saida <pasta>
node scripts/gravar-cena.cjs transicao/escada-enferrujada --fps 4 --largura 960 --altura 540 --sem-som --saida <pasta>
node docs/design/transicao-escada-enferrujada/montar-prototipo.cjs
node docs/design/transicao-escada-enferrujada/provas/gerar-provas.cjs <pasta>/escada-enferrujada.wav
```

## O que ficou de fora

- A publicação (artifact e pacote assinado), que é do Claude principal depois da aprovação do dono.
- O teste de ouvir e de jogar: o dono assiste às duas variantes, com som, e diz se a pausa por degrau está devagar o bastante.
