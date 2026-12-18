# Cidade viva, parte 1: o prédio no programa (A) e a gente que senta (C)

Pedido do dono em 17/12/2026, às 22:31 (PEDIDOS.md). Plano escrito em 17/12, às 22:39. O protótipo aprovado é `docs/design/imersao/populacao/` (`DESENHO.md`, `predio.js`, `mapa.js`).
As partes 2 (zonas, População, censo e continente) e 3 (catálogo, época e objetos modernos) têm outros donos. Aqui só aparece onde esta parte encosta nelas.

## Decisões (cada uma com o porquê)

1. **O prédio é uma sala com teto.** O campo novo `RoomMeta.predio` (opcional) só vale com `roof` ligado. Ligar "Prédio" no painel liga o teto junto.
   Por quê: o teto já resolve o segredo. A jogadora recebe só a silhueta e nada de dentro (`lib/nevoa/faseDoPacote.ts`). O teto já abre quando a ficha dela entra. O bairro, que é uma sala grande sem teto com prédios dentro, não vira prédio.
2. **"Andares" é desenho e não cria andar de mapa.** O dado é `predio = { andares 1..20, jeito, material?, corDaParede?, alturaDoAndar? }`. Os jeitos são casa, sobrado, apartamento, torre e templo; cada jeito já traz os andares e as janelas dele.
   Por quê: uma torre de 8 andares no meio da rua não pode obrigar o mestre a montar 8 andares. O "andar de cima por dentro" já existe: são os **pisos na mesma cena** (`lib/pisos.ts`, com a escada `levaAoPiso`). A jogadora já recebe só o piso da ficha dela, e o corte mostra o piso em que ela está.
   Para não mentir, o painel do mestre avisa quando os andares e os pisos não batem ("esta sala tem 3 pisos por dentro e 2 andares por fora"). O número não se ajusta sozinho, porque o que vai à jogadora entregaria a lista de pisos, até o secreto.
   O `andar` de cena (`SceneFloor`, um mapa por andar) e o Retrato do prédio continuam como estão. A porta de transferência segue levando a um interior que é outra cena.
3. **A fachada só sai de dado que o desenho já recebe.** A regra é pura e mora em `regras/predio.ts`. Mestre e jogadora usam a mesma função, cada um com o mapa que tem, e isso vale para:
   - as faces sul do polígono, que deixam a sala em L, a girada e a redonda funcionarem;
   - a porta da fachada, que sai só de porta não secreta na face sul que o mapa dela tem;
   - a caixa na tela, a ordem pela base e o véu.
   Por quê: com uma conta só, o mestre e a página não divergem, e a porta secreta não aparece na fachada da jogadora.
4. **A ficha nunca fica tapada e o clique é sempre da ficha.** O prédio que cobre uma ficha fica translúcido (véu com valor), como `lib/mobilia/construcaoComFichaAtras.ts` já faz com a construção. A fachada é só desenho: não pega clique (`eventMode` none), então o clique continua indo à ficha, depois à sala pelo chão, como hoje.
   Na jogadora, o véu sai só das fichas que estão no pacote dela. Senão, um prédio que ficasse translúcido sem motivo entregaria a ficha escondida.
5. **O que serve para sentar é dado do catálogo, não regra pela forma.** O arquivo novo `lib/mobilia/usoDoObjeto.ts` tem uma tabela por `TipoMobilia`, no molde de `GRUPO_DO_OBJETO`. Ela diz o papel de cada tipo (`assento`, com `lugares`; `mesa`; `balcao`) e a frente da peça. Só esses três papéis (veja a C1); `atende`, `trabalha` e `deita` ficam em `lib/vida/jeitos/moveis.ts` como hoje.
   A geometria sai do objeto no mapa (x, y, giro, tamanho). Uma cadeira a até 1,5 casa de uma mesa olha para a mesa; sem mesa, olha para a frente dela.
   Por quê: pela forma, um caixote viraria cadeira. Com a tabela, a parte 3 só acrescenta uma linha por cadeira, banco ou mesa moderna. Ela também substitui as listas `SENTA`/`ATENDE`/`TRABALHA`/`DEITA` de `lib/vida/jeitos/moveis.ts`: uma coisa, um lugar.
6. **A Rotina de NPC usa o mesmo mecanismo.** O `conversa` do palpite (`jeitos/palpite.ts`) passa a escolher um assento da mesa, e a ficha com vida fica nele, olhando a mesa.
   A ocupação dos assentos é uma só para a cena, é da sessão e fica no `vidaStore`. A ficha com vida tem prioridade: o figurante que está no lugar dela levanta.
   **Escada:** na 1ª versão, o figurante senta só no piso da área dele, e a ficha com vida só no piso em que está. A busca de assento filtra pelo piso e não usa a escada `levaAoPiso`. Subir a escada para sentar no andar de cima vai ao PEDIDOS como ideia.
   A ficha (o disco) não muda de desenho ao sentar, só de lugar e de olhar. O boneco sentado é só do figurante.
7. **Sentar é mais um fazer da área: `senta`.** Ele entra em `FAZERES_DA_GENTE`, com a opção `senta: { ligado, minS 20, maxS 90 }` na `AreaDeGente`.
   Sem assento livre, a pessoa passeia, como os outros fazeres. Mapa ou app antigo que lê `senta` cai em `passeia` pelo leitor tolerante.

## Os efeitos (cada um liga e desliga e tem valor), em `MapData.predios` (página Cena)

| Efeito | Valor padrão | Só do mestre? |
|---|---|---|
| Altura por andar | Média (Baixa/Média/Alta) | não |
| Sombra que cresce com a altura (direção de `lib/sombra.ts`) | 100% | não |
| Janelas acesas à noite (sorteio fixo pela forma da sala, nunca pela lotação) | 60% | não |
| Corte ao entrar | 280 ms, ease-out, pode ser interrompido; "Menos movimento" só desbota | não |
| Véu da ficha tapada | 36% | não |
| Figurante que entra abre o prédio | desligado, 1 a 10 s | sim |

Ausente quer dizer os padrões acima, mas só para a sala que tem `predio`. Mapa antigo não tem `predio` em sala nenhuma, então abre e grava igual, byte a byte.

## Etapas (cada uma em até um dia; o teste da etapa tem no máximo 2 casos por situação)

**A0. O dado.** Arquivos: `types/mapa/salas.ts` (`predio`), `types/mapa/predios.ts` (novo: tipos e padrões), `types/map.ts` (`MapData.predios`), `lib/doMapFile/predioDoArquivo.ts` (novo: leitor tolerante), uma linha em `lib/mapFile.ts`, setter em `lib/fabricaDoMapa/`.
- Pronto quando: um mapa antigo grava igual (diff vazio); um mapa com prédio vai e volta; um campo torto cai sozinho com aviso; `tsc` limpo.

**A1. A regra pura.** Arquivos: `regras/predio.ts` e `regras/predio.test.ts` (novos), `regras/CLAUDE.md`. A regra cobre as peças (corpo, mais a torre do templo), as faces sul, a caixa na tela, a ordem pela base, as portas da fachada e quem tapa quem.
- Pronto quando, caso 1: duas salas coladas pela parede (uma ao norte e uma ao lado) dão a ordem certa e as caixas certas.
- Pronto quando, caso 2: uma porta secreta na face sul não vira porta da fachada. E a guarda passa (muro `regras-puras`).

**A2. O desenho da fachada.**
- A pintura é feita no estúdio (`~/jogos/texturas-labirinto`, pela regra "arte no estúdio") e encaixada em `texturas/fachada/` (novo).
- Os materiais são reboco, pedra, enxaimel e madeira. Também entra o modelo de telhado `laje`, para apartamento e torre (`lib/telhado/paletas.ts`).
- O renderer é `pixi/predios/fachadasRenderer.ts` (novo): um sprite por face, guardado em cache, pintado numa tarefa por vez e com teto de pixels, como o telhado.
- O telhado sobe pela altura só por um deslocamento que `telhadosRenderer.ts` lê. Esse arquivo tem 904 linhas e não pode crescer mais de ~20.
- Pronto quando: a folha de contato com os 5 jeitos de Dia e de Noite está em `docs/design/cidade-viva/`; a medida rápida da A6 com 30 prédios dá p95 ≤ 17 ms, feita já aqui e não só no fim.

**A3. O corte e o véu no mestre.** Arquivos: `pixi/predios/corteDosPredios.ts` (novo: animador como o das portas), `pixi/canvas/desenho/` (ligar), "Ver dentro" no menu da sala (da sessão, fora do desfazer).
- Pronto quando: na jornada só de cliques, o mestre arrasta a ficha para trás da torre e a torre fica translúcida; um clique em cima da fachada pega a ficha; a ficha que entra abre o prédio.

**A4. O painel do mestre.**
- A seção "Prédio" fica em `components/sala/SecaoDoPredio.tsx` (novo), porque `RoomControls.tsx` tem 896 linhas e recebe só a linha que monta a seção. Ela traz o jeito, os andares, o material e o aviso de pisos.
- A seção "Prédios nesta cena" fica na página Cena. Os textos vão em `rotulosDoPredio.ts`.
- Pronto quando: a jornada só de cliques muda o jeito para sobrado e a fachada ganha o 2º andar; o Ctrl+Z desfaz.

**A5. A jogadora.** Arquivos: `lib/nevoa/faseDoPacote.ts` (`predio` e efeitos só junto da silhueta com teto, como a `chamine`), `player/vista/` (o mesmo renderer), o bloco novo em `net/hostSession.vidaSecreta.test.ts` ou num `fogFilter.predio.test.ts` novo.
- Pronto quando, caso 1: a sala secreta com prédio não sai, e o "figurante abre" não sai.
- Pronto quando, caso 2: o véu não acende por ficha fora do pacote. E a Visão de jogador mostra o corte só com a ficha dela dentro.
- **A placa** (`predio.placa`) só vai à jogadora depois de ela ver o prédio pela primeira vez: alguma casa da face sul já está na exploração dela. Antes disso o `predio` vai sem `placa`; depois, a placa fica, como o mapa explorado. Pronto quando, teste de segredo (no mesmo arquivo): (a) a silhueta com teto no pacote, mas a face sul nunca vista: sem `placa`; (b) a jogadora viu a fachada e saiu da vista: a `placa` continua; a sala secreta com prédio nunca manda a placa.

**A6. A medida.** A cidade cheia (`client/desempenho/rotina-no-app/cidadeCheia.ts`, arquivo novo; o `janela.ts` não é tocado, veja o `PLANO.md`) roda com 80 figurantes, 30 fichas, 5 jogadoras, 30 prédios e a noite ligada, gravando em `docs/desempenho/cidade-viva/`.
- Pronto quando: o mestre fica na cota (A 1,0 ms sobre a base); a aba da jogadora tem p95 ≤ 17 ms; nenhuma tarefa ≥ 200 ms; pintura de fachada ≤ 50 ms por tarefa; o corte de 10 prédios ao mesmo tempo não passa de 17 ms.

**C1. A tabela de uso (Onda 0, porque a V1 dos interiores precisa dela).** Arquivos: `lib/mobilia/usoDoObjeto.ts` (novo); em `lib/vida/jeitos/moveis.ts`, a lista `SENTA` e o balcão do `ATENDE` passam a ler a tabela (as barracas, `TRABALHA` e `DEITA` ficam como estão). Só assentos, mesas e balcões, 28 tipos, cada um com a frente:
- Assentos (1 lugar, salvo dito): 1 `cadeira`, 2 `cadeiraDeEspaldarAlto`, 3 `cadeiraRemendada`, 4 `cadeiraDePlastico`, 5 `cadeiraGiratoria`, 6 `cadeiraDeFerro`, 7 `cadeiraDeInterrogatorio`, 8 `banqueta`, 9 `poltrona`, 10 `tronoReal`, 11 `sofa` (2), 12 `bancoCorrido` (3), 13 `bancoDePraca` (2), 14 `bancoDeTronco` (2), 15 `bancoDePedra` (2), 16 `bancosDeCapela` (3).
- Mesas: 17 `mesa`, 18 `mesaQuadrada`, 19 `mesaRedonda`, 20 `mesaDeCaixote`, 21 `mesaDeFerro`, 22 `mesaDePatio`, 23 `mesaDeJogo`, 24 `mesaDeBanquete`, 25 `mesaDoCarcereiro`, 26 `mesinhaDeCela`.
- Balcões: 27 `balcao`, 28 `balcaoDeTaverna`.
- Pronto quando: `jeitos/palpite.test.ts` (o robô de 24 lugares) segue verde; se um dos 7 tipos que não estavam em `SENTA` mudar um número, o commit diz qual e por quê; `tsc` limpo. A `mesaComComputador` continua `trabalha` e entra na tabela só com o M1.

**C2. Sentar é regra pura.** Arquivos: `regras/vida/assentos.ts` e `assentos.test.ts` (novos, muro `regras-puras`), `regras/CLAUDE.md`. Para cada assento, a regra dá o ponto de sentar, o ponto de chegada livre ao lado, para onde olha e o piso. A mesma função serve ao mestre (onde sentar) e à jogadora (como desenhar o sentado que chega em `vida.sentados`). O cache (WeakMap pelos `props`, como `gente/lugar.ts`) fica fora da regra, em `lib/vida/assentosDaCena.ts`.
- Pronto quando, caso 1: a cadeira ao lado da mesa olha a mesa, e a girada também; o banco corrido dá N lugares, e a cadeira sem chegada livre não conta.
- Pronto quando, caso 2: o mestre e a jogadora dão o mesmo resultado. A regra roda no mapa inteiro do mestre e no mapa recortado da jogadora (`pacoteDoRecorte`), e cada assento que ela vê sai com o mesmo ponto, o mesmo olhar e o mesmo piso.

**C3. O figurante senta.** Arquivos: `types/mapa/genteDeFundo.ts` (`senta`), `lib/vida/tipos.ts` (`Figurante.sentadoEm`), `gente/fazer.ts`, `gente/passo.ts`, `stores/vidaStore.ts` (a ocupação).
- O figurante anda até a chegada, desliza 0,3 s até o assento, fica pelo tempo sorteado e levanta para a chegada. O susto levanta na hora.
- Pronto quando: um robô de 200 sementes numa taverna de 6 mesas dá 0 dois no mesmo assento, 0 preso e 0 parede.

**C4. O desenho sentado e o fio.**
- O atlas "sentado" por lugar nasce só quando alguém senta (`pixi/gente/bonecoDaGente.ts`, `camadaDaGente.ts`), no mestre (`genteNoMapa.ts`) e na jogadora (`player/vista/genteNaCena.ts`).
- No fio, entra o campo novo `vida.sentados` (`lib/nevoa/genteParaJogador.ts`, `player/conexao/leitoresDaVista.ts`).
- Pronto quando: a folha de contato de senta e levanta está pronta; o teste de segredo confirma que `sentados` ⊆ os números à vista.

**C5. A Rotina usa o assento.** Arquivos: `jeitos/palpite.ts`, `fichas.ts`.
- Um dia salvo que aponta para uma mesa leva ao assento livre dela; sem assento livre, a ficha fica em pé ao lado, como hoje.
- Pronto quando: o robô do palpite fica verde, mais 1 caso (a ficha com vida tira o figurante do lugar).

**C6. A tela.** Arquivos: `components/gente/GenteDaSala.tsx` (o fazer "Senta" e o tempo), `rotulosDaGente.ts`.
- Pronto quando: a jornada só de cliques põe "Senta" na taverna e, em 30 s, alguém está sentado.

**Fim (F).** Atualizar os CLAUDE.md (`regras`, `lib/vida`, `lib/nevoa`, `pixi`, `player`, `lib/mobilia`).
- O diagrama `docs/diagrams/predio-e-assento.html` entra com a linha dele no INDEX.
- O teste da campanha inteira ganha o `predio`, os efeitos e o `senta` (salva, fecha, reabre, confere).
- Por último: `node scripts/guarda-do-codigo.cjs`, a suíte uma vez e a auditoria item por item contra o pedido literal.

## O que anda em paralelo, e com quem

- A trilha **A** (A0 a A6) e a trilha **C** (C1 a C6) não têm arquivo em comum: são 2 escritores `programador-frontend`. A pintura da A2 é do `designer-opus`, no estúdio. As provas e as folhas de contato são do `testador`.
- Arquivos que as duas tocam: `lib/mapFile.ts` (uma linha cada; quem vier depois faz rebase na main) e `stores/vidaStore.ts` (só a C).
- **Parte 2 (zonas)** é dona de `genteDeFundo.ts` e `GenteDaSala.tsx`. A C3 entra antes, só com o `senta`. Se a parte 2 trocar o `fazer` único por uma mistura com %, o `senta` vira mais uma linha dela.
- Encosta com a parte 2 em mais três pontos:
  - a placa da fachada lê `predio.placa?` (o ícone da função do estabelecimento, que a parte 2 preenche);
  - o "N dentro" no telhado é da parte 2, só do mestre, e é desenhado na caixa que `regras/predio.ts` dá;
  - no continente não há prédio.
- **Parte 3 (catálogo)**: cada cadeira, banco ou mesa moderna ganha uma linha em `usoDoObjeto.ts` (o contrato). Os materiais modernos da fachada (concreto, tijolo aparente, vidro) seguem o filtro de época dela. A fachada só lê `epoca` do material.
- O limite segue valendo: no máximo 3 escritores juntos, contando as 3 partes, e 5 agentes em voo. Rust: nenhum nesta parte.

## O que vai à jogadora pela rede, e o que nunca vai

- **Vai:**
  - o `predio` da sala (andares, jeito, material, cor, altura do andar), só junto da silhueta com teto que ela já recebe; a `placa`, só depois de ela ver a fachada uma vez (A5);
  - os efeitos de desenho (altura, sombra, janelas, corte, véu);
  - `vida.sentados`: os números sorteados dos figurantes sentados que estão à vista.
- **Nunca vai:**
  - o "Ver dentro" do mestre e o "figurante abre";
  - a ocupação e a reserva dos assentos, e o tempo sentado;
  - qual ficha com vida reservou o quê;
  - o "N dentro" e o dado do estabelecimento;
  - a porta secreta na fachada;
  - a lista de pisos (por isso os andares não se ajustam pelos pisos);
  - ficha, figurante ou silhueta atrás de prédio fora da vista dela.
- As janelas acesas nunca saem da lotação de verdade.

## Riscos e como aparecem cedo

- **Quadro no limite (16,8 de 17 ms).** A fachada é sprite parado e o desenho sentado só troca textura; nada roda por quadro fora do corte. A medida vem já na A2, não só na A6. Se passar, as fachadas fora da tela saem do palco.
- **Catraca de 1.000 linhas.** `telhadosRenderer.ts` (904), `RoomControls.tsx` (896) e `faseDasParedesTetosEVisao.ts` (881) estão perto. Todo código novo vai para módulo novo. A guarda roda em cada commit.
- **Prédio alto passa por cima da névoa.** O desenho sai da pegada da sala. Na A5, conferir a ordem em `lib/camadas/ordem.ts` e na Visão de jogador: o dado não vaza, mas pode ficar feio.
- **O leitor da gente na página é estrito** (`item.length !== 5` derruba o item). Por isso o sentado vai em campo à parte e nunca como 6º número.
- **A cadeira barra o passo.** O figurante iria até ela e nunca chegaria. Por isso há o ponto de chegada mais o deslize, e o robô da C3 mede o "preso".
- **Briga pelo assento entre a ficha com vida e o figurante.** A prioridade é da ficha, e o robô da C5 tem o caso.
- **Giro e frente errados em cadeira girada ou de outro tipo.** A folha de contato da C4 tem 8 ângulos; a frente de cada tipo fica na tabela.
- **Sala dentro de sala (o bairro com prédios dentro).** Só a sala com teto vira prédio; o caso entra no teste da A1.

## Perguntas abertas, já com a recomendação

1. A ficha (o disco) muda de desenho ao sentar? **Decisão do Claude:** não; muda só o lugar e o olhar.
2. A jogadora pode mandar a ficha dela sentar com um clique na cadeira? **Decisão do Claude:** fica fora desta parte e vai à fila do PEDIDOS como ideia.
3. Prédio sem teto pode ter andares? **Decisão do Claude:** não; ligar "Prédio" liga o teto.
4. A altura do andar é número ou Baixa/Média/Alta? **Decisão do Claude:** Baixa/Média/Alta (decisão 14 do protótipo).
5. Telhado plano para o moderno? **Decisão do Claude:** sim, o modelo `laje` entra na A2.
6. As janelas acesas seguem quem está dentro? **Decisão do Claude:** não. Entregaria a lotação à jogadora e custa um tique por prédio.
7. Os andares se ajustam pelos pisos? **Decisão do Claude:** não; só o aviso no painel do mestre (veja a decisão 2).
