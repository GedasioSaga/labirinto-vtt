# Cofre de disco: quantos números e o clique opcional

Plano do arquiteto-solucoes, 21/12/2026 15:28 (hora do `date`). Só leitura do código; nada construído.

**Estado (21/12/2026, construído):** F1 a F4 feitas e comitadas (regra e campos; robô; tela; ficha do mestre). Resposta à pergunta do fim: a cada número (recomendado). Mudou do plano: motor sem clique Normal 6 e Difícil 10 números/s (o robô deu Normal 50% e Difícil 56,5% com 8); o fio do jogador não passa pelo `fechaduraLida` (só `isMapShape`, raso), então a regra lê os campos com defesa própria. Medidas e provas no `docs/design/fechaduras/PLANO.md`, seção "Cofre: quantos números e o clique opcional". Falta: o dono jogar.

## Pedido do dono (literal, voz, 21/12/2026)

"aqui na fechadura eu gostaria pode escolher se quero uma combinação de 2 ou 3, além disso gostaria de pode escolher dar a dica de o som a contecer ou ele simplismente ter que escolher as cegas só com a dica que eu mesmo der"

Domínio: regra de minijogo (TS puro) + ficha do mestre (React) + leitor do arquivo e do fio. Nada de Rust, nada de rede nova.

## O que o código faz hoje (lido)

- `client/src/fechaduras/cofre/logica.ts`: disco de 40 números; lado alterna; catraca; a roda pega depois de meia volta (`EMBALO` = 20); ao passar pelo número da vez sai o evento `clique` e abre a janela (`janelaMs`); soltar dentro encaixa e ASSENTA o disco no número; segurar além gasta folga (`escapadas`). `CONFIG_DO_COFRE`: Fácil 3 números/440 ms/3 folgas/45 s; Normal 3/275/2/60 s; Difícil 4/225/3/90 s. Motor a 16 números por segundo.
- Tamanho da combinação: `fechadura.combinacao` (2 a 6, o mestre digita) ou a da semente no tamanho da dificuldade.
- `cofre/Tela.tsx`: o clique = som `clique` + `tremer` 1,5 px + `cf-luz` acesa + botão "Solte!". A face do disco só tem número escrito de 5 em 5. Dica da linha 467-469.
- `cofre/robo.ts`: reação ~250 ms, erro de gente 12%, quem já viu o número escapar antecipa com erro de 60 ms. Metas em `lib/fechaduras/roboDeGente.ts` (`METAS_COM_RELOGIO`): Fácil 90-100% em 45 s, Normal 60-80% em 60 s, Difícil 25-45% em 90 s, 200 partidas.
- `lib/fechaduras/atributo.ts`: a ficha atenta (Percepção, ou Sabedoria) dá até +25% (`TETO_DO_ALARGAR`) na janela; o host confere o mesmo número (`net/fechaduraNoHost.ts`, `alargarConfere`).
- `lib/fechaduras/fechadura.ts`: `fechaduraLida` lê o arquivo E o fio (campo torto sai sozinho); `fechaduraParaOJogador` tira só os segredos da Senha e o lugar da peça.

### Atenção: uma premissa não bate com o código

A premissa "a combinação nunca vai ao jogador" NÃO vale hoje. `fechaduraParaOJogador` mantém `combinacao` (o comentário em `lib/fechaduras/tipos.ts` diz: "Vai ao jogador, como a semente já ia: o disco dele precisa dela para clicar"). A página do jogador joga sozinha e manda só "venceu" ao host. Quem abrir as ferramentas do navegador lê a combinação. Este plano NÃO muda isso (seria passar o juiz para o host, outra tarefa); só registra o risco, que já existe hoje.

Outra coisa vista: a semente muda a cada tentativa (`FechaduraDoJogador.tsx:128` e `:147`, `sementeNova()`). A combinação SORTEADA muda a cada tentativa. Sem o clique, só a combinação escrita pelo mestre faz sentido (ver Ponto 2).

## (a) Ponto 1: quantos números

Campo novo `numerosDoCofre?: 2 | 3`. Ausente = "Pela dificuldade" (3; 4 no Difícil), o jogo de hoje.

- Na ficha: um seletor "Quantos números" com 3 botões: "Pela dificuldade", "2", "3".
- Uma coisa, um lugar: o seletor só aparece com a combinação VAZIA (sorteada). Com a combinação escrita, o tamanho É o da combinação, e a nota diz "Tem N números: os da sua combinação". O seletor some; o campo `numerosDoCofre` fica gravado mas não vale (a regra lê a combinação primeiro, como hoje).
- Combinação escrita com tamanho diferente do escolhido: vale a escrita, sempre (2 a 6). Não há conflito a resolver, porque o seletor não aparece junto.
- Na regra (`criarPartida`): o sorteio continua tirando `base.numeros` números da semente (o disco começa no mesmo lugar de antes) e corta para `numerosDoCofre` quando presente. Como 2 e 3 nunca passam de 3 ou 4, cortar basta.
- O Difícil com "Pela dificuldade" mantém o 4. Com "2" ou "3" o Difícil fica com a janela, as folgas e o relógio do Difícil, mas menos números (mais fácil): é escolha do mestre, sem meta própria.

Rejeitado: seletor sempre visível que corta ou completa a combinação escrita (dois campos dizendo a mesma coisa, briga no Ctrl+Z).

## (b) Ponto 2: o clique opcional

Campo novo `clique?: false`. Ausente = com clique (o de hoje). Segue a convenção da casa: a opção ligada por padrão grava só o `false` (como `quebra` e `barulho`).

### Escolha: parar no número (alternativa A)

Regra sem o clique, em frases curtas:

1. Gira igual: lado alternado, catraca, meia volta para a roda pegar. O anel do embalo e o som surdo "pegou" continuam (não dizem nada do número).
2. Nada avisa o número certo: sem o som do clique, sem tremor, sem luz, sem "Solte!".
3. Um mostrador grande diz o número sob a marca ("Na marca: 17"), porque a face só escreve de 5 em 5.
4. Soltar ANTES de a roda pegar: não custa nada, pede meia volta de novo (o de hoje).
5. Soltar DEPOIS de a roda pegar confere: se a marca está a até `tolerancia` números do número da vez, encaixa e o disco assenta nele; senão, "Não era esse número", gasta uma folga, e a roda solta (meia volta de novo).
6. Não existe "escapar" segurando: dá para girar quantas voltas quiser. Quem aperta é o relógio.
7. O relógio, as folgas e a catraca seguem iguais. Sem folga ou sem tempo, falha.
8. Sem o clique, a combinação do mestre é obrigatória (a sorteada muda a cada tentativa e ninguém pode dar a dica dela).

Números novos em `CONFIG_DO_COFRE` (ponto de partida; o robô acerta):

| Dificuldade | tolerância (números) | motor sem clique | folgas | relógio |
|---|---|---|---|---|
| Fácil | 1,5 (vale 1 a mais ou a menos) | 8 por s | 3 | 45 s |
| Normal | 0,5 (exatamente o do mostrador) | 8 por s | 2 | 60 s |
| Difícil | 0,5 | 8 por s | 3 | 90 s, 4 números |

A tolerância é contínua (distância da posição real ao número): 0,5 = o número arredondado do mostrador. O motor anda mais devagar sem o clique (uma volta em 5 s em vez de 2,5 s), senão parar num número exato a 16 por segundo pede reação de 30 ms. A mão (arrastar o disco) continua para quem quer precisão.

### Alternativa B (rejeitada): manter a janela, sem sinal

A janela abriria ao passar pelo número da vez, sem som, tremor nem luz. O jogador teria de ver o número passar e soltar em até 275 ms DEPOIS dele. Rejeitada: a regra fica invisível (o certo é "logo depois do número", não "no número"), o disco segue andando no meio da janela, e a ficha atenta continuaria "ouvindo" um clique que não existe. A A diz em uma frase: pare no número e solte.

## (c) A ficha atenta sem o clique

O mesmo `alargar` (0 a 25%) multiplica a TOLERÂNCIA: Normal 0,5 vira até 0,625 número. O host não muda (confere o mesmo `alargar` contra a ficha). Nota da ficha: "a mais de margem no número" quando o clique está desligado.

## (d) O robô sem o clique

- Ele SABE a combinação (faz o papel de quem leu a dica).
- Segura o lado da vez (com a chance de apertar a contramão, como hoje). Depois da roda pegar, olha o número chegando e mira soltar quando a marca passar pelo número: `msAteONumero` (ajudante novo, irmão do `msAteOClique`) mais ruído de 60 ms (`ERRO_DA_ANTECIPACAO_MS`) e reação mínima de gente. Com chance de erro (12%) hesita +150 a 400 ms e passa do número.
- Errou: perde a folga, dá meia volta e tenta na volta seguinte.
- Robô SEM dica (prova de que é às cegas): escolhe números ao acaso e para neles.

Metas escritas antes de codar (200 partidas, semente fixa 3011):

| | Fácil | Normal | Difícil |
|---|---|---|---|
| Sem clique, com a dica | 90-100% em 45 s | 60-80% em 60 s | 25-45% em 90 s |
| Sem clique, sem dica | no máximo 2% | no máximo 2% | no máximo 2% |
| Com clique (o de hoje) | as metas atuais continuam verdes | | |

Conta de cabeça (só para o chute inicial): Normal com 0,5 número a 8 por s = janela de 62 ms para cada lado; com erro de 60 ms, ~70% por número e 1 erro permitido dá ~65%. Difícil com 4 números e 2 erros permitidos dá ~74%, ACIMA da meta: espere apertar o Difícil (motor 10 por s ou tolerância 0,4). Mexer só nos números até bater.

## (e) Os campos novos na Fechadura

Em `lib/fechaduras/tipos.ts`, junto da `combinacao`:

- `numerosDoCofre?: 2 | 3`: "Cofre: quantos números tem a combinação sorteada. Ausente = pela dificuldade (3; 4 no Difícil). A combinação escrita manda no tamanho."
- `clique?: false`: "Cofre: `false` = o disco não clica; o jogador para no número da dica. Ausente = clica. Só vale com `combinacao`."
- Constantes: `NUMEROS_DO_COFRE_ESCOLHIDOS = [2, 3]`.

Leitor tolerante (`fechaduraLida`): `numerosDoCofre` = inteiro 2 ou 3, senão sai; `clique` = só o literal `false`, e só fica se a `combinacao` lida também ficou (sem combinação, sai: a porta volta a clicar). O mesmo leitor serve o arquivo e o fio, então o jogador recebe os dois sem código novo de rede.

Para o jogador: `fechaduraParaOJogador` não tira nenhum dos dois (não são segredo; a tela precisa deles). Nada novo no recorte (`lib/nevoa/pecasParaJogador.ts` já passa a fechadura inteira pelo `fechaduraParaOJogador`).

## Formato do arquivo

NÃO precisa de número de formato, nem 7 nem outro. Motivo: nenhum campo da fechadura subiu o formato até hoje (`combinacao` em 30/11, `atributo` na G3, `travaRodadas`/`travadaNaBatalha` na G4/G5). O app antigo que abrir o mapa perde só os dois campos ao gravar, e a porta volta ao jogo de hoje (com clique, tamanho pela dificuldade): nada quebra, nada some do mapa. O 7 já está no commit `ef0846435` (o ralo); esta tarefa não abre `lib/versaoDoFormato.ts` nem `lib/formatoDosArquivos.ts`.

Se o dono quiser o aviso "abre só para leitura" também aqui, seria o 8 (o 7 já é do ralo), em `usaCampoDoFormato8` olhando `walls[].door.fechadura`. Não recomendo.

Arquivos desta tarefa x ralo: disjuntos (esta mexe em `lib/fechaduras/`, `fechaduras/cofre/`, `components/fechaduras/`; o ralo, em `Prop.ralo`, gás e formato). Mesmo assim, começar só depois do ralo terminar e conferir `git status --short` desses caminhos antes; commit com `git commit -- <caminhos>`.

## (f) A ficha do mestre (OpcoesDoCofre)

Na ordem, depois da Dificuldade:

1. Campo de sempre "Combinação do mestre (de 2 a 6 números de 0 a 39)".
2. Só com a combinação vazia: seletor "Quantos números": Pela dificuldade | 2 | 3. Nota: "Pela dificuldade: 3 números; 4 no Difícil." Com a combinação escrita, no lugar do seletor: "Tem N números: os da sua combinação."
3. Interruptor "O disco dá o clique (som, tremor e luz)", ligado por padrão.
   - Ligado, nota: "O jogador acha cada número pelo clique."
   - Desligado, nota: "Sem o clique, o jogador só acha os números pela dica que você der (um bilhete, uma fala). Ele para o disco no número e solta; número errado gasta uma folga."
   - Desligar com a combinação vazia: o editor sorteia N números (N = o seletor), escreve no campo da combinação e a nota diz "Sorteei 12-31-07 para você poder dar a dica. Troque se quiser."
   - Apagar a combinação com o clique desligado: fica a anterior, e a nota diz "Sem o clique a combinação é obrigatória: fica a anterior (12-31-07)." (o mesmo jeito da combinação torta de hoje)
4. "O atributo da ficha ajuda": a nota troca "de janela" por "de margem no número" quando o clique está desligado.

Textos da tela do jogador sem o clique (`Tela.tsx`):

- Dica de baixo: "Segure o botão, a seta (← →) ou arraste o disco para o lado da vez. Depois de meia volta a roda pega: pare com a marca no número e solte. Este cofre não clica: o número certo vem da pista que vocês acharam. Soltar cedo só custa meia volta; soltar no número errado gasta uma folga."
- Estado da roda: "Segure para girar" / "Pegando a roda…" / "Pare no número e solte".
- Ao pegar: "A roda pegou. Pare no número e solte."
- Ao errar: "Não era esse número. Resta 1 folga: dê meia volta." (som `escapou` e tremor 2,5 px, como o escapar de hoje)
- Mostrador novo: "Na marca: 17" (com `aria-live` desligado; o `aria-label` do disco já diz o número).
- Com o clique ligado, a tela fica idêntica à de hoje.

## (g) Fatias, na ordem, cada uma com a prova

Antes: ralo terminado; `git status --short client/src/lib/fechaduras client/src/fechaduras client/src/components/fechaduras` limpo; disco com 8 GB livres.

1. **F1, regra e campos** (`programador`): `lib/fechaduras/tipos.ts`, `lib/fechaduras/fechadura.ts` (leitor), `fechaduras/cofre/logica.ts` (tamanho; ramo sem clique em `mover`, `soltar` e `avancar`; evento `errou`; `tolerancia` e `velocidadeSemClique` no `ConfigDoCofre`; `msAteONumero`). Prova: TESTE 1 em `logica.test.ts` (sem clique: nenhum evento `clique`; soltar fora da tolerância gasta folga e não encaixa; dentro encaixa e assenta; antes da pega não custa; `numerosDoCofre: 2` dá 2 números e a escrita manda) e TESTE 3 em `lib/mapFile.fechadura.test.ts` ou num `fechadura.test.ts` (lê os dois campos, tira os tortos, tira `clique:false` sem combinação, `fechaduraParaOJogador` mantém os dois). Rodar também o `logica.test.ts` inteiro (as metas com clique seguem verdes) e o `tsc`.
2. **F2, robô** (`programador`): `fechaduras/cofre/robo.ts` (ramo sem clique, opção sem dica). Prova: TESTE 2 em `logica.test.ts` (as metas da tabela, as 3 dificuldades, com e sem dica). Acertar só os números de `CONFIG_DO_COFRE` até bater.
3. **F3, tela** (`programador-frontend`): `fechaduras/cofre/Tela.tsx` (mostrador, textos, sem som/tremor/luz no modo, evento `errou`) e `cofre.css` (o mostrador). `som.ts` não muda. Prova: `tsc`; 1 print de layout 1280x800 sem o clique (o mostrador cabe). O movimento do disco não muda: sem folha de contato nem gráfico novo.
4. **F4, ficha do mestre** (`programador-frontend`): `components/fechaduras/CampoDaFechadura.tsx` (`OpcoesDoCofre`, nota do `OpcaoDoAtributo`). Prova: `tsc` e `node scripts/guarda-do-codigo.cjs`; o "Testar a fechadura" sem o clique no app, à mão.
5. **F5, registro**: nota no `docs/design/fechaduras/PLANO.md` (seção "Tipo 4: Cofre de disco"), linha no `PEDIDOS.md`, commit só dos caminhos.

Teto: 3 testes novos (o dono só quer teste quando pede). O dono joga por último: 3 rodadas em cada dificuldade sem o clique, com a dica.

## (h) CLAUDE.md e diagrama

- Nenhum `CLAUDE.md` cobre fechaduras (`client/src/fechaduras/` e `client/src/lib/fechaduras/` não têm; `net/CLAUDE.md` só cita o `puzzle.*`). Nada a atualizar. `ARCHITECTURE.md` não muda.
- `docs/diagrams/INDEX.md` não tem diagrama de fechaduras (só menções em `telhado` e `pino-minigame-jogos`, que não mudam). Nada a atualizar.
- O que atualizar: `docs/design/fechaduras/PLANO.md`, tipo 4.

## (i) Riscos e o que fica de fora

- A combinação já chega à página do jogador (ver "Atenção"). Sem o clique, quem fuçar no navegador acha a resposta. Igual a hoje; o conserto (o host julgar o giro) fica de fora.
- Parar no número com o motor pode ficar duro ou fácil demais: os números da tabela são chute; o robô decide, e depois o dono, mexendo só nos números.
- "2" e "3" no Difícil deixam a porta mais fácil que a meta do Difícil: escolha do mestre, sem meta.
- O app antigo (antes desta versão) grava por cima sem os dois campos: a porta volta a clicar. Aceito (o mesmo de todos os campos da fechadura).
- Jogador no mudo hoje tem o tremor e a luz; sem o clique não há sinal nenhum, de propósito.
- Fora: dica escrita na própria ficha da porta (o mestre dá a dica pelo bilhete, pela fala ou pelo pino); combinação de 4 a 6 no seletor (a escrita já cobre); feedback só no fim (ver pergunta).

## Pergunta ao dono (muda o que ele vê)

Sem o clique, o jogador fica sabendo a cada número se acertou (a casa do número enche e o próximo gira para o outro lado), ou só no fim, ao puxar a maçaneta, como num cofre de verdade? **Recomendo a cada número**: é o jogo de hoje sem o sinal, as folgas continuam com sentido, e o "só no fim" pede botão novo e um "recomeçar".
