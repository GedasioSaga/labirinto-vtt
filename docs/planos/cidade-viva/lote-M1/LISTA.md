# Lote M1: escritório e delegacia (12 objetos)

Lista escrita antes do desenho, em 28/12/2026, a partir de `docs/planos/cidade-viva/PARTE-3-CATALOGO-EPOCA-MODERNOS.md`
("(E) Os lotes modernos") e no molde do lote M7. Pedido do dono (17/12, 22:31): "quero fazer um de investigação no ano
atual". 1 casa = 1 metro (a cama tem 1 x 2).

## Regras do lote

- Tudo desenhado por código, visto de cima, no traço Meio-Termo (`docs/design/ESTILO-DO-RPG.md`): sem preto puro,
  contorno no tom escuro da própria cor, cor contida, sem letra legível e sem marca.
- Todas são da época `moderno`. Onze moram em **Escritório e delegacia**; a cela, em **Prisão e cela**.
- Nenhuma peça de sala barra a passagem de fábrica (como os outros móveis; o mestre liga "Barra a passagem" na ficha). A
  cela barra pelas grades e abre de verdade, como a cela com grade.
- O que é pequeno na vida sai um pouco maior na mesa, para se ler com 50 px por casa.

## A lista

| # | Peça | Medida real | Na mesa (casas) | Versões (a 1ª é a de partida) | O que já existe parecido, e o que muda |
|---|---|---|---|---|---|
| 1 | Mesa de escritório (`mesaDeEscritorio`) | 1,52 x 0,76 m | 1,6 x 0,8 | arrumada, cheia de papel, vazia, em L (1,8 x 1,6) | `mesaComComputador` já é a com computador; esta tem telefone, bandeja e luminária, e nenhuma tela |
| 2 | Gaveteiro de arquivo (`gaveteiroDeArquivo`) | 0,38 x 0,67 m, 1,32 m de altura | 0,5 x 0,65 | fechado, aberto (0,5 x 1,1), fileira de três (1,5 x 0,65), arrombado (1,1 x 1,2) | `armarioDeFerro` é o roupeiro do quartel; este guarda pasta |
| 3 | Quadro de investigação (`quadroDeInvestigacao`) | 1,5 x 0,9 m | 1,6 x 0,9 | completo, no começo, desfeito, coberto por um pano | `quadroDeAvisos` é o de madeira da vila; este tem cortiça, fotos sem rosto, mapa e barbante |
| 4 | Mesa de interrogatório (`mesaDeInterrogatorio`) | 1,5 x 0,75 m | 1,6 x 0,8 | com gravador, vazia, com pasta, com algemas | `mesaDeFerro` é a da masmorra, com rebite; esta é de aço liso, chumbada no chão, com a barra de algema |
| 5 | Quadro branco (`quadroBranco`) | 1,6 x 1,02 m com o pé, 1,75 m de altura | 1,6 x 0,9 | escrito (setas e linhas), limpo, croqui, mal apagado | nada parecido |
| 6 | Balcão de atendimento (`balcaoDeAtendimento`) | 0,45 a 0,76 m de fundo, 1,05 m de altura | 2 x 0,7, estica | com vidro, aberto, fechado | `balcao` e `balcaoDeTaverna` são de taverna; este tem o lado de quem atende e o vidro |
| 7 | Banco de espera (`bancoDeEspera`) | 1,56 x 0,66 m, 3 lugares | 1,6 x 0,55 | três lugares, dois (1,1), quatro (2,2), com mesinha | `bancoCorrido` e `bancoDePraca` são de madeira; este é a fileira de assentos numa barra |
| 8 | Armário de evidências (`armarioDeEvidencias`) | 1,22 x 0,61 m, até 1,98 m de altura | 1,2 x 0,5 | trancado, aberto, lacrado, vazio | `armarioDeVestiario` é o de roupa; este é de tela e mostra as caixas etiquetadas |
| 9 | Pórtico detector de metais (`porticoDetector`) | 0,92 x 0,54 m, vão de 0,76 m, 2,2 m de altura | 1,4 x 0,5 | desligado, ligado | nada parecido. O vão cresceu para a ficha de 1 casa passar |
| 10 | Bebedouro (`bebedouro`) | 0,30 x 0,33 m | 0,4 x 0,45 | com garrafão, de inox, vazio | nada parecido |
| 11 | Extintor (`extintor`) | 0,16 m de diâmetro, 0,52 m de altura | 0,4 x 0,4 (era 0,3 x 0,3) | no suporte, na parede, caído (0,73 x 0,4), usado (1,2 x 0,93) | nada parecido |
| 12 | Cela moderna (`celaModerna`) | cama de 0,69 x 1,93 m; vaso com pia de 0,46 x 0,86 m | 2 x 2 | fechada, aberta | `celaComGrade` é a de masmorra (palha, corrente, laje); esta tem beliche de aço, vaso com pia e porta de correr |

## O pórtico acende e apita (opção liga e desliga)

- Nasce **desligado**. A chave é a própria versão da peça: Desligado ou Ligado.
- Ligado, quando uma ficha passa entre os postes, os dois postes e o chão entre eles acendem de vermelho e o pórtico dá
  dois bipes. O mestre escolhe o tempo aceso, a força da luz e o volume do apito.
- Cada tela decide pelas fichas que ela mostra: um personagem escondido que cruza acende só na tela do mestre.

## Como ficou (28/12/2026)

- Os 12 estão no painel Objeto, em Escritório e delegacia, com época moderna (`client/src/lib/mobilia/doMovelDaArteNova/delegacia.ts`).
- Nenhum barra a passagem de fábrica: quem quer que barre liga a chave "Barra a passagem" na ficha dele.
- A cela moderna **abre e fecha** como a jaula e o portão, quando o mestre liga isso na ficha dela: a porta corre para o lado;
  fechada, a grade barra a passagem e deixa ver, e aberta deixa passar.
- O pórtico nasce desligado. Na ficha dele o mestre liga "Acende e apita quando alguém passa" e escolhe tempo, luz e volume.
- O Mobiliar usa as peças novas em cinco salas modernas: recepção, sala dos investigadores e interrogatório (delegacia);
  detetive particular e repartição (escritório). O interrogatório medieval continua com a mesa de ferro.
- O pórtico, o armário de evidências, o extintor e a cela moderna o Mobiliar não põe sozinho: são escolha do mestre.
- O extintor cresceu de fábrica em 28/12/2026, no lote M9, para se reconhecer no zoom de 100%. O que já está no mapa guarda a medida dele,
  também ao trocar de versão (No suporte de 0,3 casa vira Usado de 0,9 x 0,7, e volta).
- Entrou em 29/12/2026: o pórtico **apitar só para quem leva metal** ("Só apita com metal", na ficha; o item leva "É de metal"), o
  gaveteiro, o armário de evidências e a mesa de escritório **guardarem itens**, o extintor **apagar fogo** e o quadro de investigação
  **receber fotos, bilhetes e cartões do Prelúdio**. Tudo nasce desligado.

## Referências

Tudo é desenho nosso, por código. Das fontes saíram só medidas, cores e o jeito das coisas: nenhuma imagem foi copiada,
decalcada nem guardada no repositório.

| Peça | O que a referência ensinou | Fonte e licença |
|---|---|---|
| Gaveteiro de arquivo | 15 x 26,5 polegadas de planta e 52 de altura, quatro gavetas; o puxador e o porta-etiqueta no meio de cada uma | fichas de arquivos de 4 gavetas em officedepot.com (450092) e staples.com (LLR60191): só a medida |
| Quadro branco | 63 x 40 polegadas com o pé, 23 de fundo, 69 de altura; rodízio nos quatro pés e calha de canetas embaixo | ficha de um quadro de 60 x 40 polegadas em bhphotovideo.com: só a medida |
| Balcão de atendimento | tampo de no máximo 1,05 m do lado do público, com vidro por cima; na delegacia, mais alto e mais fundo que o comum | building.govt.nz, "Accessible reception and service counters", e acumen.architecture.com.au: só a medida |
| Banco de espera | três lugares em 1,56 x 0,66 m, numa barra só, com braço entre os assentos | ficha "Linear Beam" (PDF do fabricante): só a medida |
| Armário de evidências | 48 x 24 polegadas de planta, porta de tela soldada e cadeado | fichas de armários de tela em zoro.com e globalindustrial.com: só a medida |
| Pórtico detector de metais | 2221 x 916 x 537 mm por fora e vão de 760 mm; dois painéis cinza, a travessa com o visor em cima | ficha ISC-D733-S2 em dahuasecurity.com (só a medida); foto "Walk-through metal detector.jpg", PQ77wd, Wikimedia Commons (CC BY-SA 4.0): só o jeito |
| Bebedouro | 12 x 13 polegadas de planta, garrafão de cabeça para baixo | fichas em lowes.com e globalindustrial.com: só a medida |
| Extintor | cilindro de 160 mm de diâmetro e 515 a 565 mm de altura | fichas de extintores de 6 kg em viking-life.com e nautisports.com: só a medida |
| Cela moderna | cama de aço de 27 x 76 polegadas presa na parede; vaso com pia de inox de 18 x 34 polegadas | especificação "Detention Furniture" do estado de Nova York (cama) e ficha de tci.tdcj.texas.gov (vaso com pia): só a medida |
| Mesa de escritório e mesa de interrogatório | tampo de 60 x 30 polegadas | medida de uso comum, sem ficha conferida; a barra de algema de 3/4 de polegada é a dos bancos em southwestsolutions.com |
| Quadro de investigação | sem foto com licença livre que servisse na busca de 28/12/2026: proporção de uso comum | nenhuma |
