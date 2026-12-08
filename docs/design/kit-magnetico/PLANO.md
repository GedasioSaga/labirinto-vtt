# Plano: mecânicas genéricas a partir do kit "Punho Magnético" do Vagn

Fontes: pedido de 28/11 11:59 (fim do `PEDIDOS.md`) e `docs/explorador/kit-vagn-lacunas.md` (itens A a L, lacunas 1 a 14). Regras do dono: uma coisa, um lugar (a mesma peça e a mesma função no editor, no motor e no texto gerado); nada do que existe some; ficha, técnica, item e condição de antes abrem e jogam igual (tudo aditivo e opcional). O dono não responde: as decisões abaixo são do Claude, pelo recomendado. Caminhos relativos a `client/src/`. Escrito só lendo o código; nada implementado.

## 0. Como construir

- Quatro etapas em sequência (E1 → E4), um dono por vez: `programador` (Opus 5.5 max) faz `lib/` e `stores/`; depois `programador-frontend` (Opus 5.5 max) faz `components/` e `pixi/`. Direto na main, sem worktree nem stash; commit por assunto a cada parte pronta (`git commit -m "<inglês>" -- <caminhos>`).
- Portões no fim de cada etapa: `rtk proxy npx tsc --noEmit` em `client` e `rtk proxy npx tsc --noEmit -p lobby/nuvem/tsconfig.json`, exit 0; os testes de batalha listados na etapa, verdes (RAM livre ≥ 3 GB). Teste novo só na etapa de testes (§7).
- Fora de todas as etapas: `net/` inteiro (inclui `net/protocol.ts`), `stores/batalha/ordem.ts`, `docs/verification/*.png`, `src/puzzles/*`, `components/puzzles/*`, `components/livros/PaginaNpcs.tsx`, `ArrastoDoBestiario`, `dbt/mundo/PaginaNpcsDBT.tsx`, `../labirinto-release`. `lobby/nuvem/src` não muda: o Worker embute o motor e sai junto no próximo publicar.

## 1. Decisões (do Claude)

- **D1 Formato.** `mecanica` versão 6 (`mecanica/modelo.ts:39`) = a 5 com os campos novos, todos opcionais. `precisaDaVersao6` só quando a técnica usa um deles; o resto segue gravado como 1 a 5. O app de antes lê a 6 como "atualize o app" (à mão), nunca pela metade.
- **D2 Nada novo no cartão fora da `mecanica`**: o leitor do cartão apaga chave desconhecida no app velho, no fio LAN e no Worker (`habilidades-rework/MAPA.md` §1.3). Item: chave nova em `BlocosDoItem` (`lib/itens/modelo.ts:141`), lida por `blocosDoItemLidos` (`lib/itens/leitura.ts:187`, o juiz do disco, do fio e do Worker) e levada na `regra` da vaga. Ficha e NPC: o `Personagem.etiquetas` que já existe (`lib/personagem.ts:240`). Condição: campos novos no catálogo (`PrazoDaCondicao` e peças, `lib/condicoes/modelo.ts`).
- **D3 O motor lê a tradução**, nunca a peça crua: técnica → `MecanicaAMao` (`mecanica/leitura.ts:364`); condição → `RegrasDoSelo` congelada no selo (`lib/condicoes/traducao.ts`).
- **D4 Um filtro de golpe só.** O "Vale em" do acumulador (`requisitos/modelo.ts:395`) vira `ValeEmDoGolpe` (o nome antigo fica de apelido): os 5 jeitos de hoje + `corpo` e `distancia`, e em qualquer um `etiqueta?` (na arma, bala ou arremesso do golpe; `etiquetaEm: 'alvo'` = no alvo). Uma função casa: `golpeVale` em `bonusDoGolpe.ts` (generaliza `parteValeNoGolpe`), contra os `FatosDoGolpe` (o `GolpeDoBonus` de hoje + corpo a corpo, etiquetas e o `OQueOGolpeTem` do Anula), montados uma vez por golpe em `lib/batalha/golpe.ts`. Uma tela (`editor/pecas/ValeEmDoMedidor.tsx`, generalizada) e uma frase (`fraseDoValeEm`). Usam: dano do acumulador, subida, gatilho, Imbuir, Marca, "Ataca com" e Anula.
- **D5 Uma etiqueta só**: texto curto comparado sem acento nem caixa (`chaveDaCondicao`). Leitor novo `lib/batalha/etiquetas.ts`: `etiquetasDaFicha` (ficha + itens equipados), `etiquetasDoGolpe` (arma, bala ou arremesso usados), `temEtiqueta`. NPC sem ficha não tem etiqueta. As `marcas` do cartão seguem só do requisito G2 (não viram material).
- **D6 Um deslocamento só**: `caminhoDoDeslocamento` (generaliza `casasDoEmpurrao`, `aoAcertarDoItem.ts:169`) e `mesa.deslocarToken` (generaliza `empurrarToken`, `lib/batalha/mesa.ts:124`, `stores/mesaDaAventura.ts:220`). Passam por eles o efeito Mover, a resposta da Pergunta, o Impacto com casas e o Empurrar do item. Desfazer = a parte `empurrao` de hoje (`registro.ts:302`).
- **D7 Um teste só**: `rolarDisputa` (`disputa.ts:135`). O teste ganha a categoria `contra`; vantagem e imunidade saem de uma função (`lib/batalha/resiste.ts`, nova) que todo rolador consulta.
- **D8 Valor da ficha = variável de fórmula**, lida na hora na ficha de quem usa (CD, dano, cura; `formula.ts`, sem mudar `cdDaExpressao`). No alcance e no tamanho da área a técnica guarda o nome do valor e o número de reserva; UMA função (`alvoComOsValores`) troca pelo valor onde há ficha: host (`golpe.ts:1029`, `:1068`), mira (`components/batalha/dadosDoMenu.ts:984`) e `alcance/doGolpe.ts:42`. Sem o valor na ficha (técnica copiada), vale a reserva.
- **D9 A zona só põe condições**: todo efeito dela é peça de condição do catálogo; a zona guarda área, prazo, quem pega e o teste.
- **D10 Sem mapa** (Arena, treino e duelo do Worker, sem `posicaoDoToken`): Mover e zona viram nota no registro ("sem mapa: o mestre move"); teste, dano e condição rodam igual.
- **D11 O Impacto com `casas` passa a empurrar de verdade** (hoje só escreve "o mestre move a ficha", `mecanica/golpe.ts:71`): mesma regra, agora executada, com linha e Desfazer. Vai nas notas da versão.

## 2. Lacuna → etapa

| Lacunas (kit-vagn-lacunas.md) | Etapa | Fecha no kit |
|---|---|---|
| 4 etiqueta de material · 5 corpo a corpo · 14 Imbuir por técnica · 12a Ação de Movimento | E1 | A, H, I, J, K, L |
| 6 vantagem no próximo ataque · 7 prazo de quem pôs · 8 um alvo por vez · 10 valor da ficha | E1 | C, D, E, G |
| 2 gasto escolhido e bônus pelo gasto · 3 filtros e teto por rodada | E2 | A, C, I, L |
| 1 empurrar/puxar com teste · 9 colisão · 11 teste com categoria e resistência · 12b mover a si | E3 | B, F, G, H, I, J |
| 13 zona no chão com efeitos por etiqueta | E4 | K |

## 3. E1 Base de dados

**Dados.**
- Etiquetas: `BlocosDoItem.etiquetas?: string[]` (até 8, 24 letras; arma, armadura = equipamento na parte `corpo`, munição, arremesso), lida em `blocosDoItemLidos` e no Acervo (`itemDoCatalogoLido`, `lib/acervoDeItens.ts`). Ficha/NPC: `Personagem.etiquetas`.
- `AlvoDaMecanica` (`modelo.ts:122`): `corpoACorpo?: true` (caixa; nada derivado do alcance, para o +20 corpo a corpo da raça não mudar nas técnicas de hoje); `exigeEtiqueta?: string` (junto de `exigeSelo`, basta um dos dois: o "Polarizado ou metal" da Repulsão); `alcanceDoValor?` e `areaDoValor?` (nome do valor; área só `raio`, `linha`, `cruz`, `leque`).
- `AcaoDaMecanica` (`modelo.ts:92`) e `AcaoDaTecnica` (`combate.ts:51`) ganham `movimento`.
- Peça nova `valor` (`pecas.ts`, qualquer uso, 1 por técnica): `{ valores: { nome, n }[] }`, até 6. Nome único na ficha, nunca nome ou abreviação de atributo nem "arma", "dano da arma", "dano da bala". `valoresDaFicha(personagem)` (novo `lib/batalha/valoresDaFicha.ts`, memo por ficha) lê as técnicas montadas; o primeiro nome vence e o editor avisa o repetido.
- `PecaImbuir.valeEm?: ValeEmDoGolpe` (ausente = todo golpe, como hoje).
- Marca da técnica (`PecaMarca`, `pecas.ts:286`) e da condição (peça `marca`): vezes/mult de 1 a 5 (hoje 2, `pecas.ts:739`, `condicoes/modelo.ts:222`), o 1 só junto de `vantagem?: true` (o próximo golpe de quem aproveita sai com vantagem = o marcado reage com desvantagem); `so?: ValeEmDoGolpe`.
- `PrazoDaCondicao` (`condicoes/modelo.ts:126`): `contaNaVez?: 'quemPos'` (desconta no fim da vez de quem pôs; a vez em que nasceu não conta) e `umAlvo?: true` (pôr em outro tira do anterior, por quem pôs).

**Motor.**
- `formula.ts`: variável = atributo, depois valor da ficha. "10 + Proficiência em Fruta + mod(Espírito)" fecha na CD, no dano e na cura.
- `golpe.ts` monta os `FatosDoGolpe` e os guarda no `GolpeDaBatalha` (só do host); corpo a corpo = Atacar por `atacarCorpoACorpo` (`golpe.ts:1529`) ou técnica com a caixa (`linhaDasPecas` põe `corpoACorpo: { somaDaRaca: true }`, a regra da raça que já existe).
- Imbuir: `extraDeTodoGolpe` e `perguntasDoGolpe` (`mecanicasAMao.ts`) só perguntam se `golpeVale(imbuir.valeEm, fatos)`.
- Exige etiqueta: `soContraOSelo` (`leitura.ts:413`) vira `soContra { selo?, etiqueta?, motivo }`, conferido no host e na mira.
- Ação de Movimento: `acoes.ts` gasta 1 Movimento (apagada sem ele; os blocos da vez caem como no andar); `lerAcao` lê "Ação de Movimento" no texto.
- Selo: `SeloDaBatalha.posPor?` (o personagem que pôs, via `OndeNasceOSelo`, `lib/batalha/selos.ts:147`); `RegrasDoSelo.contaNaVezDeQuemPos?` e `umAlvo?` saem de `traducao.ts`. `contarSelos` (`lib/batalha/selos.ts:500`) desconta esses na vez de quem pôs; `entradaDoSelo` (`:443`) põe em `apagados` a mesma condição do mesmo `posPor` em outra ficha. `quemPos` (`stores/batalha/vez.ts:553`) lê `posPor` primeiro.
- Marca: `marcaVantagem?`/`marcaSo?` no selo; `vantagemDaReacao` (`lib/batalha/condicoes.ts:353`) dá desvantagem ao marcado contra o golpe de `marcaDe` que passa no `marcaSo`; x1 não multiplica o dano.

**Editor.** `LinhaDaAcao`: cartão "Movimento". `BlocoDoAlvo`: caixa "Golpe corpo a corpo"; "Só em quem tem: [selo] ou [etiqueta]"; ao lado do alcance e do tamanho da área, "do valor [Campo ▾] (2)". `BlocoDoTeste`: embaixo da fórmula da CD, os valores da ficha como atalho. Peça nova "Valores da ficha" (`editor/pecas/PecaValor.tsx` + `registro.ts`). `PecaImbuir`: "Vale em". `PecaMarca` (técnica e condição): x1, "com vantagem", "só em". `PrazoESaida` (condições): "conta na vez de quem pôs" e "um alvo por vez". `ItemDoCatalogoDialog`: "Etiquetas", com as já usadas no Acervo como sugestão.
**Mira.** Alcance e área pelo valor ("Campo: 2 casas"); custo "Ação de Movimento"; "Imbuir?" só nas técnicas do Vale em; o alvo sem o selo nem a etiqueta sai com o motivo.
**Registro.** "Polarizado sai do Goblin (um alvo por vez)"; "Polarizado acaba no fim da vez do Vagn"; "Puxado: o alvo reage com desvantagem (marca)".
**Texto gerado** (`mecanica/resumo.ts`, `textoGerado.ts`, `lib/condicoes/frasesDaCondicao.ts`): "Ação de Movimento"; "corpo a corpo"; "alcance Campo (2 casas)"; "CD 10 + Proficiência em Fruta (1) + mod(Espírito)"; "só em quem tem Polarizado ou é Metálico"; "conta na vez de quem pôs; um alvo por vez".
**Arquivos.** `lib/batalha/mecanica/{modelo,pecas,leitura,resumo,textoGerado}.ts`; `lib/batalha/{formula,bonusDoGolpe,golpe,acoes,combate,selos,condicoes,marca,mecanicasAMao}.ts`; novos `lib/batalha/{etiquetas,valoresDaFicha}.ts`; `lib/batalha/alcance/doGolpe.ts`; `lib/batalha/requisitos/modelo.ts`; `lib/condicoes/{modelo,leitura,traducao,frasesDaCondicao}.ts`; `lib/itens/{modelo,leitura}.ts`; `lib/acervoDeItens.ts`; `stores/batalha/{selos,vez}.ts`. Tela: `components/batalha/blocos/{BlocoDoAlvo,BlocoDoTeste}.tsx`, `components/batalha/editor/linhas/LinhaDaAcao.tsx`, `components/batalha/editor/pecas/{PecaImbuir,PecaMarca,ValeEmDoMedidor,PecaValor}.tsx` e `registro.ts`, `components/batalha/dadosDoMenu.ts`, `components/condicoes/editor/{PrazoESaida.tsx,pecas/PecaMarca.tsx}`, `components/ItemDoCatalogoDialog.tsx`.
**Pronto quando:** portões exit 0; verdes, sem mexer em fixture: `src/lib/batalha/mecanica`, `src/lib/condicoes`, `src/stores/batalhaFabrica.{reworkHabilidades,selosNaVez,selosETestes,condicoesPilhasEContra,condicoesNadaSome,prazoDaMesa,mecanicasFatiaF}.test.ts`; uma técnica de hoje lida e gravada de novo continua com a versão de antes (`precisaDaVersao6` falso).

## 4. E2 Acumulador

**Dados.**
- `SubidaDoAcumulador` (`requisitos/modelo.ts:342`) += `se?: ValeEmDoGolpe` (só nas subidas de golpe: acerta, apanha, esquiva, derruba, "se acertar") e `porRodada?: number` (1 a 99, por regra).
- `AcumuladorDaFicha.bonusPor?: 'gasto'`: o dano (ganho e marcos) vale só no golpe que gasta, pelo que gastou (gastou 2 = o valor do nível 2); os atributos dos marcos seguem pelo nível. Ausente = pelo nível, como hoje.
- Requisito A4 `contador` (`:123`) += `ate?: number`: com `gasta`, quem usa escolhe na hora de `nivel` até `ate` (no máximo o que tem); com `ate`, `nivel` aceita 0 (o "pode gastar até 2" não exige carga); não junta com `tudo`.
- `PecaGatilho.se?: ValeEmDoGolpe` (só em "Ao acertar", "Ao ser atingido" e "Ao receber dano": a Alvo Polarizado "só corpo a corpo").
- Estado: `CombateDoPersonagem.subidasNaRodada?: { [acumulador#regra]: { rodada, n } }`, que volta no Desfazer pela parte "combate" da linha.

**Motor.**
- `stores/batalha/nucleo.ts` manda os `FatosDoGolpe` nos eventos de golpe; o "apanha" com filtro sai do laço dos golpes (dano sem golpe, como o Queimando, não passa em filtro). `deltaDoEvento` (`acumuladorNaBatalha.ts:128`) confere `golpeVale(regra.se, evento.golpe)` e o `porRodada`.
- Mantido e escrito: a carga ganha no golpe só entra depois que ele resolve (`nucleo.ts:429`); o golpe nunca gasta a carga que ele mesmo deu.
- Gasto escolhido: a mira pergunta (chave `req.<id>`, `PerguntaNaHora` numérica de `nivel` ao teto; NPC e robô = o teto); o host confere contra o nível de agora e o `ate`; `gastosDosRequisitos` gasta o escolhido; `golpe.ts` soma "+20 (Carga Magnética: gastou 2)" por `valorDoGanho` e os marcos do gasto.
- Gatilho: `EventoDoGatilho` (`passivas.ts`) += `golpe?: FatosDoGolpe`; com `se`, só dispara se passa.

**Editor.** `PecaAcumulador` (e o editor dos Acumuladores): em cada "Sobe", "só em [Vale em]" e "no máximo [N] por rodada"; no ganho, "pelo nível / pelo que gastou". `BlocoDosRequisitos` (A4): "gasta N / tudo / de N até M, escolhe na hora". `PecaGatilho`: "só em [Vale em]".
**Mira.** "Gastar quantas Cargas? 0 · 1 · 2" com a prévia do dano; o chip do acumulador com o teto ("1/1 nesta rodada").
**Registro.** "Vagn gastou 2 Cargas (+20)"; "Carga Magnética +1 (corpo a corpo)"; "Carga não sobe: já subiu 1 nesta rodada".
**Texto gerado.** "Sobe 1 ao acertar golpe corpo a corpo com Metálico (no máximo 1 por rodada)"; "+10 de dano por Carga gasta"; "gasta de 0 a 2 Cargas (escolhe na hora)".
**Arquivos.** `lib/batalha/requisitos/{modelo,ler,avaliar,gastos,frases}.ts`, `lib/batalha/{acumuladorNaBatalha,combate,golpe,passivas}.ts`, `lib/batalha/mecanica/{pecas,leitura,resumo}.ts`, `stores/batalha/{nucleo,gastosDosRequisitos,passivas}.ts`. Tela: `components/batalha/editor/pecas/{PecaAcumulador,PecaGatilho,ValeEmDoMedidor}.tsx`, `components/batalha/blocos/{BlocoDosRequisitos.tsx,requisitosNaTela.ts}`, `components/batalha/{MiraDoGolpe.tsx,dadosDoMenu.ts}`.
**Pronto quando:** portões exit 0; verdes: `src/lib/batalha/requisitos`, `src/lib/treino` (robô e duelo), `src/stores/batalhaFabrica.{acumuladorMarcoEValeEm,reworkHabilidades,vezEGolpes}.test.ts`; acumulador sem os campos novos dá o mesmo nível e o mesmo bônus de antes.

## 5. E3 Deslocamento

**Dados.**
- `Mover = { quem: 'alvo' | 'quemUsa'; rumo: 'longe' | 'perto'; casas: 1-12; teste?: TesteDoTipo; colisao?: number; aoChegarColado?: CondicaoDaPeca }`.
- `Efeito` += `{ tipo: 'mover' } & Mover` (sai de `EFEITOS_QUE_AINDA_NAO_RODAM`, `modelo.ts:569`); `RespostaDaPeca.mover?` (`pecas.ts:114`; a Polaridade: Atração = perto, Repulsão = longe).
- `contra?: 'deslocamento' | 'desarme' | 'derrubar'` no teste da técnica (`Teste` resistência e disputa, `modelo.ts:171`) e no teste do selo (`TesteDoTipo`, `:345`); o teste do Mover é sempre "contra deslocamento".
- Peça nova `resiste` (só na passiva): `{ contra: Categoria[]; como: 'vantagem' | 'imune'; enquanto?: { acumulador, nivel }; testaSempre?: { atributo, cd } }`. A Âncora: vantagem contra as três enquanto Carga 1 ou mais; `testaSempre` = até o deslocamento sem teste pede um teste a ela.

**Motor.**
- `caminhoDoDeslocamento(referencia, movido, casas, rumo, passa)` → `{ casas, parou: 'fim' | 'colado' | 'parede' | 'borda' | { ficha } }`: casa por casa (diagonal quando estão na diagonal), parando antes da parede (a da visão e do alcance), da ficha e da borda; no "perto", para colado sem colisão. `casasDoEmpurrao` fica como atalho dela.
- `mesa.deslocarToken(sceneKey, tokenId, { de: tokenId | Casa, rumo, casas })` → `EmpurraoNaMesa` + `parou`, fora do Ctrl+Z do mestre; `empurrarToken` passa a chamá-la.
- No acerto (`stores/batalha/selos.ts`, junto do `itemNoAcerto`, `:269`): por alvo que pegou o golpe (não passou no teste da técnica), rola o teste do Mover (se houver) com a resistência dele; falhou = move. Área: no "perto" move antes o mais perto de quem usa, no "longe" o mais longe. Parou em parede ou ficha antes do fim = quem andou toma `colisao`, e a ficha batida também (dano comum, sem reação e sem tipo, na mesma linha). Terminou colado com `aoChegarColado` = a condição (o "Puxado" do catálogo: Marca x1 com vantagem, de quem pôs, sai no golpe, só corpo a corpo).
- Mover a si (`quem: 'quemUsa'`): quem usa anda até N casas rumo à âncora, o alvo escolhido (com `exigeSelo`/`exigeEtiqueta`) ou a casa escolhida (`centro: 'ponto'`; o metal do mapa = requisito J1 "há metal ali?"). Não gasta blocos nem conta como "andou".
- Impacto com `casas` > 0 (`mecanica/golpe.ts`) e Empurrar do item viram Mover longe (D11).
- `resiste.ts`: `vantagemContra(contra, ficha, combate)` → vantagem ou imune; os três roladores (o teste do uso, `testeDoSelo`, o teste do Mover) juntam com a vantagem de sempre; imune = passou sem rolar.

**Editor.** `BlocoDosEfeitos`: efeito "Mover" (quem, longe/perto, casas, teste, dano ao bater, condição ao chegar colado); o mapa 13x13 do papel (`ColunaDoPapel`) desenha a seta pela mesma `caminhoDoDeslocamento`. `PecaPergunta`: cada resposta "não move / puxa N / empurra N". `BlocoDoTeste` e `PecasDoSelo`: "teste contra: deslocamento / desarme / derrubar". `LinhaDoGolpe` (Impacto): "empurra N casas", sem o "o mestre move". Peça nova "Resiste" (`editor/pecas/PecaResiste.tsx` + `registro.ts`). O "Testar" do editor diz a frase, sem mapa.
**Mira.** Prévia por alvo: a seta e a casa onde para ("puxado 2, fica colado"; "bate no Orc: 10 em cada"; "parede: 10"); "Âncora: vantagem" no alvo que resiste; no mover a si, o caminho até a âncora. A prévia usa o mapa do cliente; quem decide é o host.
**Registro.** "Goblin puxado 2 casas (Força 9 + 1 = 10 contra CD 14)"; "bateu na parede: 10"; "Goblin e Orc se chocam: 10 em cada"; "Orc resiste com vantagem (Âncora Magnética)"; "Vagn anda 3 casas até o Goblin"; "sem mapa: o mestre move". O Desfazer volta a ficha e o dano.
**Texto gerado.** "Puxa 2 casas para perto de quem usa, sem atravessar parede; batendo em parede ou ficha, 10 de dano em cada"; "teste contra deslocamento"; "Enquanto Carga Magnética 1 ou mais: vantagem nos testes contra deslocamento, desarme e derrubar".
**Arquivos.** `lib/batalha/mecanica/{modelo,pecas,golpe,leitura,resumo,textoGerado}.ts`, `lib/batalha/{aoAcertarDoItem,mesa,disputa,golpe,registro,condicoes}.ts`, novo `lib/batalha/resiste.ts`, `stores/mesaDaAventura.ts`, `stores/batalha/{selos,golpe}.ts`. Tela: `components/batalha/blocos/{BlocoDosEfeitos,BlocoDoTeste,PecasDoSelo}.tsx`, `components/batalha/editor/{ColunaDoPapel.tsx,linhas/LinhaDoGolpe.tsx,pecas/PecaPergunta.tsx,pecas/PecaResiste.tsx,pecas/registro.ts}`, `components/batalha/MiraDoGolpe.tsx`.
**Pronto quando:** portões exit 0; verdes: `src/lib/batalha` (inteiro, uma vez), `src/stores/batalhaFabrica.{itemNoAtaque,selosETestes,mecanicasFatiaB,mecanicasFatiaC,mecanicasFatiaD,mecanicasFatiaE,mecanicasF2b}.test.ts`; o empurrão do item anda o mesmo de hoje; Impacto com 0 casas joga igual.

## 6. E4 Zona no chão

**Dados.**
- `Efeito` += `{ tipo: 'zona'; rodadas: 1-10; presa: 'chao' | 'quemUsa'; pegas: { quem; condicao: CondicaoDaPeca; teste?: TesteDoTipo }[] }` (1 ou 2 pegas). A forma da zona é a área da própria técnica.
- Estado: `TurnosDaCena.zonas?` (`turnos.ts:94`): `{ id, cartaoId, nome, donoTokenId, centro: Casa | null, forma, ateRodada, pegas, testou: { [tokenId]: rodada } }`, lido e gravado em `batalhaSalva.ts`; `SeloDaBatalha.daZona?`, como o `daAura` (`combate.ts:990`).
- Peças novas de condição (`condicoes/modelo.ts:95`): `ataque { faz: 'desvantagem' | 'vantagem'; se?: ValeEmDoGolpe }` ("ataca com desvantagem com arma Metálico"); `deslocamento { porcento: -100 a 100; se?: { etiqueta; parte? } }` ("−50% com armadura Metálico"); `anula` += `so?: ValeEmDoGolpe` (o contrário do `exceto`: só anula golpe à distância com Metálico = o projétil suspenso).

**Motor.**
- `lib/batalha/zona.ts` (nova, pura, no molde de `aura.ts`): quem está dentro (centro fixo, ou a pegada de quem usou se presa), as pegas que valem, quem precisa testar.
- Ao usar: a zona nasce e quem está dentro testa (no lugar do selo da técnica, para não pegar duas vezes). Quem entra e quem começa a vez dentro (a store confere a cada gravação, como `comAurasEmDia` em `stores/batalha/nucleo.ts`, e no começo da vez em `stores/batalha/vez.ts`): pega com teste = rola com a resistência; falhou = a condição pelos turnos dela; passou = testa de novo na próxima vez dentro. Pega sem teste = vale enquanto dentro e sai ao sair. A zona some no começo da vez de quem usou depois de `rodadas` rodadas, ou no fim da batalha.
- `ataque` → `RegrasDoSelo.atacaCom`, lido em `vantagemDaReacao`: o alvo reage com vantagem contra quem ataca com desvantagem, se o filtro passa nos fatos do golpe dele. `deslocamento` → `limiteDosBlocos` (`acoes.ts:79`) com a %, se um equipado tem a etiqueta. `anula.so` → `anulaODano.ts`/`anulacaoNoGolpe.ts` por `golpeVale`.
- Mapa do mestre: `pixi/drawZonas.ts` no molde de `drawAuras.ts`, chamado em `pixi/PixiCanvas.tsx`. O jogador vê as condições (pastilhas), como na aura; a zona não vai ao fio.

**Editor.** `BlocoDosEfeitos`: efeito "Zona no chão" (rodadas, no chão / anda com quem usa, até 2 pegas com quem, condição e teste); o papel mostra a área com "fica 2 rodadas". Condições: peças "Ataca com" e "Deslocamento" e o "só em" do Anula (`components/condicoes/editor/pecas/{PecaAtaque,PecaDeslocamento,PecaAnula}.tsx` + `registro.ts`); o boneco da condição mostra o efeito.
**Mira.** A área com "fica 2 rodadas: inimigo que entrar testa Espírito CD 13".
**Registro.** "Campo de Arrasto: zona raio 2 por 2 rodadas"; "Goblin entrou na zona: Espírito 8 contra CD 13, Arrastado (2 turnos)"; "Arrastado: ataca com desvantagem (Sabre de Ferro)"; "Bala de Ferro anulada (Campo Magnético)"; "a zona acabou". Desfazer: parte nova `{ tipo: 'zona'; antes; depois }` no `Reversao`.
**Texto gerado.** "Deixa uma zona (raio 2) por 2 rodadas: inimigo que entra ou começa a vez nela testa Espírito ou fica Arrastado 2 turnos"; na condição: "ataca com desvantagem com arma Metálico; deslocamento −50% com armadura Metálico; anula golpe à distância Metálico".
**Arquivos.** `lib/batalha/mecanica/{modelo,leitura,resumo,textoGerado}.ts`, novo `lib/batalha/zona.ts`, `lib/batalha/{turnos,batalhaSalva,combate,condicoes,acoes,anulaODano,anulacaoNoGolpe,registro}.ts`, `lib/condicoes/{modelo,leitura,traducao,frasesDaCondicao}.ts`, `stores/batalha/{nucleo,vez}.ts`. Tela: `components/batalha/blocos/BlocoDosEfeitos.tsx`, `components/condicoes/editor/` (peças e `registro.ts`), `pixi/{drawZonas.ts,PixiCanvas.tsx}`.
**Pronto quando:** portões exit 0; verdes: `src/lib/batalha`, `src/lib/condicoes`, `src/stores/batalhaFabrica.{auraNoMapa,condicoesBloqueioESaida,condicoesNadaSome,prazoDaMesa,recursosDaBatalha}.test.ts`; batalha salva sem `zonas` abre igual; a aura de hoje igual.

## 7. Etapa de testes (depois da E4): 5 batalhas

Fixture nova `lib/batalha/fichasDoKitMagnetico.testkit.ts` (Vagn com o kit inteiro montado só com peças; Goblin com Sabre e armadura Metálico; Orc com "Âncora"; parede no mapa de teste) e `stores/batalhaFabrica.kitMagnetico.test.ts`, um caso por "condição" do pedido:
1. **Punho de Massa e Estilhaço:** Carga 3, gasta tudo = +30; Estilhaço gasta 2 escolhido = +20 e fica 1; Imbuir pergunta nos dois e não na Atração; a Carga do acerto entra depois do golpe, só no corpo a corpo, 1 por rodada.
2. **Atração Brutal:** área = Campo (2); mudar o Campo para 3 muda a área sem editar a técnica; dois alvos em fila se chocam (10 em cada); o puxado fica colado e o próximo corpo a corpo do Vagn sai com vantagem, e a marca sai.
3. **Repulsão Violenta:** recusa quem não é Polarizado nem Metálico; empurra 2 contra a parede, para em 1 e toma 10; o Orc com Carga 1 rola com vantagem, com Carga 0 não.
4. **Alvo Polarizado e Passo de Tração:** o acerto corpo a corpo põe, à distância não; marcar outro tira do primeiro; acaba no fim da próxima vez do Vagn; o Passo gasta o Movimento e anda até 3 casas rumo ao Polarizado, parando antes da parede.
5. **Campo de Arrasto:** zona por 2 rodadas; quem entra testa; o Arrastado ataca com desvantagem com o Sabre, tem metade dos blocos com a armadura, a bala Metálico no Vagn é anulada; a zona some na hora certa e o Desfazer devolve tudo.

## 8. Riscos e como ver cedo

- **Chave que some:** a `etiquetas` do item tem de entrar em `blocosDoItemLidos` e no leitor do Acervo; o app velho que regravar o item a apaga. Ver: salvar e reabrir um item com etiqueta e conferir o JSON.
- **Etiqueta da ficha é editável pelo jogador** (`net/protocoloDoPersonagem.ts:116`): ele pode tirar "Metálico" de si. O mestre vê no registro; se virar problema, a etiqueta de regra passa a ser só do mestre.
- **Desfazer:** `subidasNaRodada` e `zonas` precisam voltar pela linha (conferir `combateSemALinha` e o `Reversao`). Ver: Desfazer duas vezes seguidas em cada etapa.
- **Nome de valor:** fórmula de hoje com uma palavra igual a um valor novo passaria a fechar; o leitor recusa valor com nome de atributo e o editor avisa o repetido.
- **Condição nova no app de antes:** o leitor estrito (`lerPrazoDaCondicao`) a lê torta e cai no "Confira". Aceito: o app é publicado junto.
- **Respostas no pedido:** o teto é 12 (`perguntaNaHora.ts:19`); 3 perguntas + Marcar + Imbuir + raça + gasto cabem, mas a mira deve avisar antes de o host recusar.
- **Arena e duelo do Worker:** sem mapa, Mover e zona viram nota (D10); a condição criada pelo mestre não tem regra lá (limite de hoje).
- **`pixi/PixiCanvas.tsx` é compartilhado:** só a linha que chama `drawZonas`; conferir `git status` antes de editar.
- **O Impacto com casas passa a mover sozinho** (D11): o mestre que movia à mão moveria duas vezes; o registro diz "empurrado N casas" e o Desfazer volta.

## 9. Etiquetas para escolher (04/12)

Pedido do dono (04/12 23:02, PEDIDOS.md; print `tmp/etiquetas/pedido-10.png`): "aqui as etiquetas é só de escrever, você deveria fazer um conjunto baseado nas técnicas que já tem para escolher e caso queiramos criar uma nova ter algum lugar para criar".

**O que mudou.** O campo Etiquetas (a ficha, o item do Acervo e o "ou a etiqueta" do alvo da técnica) virou UM seletor: em cima as postas (chips com ×), embaixo o conjunto inteiro para marcar, cada etiqueta com quem a lê ("lida por: Toxina Cumulativa", com o ponto de latão) ou "nenhuma regra lê ainda", e no pé o "+ Nova etiqueta". Peças:
- `lib/batalha/conjuntoDeEtiquetas.ts` (puro): `etiquetasLidasEm` (toda chave `etiqueta`/`exigeEtiqueta` de uma técnica, condição ou item, a qualquer profundidade), `conjuntoDeEtiquetas` (junta sem repetir pela chave de `temEtiqueta`), `ETIQUETAS_EMBUTIDAS`, `textoDeQuemLe` e o catálogo puro (`lerCatalogoDeEtiquetas`, `catalogoComEtiqueta`, `catalogoSemEtiqueta`).
- `stores/conjuntoDeEtiquetasStore.ts` (puro, sem Tauri): o que o seletor lê. Vazio no site do Lobby e no jogador.
- `stores/etiquetasCriadasStore.ts` + `lib/etiquetasNoDisco.ts` (app do mestre): o catálogo de etiquetas e o `ligarOConjuntoDeEtiquetas` (as fontes do app no store puro), chamados no `App.tsx`.
- `components/SugestoesDeEtiqueta.tsx`: o `CampoDeEtiquetas` trocado por dentro (props novas `rotulo` e `maximo`); o datalist, `useEtiquetasSugeridas` e `ListaDeEtiquetas` saíram. `BlocoDoAlvo.tsx` usa o mesmo campo com `maximo={1}`. CSS em `main.css` (`.lb-etq__*`).

**Commits:** `8dddf8d43` (o seletor, o conjunto, o catálogo, os 4 testes); o seguinte traz a jornada, os prints e este registro.

**tsc:** `rtk proxy npx tsc --noEmit -p .` sem erro nos arquivos desta leva; os 9 erros que restam são todos de `lib/treino/achar.*` (arquivos temporários do agente do "Achar os números", fora do git, em andamento).

**Decisões do Claude** (o dono não responde perguntas nesta leva; todas pelo recomendado do orquestrador):
1. **Um seletor, três lugares.** O alvo da técnica guarda uma etiqueta só (`exigeEtiqueta`): o mesmo campo com `maximo={1}`, a marca vira bolinha, marcar outra troca e clicar na marcada tira.
2. **Lista, não chips, para o conjunto:** cada etiqueta leva a linha de quem a lê, que não cabe num chip na coluna estreita da ficha. Os chips ficam só para as postas (resumo e ×). Ordem alfabética; a marcada não pula para o topo (nada se move embaixo do ponteiro). A caixa mostra uns cinco e rola por dentro (`overscroll-behavior: contain`).
3. **Fontes do conjunto:** (a) as técnicas das fichas (da aventura aberta e do livro aberto, `mundoDoLivroStore.daPasta`), as entradas do catálogo do livro (quando o livro foi aberto), as condições de fábrica e criadas e os itens do Acervo, pela busca das chaves que LEEM (`etiqueta`, `exigeEtiqueta`; a peça nova que ler etiqueta com o mesmo nome entra sozinha); (b) a embutida Metálico, lida pelo "Há metal ali?" do Mover (`motivoDoMetal`, `golpe.ts`); (c) as postas nas fichas e nos itens do Acervo (a entrada do catálogo do livro não tem etiqueta); (d) o catálogo do mestre; mais as postas no campo aberto.
4. **Polarizado NÃO entra como embutida.** É o selo (a condição) que o "Há metal ali?" aceita no lugar da Metálico: `alvoTemOPedido` compara Polarizado com os selos, não com as etiquetas. Pôr "Polarizado" como etiqueta não faria efeito nenhum, e o seletor não promete o que não acontece.
5. **O catálogo mora com a lista de condições criadas:** `etiquetas.json` na pasta aberta (ao lado do `condicoes.json`, pelo mesmo `lugarDasCondicoesAberto`), com fila por pasta, gravação segura e `.anterior`; sem pasta (mapa solto, navegador), neste computador (`localStorage`, `lb-etiquetas-criadas`). Sem migração do computador para a pasta (não havia lista antes). Arquivo ilegível ou de versão mais nova não é regravado: o aviso diz e o "Criar" não grava ali. Teto de 200.
6. **Criar:** "+ Nova etiqueta" abre o nome; digitar filtra a lista; nome novo mostra "+ Criar etiqueta «X»" (Enter faz o mesmo); nome que já existe (sem acento nem caixa) diz "Já existe: X" e o Enter marca a de lá. A criada vai para o catálogo E fica marcada no campo onde nasceu; o foco vai para a linha dela.
7. **Apagar e renomear:** apagar só a criada que nenhuma ficha, item, técnica ou condição usa (nem o campo aberto), pelo × da linha, sem confirmação (não se perde nada). Renomear fica FORA: as fichas e as técnicas guardam o texto, e renomear seguro pediria regravar fichas de pastas fechadas e técnicas do livro que o app não tem abertas.
8. **Lobby e jogador:** o store puro fica vazio; o seletor mostra a embutida e as da própria ficha, e o criar vira "+ Pôr «X»" (só no campo, sem catálogo). O fecho do componente é zustand + libs puras (nada de `@tauri-apps`); `lib/nuvem/pureza.test.ts` verde.
9. **Teclado e movimento:** a lista tem um ponto só na ordem de Tab; setas, Home e End andam; Enter e Espaço marcam; Esc no nome limpa e, vazio, fecha e devolve o foco ao "+ Nova etiqueta". Só cor anima (110 ms, a marca e o hover atrás de `hover: hover`); abrir o nome não anima (ação frequente). Linhas e botões com 44 px de alvo.

**Testes (no máximo 2 por caso), vistos vermelhos antes do conserto:**
- `lib/batalha/conjuntoDeEtiquetas.test.ts` (2): vermelho `AssertionError: expected [] to deeply equal [ [ 'Escamado', [ 'Lodo' ] ], …(3) ]` e `expected [] to deeply equal [ [ 'Metálico', true, true, 2 ], …(1) ]`.
- `stores/etiquetasCriadasStore.test.ts` (2): vermelho `AssertionError: expected undefined to be true // Object.is equality` nos dois.
- Verdes: 4 de 4. Os antigos (fichas, PlayerFicha, editor de sistema, livro de regras, kit magnético, editor da mecânica, crítico L10, nuvem `aplicar` e `pureza`): 15 arquivos, 108 testes, verdes, nada a consertar.

**Jornada só de cliques:** `client/e2e/etiquetas-para-escolher.spec.ts` (bancada do laboratório, disco de mentira). Vermelha com o `SugestoesDeEtiqueta.tsx` do HEAD: `TimeoutError: locator.scrollIntoViewIfNeeded: Timeout 15000ms exceeded. - waiting for getByRole('dialog', { name: 'Yume' }).getByRole('list', { name: 'Etiquetas', exact: true })`. Verde: abre a ficha da Yume, vê a Metálico com "lida por", marca a Metálico, cria a Voador, abre a Sombra e vê a Voador, abre a Toxina Cumulativa no editor e vê a Voador no "ou a etiqueta", marca ali, salva, e a Yume passa a mostrar "lida por: Toxina Cumulativa" (`1 passed`).

**Prints (1280 px):** `docs/qualidade-de-vida/depois/etiquetas-01-ficha-com-o-conjunto-1280.png`, `etiquetas-02-outra-ficha-ve-a-criada-1280.png`, `etiquetas-03-alvo-da-tecnica-1280.png`.

**Ficou:**
- Os outros campos de etiqueta de REGRA seguem de escrever: o "com X" do Vale em (`ValeEmDoMedidor.tsx`), o "Só se tiver a etiqueta" do Deslocamento e o do Anula no editor de condição. Fora dos três lugares pedidos; o que eles leem já entra no conjunto. Próximo passo natural: trocar os três pelo mesmo `CampoDeEtiquetas` com `maximo={1}`.
- Renomear etiqueta (decisão 7).
- O catálogo do livro (`useCatalogoStore`) só conta depois que o livro do sistema foi aberto na sessão.
- O catálogo do mapa solto (`localStorage`) não migra para a pasta.

## 10. G1, G2 e G3: as peças que faltavam para o kit novo (07/12/2026)

Pedido do dono de 07/12 (fim do `PEDIDOS.md`, a troca das técnicas de uma ficha da campanha). O detalhe da ficha mora fora do git; aqui, só as peças genéricas. Respostas do dono usadas: "material magnético" = a etiqueta Metálico (no acerto: o alvo ou um item equipado dele; no dano recebido: a arma ou bala OU a ficha de quem atacou); a Concentração SOMA na CD base (1 = base +1, 2 = base +3, 3 = acerta).

**G1, o teto da rodada somando todas as regras de subir** (`3090a9525`):
- `AcumuladorDaFicha.sobePorRodada` (1 a 99; ausente = sem teto), em `lib/batalha/requisitos/modelo.ts`; lido e regravado em `requisitos/ler.ts` (torto = sem teto, com aviso); frase "Sobe no máximo N por rodada, somando todas as regras" em `requisitos/frases.ts`.
- Motor: `deltaDoEvento` corta a subida no que cabe; `eventoNosAcumuladores` conta o que de fato subiu na chave `<id>#*` de `subidasNaRodada` (a mesma conta das regras, que o fio já aceita) e escreve "não sobe: já subiu N nesta rodada (somando todas as regras)". Soma com o `porRodada` de cada regra (vale o menor).
- Editor: `TetoDaRodadaDoMedidor` (em `ValeEmDoMedidor.tsx`), um componente só na peça Acumulador da técnica e no editor dos Acumuladores da ficha.
- Robô: `COBERTURA_DO_TETO_DO_ACUMULADOR` (`sobePorRodada: motor`) em `lib/treino/coberturaDoRobo.ts`.

**G2, a etiqueta na ficha de quem ataca** (`3090a9525`):
- `EtiquetaDoValeEm.etiquetaEm: 'quemUsa'` = a ficha de quem usa o golpe com os itens equipados (`etiquetasDaFicha`). Só a subida do acumulador o lê (`valeEmDoGolpeLido(cru, { comQuemUsa: true })`); a peça da técnica, a condição e o "Vale em" do dano seguem recusando.
- Motor: o host põe `etiquetasDeQuemUsa` nos fatos do golpe (`fatosNoAlvo`, `stores/batalha/nucleo.ts`); `golpeVale` (`lib/batalha/valeEm.ts`) procura a etiqueta onde o filtro manda. Frase: "só nos golpes de quem é Metálico".
- Editor: "com a etiqueta em quem ataca" no "Só sobe em" de cada regra (`FiltroDoGolpe` com `comQuemUsa`); os outros filtros não mostram a opção.
- Robô: `COBERTURA_DA_ETIQUETA_DO_FILTRO` (`golpe`, `alvo`, `quemUsa`: motor).

**G3, a CD somada pela Concentração: sem código novo** (`bfbfe5b85`). Cada nível da tabela "Pela Concentração" já aceita uma fórmula (`CampoDaCd`), e a disputa lê a fórmula daquele nível (`cdDaDisputa`). A carta guarda o teste assim:
`cd: { porCarga: [ { formula: '10 + Proficiência em Fruta + mod(Espírito)' }, { formula: '10 + Proficiência em Fruta + mod(Espírito) + 1' }, { formula: '10 + Proficiência em Fruta + mod(Espírito) + 3' }, 'automatico' ] }` (no editor: "Pela Concentração"; Sem carga = a fórmula; Carga 1 = a fórmula + 1; Carga 2 = a fórmula + 3; Carga 3 = "pega sem teste"). A técnica com dano precisa do dano que multiplica com a Concentração (a leitura recusa a tabela sem ela). Com Espírito 10 e Proficiência 1: 11, 12, 14 e acerta.

**Versão:** a mecânica segue na 15 (nada novo nela) e `VERSAO_DO_ACUMULADOR` segue 1. O app 0.6.26 lê `sobePorRodada` como "chave de app mais novo: atualize o app" e roda o resto SEM o teto; a regra com `quemUsa` ele guarda como "regra torta (refaça no editor)", não sobe e a conserva ao regravar. Por isso: publicar a versão antes de gravar a campanha.

**Testes (vistos vermelhos antes do conserto; logs fora do git em `tmp/fila-0627/vermelhos/`):**
- `stores/batalhaFabrica.kitMagnetico.test.ts`, G1: acerto corpo a corpo no Metálico + dano de arma Metálica na mesma rodada com teto 1 = 1, e na rodada seguinte sobe de novo. Vermelho: `expected [ 2, false ] to deeply equal [ 1, true ]`.
- o mesmo arquivo, G2: o Golem (ficha inventada, Metálico na ficha, sem arma) soca e a Carga sobe 1; o Orc sem etiqueta, nada. Vermelho: `expected +0 to be 1`.
- `lib/batalha/requisitos/acumuladorTetoEQuemUsa.test.ts` (2): a leitura, a frase e a regravação do `sobePorRodada` (0 e 100 tortos); o `quemUsa` lido só na subida. Vermelhos: `expected [ undefined, true, …(4) ]` e `expected [ undefined, null, undefined, …(3) ]`.
- `lib/treino/roboDoTetoEDoQuemUsa.test.ts` (2, os casos do robô): com o teto 1 a Carga do Brakka sobe e nunca passa do número da rodada (vermelho `[ true, true ]`); a regra "de quem é Metálico" só sobe contra o Bastião Metálico (vermelho `[ false, +0 ]`).
- `lib/batalha/mecanica/cdSomadaPelaConcentracao.test.ts` (G3): pelo Salvar do editor, 11, 12, 14 e acerta. Vermelho por mutação (a tabela ignorando a fórmula do nível, desfeita): `expected [ 11, 11, 11, 'acerta' ]`.
- Jornada só de cliques `client/e2e/lab-kit-magnetico-teto-e-quem-ataca.spec.ts` (`e5d18206f`): vermelha com o editor de antes (`waiting for ... checkbox 'no máximo por rodada, somando todas as regras'`), verde `1 passed`; prints `docs/design/kit-magnetico/provas/G12-0*.png`.

**Decisões do Claude** (o dono não responde nesta fila):
1. O teto é do medidor inteiro, numa chave própria (`<id>#*`) da mesma conta das regras: o fio e o Desfazer já a levam, sem campo novo no combate.
2. Conta o que de fato subiu (o nível no máximo não conta; no evento que sobe e cai junto, conta o saldo). A peça "+N" da técnica e o nível do começo ficam fora do teto: não são regras de subir.
3. As notas do registro repartem o que subiu entre as regras com filtro (duas regras no mesmo golpe com teto 1 = uma nota "+1"), para o registro não somar 2.
4. `quemUsa` só na subida do acumulador: assim a mecânica não precisa da versão 16. Pôr em peça da técnica (gatilho, Imbuir, Marca) pede a 16 (`precisaDaVersao16`) e fica para quando alguém pedir.
5. `quemUsa` olha a ficha e os itens equipados de quem bate (o mesmo leitor do `alvo`). Para o "arma ou bala OU ficha de quem atacou", a carta usa duas regras de "receber dano" (etiqueta na arma ou bala; etiqueta em quem ataca) com o teto 1 somando tudo.
6. G3 sem código: a tabela já aceita a fórmula em cada nível (uma coisa, um lugar: a Proficiência segue num Valor da ficha).

**Ficou (com dono e motivo):**
- Claude principal: publicar a versão com G1 e G2 ANTES de gravar a campanha (o 0.6.26 roda sem o teto e não sobe pela regra `quemUsa`); o Worker do Lobby embute o motor e só ganha o teto no mesmo publicar.
- Claude principal: avisar o dono que, num app 0.6.26, a regra "de quem é Metálico" aparece como "regra torta (refaça no editor)" (o app de antes não a conhece; ela fica guardada e volta a valer ao atualizar).
- Claude principal: a Carga 3 = "acerta" veio do texto do dono, não da resposta (que só falou de 1 e 2); avisar.
- ~~Fechamento: a suíte inteira do vitest não rodou nesta etapa (só os 13 arquivos focados, 42 testes verdes, com o guarda `lutaAutomatica.igual.test.ts`).~~ Feito no Fechamento de 07/12: 0 vermelhos (ver o fim desta seção).
- Frente: no editor da técnica a 1280 px, o "nível por rodada, somando tudo" do teto quebra para a linha de baixo (print G12-01); cosmético, sem conserto nesta etapa.

**E3, as cartas montadas e provadas fora do git (07/12/2026).** As 8 cartas e as 4 condições da troca saíram do Salvar do editor como mestre (o montador e o provador moram em `tmp/vagn-tecnicas/`, fora do git, com o texto da ficha). Leiaute: uma passiva "fundamentais" com o acumulador (o mesmo id de antes), os Valores (Campo, Proficiência) e o gatilho "Ao acertar" que pergunta; o Plano B (cartas separadas) não foi preciso. Provas na store da batalha com fichas inventadas de adversário: 73 de 74 conferências batem. Gravar segue com o Claude principal, depois da versão (G1/G2) e com o app fechado.
- Jornada só de cliques `client/e2e/lab-carga-teto-e-tecnica-que-gasta.spec.ts` (ficha inventada): a passiva com o acumulador ganha o teto de 1 por rodada somando tudo e libera, no marco do nível 1, uma técnica que gasta de 1 até 3, escolhidas na hora; tudo volta do disco. Vermelha no código de antes de G1 (`fc7808a5d`, extraído por `git archive` numa cópia descartável, servido por um Vite próprio): `waiting for ... checkbox 'no máximo por rodada, somando todas as regras'`; verde `1 passed` no código de agora. Prints `provas/VT-0*.png`.

**Ficou da E3 (com dono e motivo):**
- ~~Claude principal, etapa de código: o "um alvo por vez" (`prazo.umAlvo`) da condição NÃO vale quando ela entra pelo Ativar de um gatilho de passiva:~~ Feito na C3 da fila 0.6.27 (seção 11). O texto de antes: `stores/batalha/passivas.ts` (o Ativar) põe o selo com `comSeloNovo`, e quem aplica o `umAlvo` é a entrada de selo da técnica (`lib/batalha/selos.ts`, lacuna 8). Visto na prova: dois alvos ficam com a condição. Conserto: o Ativar passar pela mesma entrada. Até lá, o mestre tira a anterior à mão.
- ~~Claude principal, etapa de código: o leitor do contador de antes~~ Feito na C3 da fila 0.6.27 (seção 11), menos a cópia em `acumuladoresDaFicha.ts` (lá, "Ficou"). O texto de antes: o leitor do contador de antes (`lib/batalha/contador.ts`, `lerContador`) lê "Nível N: +X de dano" no texto de QUALQUER carta sem acumulador e cria um contador que toma o "Carregar" do menu no lugar do acumulador da ficha (`contadorNoMenu`). A carta montada foge disso com o texto "N Carga(s): +X de dano" (decisão do Claude, avisar o dono); o conserto é o leitor de antes não ler quando a ficha já tem acumulador.

**Fechamento de 07/12 (antes da versão; nenhum código mudou nele).** Depois do último código (`73c640ec2`): os 3 tsc (`-p .`, `-p ../lobby/nuvem/tsconfig.json`, `-p tsconfig.e2e.json`) com exit 0 e saída vazia; o vitest inteiro 1 vez (`--maxWorkers=2`, 11:07 a 12:21): 2559 arquivos (2544 verdes, 15 pulados), 22908 testes (22890 verdes, 18 pulados), **0 vermelhos**; as jornadas só de cliques desta fila (`lab-kit-magnetico-teto-e-quem-ataca`, `lab-carga-teto-e-tecnica-que-gasta`) e as de transformação, num Vite de dev só, sem HMR (Edge, 1 worker): 17 de 17 verdes, mais a do site no Vite do site, 1 verde. Guarda `lutaAutomatica.igual.test.ts` sem diff desde `9c8a599fa`. PNG reescritos voltaram ao HEAD. Detalhe em `docs/design/transformacoes/PLANO.md`, "Fechamento de 07/12: o que rodou".
- **Fica, com dono:** tudo o que está nas listas "Ficou" e "Ficou da E3" acima, menos a linha da suíte (feita). Na ordem do Claude principal: publicar a versão com G1/G2; com o app fechado, backup e a gravação das cartas pelos scripts de `tmp/vagn-tecnicas/` (preparar, conferir até CONFERIDO, mudadas); os avisos ao dono (regra torta num 0.6.26, Carga 3 = acerta, o "um alvo por vez" pelo Ativar, o texto "N Cargas"). As duas etapas de código da E3 (o Ativar passando pela entrada de selo; o `lerContador` não ler com acumulador) e o cosmético do teto a 1280 px continuam abertos.

## 11. C3 da fila 0.6.27: o "um alvo por vez" pela passiva e o contador de texto com acumulador (07/12/2026)

Código e testes em `02ccbf985`.

Lacunas D1 e D2 do auditor da fila 0.6.27 (o detalhe da ficha segue fora do git).

**D1, o "um alvo por vez" (`prazo.umAlvo`) quando a condição vem de uma passiva.** Os dois Ativar de passiva punham o selo direto (`comSeloNovo`); agora passam pela mesma entrada do selo da técnica (`entradaDoSelo` + `selosDaEntrada`): pôr a condição em outro alvo tira a do alvo anterior de quem pôs, com a nota "X sai de Y (um alvo por vez)" na linha e o Desfazer devolvendo os dois.
- O Ativar do lembrete do gatilho da passiva MONTADA (o caso da ficha da troca: gatilho "Ao acertar" que pergunta) não passa por `stores/batalha/passivas.ts:406`, como dizia a nota da E3: ele vai para `aplicarDisparo` em `stores/batalha/nucleo.ts` (o `porSelo`). Consertado lá também; sem isso a troca da ficha seguiria com o defeito.
- O Ativar da passiva de texto (ou da montada que liga à mão) em `stores/batalha/passivas.ts`, com o alvo escolhido.
- `textoDosTrocados` (`stores/batalha/selos.ts`) passou a ser exportado: a nota da linha é a mesma do golpe (uma coisa, um lugar).

**D2, o contador de texto de antes na ficha com acumulador.** `contadorDoPersonagem` (`lib/batalha/contador.ts`) devolve nada quando QUALQUER cartão da ficha (abas e subcartões) guarda um acumulador válido (`fichaComAcumulador`, exportada). Antes, só a carta com o acumulador era pulada, e a tabela "Nível N: +X de dano" de outra carta virava um contador que tomava o "Carregar" do menu (`contadorNoMenu`), a faixa do jogador e o medidor de `requisitosNoMenu`. Sem acumulador na ficha, o contador de texto segue igual.

**Testes (vistos vermelhos no código de antes, com os arquivos do HEAD postos de volta numa cópia; logs em `tmp/fila-0627/vermelhos/C3-*.log`, fora do git):**
- `client/src/stores/batalhaFabrica.umAlvoNaPassiva.test.ts` (fichas e condição inventadas; a condição no catálogo da mesa, pelo nome): (1) o gatilho que pergunta, Ativar em dois alvos seguidos: o primeiro perde a condição e a linha diz "(um alvo por vez)". Vermelho: `expected [ true, true ] to deeply equal [ false, true ]`. (2) o gatilho põe a condição no primeiro alvo e o Ativar da passiva de texto a põe no segundo: o primeiro perde; o Desfazer a devolve. Mesmo vermelho. (A passiva de texto ligada não liga de novo, por isso o segundo teste mistura as duas fontes da mesma condição.)
- `client/src/lib/batalha/contador.acumulador.test.ts`: (1) ficha com acumulador que sobe ao gastar a reação e outra carta com a tabela no texto: sem contador e o "Carregar" é do acumulador. Vermelho: `expected { cartao: { …(8) }, leitura: { …(2) } } to be null`. (2) sem acumulador a tabela segue sendo o contador (verde antes e depois, a guarda do comportamento de antes).
- Focados verdes depois do conserto: 22 arquivos, 104 testes (kit magnético, gatilhos L5d, rework das habilidades, fila dos gatilhos, habilidade oculta, mantida com condição, acumulador, soSe, robôs do acumulador, do preparo, do agarrão e o esperto). Guarda `lutaAutomatica.igual.test.ts` verde (5 de 5) e sem diff desde `9c8a599fa`.

**Decisões do Claude** (o dono não responde nesta fila):
1. Entrada inteira, não só o "um alvo por vez": o Ativar da passiva passa a respeitar também o "se ganhar de novo" (a mesma condição no mesmo alvo renova ou soma pilha em vez de virar um segundo selo) e o "impede". É o que o golpe já faz; selo sem condição entra igual a antes.
2. Selo barrado ou "nada muda" no Ativar da passiva de texto: o Ativar não vale (como o selo que não cabia); no gatilho, a linha diz "sem alvo ou sem lugar para o selo" (o texto de antes, não diz "barrado").
3. "Ficha com acumulador" = qualquer cartão em qualquer aba, como o `acumuladorQueCarrega` procura; não só as técnicas que valem agora.
4. Sem campo novo: a mecânica segue na 15. Sem peça nem opção nova: nada novo no balanceador (`coberturaDoRobo.ts`); o robô usa a mesma store e o guarda não mudou.

**Ficou (com dono e motivo):**
- Claude principal: `components/batalha/acumulador/acumuladoresDaFicha.ts` (`contadorDeAntes`) tem uma cópia do leitor de antes que ainda lê a tabela numa ficha com acumulador (pula só a carta com o bloco): a lista dos acumuladores da ficha e o editor podem mostrar um medidor a mais com o nome do contador de texto. Fora dos arquivos da C3; o conserto é usar `fichaComAcumulador` de `lib/batalha/contador.ts` (uma coisa, um lugar).
- Claude principal: outros caminhos ainda põem selo direto com `comSeloNovo` (forma e forma pelo gatilho, invocação, Preparação, Ajustar na batalha, marca). Não conferido carta a carta se algum deles põe condição de "um alvo por vez" na troca da ficha (a prova da E3 só achou o defeito no gatilho); se puser, vale o mesmo conserto do D1. Fora do pedido.
- Claude principal: avisar o dono que o "um alvo por vez" agora vale pelo Ativar (o mestre não precisa mais tirar a anterior à mão) e que o texto "N Cargas" da carta deixou de ser necessário (pode voltar a "Nível N" se ele quiser; a regra nova o protege). **Corrigido pela C4 (seção 12):** na batalha sim, mas a lista do editor ainda mostra o medidor do texto; o "N Cargas" fica até o conserto do `contadorDeAntes`.

## 12. C4 da fila 0.6.27: os efeitos que estavam só nos dados das cartas, provados no motor (07/12/2026)

Lacuna 4 do auditor da fila 0.6.27. O detalhe da ficha segue fora do git (`tmp/vagn-tecnicas/diferencas.md`, seção C4, e `provas/*.txt`; o provador roda a store da batalha do app sobre a mesa em memória). Sem código e sem peça nova: os 8 efeitos já tinham peça e executam (126 conferências, 0 diferenças). São eles: a marca com vantagem só no corpo a corpo e que sai no uso; o Ataca com desvantagem por etiqueta da arma; o Deslocamento −50% por etiqueta de item equipado; a recarga N (N vezes do dono travadas, livre na seguinte); o resiste contra desarme e derrubar (vale quando o teste da técnica inimiga tem a categoria); o acumulador que só desce no fim da batalha; a subida "apanha" só com dano > 0; e o Mover "até a casa" pelo chão, que para antes de parede ou ficha. A mecânica segue na 15. Nada entra no balanceador (nenhuma peça ou opção nova). O ensaio da gravação foi refeito sobre uma cópia nova da campanha de agora: só as 5 cartas saem e as 8 entram, o resto fica igual.

**Achados genéricos (dono: Claude principal; nenhum feito nesta etapa):**
- O "apanha" do acumulador conta também o dano que o escudo segura (dano > 0 em HP ou escudo). Decisão do Claude: aceitar. Para contar só o HP, o caminho é um filtro novo na subida, na definição do acumulador. Não é campo da mecânica e não pede a 16.
- No golpe de técnica, quem decide se é corpo a corpo é a caixa "Golpe corpo a corpo" da técnica, e não a arma (`golpeDoBonus`, `lib/batalha/bonusDoGolpe.ts`). Uma técnica com espada sem a caixa conta como à distância para o filtro "só em" (anula, Ataca com). O mestre precisa marcar a caixa nas técnicas de NPC que batem de perto.
- A colisão do Mover dá o dano em parede e em ficha, sem opção, mas o texto de uma carta pode pedir só um dos dois. A opção nova seria campo da mecânica, ou seja, versão 16. Não feito: o mestre devolve o dano à mão.
- A linha do registro do Mover "até a casa" sem alvo sai sem separador: "X usa <técnica> X anda 1 casa e para antes da casa escolhida". É só cosmético.
- O `contadorDeAntes` (pendência 1 da seção 11) ainda acende, na lista do editor, o medidor do texto com a tabela "Nível N" numa ficha com acumulador. Prova: com o texto literal, a lista sai com 2 medidores (o do bloco e o do texto). Por isso a carta da troca continua com "N Cargas".

**Fechamento da fila 0.6.27 (07/12, depois das C1 a C4, antes da versão; nenhum código mudou nele).** Depois do último código (`02ccbf985`): os 3 tsc (`-p .`, `-p ../lobby/nuvem/tsconfig.json`, `-p tsconfig.e2e.json`) com exit 0 e saída vazia; o vitest inteiro 1 vez (`--maxWorkers=2`, 13:18 a 14:25): 2564 arquivos (2549 verdes, 15 pulados), 22916 testes (22898 verdes, 18 pulados), **0 vermelhos**, com os 2 arquivos novos da C3 (`batalhaFabrica.umAlvoNaPassiva`, `contador.acumulador`) verdes; as jornadas só de cliques do kit magnético (`lab-kit-magnetico-teto-e-quem-ataca`, `lab-carga-teto-e-tecnica-que-gasta`), a `lab-l4-gasto-da-carga-na-mira` (a C3 mexeu no contador) e as de transformação, num Vite de dev só, sem HMR (Edge, 1 worker): 19 de 19 verdes, mais a do site no Vite do site, 1 verde. Guarda `lutaAutomatica.igual.test.ts` sem diff desde `9c8a599fa`. PNG reescritos voltaram ao HEAD. Detalhe em `docs/design/transformacoes/PLANO.md`, "Fechamento da fila 0.6.27: o que rodou".
- **Fica, com dono (Claude principal):** as listas "Ficou" da seção 11 e os achados da seção 12 (o `contadorDeAntes` e o "N Cargas", os outros `comSeloNovo`, o "apanha" com escudo, a caixa "Golpe corpo a corpo", a colisão do Mover, o separador do registro); publicar a versão com G1/G2; com o app fechado, backup e a gravação das cartas pelos scripts de `tmp/vagn-tecnicas/` (o ensaio da C4 deu CONFERIDO); os avisos ao dono (lista fora do git). Não verificado: a concentração durante a técnica de campo, na batalha (D3, detalhe fora do git).

## 13. A condição que dura até ser gasta (pedido de 07/12/2026, tarde)

Pedido: uma condição posta pelo gatilho de uma passiva fica no alvo até uma técnica a gastar, e não some sozinha na vez
do oponente. Diagnóstico: o prazo "1 turno, conta na vez de quem pôs" faz a condição sair no instante em que a vez passa
de quem pôs para o oponente; não era defeito do motor, era o prazo. Três consertos no motor, cada um com teste visto
vermelho antes (`client/src/stores/batalhaFabrica.tirarDoGatilho.test.ts`, 3 casos):

- **O "tira condições" pelo nome alcança a condição posta pelo gatilho** (`lib/batalha/debuffs.ts`, `seloDeRegraNoNome`):
  antes, todo selo com dono (`donoId`) ficava de fora; agora só o selo da própria passiva ligada (natureza "passiva")
  fica. Sai em todo alvo da técnica, mesmo quando o alvo passa no teste de resistência (a carta diz "mesmo se o alvo
  passar no teste", `lib/batalha/mecanica/resumo.ts`).
- **A técnica de controle não cai no "Ninguém marcado está ferido"** (`lib/batalha/golpe.ts`, `motivoDaCuraSemFerido`):
  a técnica que move ou põe zona é controle, não cura, mesmo com "tira condições".
- **"Até tirarem" na condição do gatilho** (`EfeitoDoGatilho.ateTirar` em `condSi`/`condAlvo`, caixa no editor do gatilho):
  o selo nasce sem turnos, no lugar dos turnos da peça (que venciam o prazo 'ateTirar' da condição do catálogo). É a
  **mecânica 16** (`precisaDaVersao16`): a 0.6.27 lê até a 15, então uma técnica salva com ela pede versão nova do app.
  No balanceador como motor (`COBERTURA_DOS_GATILHOS_NOVOS['condicao:ateTirar']`).

O detalhe da ficha que pediu segue fora do git (`tmp/vagn-tecnicas/diferencas.md`, seção "2ª leva").

## 14. Resistir não é esquivar (decisão do dono, 07/12/2026)

A pergunta foi esta: quando o alvo resiste a uma técnica com teste ao usar (a Atração Brutal, e o alvo passa no teste de
Força), o motor contava isso como esquiva. Devia continuar? O dono respondeu: "Não conta como esquiva (Recomendado)".
Resistir a um teste não é desviar de um golpe. O acumulador "Esquivar" e o gatilho "Ao esquivar de um golpe" só valem
numa esquiva de verdade, a reação que deu Esquiva. É a sobra 2 da C3 dos dados 3D.

O que mudou:
- `lib/batalha/disputaNoUso.ts`: o alvo que "não pegou: nada acontece" ganha a marca `resistiuNoUso: true`. O resto fica
  igual: a saída 'esquiva', `danoFinal` 0, `semDano`, `podeReagir: false` e o "não gastou SP nem uso".
- `lib/batalha/combate.ts`: o campo opcional `resistiuNoUso` no `AlvoDoGolpe`.
- `lib/batalha/rastro.ts`: `esquivouDeVerdade(alvo)`, a saída 'esquiva' sem a marca.
- `stores/batalha/nucleo.ts`: o acumulador "Esquivar" (no `rastrear`) e o gatilho "Ao esquivar" leem
  `esquivouDeVerdade`, e não mais `saida === 'esquiva'`.

Decisões do Claude:
- Usar uma marca, e não uma saída nova. Uma saída nova ('resistiu') passaria por todo leitor de `SaidaDaReacao`: o selo,
  o rastro, o registro, as condições, a tela e o `lerSaida` do protocolo. O jogador na 0.6.28 recusaria a mensagem do
  host novo com uma saída que ele não conhece. Com a marca, só muda o que conta como esquiva.
- A marca não vai para o fio: a vista do jogador manda só `tokenId`, `d20`, `total` e `saida`.
- Nenhuma versão subiu. O guarda (`lutaAutomatica.igual.test.ts`) deu os hashes de sempre, e o diff dele contra
  `9c8a599fa` saiu vazio. `VERSAO_DA_MECANICA` é o formato da técnica gravada, e nada novo é gravado na técnica.
  `VERSAO_DO_MOTOR_DA_LUTA` só sobe quando o estado da luta muda de forma, e aqui ele só ganha um campo opcional, como
  nas condições personalizáveis e no rework das habilidades. Subir apagaria as lutas em andamento no Worker.

O que cada um vê:
- O app 0.6.28 como host (LAN) segue com a regra velha, porque o host é a autoridade.
- O jogador na 0.6.28 com um host novo vê a mesma tela: a saída segue 'esquiva', e a marca não chega a ele. A linha do
  gatilho "Ao esquivar" deixa de aparecer, e o nível do acumulador não sobe.
- O site e a Arena online seguem com a regra velha até o deploy do Worker e do Pages. Depois do deploy, a luta em
  andamento passa a usar a regra nova no próximo golpe. O alvo já resolvido não muda.

Balanceador, robô e placar: nenhum deles conta esquivas à parte. O balanceador e o robô rodam o mesmo motor (a mesa em
memória com a store), e por isso seguem a regra nova sem código próprio. A cobertura do robô continua `aoEsquivar: MOTOR`.
O placar da Arena lê o golpe resolvido com 0, e esse caso não muda. O registro também não muda: segue "passou sem dano
… não pegou: nada acontece".

Testes (`client/src/stores/batalhaFabrica.esquivaResistida.test.ts`, fichas e técnicas inventadas):
1. O alvo passa no teste do Puxão Inventado, que tem dano e disputa ao usar. O "Esquivar" não sobe, o "Ao esquivar" não
   dispara e o Fortalecido não vem. Vermelho antes do código: reflexo 1, linha do gatilho e Fortalecido
   (`tmp/esquiva-resistida/vermelhos/teste1-antes-do-codigo.log`).
2. A esquiva de verdade (o d20 20 e a reação Esquiva) segue subindo e disparando. Esse teste já passava antes do código.
   O vermelho veio de uma mutação que tirava toda esquiva (`vermelhos/teste2-mutacao-sem-esquiva-nenhuma.log`).

Ficou de fora, para o dono decidir: o "Sem dano" do mestre (`passarSemDano`, `lib/batalha/golpe.ts`) também marca a
saída 'esquiva' com `semDano`, e por isso ainda conta como esquiva. A decisão de hoje fala só do teste ao usar.
(Decidido em 08/12: ver 14.1. A frase "ainda conta" valia para `esquivouDeVerdade`, não para o que a store fazia.)

### 14.1 O "Sem dano" da mesa também não é esquivar (decisão do dono, 08/12/2026)

A pergunta: "Quando o mestre aperta 'Sem dano' num golpe, o motor hoje conta isso como esquiva do alvo [...] Deve
continuar contando?" O dono respondeu: "Não conta como esquiva (Recomendado)". O "Sem dano" é decisão da mesa, não um
desvio do alvo. Fica igual ao resistir: sem dano, sem acumulador e sem gatilho.

O que o código fazia antes: a store já não contava. O `passarSemDanoNaCena` (`stores/batalha/golpe.ts`) grava só o golpe
resolvido e a linha "passou sem dano", sem chamar o `rastrear`. Por isso o "Esquivar" não subia e o "Ao esquivar" não
disparava. Mas o `esquivouDeVerdade` dava `true` para esse alvo. Bastaria alguém passar o "Sem dano" pelo `rastrear` (por
exemplo, para anotar o último ataque de quem bateu) e a esquiva voltaria a contar sem ninguém ver.

O que mudou:
- `lib/batalha/golpe.ts`: o `passarSemDano` grava a marca `semDanoNaMesa: true`. O resto fica igual: a saída 'esquiva',
  `danoFinal` 0 e `semDano`.
- `lib/batalha/combate.ts`: o campo opcional `semDanoNaMesa` no `AlvoDoGolpe`.
- `lib/batalha/rastro.ts`: o `esquivouDeVerdade` exclui também a marca nova.

Decisões do Claude:
- Uma marca nova, e não a `resistiuNoUso` estendida. Os sentidos são outros: a `resistiuNoUso` diz que o alvo passou no
  teste da técnica, e a nova diz que a mesa decidiu. O nome é "NaMesa", e não "DoMestre", porque o botão "Passar sem
  tomar dano" também está na caixa de reação (`CaixaDeReacao.tsx`), com o mesmo pedido `semDano`.
- Uma marca por causa, e não o `esquivouDeVerdade` lendo o `semDano`. Hoje só o "Sem dano" e a disputa ao usar gravam o
  `semDano`. Uma terceira origem que grave o `semDano` não para de contar esquiva sem que alguém decida isso.
- Nenhuma saída nova (o `lerSaida` da 0.6.28 recusaria), nada no fio e nenhuma versão subiu. O diff do guarda
  (`lutaAutomatica.igual.test.ts`) contra `9c8a599fa` saiu vazio, e o teste dele ficou verde.

O que cada um vê com o "Sem dano" (conferido no código, antes e depois, e nada muda):
- O registro: a linha "Fulano passou sem dano", e a linha do golpe diz "passou sem dano". O `textoDoAlvo` lê o `semDano`
  antes da saída. O teste confere que nenhuma linha diz "esquivou".
- O mapa: o "ESQUIVOU" grande só sai do efeito 'dano', e o `passarSemDanoNaCena` não grava efeito nenhum.
- A vista do jogador: o fio leva a saída 'esquiva' do alvo nos golpes pendentes (`golpesParaJogador`), mas nenhuma tela do
  jogador escreve essa saída. Ele lê as mesmas linhas do registro.
- O placar da Arena conta o golpe resolvido com 0 e não escreve "esquivou". O resumo da luta (`lutaAutomatica.ts`,
  `lutaDoLobby.ts`) não conta esquivas. O robô e o balanceador não apertam "Sem dano" (`coberturaDoRobo`: `semDano`
  pulado, decisão da mesa).
- A volta do Devolve ("só se desviar", `golpeDaVolta.desviou`) mora só na reação com técnica, e o "Sem dano" não passa
  por ela.

Testes (no mesmo `batalhaFabrica.esquivaResistida.test.ts`, fichas e golpe inventados):
3. O alvo do `passarSemDano` não esquivou de verdade, e o da `resolverAlvo(..., 'esquiva')`, sim. Vermelho antes do
   código: `['esquiva', 0, true, true]` no lugar de `[..., false]` (`tmp/esquiva-resistida/vermelhos/semdano-antes-do-codigo.log`).
4. Pela store: o d20 20 liberava a Esquiva e o mestre aperta "Sem dano". O "Esquivar" fica 0, o "Ao esquivar" não
   dispara, não vem o Fortalecido e o registro não diz "esquivou". Esse teste já passava antes do código, porque a store
   não rastreia o "Sem dano". O vermelho veio da mutação que passava o "Sem dano" pelo `rastrear`: reflexo 1
   (`vermelhos/semdano-mutacao-sem-dano-rastreado.log`). Com a marca, a mesma mutação ficou verde
   (`vermelhos/semdano-mutacao-com-a-marca.log`), e a mutação saiu do código.
