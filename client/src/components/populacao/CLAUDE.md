# components/populacao: a aba População do Livro do mestre

Aberta em 19/12/2026 com a etapa B3 da Cidade viva (plano `docs/planos/cidade-viva/PARTE-2-ZONAS-POPULACAO-CONTINENTE.md`;
protótipo aprovado em `docs/design/imersao/populacao/`).

## Quem monta
- `LivroDoMestre.tsx` (`components/livro/`) põe o marcador `PAGINA_DA_POPULACAO` logo depois de DOCS e antes do Roteiro
  (`comDocumentosEPopulacao`) e monta `<PaginaPopulacao />` no corpo do livro, como a página Documentos. A página é do
  próprio livro: a população é da campanha (`Adventure.populacao`), não do mapa. Página no store: `'populacao'`
  (`stores/livroDoMestreStore.ts`).
- Fechada, a página não monta o miolo (`ConteudoDaPopulacao`): a aventura que muda não custa nada aqui.

## O que mora aqui
- `PaginaPopulacao.tsx`: o título, "Sessão N" com Desfazer/Refazer da população, "Corrigir a sessão" (campo de número,
  `definirSessao`), a cidade nova, a escolha da cidade (com 2 ou mais) e as três fichas: a cidade (nome, época, total de
  10 a 50.000, apagar em dois cliques), as Zonas e o Censo.
  - A VILA PEQUENA (Cidade viva parte 6, fatia a, 19/12/2026): a cidade nova tem os atalhos "Vila pequena: 10 · 20 · 30"
    (`AtalhosDaVila`, só põem o número no campo, `aria-pressed` no que está nele). Não há tipo "Vila": é só o tamanho.
    O total anda de 1 em 1 até 100 e de 100 em 100 acima (`passoDosMoradores` em `rotulosDaPopulacao.ts`).
  - A época da CIDADE manda nos nomes e nos ofícios; roupa, prédios e objetos seguem a da cena, e a nota embaixo do campo diz isso
    (28/12/2026). O "Usar na cena", quando as duas diferem, mora na página Cena (`livro/EpocaDaCena.tsx`).
- `ListaDasZonas.tsx`: cada zona com uso, padrão, o que fazem, % por hora e os moradores dela; uma aberta por vez para
  editar; a zona nova; a linha "As zonas somam X; a cidade tem Y" quando a soma difere do total (conta na tela, sem
  seletor). A zona com 0 moradores (a vila pequena com muitas zonas) diz "Esta zona tem 0 moradores" no corpo. Exporta `ApagarComConfirmacao`. O nome que escreve a cada letra com a `chave` da store é `CampoDoNome.tsx`, da cidade, da zona e da rua.
- `GenteDaZona.tsx` (Cidade viva parte 6, fatia b, 19/12/2026): a aba comanda a gente de fundo de TODAS as salas da
  zona. `OQueFazemDaZona` (o fazer: lista dos 4, "Voltar ao do uso") fica no lugar do antigo "O que fazem" só leitura;
  `GenteDaZona` vem depois das horas: "Gente andando" (o liga da zona), "Gente por sala" (Cada sala, Pouca 12, Média 24,
  Cheia 40 e o número; na cidade de menos de 100, "3 por sala na tela (a vila tem 10)"), "Senta nas cadeiras" (chance,
  quantos, tempo) e, fechado em "Susto e balanço", o susto com a volta e o balanço com a força. Cada controle mostra o
  que vale (o da zona ou o de fábrica de cada sala) e grava na zona ao mexer (`editarZona`; o arrasto junta pela `chave`
  `zona:<id>:<campo>`); "Voltar ao de cada sala" tira o campo (`null`). Os textos são os do cartão da sala
  (`gente/rotulosDaGente.ts`, um nome só) mais os de `rotulosDaPopulacao.ts`.
- `ZonaNestaCena.tsx` (Cidade viva parte 6, fatia c, 20/12/2026), no corpo da zona depois da gente: "Nesta cena", as
  salas da cena aberta que seguem a zona (lista "Salas de X nesta cena"), cada uma com "N na tela agora" (a mesma conta
  do passo, `quantosAgoraNaSala` de `lib/vida/gente/area.ts`, com o teto dos moradores e o da cena) e "Tirar" (`tirarAGente`, um
  passo do Ctrl+Z do mapa); os lugares para sentar; "Assustar a zona nesta cena" (`assustarAArea` de cada sala) e
  "Falo com aquele ali" (`gente/faloComAqueleAli.ts`; a aba que fecha desarma). Eram do cartão da sala. Cada rua pintada
  solta tem a sua linha, o seu nome ("Rua", "Rua 2") e o seu aviso de rua sem saída (28/12/2026).
- "ABRIR NA POPULAÇÃO" (fatia c): o cartão da sala chama `abrirZonaNaPopulacao(zonaId)` (`stores/livroDoMestreStore.ts`,
  campo `zonaPedida`); a página escolhe a cidade da zona e a `ListaDasZonas` abre a zona, põe o foco no cabeçalho e
  chama `zonaAtendida()`.
- A GENTE SEM ZONA (fatia d, 20/12/2026): `GenteSemZona.tsx` é a ficha "Gente sem zona nesta cena" (só aparece com
  alguma): as áreas de antes da População (sem zona, ou com o id de uma zona que não existe mais), só leitura, cada uma
  com "Levar para a População". `levarParaAPopulacao.ts` cria a zona nesta cidade com os mesmos valores
  (`regras/populacao/levar.ts`, `criarZonaLevada` da store: um passo do desfazer da população) e aponta a área para ela
  (`pintarZonaNasSalas`: um passo do mapa); qualquer metade desfeita deixa a sala com os mesmos valores. O cartão da
  sala tem o mesmo botão e leva para a primeira cidade (`cidadeQueRecebe`); sem cidade, o botão fica cinza com o motivo.
  DECISÃO do Claude: a zona criada É passo do desfazer da população (o plano §4 propunha "sem Ctrl+Z", mas isso
  zeraria o histórico da aba).
- O Senta da zona sem o campo mostra o das salas dela nesta cena quando é um só (`sentaDasSalasDaZona`): as salas que o
  pincel cria nascem sentando, e a aba não pode dizer "desligado".
- `CensoDaCidade.tsx`: "5.000 moradores · N com nome" e a lista de quem tem nome. O nome é derivado na hora
  (`pessoaDoCenso`), nunca lido do arquivo; o ofício é o do dia da consulta.
- `rotulosDaPopulacao.ts`: os nomes dos 10 usos, 3 padrões e 2 épocas e as frases. O fazer e as horas vêm de
  `gente/rotulosDaGente.ts` e `vida/rotulosDaVida.ts` (um nome só).
- A RUA PINTADA (B5, 28/12/2026) entra nas mesmas listas das salas; o nome vem de `nomeDoLugar` (`regras/populacao/rua/nome.ts`), nunca de `map.regions`. Cada rua tem embaixo da linha dela o campo do nome próprio (`AreaDeGente.nome`, formato 30 do mapa, só do mestre) e, sem beira do mapa nem porta, o aviso de que ninguém sai dela. "Vai e vem na rua" é `Zona.passagem`.

## Regras
- Só tela: as ações e as leituras são da store (`stores/aventura/fatiaDaPopulacao.ts`, `aventura/seletores.ts`); a regra é
  de `regras/populacao/`. Nada de `net/` nem `player/` (muro `tela-sem-rede`): o jogador nunca recebe nada disto.
- O DESFAZER (`stores/desfazerDaPagina.ts`; conferência da 0.6.63 e 28/12/2026). A TECLA desfaz a última coisa feita, na
  ordem real. Se ela é da página (moradores, lojas, cidades), o evento para no `onKeyDown`, antes do atalho do mapa na
  janela, e o botão que some ao ser clicado não tira a tecla dela (`useDesfazerAqui`). Se é do mapa (`Passo.fora`: a rua
  pintada, a parede), a página deixa a tecla passar, e o Ctrl+Z do mapa a desfaz. Os BOTÕES do alto desfazem só o que é da
  página: o morador com coisa do mapa por cima fica barrado, com um aviso. O histórico que uma cena traz de volta ao entrar
  não conta como coisa feita (`cenaEntrando`). No campo de texto, o Ctrl+Z é do campo. Prova: `desfazerDaPagina.test.tsx`.
- OS EVENTOS DA CIDADE (B8, 27/12/2026; regra em `regras/populacao/eventos.ts` e `eventosNaCena.ts`): `EventosDaCidade.tsx`,
  a ficha "Eventos" logo depois da cidade, com a Feira, a Festa e o Toque de recolher num botão cada. O ligado mostra a
  força e diz o que faz nesta cena agora (`efeitoDosEventos.ts`, as mesmas contas que movem a gente) ou o que falta, com
  o botão que resolve. A zona diz o evento que manda nela; a loja, "fechada: toque de recolher" e a fila da feira
  (`useEventosDaqui`, em `cenaDaqui.ts`). Textos em `rotulosDosEventos.ts`, estilo em `eventos.css`. A feira que não põe
  banca diz por quê (`semVao`, `soCasaOuLoja`); quantas há na rua pintada, o painel do pincel Zona diz (`bancasNasRuas`). Com duas cidades, a zona pintada pode dar os eventos a uma e os nomes ainda
  serem de outra: `CenaContadaNoutra` avisa, aqui e na lista, e o botão põe a cena na cidade (`cidadeQueAindaConta`).
- OS ENFEITES DA FESTA (30/12/2026; regra em `regras/populacao/enfeites/`): `FestaNoCartao.tsx`, dentro do botão da Festa: a
  hora (Dia, Tarde, Noite; a última não sai), a chave "Enfeites" e, em "Mais escolhas", palco, músicos, o meio da roda,
  bandeirinhas, luzes, cor e música (os ajustes de som do cartão do objeto). O que não coube sai dito com o motivo e o que
  fazer. "Arrumar de novo", na Festa e na Feira (`arrumarDeNovo`, `stores/bancasDaFeira.ts`), volta atrás do que o mestre
  moveu ou apagou, em todos os lugares do evento na cena; um Ctrl+Z desfaz.
- "ONDE CADA UM ESTÁ" (B8; regra em `regras/populacao/ondeEsta.ts`): `OndeCadaUmEsta.tsx`, fechada de início. Uma linha
  por pessoa e uma por sala para a gente de fundo, com busca, 60 por vez e o "Ir". `ondeEstao.ts` refaz a conta a cada
  2 s, só com a lista na tela, e leva o mapa (`irAteOLugar`; o morador é relido no clique, porque ele anda).
  O filtro "Agora, Dia, Tarde, Noite" (30/12/2026): noutra hora a lista diz o que cada um FARIA (`regras/populacao/ondeEstaria.ts`,
  com a agenda de `regras/moradia/agendaDoMorador.ts`, a mesma que o passo do morador segue), sem mudar a hora da sessão.
- O "ACHAR" do censo usa a mesma conta (`useOndeCadaUmEsta`): leva à ficha da pessoa, a onde ela anda ou à sala da zona
  dela, também noutra cena carregada. Fora de todas, o botão fica cinza; o balão diz o porquê e a nota embaixo da lista
  explica como ligar (pintar com o pincel Zona), com o botão que o põe na mão (`pegarOPincel.ts`, o mesmo das outras frases).
- A ROUPA DO PADRÃO (parte 6, fatia e2, 20/12/2026): o padrão da zona (rico, médio, pobre) chega ao boneco pelo número
  de aparência do fio (`lib/vida/gente/aparencia.ts`, o mesmo para o mestre e a jogadora) e ele veste a paleta do padrão
  (`TABELA_DOS_PADROES[p].roupa.paleta`, `regras/populacao/zonas.ts`; o desenho em `pixi/gente/desenhoDoBoneco.ts`,
  `corDaRoupa`). A gente sem zona veste a roupa de antes, traço por traço (`pixi/gente/desenhoDoBoneco.padrao.test.ts`).
  A ficha do "Falo com aquele ali" nasce na mesma cor. Folha de contato: `docs/design/populacao/folha-padroes.png`;
  medida do quadro: `docs/desempenho/cidade-viva/E2-roupa-do-padrao.json`.
- O "O que fazem" muda desde a fatia b da parte 6 (`MudancaDaZona.fazer`). Desde a fatia c a ficha "Gente de fundo" da
  sala (`components/gente/GenteDaSala.tsx`) não edita nada: diz "Zona: X", "N pessoas agora · Passeia" e "Abrir na
  População"; a sala sem gente diz para pintar com o pincel Zona, com o botão que o pega; a área de antes diz "Gente sem zona" e "Levar".
- A LARGURA (20/12/2026): o livro dá ~250 px de conteúdo. `.pop-zonas` e `.pop-pessoas` têm a coluna `minmax(0, 1fr)`:
  a implícita `auto` cresce até o min-content do filho mais largo, e o seletor "Gente por sala" (4 opções sem quebra)
  deixava a zona aberta 24 px mais larga que o livro, cortando "moradores", "Pobre", "Voltar ao do uso" e as horas. As
  opções do seletor dentro de `.pop-gente` quebram em duas linhas ("Pouca" / "12"), nunca em reticência. Controle novo
  na zona cabe em ~220 px ou quebra; prova: `e2e/prova-populacao-largura.spec.ts` (mede a borda da zona contra o livro,
  o que vaza e as opções cortadas, e a causa com o CSS antigo; com `LAB_PRINTS`, grava `vila-aba.png` e `vila-sala.png`).
- O RESUMO da ficha "Gente de fundo" FECHADA da sala (`resumoDaGenteDaSala` em `painelDePropriedades/regiao.tsx`) é
  "3 agora · Centro" (`resumoFechadoDaSala` de `gente/rotulosDaZona.ts`): a mesma conta da ficha aberta
  (`quantosAgoraNaSala`, com a zona, a hora da cena e o teto dos moradores), o número primeiro porque o resumo corta
  em 96 px. Na área sem zona, o que fazem no lugar do nome.
- Prova: `e2e/task-jornada-aba-populacao.spec.ts` (só cliques; confere o `adventure.json` que o Salvar gravou). Prints:
  `docs/design/cidade-viva/b3-*.png`. Parte 6: `e2e/task-jornada-vila-de-dez.spec.ts` (o aceite da fatia c: a vila de
  10, o pincel em 2 salas vazias, as duas com gente e nunca mais de 10 bonecos, o fazer mudado pela aba chega à sala),
  `e2e/task-jornada-pincel-de-zona.spec.ts`, `e2e/prova-gente-de-fundo.spec.ts` e `e2e/prova-cidade-viva-senta.spec.ts`
  (refeitas para o caminho da aba), `levarParaAPopulacao.test.ts` (o Levar pelas duas stores) e
  `lib/mapFile.legacy.test.ts` (3 áreas sem zona gravam igual byte a byte). Prints: `docs/design/populacao/`.
- A LOJA POR DENTRO (27/12/2026, `loja/`; regra em `regras/populacao/loja/`): `LojaPorDentro.tsx`, dentro da loja aberta em "Lojas desta cena": as mercadorias (o ponto "!" do balcão; a loja é UMA só, a do pino), quem atende, a equipe, a fila com os nomes de agora e o boato, com quem já ouviu. Cada controle parado diz ali o que falta (gente nas casas, espaço, balcão). Os textos moram em `rotulosDaLoja.ts`. O nome de cada morador, em qualquer lista daqui, sai de `nomesDaCena.ts` (o censo); a numeração "Casa 2" é uma só, `nomeDaCasa` em `rotulosDaMoradia.ts`.
- A PESSOA DA FICHA (27/12/2026, `pessoa/`; chave em `regras/populacao/chaveDaMemoria.ts`): `PessoaDaFicha.tsx` é o cartão "Quem é" da página Ficha do livro, na ficha que tem `Token.censo`: ofício, casa e o que ela lembra do grupo, por sessão. O "Falo com aquele ali" (`BotaoDoFalo`, em `ZonaNestaCena.tsx`) mora também em "Casas desta cena". Clicar em quem JÁ é ficha não faz outra: marca que falaram nesta sessão (`falarDeNovo`, em `components/gente/faloComAqueleAli.ts`; prova em `faloComAqueleAli.test.ts`).
- QUEM MORA ONDE (26/12/2026; regra em `regras/moradia/`): as fichas "Casas desta cena" (`CasasDaCena.tsx`) e "Lojas desta cena" (`LojasDaCena.tsx`), depois das da cidade e mesmo sem cidade nenhuma: são do mapa aberto (cada botão é um passo do Ctrl+Z do mapa). A casa que abriu vem primeiro, com "3 moradores guardados · casa aberta" e o que os traz de volta. Todo lugar com cama aparece com "dorme N"; aberto, diz de quais camas o número sai. Nada anda até "Pôr moradores". Quem fica sem cama, quem não chega (porta trancada, sem escada, sem caminho) e a loja sem balcão, sem dono ou sem hora aparecem com a frase e o botão que resolve. Textos em `rotulosDaMoradia.ts`, estilo em `moradia.css` (as linhas são as `.pop-zona`). O cartão da sala ganha a mesma linha (`components/gente/MoradiaDaSala.tsx`).
- A loja se arruma na vitrine (`components/loja/`, 30/12/2026), pelo botão "Abrir a vitrine" em `loja/LojaPorDentro.tsx` e na ficha do ponto. "Vende sozinha" e "quanto paga" se mudam lá, na aba Regras da casa; aqui a frase só diz como estão.
- OS BAIRROS DESTA CENA (01/01/2027, `BairrosDaCena.tsx`; só quando o mapa tem bairro): cada bairro da cidade aberta com casas, pessoas, riqueza e perigo, e quem mora nele, 60 de cada vez. Lê a cidade pelo worker do Construtor (`components/construtor/useOlhar.ts`), e por isso entra com `lazy`. É a mesma conta da ficha da Cidade: o nome mudado lá aparece no Censo daqui. A zona aberta diz em que bairros do mapa a gente dela mora (`BairrosDaZona`, em `ZonaNestaCena.tsx`), e `GenteSemZona.tsx` não lista a área das ruas de um bairro.
