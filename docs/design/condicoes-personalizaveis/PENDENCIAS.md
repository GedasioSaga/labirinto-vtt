# Pendências da leva das condições personalizáveis (E8, 29/11/2026)

Fonte: `PLANO.md` desta pasta, mais os retornos das etapas E1 a E7. Aqui fica o que **ficou aberto** depois da E8. A publicação e o `verificador-realidade` rodam fora do workflow da E8.

## O que a E8 conferiu

- `tsc --noEmit` do client: 0 erros. `tsc` do Worker (`lobby/nuvem/tsconfig.json`): 0 erros. Build do site (`vite.lobby.config.ts`): ok, a guarda de import passou, e o botão "Ajustar só nesta habilidade" está no bundle do site.
- Suíte inteira (`vitest run`, uma vez, 62 min com a máquina carregada): 92 arquivos vermelhos de 2299. Nenhum em `lib/batalha`, `lib/condicoes`, `stores/batalha`, `components/batalha`, `components/condicoes` nem `components/livros`. A classificação está no fim deste arquivo.
- Jornada só por cliques: `client/e2e/task-jornada-condicoes-personalizaveis.spec.ts`. Ela passa pelas 3 abas de Livros › Condições. No Punho Tóxico, usa Envenenado › Ajustar só nesta habilidade e muda a CD de 12 para 15. O papel diz "Envenenado (Punho Tóxi…) … CD 15", e a batalha põe a pílula "Envenenado (Punho Tóxi…)" no Pirata. Na Marca de antes, a caixa "desvia com desvantagem" aparece marcada pelo nome, e desmarcar tira a frase do papel. Verde no vite de dev (1,6 min) e no build (vite preview, 20,7 s).
- Provas: `provas/e8-01` a `provas/e8-05`.
- Fluidez (tarefa longa, INP e p95 do quadro; os mesmos sinais do `ux-driver medir`, medidos dentro da jornada):

| Gesto | Build (o que o app roda) | Vite de dev |
|---|---|---|
| Editor: digitar 15 na CD | 0 ms · INP 64 · p95 16,8 | 83-95 ms · INP 104-120 |
| Batalha: 1º Lançar (frio) | 120-129 ms · INP 176-192 | 422-444 ms · INP 480-512 |
| Batalha: 2º Lançar (quente) | 0 ms · INP 64 · p95 16,8 | 88-343 ms · INP 112-392 |

  No build, nenhum gesto chega a 200 ms. No dev, o Lançar passa de 200 ms, e o perfil mostra o `jsxDEV` (React de desenvolvimento) na frente. Por isso a jornada só reprova a tarefa longa da batalha quando roda sobre o build.

## Abertas desta leva

**Para onde foi cada item (30/11, fechamento 2):** todos os 17 entraram na etapa **LC** de
`docs/design/laboratorio-de-mecanicas/PLANO.md` (§6). Os 1, 2, 5, 11 e 13 entraram antes; os 3, 4, 6 a 10, 12 e 14 a 17
entraram em 30/11 (achado E5 do auditor). O 12 está lá como "fica", porque é só observação (o atraso do papel é de
propósito), e virou regra de jornada no §7 do mesmo plano. O 16 virou uma frase na nota de cada versão que mexer em
mecânica ou item. O achado E6 (no site e na LAN o seletor lista só as condições de fábrica) entrou na LC junto do 23.

### Motor
1. **`alvoMas` gravado sem efeito.** O editor grava "quem ainda pode mirar" no "Não pode ser alvo", mas `lib/batalha/golpe.ts:396` (`motivoDoAlvoProibido`) e a mira em área não o leem. A tela avisa isso.
   **FEITO (LC, 30/11, 8d978e29f):** `motivoDoNaoAlvo` (`lib/batalha/condicoes.ts`) é a regra única; o host (`golpe.ts`) e a mira (`motivoDoAlvoNaTecnica`, `dadosDoMenu.ts`) leem dela. A área desligada não acende quem tem; a ajuda desligada recusa. A técnica com área em volta de quem usa agora conta como área no host (antes, o host recusava o Invisível que a mira deixava a área pegar). Teste: `lib/condicoes/sobrasDaLC.test.ts` (1). O aviso "a batalha desta versão ainda deixa a área pegar" saiu de `PecaBloqueio.tsx` (commit da documentação da LC-1).
2. **A nota da condição personalizada não chega à pílula.** `BatalhaDoMestre.tsx:91` e `dadosDaFaixa.ts:166` chamam `lembreteDoSelo(selo.nome)` só pelo nome, sem a nota congelada em `regras.notas`.
   **FEITO (LC, 30/11, 8d978e29f):** `lembreteDoSelo` recebe o selo; a nota congelada vence o lembrete pelo nome; a pílula do mestre e a faixa (`SeloNaCarta.lembrete`) a mostram. O recorte do jogador não leva `regras` (fica com o 23).
3. `lib/batalha/alcance/doGolpe.ts:24` (`mudancaDoSelo`) lê o alcance pelo nome sem olhar o `semRegra`. Hoje não tem efeito, porque nenhuma de fábrica tem peça de Alcance.
   **FEITO (LC, 30/11, 8d978e29f):** `mudancaDoSelo` não lê nada pelo nome no "só o nome". Sem teste vermelho possível hoje (nenhum nome tem alcance pelo nome); a linha `semRegra` do `coberturaDoRobo.ts` diz isso.
4. Um Lento "só o nome" ainda acende o marcador do Lento no mapa, que corta o movimento pela metade (aceito como não editável no PLANO §1).
   **FEITO (LC, 30/11, 8d978e29f), decisão do Claude:** o selo "só o nome" não acende pastilha nenhuma (`chavesDosSelos`): a pastilha leva a regra ao mapa (o Lento corta, o "Não pode se mover" prende) e o "só o nome" não tem regra. A pílula da batalha segue com o nome. O Lento com a regra continua cortando.

### Telas
5. **FEITO (LC-2 nas peças, ad81dd478; LC-3c no item e o "+ Criar condição nova" nas peças, 30/11: d5fbdc540 o motor, afcb90f6a o editor e a jornada `client/e2e/lc3c-condicao-no-item-e-criada-na-peca.spec.ts`).** O item tem "Aplica N pilhas", "Força × N" e "Ajustar só neste item" na peça Condição (na ficha e no selo da batalha); Pergunta, Imbuir, Gatilho, Zona e Mover têm o "+ Criar condição nova" (a criada mora na peça, `propria`). Era: **"Ajustar" só existe no selo da técnica.** Pergunta, Imbuir, Gatilho, Zona e Mover têm só pilhas, força e "só o nome" (D9), e o item não tem pilhas nem força.
6. **FEITO (LC-2, ad81dd478: botão "Ver a regra de antes").** Enquanto a técnica tem "Regra própria (de antes)", os botões Ajustar e Criar ficam apagados, com um title que explica.
7. **FEITO (LC-2, ad81dd478).** Livros não tem "Abrir a habilidade": o texto manda abrir, mas nenhum botão leva até o cartão.
8. **FEITO (LC-2, ad81dd478: listada com a marca "A original saiu").** Uma variação cuja original saiu do catálogo não aparece na lista; ela só é contada numa nota.
9. **FEITO (LC-2, ad81dd478; mecânica 9).** A condição própria da habilidade não guarda o símbolo digitado, porque `CondicaoNaHabilidade` não tem `texto`. A tela avisa.
10. **FEITO (LC-2, ad81dd478: o motor carrega sob demanda; bundle no PLANO do laboratório, LC-2).** O `BonecoDaCondicao` puxa `stores/` para o editor puro pelo fecho dos imports, e o bundle do site cresce.
11. **FEITO (LC-3b do laboratório, 80c07cc4f): a jornada só por cliques `client/e2e/lc3-condicao-da-jogadora-pela-lan.spec.ts` (a jogadora ajusta o Envenenado pela LAN e manda; o mestre aprova em Condições dos jogadores), sobre o ajudante `client/e2e/helpers/lanDeMentira.ts`. O lado do site ganhou a bancada com nuvem de mentira (d72dd9193); a jornada da condição pelo site não foi feita (o fio do site já está em `dosJogadores.test.ts`).** Era: **Jogador no navegador cria a condição e o mestre aprova pela aba: não feito por cliques.** Essa jornada precisa do jogador da LAN com WebSocket de mentira. Os dois caminhos estão cobertos em `lib/condicoes/dosJogadores.test.ts`: o fio real da LAN e a op `mecanicaProposta` do site.
12. **FEITO (regra no §7 do PLANO do laboratório).** O papel do editor da habilidade atualiza com um atraso curto (`useDeferredValue`). Um print tirado logo depois de salvar pode sair com o texto anterior; a jornada espera o texto novo antes da foto.

### Texto
13. O PLANO §1 tem 3 linhas que não foram feitas:
    - linha 14: a frase dizer "trava" com Perde a vez + Não reage;
    - linha 17: Velocidade contra Agilidade (a frase do Diminui ainda diz "perde 10 de Agilidade");
    - linha 18: o aviso virar linha no cartão.
    **FEITO (LC, 30/11, 8d978e29f):** a 14 no cartão (`frasesComTrava`, a mesma do selo); a 17 na frase curta do item e da prévia (`textoCurtoDaPecaDeAtributo`: "perde 10 de Velocidade"); a 18 no fim da linha da peça que não vale (`oQueNaoValeNaPeca`: 2ª Marca, Gatilho, Intangível ou Alcance, e o ritmo e a % no Alcance). Os avisos continuam.
14. `frasePrazo`: um prazo `proximoGolpe` com `deNovo: 'renova'` diz "se ganhar de novo, nada muda" (aparece na Redoma das fichas). O defeito é de antes da leva.
    **FEITO (LC, 30/11, 8d978e29f):** `renova` no `proximoGolpe` diz "o prazo recomeça".
15. Item:
    - `fraseDaPeca` não recebe ficha nem catálogo;
    - `textoDoAoAcertar` (`lib/batalha/aoAcertarDoItem.ts:125`) chama `condicaoDoCatalogoPeloNome(nome, [])`;
    - o item põe a condição por `porCondicao`/`condId`, não pelo selo;
    - `LinhaDoGatilho.tsx` ainda põe o `n` por `nDePartida`.
    **ABERTO (30/11, LC-1 não fechou):** precisa levar o catálogo das criadas até `dadosDoMenu.ts` (a mira não o tem hoje; `textoDoAoAcertar` linha 126), até `fraseDaPeca` (`mecanica/resumo.ts:814`) e até a `LinhaDoGatilho`, e pôr a condição do item pelo selo (motor). Fica na LC do PLANO do laboratório, com a linha no robô.
    **FEITO em parte (LC-3a, 30/11, ef53bab87):** o "O que acontece" do item diz o que a criada faz (antes, "o mestre narra"; `frasesDoItem` com `criadas`), a mira do mestre e o caminho do selo da batalha leem o mesmo catálogo, e a `LinhaDoGatilho` (sem uso desde 42d22f3d1) saiu. Decisão do Claude: a condição do item segue na ficha no app do mestre (decisão 10 dos itens); a criada vale pelo catálogo nos dois caminhos. **O 5 no item: FEITO na LC-3c (d5fbdc540, afcb90f6a); a linha do Livros › Itens também diz o que a criada faz (916d8f27a).** Fica com o 23 e o E6 (esperam `net/protocol.ts`, outra sessão): a mira do jogador da LAN e do site e o `player/acoesDaMochila.ts:64` (o `frasesDoItem` da mochila do jogador), que não recebem o catálogo.

### Compatibilidade (avisar o dono)
16. Técnica gravada na mecânica v7 aparece como "atualize o app" num app de antes. O Diminui novo de item (`lib/itens/editorDoItem.ts:145`) nasce com `semRegra: true`, e o app de antes lê esse bloco do item como torto. Por isso, atualizar todos os PCs no mesmo dia.
    **30/11 (LC-1):** a frase foi devolvida para as notas da próxima versão ("Atualize todos os PCs no mesmo dia"); quem publica a põe.

### Ferramenta
17. **FEITO (LC-2): medido pela jornada (`e2e/helpers/medirNaJornada.ts`). Nota: o `ux-driver medir` precisa do disco de mentira (`e2e/helpers/mestreDeMentira.ts`) para abrir estas telas; até ele saber instalar o `addInitScript`, a medida destas telas é pela jornada.** O `ux-driver medir` não foi usado. As telas só existem com o disco de mentira do `addInitScript` (`e2e/helpers/mestreDeMentira.ts`), que o ux-driver não instala, e a medida foi feita dentro da jornada com os mesmos sinais.

## Vermelhos da suíte que não são desta leva

Os caminhos de código desses testes não estão no diff da leva (`7f3dcabd~1..896ab772`), ou o teste passa sozinho.

- **Jornada `e2e/task-jornada-condicao-do-editor.spec.ts:71`**: espera 35 condições, e o catálogo tem 36 desde o Intangível, que entrou antes desta leva. A jornada não foi editada (regra das jornadas); quem decide é o dono da jornada.
- **`tsc -p tsconfig.e2e.json`**: `e2e/task-camadas-desempenho.spec.ts(207)` TS2589. O mesmo erro aparece na árvore de antes da leva, conferido com `git archive 7f3dcabd~1`. **Destino (30/11):** B5 do plano do balanceador, "Sobras do fechamento 2".
- **`lib/ponteDasCondicoes.test.ts`, `stores/ponteDasCondicoes.test.ts` e `lib/prazoDaCondicao.test.ts`**: a "Queimando" criada pelo mestre perde para a de fábrica, e "Aéreo" acende. A regra está em `condicaoPorNome.ts` (`marcaDoNome`) e em `DE_HOJE` (`fabrica.ts`), mudados em 071dcc6e (27/11, rework anterior). A leva não mexeu neles. **Destino (30/11):** LC do laboratório (é regra de condição); a LC confere se o teste está velho (mudança de propósito em 071dcc6e) ou se a precedência quebrou.
  **FEITO (LC, 30/11, 5adcbdb2a): teste velho.** Em 071dcc6e (D5) as 10 de antes ficaram com o mesmo id e vencem a criada de mesmo nome (a Queimando), e as 25 novas acendem a pastilha (o Aéreo). Os 3 testes passaram a usar uma criada com nome que não é de fábrica ("Brasa Viva") e um nome sem pastilha ("Nas Nuvens"): 13 de 13 verdes.
- **`components/FichaAbas.trazer.test.tsx`**: o aviso "Bolha veio de Tree" sumiu. É `ListaDeHabilidades.tsx`, do rework das habilidades de 27/11. **Destino (30/11):** B5 do plano do balanceador, "Sobras do fechamento 2" (o teste procura `.lb-cartao--edit`, que saiu no 82419b02).
- **Por tempo, com a máquina carregada (verdes rodando sozinhos):** `lib/nuvem/pureza.test.ts` (878 ms sozinho), `lib/treino/robo.ajuda.test.ts`, `lib/treino/lutasNoWorker.test.ts` e `net/hostSession.batalha.test.ts`. Muitos outros caíram em "timed out in 5000ms".
- **Já conhecidos:** `lib/livros/coisaERegra` (2), `lib/livros/gruposDaBiblioteca` (2), `FichaDePersonagemDialog:176` e a lentidão do `cemLutas`. **30/11:** os 5 primeiros passam (95fe3d74, e9fc4146, e1d7e8e2: os testes estavam velhos); a lentidão do `cemLutas` é da B1 (otimizar o motor do treino).
- **Outras áreas, sem relação com condições:** **Destino (30/11):** os de item, mochila e inventário vão com a B5 do balanceador ("Sobras do fechamento 2"); os de texturas, mobília, minigames e animações são das frentes de arte, que a B5 só avisa; os demais (loja, `player/main.*`, caminhamento, contas, `fogFilter`, `mapFile`) entram na L11 do laboratório, na conferência da suíte inteira. Os "por tempo" também.
  - texturas: `embutidas.hash`, `tresQuartos`, `moveis*`, `telhado*`, `chamine`, `chaoNoMundo`;
  - `pixi/rasterDosMoveis.sementes*`;
  - `fogFilter.*`, `mapFile.*`, `party.itens`;
  - loja (`loja`, `vendaDaLoja`, `hostSession.loja`, `hostBridge.loja`, `PinLojaControls`, `PlayerPinCard.loja`);
  - inventário (`player/inventario*`, `PlayerInventory`, `PlayerFicha.inventario`, `RpgDialogs.mochila`, `AcervoDeItensPanel`);
  - `TokenContextMenu` (o menu ganhou itens);
  - `TexturasControls`, `drawPropSilhouettes.mesas`, `imagemDoItem` (teto de 2 MB contra 25 MB);
  - `player/main.*`, `hudSemColisao`, `folhaSemGrimorio`;
  - caminhamento (`desempenho*`, `robo.rotina`), `contasDosJogadores`, `entradaComConta`;
  - `minigames/*`, `animacoes/*` (pastas sem rastreio).
