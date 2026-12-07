# Migração das técnicas e armas dos jogadores para o sistema de peças

Plano da fila `migracao-habilidades` (06/12/2026). **Sem texto de ficha aqui** (o repo é público): o detalhe carta por
carta (o que a mesa joga hoje, as peças de cada uma, os cenários de prova) mora FORA DO GIT, em
`tmp/migracao-habilidades/plano-cartas.md`; as diferenças entre a regra de hoje e o texto da ficha, em
`tmp/migracao-habilidades/diferencas.md`. Cada etapa atualiza só a própria linha da fila (§5), só com números.

## 1. Objetivo (literal)

Pedido do dono (06/12, fim do PEDIDOS.md): "Uma pergunta de todos os jogadores as habilidades deles, voce tem como migrar
para o nosso novo sistema? quando clico em editar eles parecem esta com o istema antigo."

Respostas dele: alcance = "Tecnicas e armas" (as das fichas dos JOGADORES; NPC fica de fora, menos a técnica de NPC
que o conversor já monta); peça que falta = "Criar a peca que falta" (personalizável, no balanceador); conferência =
"A cada tecnica feita e bom testar para ver se esta funcionando tudo certinho."

Pronto = cada técnica de texto dos jogadores gravada com mecânica (peças) no rpg.json da campanha, abrindo no editor
com peças, com prova de que joga IGUAL à regra de hoje (ou a diferença explicada); ou o motivo exato de não estar.

## 2. O que existe hoje (levantamento da etapa Plano)

- Técnicas sem mecânica: **41** (40 de 10 fichas de jogador + 1 de NPC). Destas, **31** têm linha na tabela à mão
  (`lib/batalha/mecanicasAMao.ts`: a batalha lê a linha por cima do texto; o conversor NUNCA as converte), **5** o
  conversor já monta, **5** ficam no texto (3 passivas, 1 invocação, 1 Tipo que a batalha leria diferente).
- Armas dos jogadores: **10** cartões na aba Armas. A batalha NÃO os lê: o Atacar lê a vaga equipada da mochila, e a
  regra dela é o item do Acervo (blocos ataque, pente, arremesso, Ao acertar: o sistema novo de itens), e a aba Armas
  fica escondida quando o sistema tem mochila (`components/FichaAbas.tsx:183-186`). 8 itens já dizem o mesmo que o
  cartão; 2 têm regra só no texto que a batalha de hoje não faz (vão para a lista do dono).
- Com mecânica, a batalha lê só as peças (`linhaDoCartaoMontado` -> `linhaDasPecas`, `lib/batalha/mecanica/leitura.ts:444`).
  Campos da linha à mão que as peças de hoje NÃO produzem e que as cartas dos jogadores usam: a resposta que troca a
  fórmula do dano, a resposta vetada por forma ligada, o selo montado pelas respostas (com pergunta de número), o selo só
  nos aliados, o Atacar reforçado enquanto o selo dura, a pergunta em todo golpe do dono sem ligar a técnica, a técnica
  sem alvo, subir a Parte da forma, o rebate, o dreno no fim da vez, o reforço do dono contra o selo da passiva, o
  "evoluir pede" e o "volta depois do Overload", a disputa no acerto (com e sem reação do alvo), dobrar os debuffs, a
  mantida que dá Concentração e o corpo a corpo que não soma a raça. O motor JÁ aplica todos eles (pela tabela): a peça
  nova só os leva da peça para a linha.

## 3. Decisões (do Claude; o dono não responde perguntas nesta fila)

- **D1** A tabela à mão fica como está (outras campanhas e o guarda `lutaAutomatica.igual.test.ts` dependem dela). A
  carta migrada ganha `mecanica` e a batalha deixa de ler a linha dela (tudo ou nada por carta).
- **D2** Equivalência = o provador (§4): a mesma situação de batalha com a carta de hoje e com a montada dá o mesmo
  resultado. Onde a regra de hoje e o texto da ficha discordam, vale a regra de hoje e a diferença vai para a lista do dono.
- **D3** Armas: nada a montar nem a gravar no rpg.json (já estão no sistema de itens). As 2 diferenças (um multiplicador no
  golpe furtivo e um efeito ao acertar com limite de usos, que a batalha de hoje não faz) vão para a lista do dono; o
  efeito ao acertar já existe como peça de ITEM (editar no Acervo), "usos por combate" de arma não existe (fila própria,
  se ele quiser).
- **D4** Peça nova = campo OPCIONAL (ausente = o de antes), chave nova em `precisaDaVersao15` (sem versão 16), linha em
  `lib/treino/coberturaDoRobo.ts` apontando o código do motor que a aplica + caso de robô visto vermelho, controle
  liga/desliga com valor no editor de peças, frase no resumo. Junta opção parecida na mesma peça (uma coisa, um lugar).
- **D5** As peças novas levam a peça para o MESMO campo da linha que a tabela usa (o motor já sabe jogar): nada de motor
  novo, salvo onde o leitor procura a linha só pelo id da carta (`mecanicaDoCartao(id)` vê só a tabela; ex.: o selo que
  guarda o `cartaoId` de quem o pôs). Aí o leitor passa a achar a carta MONTADA da ficha de quem pôs (§7, R2).
- **D6** Base de cada montagem: a proposta do conversor quando ele monta; senão as peças a partir do zero (ou de um
  modelo do editor), sempre pelo caminho do Salvar do editor (mestre).
- **D7** A técnica de NPC que entra (a que o conversor já monta) é a prova do montador e do provador nesta etapa.
- **D8** Passivas sem linha (3) entram com as peças de hoje (Dispara sozinha, Marca, passiva sem efeito); a prova delas
  só vale EXERCITADA (a carta aparece no registro de algum cenário), senão o montador escreve o cenário que a usa.
- **D9** Lotes de peças em ordem de cartas servidas: P1-P3, P4-P6, P7-P9, P10-P12 (as de maior risco por último).

## 4. Como provar cada carta (pedido do dono)

Ferramentas FORA DO GIT em `tmp/migracao-habilidades/` (rodam pelo esbuild, em `client/`):
- `montador.ts`: `montarCarta(rpg, { cartaoId, mecanica: (ctx) => MecanicaV1 })` monta UMA carta pelo Salvar do editor
  (`cartaoComAMecanica` mestre + `cartaoComTextoGerado` + `comOCartaoGravado`), confere a leitura (lerMecanica com
  peças, versão, o editor abre com peças, a batalha acha a linha) e `gravarCarta` grava `cartas/<cartaoId>.json`.
  `ctx.convertida` = a proposta do conversor; `ctx.modelo(id)` = um modelo pronto do editor. Não escreve no rpg.json.
- `provador.ts`: `provarCarta(rpg, montada, cenarios?)` roda cada cenário DUAS vezes no motor de verdade (o duelo em modo
  livre: `criarDuelo` + `aplicarJogada`, a mesma loja da batalha da mesa, o d20 pela semente fixa), com a carta de hoje
  e com a montada, o dono de recursos cheios, bonecos iguais nas mesmas casas; compara vida/SP/escudo de todos, selos,
  recargas, usos, Overload, carga, posições, golpes e o registro; `gravarProva` grava `provas/<cartaoId>.txt`.
  Cenários de partida pela carta de hoje: cada combinação de respostas, alvo que não reage e robô que reage, reagir
  com a carta em cada saída, área com 2 inimigos, aliado quando o selo é dos aliados, passiva com 100% e 40% de vida.
  O que o duelo não vê (alcance, área desenhada, lembrete da mira) sai na diferença da linha, para explicar.
- Montador por ficha: copia `exemplo-montador.ts` para um arquivo seu, importa os dois (sem editá-los), monta, prova,
  grava. Prova da etapa Plano: a técnica de NPC montada pelo conversor PROVADA (2 cenários iguais) e a mesma com o dano
  trocado acusada DIFERENTE pelo provador; o `tsc` dos 4 scripts (config do client) limpo.

## 5. A fila

| Etapa | O que faz | Estado |
|---|---|---|
| Plano | levantamento, desenho das peças, provador e montador | feito: 41 técnicas e 10 armas lidas; 12 peças novas; 1 carta provada |
| Peças novas P1-P3 | resposta (fórmula, vetada, escolha); teste no acerto e dobra debuffs; sem alvo | feito (`9b508e49d`): 3 peças, versão 15, 3 tabelas no `coberturaDoRobo.ts`; 6 testes do repo e 1 jornada só de cliques, todos vistos vermelhos; 3 tsc exit 0; guarda intocado (P1-P3 no §6) |
| Peças novas P4-P6 | sobe a Parte da forma; selo pelas respostas; Imbuir sem ligar | feito (`22ee40a51`, `8672adf09`): 1 efeito, 1 peça e 1 campo, versão 15, 3 linhas no `coberturaDoRobo.ts`; 5 testes do repo e 1 jornada só de cliques, vistos vermelhos; 3 tsc exit 0; guarda intocado (P4-P6 no §6) |
| Peças novas P7-P9 | corpo a corpo sem a raça; mantida dá carga; dreno no fim da vez | feito (`4fdf42b03`, `ea314019c`): 1 campo no alvo, 1 no custo por vez e 1 no selo, versão 15, 3 tabelas no `coberturaDoRobo.ts`; 5 testes do repo e 1 jornada só de cliques, vistos vermelhos; 3 tsc exit 0; guarda intocado (P7-P9 no §6) |
| Peças novas P10-P12 | rebate; selo que reforça o dono; evoluir pede e volta | feito, menos a jornada (`f21d988fb`): 1 opção no Devolve, 1 campo no selo e 1 campo `evolucao` na mecânica, versão 15, 1 linha no `COBERTURA_DO_DEVOLVE` e 2 tabelas no `coberturaDoRobo.ts`; 7 testes do repo vistos vermelhos; 2 tsc exit 0 (client, nuvem); guarda intocado; jornada só de cliques vermelha nos dois lados (§8) (P10-P12 no §6) |
| Montagem por ficha | até 3 em paralelo; cada carta montada e provada | feito (números conferidos no Fechamento da rodada 2, 06/12): rodada 1, 35 de 41 técnicas de texto montadas pelo Salvar do editor e provadas (34 de jogador e a de NPC da D8), 6 não montadas com o motivo exato; rodada 2, as 6 montadas e provadas (M1 3, M2 2, M3 1); `tmp/migracao-habilidades/cartas/` com 41 cartas e `provas/` com 41 provas; `levantar.cjs` no `rpg.json` gravado: 58 de 58 técnicas das 20 fichas com mecânica, 0 em texto (no backup de antes da rodada 1: 17 montadas, 41 em texto); reprova independente da Aira (3 cartas, P5, P6 e P8) e do Armadilhar (P3), backup contra o gravado com as chaves e os valores das respostas traduzidos (`provador-reprova.ts`): 4 de 4 iguais, 2 com o motivo de sempre (o nome da variação do Queimando) |
| Gravar | rpg.json com backup, app fechado; aviso para a nuvem | feito (06/12), com o app fechado: 35 de 35 cartas montadas gravadas (34 de jogador e a de NPC da D8), 0 deixadas por texto mudado; backup com tamanho e hash iguais; lido pelo app: 35 cartas com peças, 10 de 20 fichas e o resto do arquivo iguais ao backup; provador de novo lendo do rpg.json gravado: 35 de 35 com o mesmo veredito (31 provas iguais byte a byte, 4 com a diferença explicada em `tmp/`); aviso da nuvem pronto em `tmp/` (9 fichas: as 5 da etapa Lobo, ainda não lida, e 4 novas; ops aceitas nas 9), a cópia para a pasta da nuvem fica com o Claude principal |
| Fechamento | 3 tsc, suíte inteira 1 vez, jornadas | feito (06/12): 3 tsc exit 0, sem saída (client, nuvem, e2e), depois do último conserto; suíte inteira 1 vez (vitest, 2 workers, 2533 arquivos, 7259 s): 22836 testes verdes, 18 pulados, 1 vermelho de fora (um teste de tempo de textura, `moveisMt3.test.ts`: 185 ms contra o teto de 100 ms com a máquina carregada; verde 2 de 2 sozinho); jornadas só de cliques: as 3 das peças (P1-P3, P4-P6, P7-P9) verdes, a da P10-P12 nova (vista vermelha com o editor de antes) e a do Fechamento nova, de conferência (a carta com linha na tabela à mão abre só como texto; a montada com a P1 abre com as peças e, na Arena, sai pela fórmula da resposta), as 5 verdes (`b3ee54cfd`); 2 pendências de editor fechadas (P4 e P9, `7c53e674b`, teste visto vermelho); guarda intocado (`git diff 9c8a599fa..HEAD` vazio); seguem abertas no §8, com dono: P6, P11 e P12 |
| Auditar | verificador contra o pedido literal | a fazer |

### Rodada 2 (as 6 cartas não montadas da rodada 1 e as peças que faltaram)

| Etapa | O que faz | Estado |
|---|---|---|
| M1 dividir, nome do selo, CD da Marca | 3 peças (ou opções) que faltaram; montar e provar as 3 cartas que esperavam por elas | feito (06/12, `57b3739c9`): (a) `somaInteira` no Alvo vários que divide, (b) o selo do efeito aceita o nome inteiro de uma condição do catálogo acima do teto, (c) `cd` na Marca da passiva; versão 15, 3 linhas no `coberturaDoRobo.ts`, frase do resumo e controle no editor; 6 testes do repo (3 de leitura, 3 de robô) vistos vermelhos com a saída guardada em `tmp/`; 3 tsc exit 0, sem saída (client, nuvem, e2e); guarda intocado. Cartas: 3 de 3 montadas e provadas pelo Salvar do editor, em `tmp/` (Balmung e Olhar artístico com motivo já na lista do dono; Campo de Contenção igual em tudo, selo incluído); a gravação no rpg.json é da etapa Gravar. Jornada só de cliques escrita e NÃO rodada (§8) |
| Armas | as 2 regras de arma que só existiam no texto, como peças do ITEM (D3), e a conferência das 10 armas contra o item do Acervo | feito em parte (06/12, `ec8a4c2a5`): 2 campos opcionais no ataque do item, `usosPorCombate` (o host recusa o Atacar depois de N na batalha; contador em `combate.usos` da arma) e `furtivo` (×N no alvo com Surpresa, depois do ×1,5); controle liga/desliga com número no editor do item, frase no "O que acontece", 2 linhas no `coberturaDoRobo.ts` (usos: o robô deixa a arma esgotada de fora; furtivo: pula, o robô não marca Surpresa); 3 testes do repo (2 do motor, 1 do robô) vistos vermelhos com a saída guardada em `tmp/`; guarda intocado. tsc: nenhum erro nos arquivos desta etapa, mas os 3 projetos dão erro nos arquivos sem commit de outra fila (M2: família `ligada`). Itens preparados pelo Salvar do editor, NÃO gravados, em `tmp/migracao-habilidades/itens/` (Boomerang: 3 usos + Atordoado no acerto; Apunhaladora: ×3), provados no Atacar de verdade; o que a Gravar faz para não desfazer: `itens/NUVEM.md`. Conferência das outras 8: só 3 batem (§8). Jornada escrita e NÃO rodada (§8) |
| M2 passivas | as peças de passiva que faltaram (o atributo que soma num selo só; opções no Ativar, Ativar à mão em qualquer rodada e o selo até tirar); montar e provar Fortaleza e Melodia | feito (06/12, `85a273a93`): peça nova "Liga à mão" (`ligada`, versão 15) com `lembra` (rodada N ou vida abaixo de N%), `aCadaVez` (HP, SP e atributos que somam no MESMO selo a cada Aplicar, sem fim) e `opcoes` (nome e atributos de cada opção do Ativar); a passiva com ela segue o caminho da passiva de texto (tira, Ativar em qualquer rodada, lembrete, Aplicar) com os números das peças (`ligadaDoCartao`); frase do resumo, controle no editor (`PecaLigada.tsx`, cada parte liga e desliga), `COBERTURA_DAS_PECAS.ligada` e `COBERTURA_DA_LIGADA` (as opções: pula, o robô ativa a principal); testes `pecasDaMigracao.m2.test.ts` (2) e `roboDaMigracao.m2.test.ts` (2), vistos vermelhos; as 2 cartas montadas pelo Salvar do editor e PROVADAS iguais em todos os cenários da tentativa (fora do git); jornada da peça pendente (§8) |
| M3 reação de partida | a peça que faltou: a técnica na vez OU no lugar da reação, sem defesa própria, que reage pelas saídas de partida pagando o custo e a recarga dela; montar e provar a carta que esperava por ela | feito (06/12, `507e1c7d2`): peça nova "Reage como sempre" (`reageComoSempre`, versão 15) com `sugerida` opcional (a saída que já vem marcada no botão da caixa REAÇÃO; ausente = nenhuma, quem reage escolhe); só vale "no lugar da reação" (ou na vez e no lugar da reação), não junta com a defesa montada nem com o Devolve; `conferirReacao` aceita a técnica de reação com ela; `saidasDaTecnica` dá as saídas de sempre com a marcada da peça (`reageComoSempreDoCartao`), e o resto (custo, recarga, registro, "(à mão)") é o caminho da técnica de texto de hoje; frase do resumo, controle no editor (`PecaReageComoSempre.tsx`), `COBERTURA_DAS_PECAS.reageComoSempre` e `COBERTURA_DO_REAGE_COMO_SEMPRE` (a marcada: pela opção das reações); testes `pecasDaMigracao.m3.test.ts` (2) e `roboDaMigracao.m3.test.ts` (2), vistos vermelhos com a saída guardada em `tmp/`; client e nuvem tsc exit 0 sem saída; guarda intocado. A carta montada pelo Salvar do editor e PROVADA igual nos 11 cenários da tentativa, inclusive os 3 de "reagir com a carta" que saíam diferentes (fora do git). Jornada escrita como rascunho fora do git e NÃO rodada: o app de dev não abre (§8) |
| M4 acabamento do editor | as 3 pendências de editor da rodada 1 (§8, dono Claude): P6, P11 e P12; nenhuma carta para montar | feito (06/12): P12 no motor (`a00b1ebe5`): a técnica montada lê a Evolução das peças com ou sem bloco de requisitos (o "pede o selo" depois do grupo "Para evoluir", o "volta" também com bloco; REQUISITOS D segue cortando só a tabela à mão); P6 (`6fb3182a6`): marcar "Vale sem ligar" no Imbuir desfaz sozinho a troca da Ação (desmarcar troca de novo) e a frase da peça vem do registro; P11 (`9a764d3d2`): a linha Efeitos aparece em toda passiva e a caixa do reforço vem desde o início, criando o selo junto. Nenhuma peça nova: o balanceador não muda. Testes `batalhaFabrica.migracaoM4.test.ts` (2), `PecasDaHabilidade.migracao.test.tsx` (1) e `BlocoDosEfeitos.m4.test.tsx` (2), vistos vermelhos com a saída guardada em `tmp/migracao-habilidades/vermelhos/m4-*.log`; 12 arquivos focados verdes (36 testes, guarda incluído); client e nuvem tsc exit 0 sem saída; guarda intocado. Jornada só de cliques escrita como rascunho fora do git e NÃO rodada: o app de dev não abre; o ciclo de import foi rastreado (§8) |
| Gravar (rodada 2) | as cartas montadas nesta rodada no `rpg.json` e os itens das armas no Acervo e nas vagas, com backup e o app fechado; aviso para a nuvem | feito (06/12), com o app fechado: 6 de 6 cartas (M1 3, M2 2, M3 1) e 2 de 2 itens do Acervo, mais a `regra` das 2 vagas deles; 0 deixados por texto mudado; os 6 itens pendentes do dono NÃO entraram; backups do `rpg.json` e do `itens.json` (sufixo `antes-migracao-habilidades-2-20261206`) com tamanho e hash iguais; o arquivo novo sai do cru de agora trocando só as 6 cartas e a `regra` das 2 vagas (8 trocas) e o app o lê igual ao modelo do Salvar do editor; conferência lendo de volta pelo app: 6 cartas com peças e iguais às montadas, 16 de 20 fichas e o resto do arquivo iguais ao backup byte a byte, as 35 da rodada 1 montadas e iguais, o Acervo igual ao de antes com só os 2 itens trocados (byte a byte o que o app grava); levantamento: 58 de 58 técnicas com mecânica (eram 52); a abertura do app (as cópias seguem o Acervo) faz sobre o gravado o mesmo que fazia antes (nada); provador de novo lendo do gravado: 6 de 6 provas byte a byte iguais, a conferência cruzada da M2 com os 4 vereditos iguais e o Atacar das 10 armas igual ao esperado (as 2 gravadas dão o que o item novo dava); script em `tmp/` com tsc exit 0; aviso da nuvem pronto em `tmp/` (9 fichas: as 9 do aviso ainda não lido, 4 delas também com esta gravação; ops aceitas nas 9, com as das cartas e da `regra` das vagas), a cópia para a pasta da nuvem fica com o Claude principal (§8). Um item do tipo Arremesso passa a "Empilhável": o editor de itens marca sozinho ao abrir esse tipo (lista do dono) |
| Fechamento (rodada 2) | vermelhos de P1-P9 guardados, reprova da Aira e do Armadilhar, 3 tsc, suíte inteira 1 vez, jornadas da rodada 2, guarda | feito em parte (06/12): (1) uma quebra de propósito por peça nos 7 arquivos de P1-P9 e no `BlocoDosEfeitos.migracao.test.tsx`, cada um rodado sozinho, saída em `tmp/migracao-habilidades/vermelhos/rodada1-*.log`, todos vermelhos e o git diff vazio depois de cada um; achado: o robô do P3 não fica vermelho com a quebra da linha à mão (o Boneco é marcado igual, só a mira muda), fica com a quebra da leitura do "sem alvo" em `modelo.ts`; (2) reprova (backup de antes da rodada 1 contra o `rpg.json` gravado, chaves e valores das respostas traduzidos): 4 de 4 cartas (Aira P5, P5+P6, P8; Armadilhar P3) iguais, 2 com o motivo de sempre (nome da variação do Queimando), provas `tmp/migracao-habilidades/provas/reprova-*.txt`; (3) o app de dev volta a abrir: ciclo de import quebrado (`f5e0962d3`, módulo folha `lib/condicoes/paletaEDesenho.ts`, teste `cicloDeImport.test.ts` visto vermelho); (4) suíte inteira 1 vez (vitest, 2 workers, 79 min): 22860 verdes, 18 pulados, 2 vermelhos de fora (os 2 de tempo de `hostSession.periodo.desempenho.test.ts`, p95 5,3 e 6,3 ms contra 4,2 e 3,9 ms com a máquina carregada; o arquivo sozinho 2 de 2 verde, 5 de 5); (5) jornadas só de cliques, cada uma vista vermelha com a sua quebra e depois verde num Vite só sem HMR: CD da Marca (nova), M2, M3, M4 (P6 e P11), Armas e a do Fechamento da rodada 1 verdes; M1 vermelha com o `BlocoDoAlvo.tsx` de antes e verde até o (a), o (b) pendente (§8); a M3 achou um defeito real (o Salvar apagado ao pôr o "Reage como sempre"), consertado com teste visto vermelho; (6) 3 tsc exit 0, sem saída (client, nuvem, e2e), depois do último conserto; (7) guarda intocado (`git diff 9c8a599fa..HEAD` do `lutaAutomatica.igual.test.ts` vazio). Decisões do Claude: a jornada da CD da Marca e a P11 usam persona inventada da própria jornada (o laboratório não tem passiva com Marca, e a Pergunta do Pacto não vale na passiva); o rádio escondido por baixo do segmento ou do cartão é clicado pelo rótulo que a pessoa vê; o INDEX dos diagramas não muda (mover funções para um módulo folha não muda o desenho) |

### Rodada 3 (as 3 lacunas do Auditor 2 que eram do Claude; pedido do dono: "Criar a peça que falta")

| Etapa | O que faz | Estado |
|---|---|---|
| Rodada 3 | (1) Marca "até ser usada"; (2) o alvo reage ao Atacar sem dano (peça do ataque do item); (3) jornada M1 (b) | feito (06/12): (1) `8fe2421cb`: opção `ateUsada` na peça Marca (só com o "some"; os turnos ficam guardados e não contam), motor (`marcaDaPeca` em `mecanica/leitura.ts`: a marca nasce sem turnos), frase ("até ser usada"), caixa "Dura até ser usada (sem prazo de turnos)" em `PecaMarca.tsx`, versão 15, `COBERTURA_DA_MARCA_ATE_USADA`; 2 testes do repo vistos vermelhos (`pecasDaMigracao.r3`, `roboDaMigracao.r3`); a carta do Olhar remontada pelo Salvar do editor e provada contra o `rpg.json` de antes da gravação da rodada 2: 8 de 8 cenários IGUAL, sem ajuste (eram 2 DIFERENTES); (2) `c625e4d80`: campo `reageSemDano` no ataque do item (o Atacar de dano 0 deixa o alvo reagir: a esquiva evita o "Ao acertar", `reageSemDanoNoAtacar` em `lib/batalha/golpe.ts`), leitura, ficha da batalha, caixa no editor do item, frase no "O que acontece", linha no `COBERTURA_DO_ATAQUE_DO_ITEM`; 3 testes do repo vistos vermelhos (2 na loja, 1 no robô); o item do Boomerang refeito pelo Salvar do editor de itens e provado: IGUAL ao que o cartão manda nos 3 cenários (não reage, esquiva, toma); (3) a jornada M1 (b) com uma ficha inventada que já leva o selo de nome longo das fichas (o seletor do editor não lista as condições das fichas); jornadas e tsc no §8. NADA gravado no `rpg.json` nem no Acervo (espera o dono). Detalhe fora do git: `tmp/migracao-habilidades/diferencas.md` (seção da rodada 3), `cartas/`, `itens/`, `provas/`, `vermelhos/rodada3-*.log` |
| Gravar (rodada 3) | gravação final: as 2 cartas com a Marca "até ser usada" no `rpg.json`; o Boomerang e as 6 armas com "Soma no ataque = Força" (resposta do dono de 06/12, ~21h10) no Acervo e na `regra` das vagas, com backup e o app fechado; aviso para a nuvem | feito (06/12, ~23h47), com o app fechado (0 processos): a 2ª carta (a técnica que marca ao acertar, da mesma ficha) remontada pelo Salvar do editor com `ateUsada` e provada antes de gravar: 9 de 9 cenários IGUAL, sem ajuste (na rodada 1 eram 1 ajuste e 1 cenário de propósito); a mecânica muda em 2 folhas (versão e `ateUsada`). Gravadas 2 de 2 cartas e 7 de 7 itens (1 + 6), mais a `regra` de 7 vagas; 0 deixados por estado mudado (as 2 cartas eram as que a rodada 2 deixou gravadas; os itens eram o `antes` preparado, e 1 deles o `depois` da rodada 2 com o mesmo `antes`); backups do `rpg.json` e do `itens.json` (sufixo `antes-migracao-habilidades-3-20261206`) com tamanho e hash iguais; o arquivo novo sai do cru de agora com 9 trocas (2 cartas, 7 vagas) e o app o lê igual ao modelo; conferência lendo de volta pelo app: 2 cartas com peças e iguais às montadas, 17 de 20 fichas e o resto do arquivo (`fichasNoAcervo` incluso) iguais ao backup byte a byte, as outras 39 de `cartas/` montadas e iguais, o Acervo igual ao de antes com só os 7 itens trocados (byte a byte o que o app grava); levantamento: 58 de 58 técnicas com mecânica; a abertura do app faz sobre o gravado o mesmo que antes (nada); provador de novo lendo do gravado: 2 de 2 provas byte a byte iguais às de antes de gravar, o Boomerang IGUAL ao cartão nos 3 cenários, o Atacar das 10 armas 10 de 10 (as 6 com Força: cartão da aba Armas = item gravado; as 4 outras iguais ao backup); scripts em `tmp/` com tsc exit 0; aviso da nuvem pronto em `tmp/migracao-habilidades/mudadas-novo-3.json` (9 fichas: as 9 do aviso ainda não lido, com a ficha de antes byte a byte, 3 delas também com esta gravação; ops aceitas nas 9), a cópia para a pasta da nuvem fica com o Claude principal (§8). Detalhe fora do git: `provas/depois-de-gravar-3.txt`, `gravar-3-relatorio.txt` |
| Fechamento (rodada 3) | fechamento final antes da versão: 3 tsc, suíte inteira 1 vez, as 13 jornadas da migração num Vite só, guarda | feito (07/12, ~01h30): (1) 3 tsc exit 0, sem saída (client 101 s, nuvem 10 s, e2e 30 s) antes da suíte, e de novo depois do último conserto (106 s, 9 s, 28 s); (2) suíte inteira 1 vez (vitest 4.1.11, 2 workers, nada pesado junto, 4415 s): 2550 arquivos (2534 verdes, 15 pulados, 1 vermelho), 22886 testes: 22867 verdes, 18 pulados, 1 vermelho de fora: a guarda de razão da Luz L3 em `hostSession.periodo.desempenho.test.ts` (noite 5,53 ms contra 1,2× a noite da L2, 2,88 ms; o teto de 10 ms passou), o mesmo teste que já ficou vermelho na suíte da rodada 2, antes de qualquer mudança da rodada 3. Sozinho NÃO deu a prova de sempre: 1 de 4 rodadas verde (as outras vermelhas numa razão cada: L3, L2, as duas). Prova de que é de fora (decisão do Claude, no lugar das 2 rodadas verdes): sonda fora do git com a mesma vila e o mesmo recorte sob a cobertura V8 do Node: das 9 funções que a rodada 3 mudou no fecho de imports do `fogFilter`, 8 nem entram no bundle do caminho medido e a 9ª (a leitura do ataque do item) entra com 0 chamadas; controle `filterMapForPlayer` com 2604 chamadas; o teste não foi mexido (é da Luz; §8); (3) jornadas só de cliques: a 1ª passada deu 12 de 13; a P4-P6 tentava marcar "Sobe a Parte da forma" no Pacto com dano, que o editor apaga com o motivo desde `7c53e674b` (o Fechamento da rodada 1 mudou a tela e não rodou de novo esta jornada); o passo foi reescrito para conferir a caixa apagada e o motivo (decisão do Claude: a regra de `7c53e674b` vale; o liga e desliga sem dano segue no `BlocoDosEfeitos.migracao.test.tsx`), visto vermelho com o `BlocoDosEfeitos.tsx` sem o motivo do dano e verde (`adb4a93f7`, print `p4p6-02` novo); depois, as 13 verdes (14 testes) num Vite só sem HMR, em 3,5 min; os outros 19 prints reescritos voltaram ao HEAD; (4) guarda intocado (`git diff 9c8a599fa..HEAD` do `lutaAutomatica.igual.test.ts` vazio). Nada escrito fora do repo além de `tmp/`; sem build e sem publicar. Seguem, com dono no §8: publicar a versão e copiar o aviso da nuvem (Claude principal), o teste de tempo da Luz, o seletor de condição e a tela do motivo (Claude); e o Auditar da tabela da rodada 1. Detalhe fora do git: `tmp/migracao-habilidades/fechamento/` (`vitest-3*`, `fechamento3-*`, `jornada-*-verde-3*.log`), `vermelhos/fechamento3-jornada-p4p6.log`, scripts `jornadas-fechamento3*.cjs` e `fechamento3-*-periodo.*` |

## 6. Peças novas

Cada uma: campo opcional na peça (`lib/batalha/mecanica/pecas.ts` ou `modelo.ts`), leitura e validação (com a frase do
erro), `precisaDaVersao15`, tradução para o campo da linha em `linhaDasPecas`/`comAPeca` (`mecanica/leitura.ts`), frase
do resumo, controle no editor de peças, linha no `coberturaDoRobo.ts` + caso de robô vermelho, 1 a 3 testes com fichas
inventadas vistos vermelhos (a linha das peças igual à linha à mão equivalente; o motor aplicando pela carta montada).

- **P1 Resposta da Pergunta: fórmula, vetada, escolha** (8 cartas). Na resposta: `formula?` (troca a fórmula do dano
  -> `MudancaDaResposta.dano`); `naoValeCom?` (a forma, por referência de carta: a resposta não vale com ela ligada ->
  `respostaVetada`, uma por técnica); na pergunta: `escolha?` (a resposta é escolha de quem usa -> `PerguntaNaHora.escolha`,
  o robô Esperto pesa). Motor: já aplica os três.
- **P2 Teste no acerto e dobra os debuffs** (5). No teste de resistência e na disputa: `noAcerto?: 'semReacao' |
  'comReacao'` (-> `disputa.quando: 'acerto'`; `semReacao` só no primeiro); na resistência: `seFalhar?: 'dobraDebuffs'`
  (-> `seQuemUsaVence.dobraOsDebuffs`). Ausente = o teste no uso, sem reação, como hoje.
- **P3 Sem alvo** (2). `alvo.semAlvo?: true` (-> `semAlvo`): a mira abre sem ninguém e aceita lançar.
  Feito (decisões do Claude): o veto procura a resposta pelo CARTÃO (`motivoDaRespostaVetada`, `perguntasComAsFormas`), a
  disputa no acerto também (`stores/batalha/selos.ts`), e o dano da montada lê a fórmula da resposta (`danoDasPecas`, o host em
  `comODanoDasPecas`, o robô em `danoNoAlvo`): antes, os três viam só a tabela (R2). O teste no acerto decide só a condição
  (o dano já pegou): a leitura recusa "não gasta", "metade" e "dobra os debuffs" com ele. O sem alvo: só no alvo escolhido,
  sem teste rolado nem caído (o alcance mede quem for marcado); no balanceador é do motor (o host aceita pedido sem alvos) e o
  robô a usa como as outras. O motivo do veto da peça é genérico ("Com a forma ligada não dá para responder ..."): a linha não
  sabe o nome da forma. Pendente (dono: etapa P4-P6): a técnica sem alvo e sem dano (subir a Parte) só ganha papel no robô
  com a P4. Fechada na P4 (o robô manda a técnica montada que sobe a Parte, abaixo).
- **P4 Sobe a Parte da forma** (1). Efeito sem número (-> `sobeDeParte`): usar liga a Parte seguinte do grupo da forma.
- **P5 Selo pelas respostas** (2). Peça nova: nome, natureza, turnos perguntados (número, mínimo e
  máximo), atributo perguntado (a lista de atributos que entram) e a fórmula do quanto, `soNosAliados?`, `reforcaOAtacar?`
  (golpes, fórmula somada, condição no acerto). Gera as 2 perguntas, `seloDasRespostas`, `seloSoNosAliados`, `ataqueBasico`.
- **P6 Imbuir sem ligar** (1). No Imbuir: `sempre?: true` (vale sem a técnica ligada, em todo golpe do dono, com 1
  elemento -> `emTodoGolpe`, com o rótulo do elemento). Sem ela, a carta montada perde a pergunta que hoje vale em todo
  golpe do dono (R3).
  Feito P4-P6 (decisões do Claude):
  - P4: o leitor da subida (`sobeDeParte` em `mecanicasAMao.ts`, chamado por `subidaDeParte`) passou a receber o cartão, não
    só o id (R2). O efeito não junta com dano nem com outro efeito e não vale na passiva nem só na reação (a técnica vira o
    Ativar da Parte seguinte). No robô, só a técnica MONTADA que sobe a Parte entra nas formas (opção "formas"); a tabela à
    mão segue como antes, para o guarda não mudar.
  - P5: as chaves das perguntas são `turnos` (a mesma da tabela à mão, que o registro mostra como "turnos: 3") e
    `pecaSeloAtributo` (a da tabela é outra: o montador manda as duas no cenário). Os textos das perguntas são gerados
    ("Quantos turnos dura X?", "Qual atributo ganha X?"). A peça não junta com um selo no alvo nos Efeitos (seria o selo
    duas vezes) e não vale na passiva nem só na reação. A condição do Atacar reforçado é obrigatória (a linha à mão a
    pede). O motor achou o selo pelo cartão (`ataqueComOSelo` e `seloDaMecanica` já recebem os cartões do dono, R2). No
    robô, o nome do selo montado entra no `seloQueFica` (não repõe o selo que o aliado já tem) e a técnica conta como ajuda
    com efeito. Ficha gravada com só o que difere da partida: o leitor completa nome, natureza e turnos pela partida.
  - P6: sem ligar, o Imbuir tem um elemento só, sem condição e sem "Vale em" (a linha `emTodoGolpe` leva um só). A chave
    da pergunta é `pecaImbuirSempre` (a da tabela à mão é outra); o robô responde "Sim" quando o SP cabe depois do golpe
    mais forte, junto com o Imbuir ligado (`respostaDoImbuir`). Duas técnicas do mesmo dono com "Imbuir sem ligar"
    dividiriam a chave: caso que nenhuma ficha tem hoje.
- **P7 Corpo a corpo sem a raça** (1). `alvo.corpoACorpoSemRaca?: true` (-> `corpoACorpo: { somaDaRaca: false }`).
- **P8 Mantida dá carga** (1). No custo por vez: `cargaPorVez?: true` (-> `mantida.cargaPorVez`).
- **P9 Dreno no fim da vez** (1). No selo da técnica: `drenoNoFimDaVez?` (SP que o alvo perde, SP que o dono ganha, %
  do HP máximo que o dono perde -> `drenoNoFimDaVez`). Motor: conferir o leitor pelo selo (R2).
  Feito P7-P9 (decisões do Claude):
  - P7: é uma opção da caixa "Golpe corpo a corpo" (sem a caixa, a leitura recusa). O golpe continua corpo a corpo nos
    filtros (a pergunta "só corpo a corpo" da raça vem); os leitores do motor (`somaCorpoACorpo`, `corpoACorpoDe`) já
    recebiam o cartão.
  - P8: só no custo por vez (a técnica mantida); a "Ligar e manter" sem custo não tem a caixa. R2: `manterNaVez`
    (`custoPorTurno.ts`) olhava só o id e passou a receber o cartão (o lembrete de `stores/batalha/formas.ts` manda o
    cartão); `gastaACarga` já recebia.
  - P9: mora no selo do alvo (a caixa fica embaixo do selo, nos Efeitos), na técnica de UM selo só (o motor drena por selo
    da técnica em quem sai da vez: com dois, drenaria duas vezes) e não junta com o "tira SP por vez" de antes do selo
    (legado, sem campo na tela): uma coisa, um lugar. Pelo menos um dos 3 números maior que 0. O selo posto não leva o dreno
    (a linha `drenoNoFimDaVez` é a da tabela; o selo sai sem `drenaSp`). R2: o leitor do fim da vez (`stores/batalha/vez.ts`)
    olhava só o id; agora acha o cartão na ficha de quem pôs o selo e lê a linha por ele (sem essa ficha, pelo id, como
    antes). Visto na luta do robô (ficha inventada): usar de novo no mesmo alvo empilha o selo de nome fora do catálogo e
    cada um drena. O caminho que põe o selo é o mesmo da carta da tabela, mas não conferi com ela: o montador confere com 2
    usos no cenário (o provador compara os dois lados).
- **P10 Rebate** (1). Na peça Devolve: `doQueChega?` com fórmula somada e `perto?` (a área onde o golpe Overload em
  qualquer alvo também dispara) -> `rebate`.
- **P11 Selo que reforça o dono** (1). No selo posto pela passiva: `danoDoDonoContra?: number` (-> `contraOSeloDaPassiva`).
  Motor: conferir o leitor pelo selo (R2).
- **P12 Evoluir pede o selo e volta** (1). No "Evolui para" da técnica: `pedeOSeloDe?` (a carta da passiva, por
  referência) e `voltaDepoisDoOverload?` (-> `evoluirPede`, `voltaDepoisDoOverload`). Depende da P11 (a mesma passiva).
  Feito P10-P12 (decisões do Claude):
  - P10: o rebate é a 4ª opção do "O que volta" do Devolve (`doQueChega`, com o `perto` opcional: quadrado à frente de lado N
    ou raio de N casas). A soma do rebate é o atributo da própria peça (uma coisa, um lugar; a tabela usa só "Força"), e o
    desenho pedia fórmula. O rebate não junta com as outras voltas nem com a defesa da Reação: com ela, as saídas seriam as da
    defesa, sem o Contra, e o rebate nunca viria. Por isso a técnica de reação com rebate não pede a defesa
    (`conferirReacao`), igual à linha da tabela, que não tem `reacao`. Trocar para o rebate no editor tira a defesa, e sair
    dele a põe de volta. R2: o host achava a regra só pelo id em dois pontos (o "perto" de outro alvo e o dano que volta);
    agora acha pelo cartão da ficha de quem reage. O robô rebate por perto com a montada (B7b), sem mudar o robô.
  - P11: só no selo do alvo e só na passiva (a leitura recusa fora dela). R2: `somaContraOSelo` recebe os cartões do dono
    (lib/batalha/golpe.ts). O caso vale com o selo posto como o Ativar o deixa (o teste o põe direto na cena); o Ativar da
    passiva MONTADA (o selo que ela pede) não foi conferido: o montador da carta confere.
  - P12: mora na mecânica (`evolucao`), não no cartão; o motivo do Evoluir recusado é genérico (a linha não sabe o nome da
    passiva). R2: o portão do Evoluir, o motivo da técnica e o menu passaram a ler pelo cartão. Vale como a tabela de hoje: SEM
    o grupo "Para evoluir" (com ele, os requisitos mandam).
- **M1 (rodada 2) Dividir com as somas inteiras, nome do selo do catálogo, CD da Marca.** Decisões do Claude:
  - (a) No Alvo vários que divide, não na resposta: a linha `divide` da tabela divide só a base e põe TODAS as somas depois
    (resposta, raça, todo golpe, o "Ao acertar" do item), então a opção no Alvo é a equivalente exata. `somaInteira` (só com
    `dividirDano`) faz o motor dividir no mesmo ponto da linha à mão (`comDanoDividido` e depois `comSomaNoDano`) e não dividir de
    novo nos multiplicadores (`divisaoDasPecas`); os multiplicadores da montada (carga, extras) valem sobre o valor de cada alvo,
    como na linha. Caixa "Somas inteiras em cada alvo (só a base se divide)" embaixo de "Dividir o dano entre eles".
  - (b) O nome, não o id: sem campo novo, o selo do efeito aceita acima de `NOME_DO_SELO_MAX` só o nome INTEIRO, letra por
    letra, de uma condição de fábrica ou das fichas (`ehNomeDoCatalogo`). O teto não mudou (o pedido do jogador, a marca e os
    outros nomes de peça seguem nele). Mais seguro para a rede: o selo posto é o mesmo que a linha à mão já põe (27 letras no
    estado), nada novo viaja. A versão 15 é pedida pelo tamanho do nome. O editor já gravava o nome inteiro ao escolher a
    condição no catálogo (`comACondicao`); faltava a leitura aceitar.
  - (c) `cd` (1 a 99) só na passiva e só com teste (a leitura recusa fora disso); sem ela, o de antes (só o "rolei fora"). A
    caixa "O teste tem CD (a batalha rola)" nasce com 15; tirar o teste tira a CD.

- **M2 (rodada 2) Liga à mão (as passivas Fortaleza e Melodia).** Decisões do Claude:
  - Uma peça só, no lugar das duas da fila ((a) o atributo que soma num selo e (b) opções, Ativar à mão e selo até tirar): as
    duas cartas de hoje são passivas de texto que o dono ATIVA (o Ativar em qualquer rodada, o lembrete pelo texto, o selo de
    natureza passiva até desligar, a opção do Ativar e o Aplicar de cada começo da vez que soma no mesmo selo). O menor desenho
    que as deixa iguais é a passiva montada seguir ESSE caminho com os números das peças: `ehPassivaMontada` exclui a que tem a
    peça, e os leitores da passiva (`gatilhoDaPassiva`, `alvoDaPassiva`, `seloDaPassiva`, `efeitoPorTurno`, `custoDaPassiva`,
    `tempoDaPassiva`, `variantesDe`, `seloDaOpcaoDaPassiva`) leem a peça primeiro. A chave do lembrete (a da rodada, a da vida), o
    registro e o robô ficam os de hoje; pelo gatilho (Dispara sozinha) a chave, a frase do lembrete e o Ativar fora da rodada
    mudavam. O "soma num selo só" é o Aplicar da passiva (`modsSomados`), então o teto de 8 selos não entra.
  - O selo vem dos Efeitos (uma coisa, um lugar): o nome e os atributos fixos do 1º selo dos Efeitos (onde a P11 já mora);
    sem selo nos Efeitos, o nome curto da passiva (como a de texto). O alvo vem do Alvo ("si" = no dono; o resto, um
    oponente escolhido); o custo e os usos, da mecânica. O selo é sempre até desligar, de natureza passiva.
  - A opção do Ativar tem o nome como chave do pedido (a mesma regra do extra "Opção ..." de hoje: o rótulo tira o "Opção") e
    põe o MESMO nome de selo só com os atributos dela e a marca da opção (não soma o reforço da P11 nem libera a evolução, como hoje).
  - Sem teto no "a cada vez" (opcional na fila): hoje não há teto e nenhuma carta pede; entra como campo opcional se aparecer.
  - Não junta com o Dispara sozinha nem com a Marca (cada um tem o próprio Ativar); a fórmula no custo fica para a tela perguntar.
- **M3 (rodada 2) Reage como sempre (a técnica "Reação/Ação" sem defesa própria).** Decisões do Claude:
  - A peça leva ao MESMO caminho que a batalha já aplica (D4): a técnica de texto "Reação/Ação X" de hoje entra na caixa REAÇÃO
    sem linha `reacao` na tabela e dá as saídas de sempre (`SAIDAS_DA_TECNICA`: o d20, esquivar, defender, contra-atacar, tomar
    cheio), pagando o custo e a recarga (`reagirComTecnica`, `depoisDaTecnica`). A montada com a peça segue esse caminho; a
    linha da batalha continua SEM `reacao`. O efeito da técnica não roda na reação (como hoje).
  - Uma escolha só, a saída marcada (`sugerida`): é o que a técnica de texto lia do texto (`modoDaReacao`); na montada vem da
    peça, nunca do texto (tudo ou nada por carta). Ela decide o "(à mão)" do registro e a saída que o robô usa. A montagem pôs a
    MESMA marcada que a batalha de hoje lê do texto da carta.
  - Sem lista de saídas para escolher (uma coisa, um lugar): uma saída só já é a defesa montada ("Anula", "Fica com N%",
    "Toma") ou o d20 próprio ("rola"); a peça nova é a das saídas de sempre. Por isso ela não junta com a defesa montada nem
    com o Devolve o golpe (cada um diz o que a técnica faz com o golpe).
  - No editor, pôr a peça numa técnica "na vez" troca o "Quando usa" para "Reação (ou na vez)" (o mesmo jeito do Devolve e do
    Liga à mão).
- **M4 (rodada 2) Acabamento do editor: P6, P11 e P12 do §8.** Nenhuma peça nova (o balanceador não muda: as linhas das três
  já estão no `coberturaDoRobo.ts`). Decisões do Claude:
  - P6: a troca da Ação que uma peça faz ao entrar fica guardada no editor das peças (`PecasDaHabilidade.tsx`, estado da tela,
    não da ficha): a mecânica de antes e a de logo depois. Quando a peça muda e volta a caber na Ação de antes, a troca se
    desfaz sozinha, com aviso; sem nada mudado fora das peças desde a troca, volta a mecânica de antes inteira (o dano, o
    alcance e o acerto que a troca para "Ligar e manter" tira); senão, só a Ação (o mesmo que trocar a Ação à mão). A peça
    que muda e passa a não caber na Ação troca para a que pede (desmarcar "Vale sem ligar" volta a "Ligar e manter"). Sem a
    troca guardada (o editor reaberto), marcar não mexe na Ação: o Imbuir sem ligar vale em qualquer uma. A frase do topo da
    peça vem do registro (`fazDaPeca`, `registro.ts`) e segue a opção.
  - P11: a linha Efeitos aparece em toda passiva (fechada quando vazia: "Nada: a passiva não deixa selo."), e na passiva sem
    selo no alvo a caixa do reforço vem desde o início: marcar cria o selo junto (nome "Visado", até tirar, negativo, +20),
    que o mestre ajusta no selo; com o selo posto, a caixa é a do próprio selo (uma caixa só por vez).
  - P12: a técnica MONTADA lê a Evolução das peças dela com ou sem bloco de requisitos; REQUISITOS D segue cortando só a
    tabela à mão de quem tem bloco. O "pede o selo" vem depois do grupo "Para evoluir": o grupo confere primeiro e, passou
    (inclusive o grupo vazio que a tela cria ao escolher a evoluída), o selo. O "volta depois do Overload" vale pelo cartão
    montado também com bloco (`acoes.ts`); com o grupo, a volta depois de um uso é a do grupo, e as duas não se atrapalham.
    Fica sem conserto (caso que nenhuma ficha tem): com o grupo, depois da evoluída usada, o Evoluir de novo é aceito (o grupo
    devolveu a base) e gasta o custo digitado, se houver; a base segue usável pelo "volta" e a evoluída Overload, apagada.
    Não conferido em teste (dono: Claude, se aparecer carta assim).

## 7. Riscos

- **R1** O provador usa o duelo (o motor do Lobby): o que só a mira e o menu do app fazem (alcance, área desenhada,
  lembrete, pergunta de escolha) não entra no "igual"; sai na diferença da linha e precisa de explicação por carta.
- **R2** Leitores que acham a mecânica só pelo id da carta (o selo guarda o `cartaoId` de quem o pôs) veem só a tabela:
  com a carta montada eles dão `null` e a regra some em silêncio. As peças P5, P9, P11 e P12 conferem isso no motor; o
  provador pega com `depois` (vezes passando) e o cenário que usa o selo.
- **R3** Uma linha à mão pode carregar regra de OUTRA coisa (a pergunta em todo golpe do dono mora numa técnica):
  montar a técnica sem a peça que leva essa regra a apaga de todos os golpes do dono. A P6 cobre o caso conhecido.
- **R4** Técnicas de reação com duas saídas, ou "reação ou ação" junto com "manter": pode faltar peça que o plano não
  previu. O montador devolve "não montada" com a falta exata; vira linha aqui, com dono.
- **R5** Passiva "igual" sem exercitar não prova nada: o provador marca NÃO EXERCITADA e o montador escreve o cenário.
- **R6** A campanha é ligada ao Lobby: abrir o app iguala as fichas à nuvem e pode desfazer a gravação no disco (a
  etapa Gravar prepara o aviso da nuvem).
- **R7** O guarda `lutaAutomatica.igual.test.ts` não pode mudar: as peças novas são opcionais e as fichas do guarda não
  as usam.

## 8. Pendências com dono

- As diferenças da lista do dono (`tmp/migracao-habilidades/diferencas.md`, fora do git): dono = o dono da mesa decide;
  enquanto isso vale a regra de hoje.
- Arma: "usos por combate" e o multiplicador no golpe furtivo: feitos na etapa Armas da rodada 2 (`ec8a4c2a5`). Decisões do
  Claude: (a) os dois são campos do ATAQUE do item (valem no Atacar, no tiro da Híbrida, não no golpe dela); (b) acabaram os
  usos = o Atacar com a arma não sai (o que o texto pede), sem a opção "ataca sem o efeito" (nenhum texto pede); o contador é
  o `combate.usos` de sempre, pela arma, e some com a batalha; o contra-ataque com a arma também conta; (c) o furtivo vem
  DEPOIS do ×1,5 da Surpresa (soma, não troca), como o "furtivo ×3" das técnicas; vale em cada alvo com Surpresa, a da
  Aparência Inofensiva também.
- FEITO na etapa Gravar da rodada 2 (06/12): os 2 itens no Acervo e a `regra` das 2 vagas, com backup; o aviso da nuvem leva a
  `regra` nova das vagas (item abaixo). Era: gravar os itens das 2 armas no Acervo e nas vagas (`tmp/migracao-habilidades/itens/<itemId>.json`, passos em
  `itens/NUVEM.md`: o Acervo não vai à nuvem, a `regra` da vaga vai; gravar só a vaga é desfeito na abertura): dono = etapa
  Gravar, com o app fechado.
- Arma de dano 0 com "Ao acertar" (o Boomerang): FEITO na rodada 3 (`c625e4d80`): a caixa "O alvo reage mesmo sem dano"
  (`reageSemDano`) no ataque do item; o item refeito e provado em `tmp/migracao-habilidades/itens/` e `provas/` (IGUAL ao
  cartão nos 3 cenários). GRAVADO na gravação final da rodada 3 (06/12): no Acervo e na `regra` da vaga, com o app fechado;
  o aviso da nuvem está pronto em `tmp/` e a cópia para a pasta da nuvem fica com o Claude principal (passos de
  `itens/NUVEM.md`). Era: o alvo não reage (golpe sem dano = sem reação), então o Atordoado pega em todo acerto; o cartão de
  antes deixava o alvo rolar o d20.
- Marca da passiva do Olhar artístico: FEITO na rodada 3 (`8fe2421cb`): a opção "Dura até ser usada" da peça Marca; a carta
  remontada e provada (8 de 8 IGUAL). A outra carta com a mesma diferença do prazo (a técnica que marca ao acertar, da mesma
  ficha; linha 65 de `diferencas.md`) remontada com a mesma opção na gravação final (9 de 9 IGUAL). As 2 GRAVADAS no
  `rpg.json` na gravação final da rodada 3 (06/12), com o app fechado; aviso da nuvem como no item acima.
- Seletor de condição do editor da técnica: lista as de fábrica e as criadas (até 20 letras), NÃO as das fichas; então a
  condição das fichas de nome acima do teto do selo (M1 (b)) só chega pela carta montada (ou migrada), e o Salvar a aceita.
  Pôr uma dessas por clique numa técnica nova pede listar as das fichas no seletor do editor (mudança de tela fora da
  migração; dono: Claude, se o dono pedir; achado da jornada M1 (b) na rodada 3).
- Armas com "Soma no ataque: Nada" no item (6 de 10, de 2 fichas): o cartão da aba Armas, sem atributo, era lido como Força
  + dano; o item dá só o dano. O dono decidiu em 06/12 (~21h10): "Por Força". GRAVADOS na gravação final da rodada 3 (06/12):
  os 6 itens de `tmp/migracao-habilidades/itens/pendente-do-dono/` no Acervo e na `regra` das 6 vagas, com o app fechado;
  o Atacar lido do gravado dá o mesmo que o cartão da aba Armas nas 6; aviso da nuvem como no item do Boomerang.
- Jornada da etapa Armas (`e2e/migracao-armas-editor-do-item.spec.ts`): FEITA no Fechamento da rodada 2 (06/12): vista
  vermelha com o `ItemDoCatalogoDialog.tsx` de antes de `ec8a4c2a5` (`tmp/migracao-habilidades/vermelhos/fechamento2-jornada-armas.log`)
  e verde depois do conserto do ciclo de import (`f5e0962d3`); print `armas-01`.
- Editor (P6): FEITO na M4 da rodada 2 (`6fb3182a6`; teste `PecasDaHabilidade.migracao.test.tsx`, visto vermelho; jornada abaixo). Era: o Imbuir entra pedindo "Ligar e manter" e troca a Ação; quem marca "Vale sem ligar" volta a Ação à mão
  (a jornada P4-P6 faz isso). Melhor: marcar "Vale sem ligar" desfazer a troca sozinho, e o subtítulo da peça ("enquanto
  estiver ligado") mudar junto. Não coube no Fechamento: a Ação de antes da troca não fica guardada em lugar nenhum (desfazer
  pede guardá-la) e o subtítulo é fixo por peça no registro do editor (dono: Claude, fila de acabamento do editor, depois do
  Auditar).
- Editor (P4): feito no Fechamento (`7c53e674b`): a caixa "Sobe a Parte da forma" apaga com o motivo na técnica com dano ou
  com outro efeito (o mesmo que `conferirEfeitos` recusa); teste `BlocoDosEfeitos.migracao.test.tsx`, visto vermelho.
- Editor (P9): feito no Fechamento (`7c53e674b`): com o dreno num selo, o "+ Outro selo" apaga e diz por quê; mesmo teste.
- Jornada P10-P12: feita no Fechamento (`b3ee54cfd`, `e2e/migracao-habilidades-p10p12-pelo-editor.spec.ts`), com uma ficha
  inventada da própria jornada (a persona do rascunho só tinha uma técnica, e o "Evolui para" lista as OUTRAS: era isso, não
  a tela). Rebate no Revide, reforço no selo da passiva e a evolução que pede o selo e volta, salvos e relidos do disco;
  vista vermelha com o `PecaDevolve.tsx` de antes. O rascunho em `tmp/` ficou superado.
- Editor (P12): FEITO na M4 da rodada 2 (`a00b1ebe5`; teste `batalhaFabrica.migracaoM4.test.ts`, 2 casos vistos vermelhos; guarda intocado). Era: escolher a versão evoluída na tela cria o grupo "Para evoluir", e com ele o "pede o selo" da P12 não vale
  (REQUISITOS D: com o grupo, os requisitos mandam; a volta depois de um uso o grupo já faz). Só vale nas cartas migradas que
  evoluem pelo texto. Não coube no Fechamento: é mudança no motor (o portão do Evoluir e a volta em `acoes.ts`) que precisa
  decidir como a P12 convive com o grupo vazio e passar pelo guarda (dono: Claude, fila de acabamento do editor, depois do
  Auditar).
- Editor (P11): FEITO na M4 da rodada 2 (`9a764d3d2`; teste `BlocoDosEfeitos.m4.test.tsx`, 2 casos vistos vermelhos; jornada abaixo). Era: a passiva sem efeito esconde a linha Efeitos, então a caixa do reforço só aparece com um selo já posto
  (dono: Claude, fila de acabamento do editor, depois do Auditar).
- Jornada M1 (b): RODADA 3 (06/12): a jornada abre a Rede da Dora (ficha inventada da própria jornada, no disco do
  laboratório) que já leva o selo de nome longo das fichas (o nome já estava no repo, `lib/condicoes/fabrica.ts`), faz o (a),
  salva e confere, reaberta, as somas inteiras e o nome inteiro do selo no campo "Nome do selo". FEITA: vista vermelha com o
  `BlocoDoAlvo.tsx` de antes de `57b3739c9` (`tmp/migracao-habilidades/vermelhos/fechamento2-jornada-m1.log`) e verde
  (`tmp/migracao-habilidades/fechamento/jornada-m1-verde-2.log`), prints `m1-01` e `m1-02`. Achado: o editor mostra a
  condição das fichas como "Outro nome (sem regra)" (o seletor não a conhece), embora a batalha aplique a regra dela pelo nome;
  só a tela engana, o Salvar mantém o nome inteiro (dono: Claude, junto com o item do seletor acima, se o dono pedir).
- Jornadas da rodada 3 (06/12): `e2e/migracao-habilidades-r3-marca-ate-usada.spec.ts` (vermelha sem a caixa em `PecaMarca.tsx`)
  e `e2e/migracao-habilidades-r3-reage-sem-dano.spec.ts` (vermelha sem a caixa em `ItemDoCatalogoDialog.tsx`), as duas com
  ficha ou item inventado, verdes; vermelhos em `tmp/migracao-habilidades/vermelhos/rodada3-jornada-*.log`, verdes em
  `fechamento/jornada-*-verde-r3.log` (script `tmp/migracao-habilidades/jornadas-rodada3.cjs`); prints `r3-01` e `r3-02`.
  3 tsc exit 0, sem saída (client, nuvem, e2e), depois do último conserto; 23 arquivos de teste focados, 61 verdes; guarda
  intocado. Texto de antes da jornada M1:
- Jornada M1 (`e2e/migracao-habilidades-m1-pelo-editor.spec.ts`): no Fechamento da rodada 2 (06/12), vista vermelha com o
  `BlocoDoAlvo.tsx` de antes de `57b3739c9` (falta a caixa "Somas inteiras"; `tmp/migracao-habilidades/vermelhos/fechamento2-jornada-m1.log`);
  o seletor do "Vários" foi consertado (o rádio fica por baixo do segmento: o clique é no rótulo). Verde até o (a); o (b) NÃO
  fecha: a condição de nome longo vem das fichas (`LISTA_DAS_FICHAS`) e o laboratório não a traz no catálogo, então a busca do
  "Escolher a condição" dá "Nenhuma condição" (`tmp/migracao-habilidades/fechamento/jornada-m1-verde-2.log`). Falta trocar a
  condição da jornada por uma de nome acima do teto que o laboratório tenha, ou pôr a das fichas no disco do laboratório, e
  rodar de novo vermelha e verde (dono: Claude principal, antes do Auditor 2; motivo: acabou o orçamento de passos do
  Fechamento; a regra do (b) está coberta pelos testes do repo da M1).
- Jornada da CD da Marca (c): FEITA no Fechamento da rodada 2 (`e2e/migracao-habilidades-m1-cd-da-marca.spec.ts`, com uma
  persona inventada da própria jornada que tem uma passiva com Marca): vista vermelha sem a caixa da CD em `PecaMarca.tsx`,
  verde, print `m1-03`.
- Jornada M2: FEITA no Fechamento da rodada 2 (`e2e/migracao-habilidades-m2-pelo-editor.spec.ts`, persona inventada): vista
  vermelha sem o "Liga à mão" no "Pôr peça" (`registro.ts`), verde (pôr a peça, "Opções no Ativar", salvar e reabrir do
  disco), prints `m2-01` e `m2-02`.
- Cartas M2 (Fortaleza e Melodia): FEITO, gravadas no rpg.json na etapa Gravar da rodada 2 (06/12), com as 3 da M1.
- FEITO no Fechamento da rodada 2 (`f5e0962d3`): o ciclo foi quebrado (módulo folha `lib/condicoes/paletaEDesenho.ts`, teste `cicloDeImport.test.ts` visto vermelho) e a sonda abre a tela inicial sem erro no console. Era: O APP DE DEV NÃO ABRE (conferido no navegador na M3, 06/12; sonda em `tmp/migracao-habilidades/sonda-m3.log`, Vite sem HMR):
  `ReferenceError: Cannot access 'CORES_DE_CONDICAO' before initialization` em `corDaPaleta` (`lib/condicoesProprias.ts`),
  chamado do topo de `lib/condicoes/fabrica.ts` (`fabricada`): `fabrica.ts` roda enquanto `condicoesProprias.ts` ainda está no
  meio da avaliação, ou seja, um ciclo de import. A aresta nova provável é `mecanica/modelo.ts` importando `ehNomeDoCatalogo`
  de `condicoes/fabrica.ts` (desde `57b3739c9`, M1); o caminho de `condicoesProprias.ts` até o motor NÃO foi rastreado
  (candidato: o import de `itens/pecasDoItem.ts`, que importa `mecanica/pecas.ts`). Os testes e o tsc não pegam. Antes de publicar qualquer versão, conferir se o app empacotado abre e
  quebrar o ciclo (dono: Claude, a etapa de jornadas/Fechamento da rodada 2; não mexido na M3 por ser fora da peça).
- Jornada M3: FEITA no Fechamento da rodada 2 (`e2e/migracao-habilidades-m3-pelo-editor.spec.ts`): vermelha sem o botão no "Pôr peça"; o verde achou um defeito real: a troca para "Reação (ou na vez)" levava a defesa de partida ("anula"), que não junta com a peça, e o Salvar ficava apagado; consertado em `PecasDaHabilidade.tsx` com teste visto vermelho (`tmp/migracao-habilidades/vermelhos/fechamento2-reage-como-sempre-sem-defesa.log`); verde, prints `m3-01` e `m3-02`. Era: Jornada M3 (o "Reage como sempre" pelo "Pôr peça", "esquivar" marcada, salvar e reabrir): escrita como rascunho FORA do git
  (`tmp/migracao-habilidades/jornada-m3-rascunho.spec.ts`) e NÃO rodada, pelo app que não abre (acima). Copiar para
  `client/e2e/`, rodar vermelha com o `registro.ts` de antes de `507e1c7d2` (sem o botão no "Pôr peça") e depois verde (dono:
  Claude, a etapa de jornadas/Fechamento da rodada 2). Motor, leitura e robô cobertos pelos 4 testes do repo; a carta provada
  no motor de verdade.
- Carta M3: FEITO, gravada no rpg.json na etapa Gravar da rodada 2 (06/12).
- FEITO (07/12 ~00h08, Claude principal, app fechado): `mudadas-novo-3.json` copiado por cima do `mudadas-no-disco.json` da
  campanha (sha 3b43bafb…), backup do anterior (sha 639fc282…) com sufixo `.antes-migracao-habilidades-3-20261206`; o Auditor 3
  conferiu o mesmo sha e nenhum `feito`. Texto anterior, para registro:
- Aviso da nuvem: o da rodada 2 (`mudadas-novo-2.json`) foi SUPERADO pelo da gravação final da rodada 3,
  `tmp/migracao-habilidades/mudadas-novo-3.json` (lido pelo app, 9 fichas, as fichas de antes do aviso de agora byte a byte,
  ops aceitas nas 9, as das 2 gravações). Copiar por cima do `mudadas-no-disco.json` da campanha, com backup, ANTES de o app
  abrir a pasta, conferindo antes que o de lá ainda é o lido na gravação (o `id` e o "sem feito" na 1ª linha de
  `tmp/migracao-habilidades/mudadas-simulacao-3.txt`); se ganhou `feito`, gerar de novo com `gravar-3.mjs mudadas` (só as fichas desta gravação). Sem ele a abertura
  iguala as fichas à nuvem e desfaz as gravações (dono: Claude principal, antes de o dono abrir o app; não mexido no Fechamento
  da rodada 3, que não escreve fora do repo).
- O app que abrir esta pasta precisa ter as peças das rodadas 2 e 3: a última versão publicada (v0.6.25, 05/12; o texto antigo dizia v0.6.24) não tem a
  `ateUsada` da Marca (`8fe2421cb`) nem o `reageSemDano` do ataque do item (`c625e4d80`); um app de antes não conhece os campos
  novos das cartas (não conferi se recusa a carta ou ignora o campo; as duas coisas mudam a regra), e um app sem os campos novos
  do ataque do item os descarta se o mestre salvar o item (`itens/NUVEM.md`). O dono respondeu em 06/12 (~21h10) "Publicar
  quando acabar": publicar a versão nova depois do Fechamento da rodada 3 e antes de o dono abrir o app (dono: Claude principal;
  o Fechamento não faz build nem publica).
- Teste de tempo da Luz (`src/net/hostSession.periodo.desempenho.test.ts`, fora da migração): as guardas de RAZÃO da L2 (noite
  com luz até 5× a de antes) e da L3 (lampiões sozinhos até 1,2× a noite da L2) ficaram vermelhas na suíte inteira das rodadas
  2 e 3, e no Fechamento da rodada 3 também sozinhas em 3 de 4 rodadas (cada uma numa razão: L3, L2, as duas); o teto absoluto
  (p95 <= 10 ms) passou em todas. Não é da migração: a sonda com a mesma vila e o mesmo recorte sob a cobertura V8 do Node mostra
  que nenhuma função mudada na rodada 3 roda no caminho medido (§5, Fechamento da rodada 3). Tornar as razões estáveis (medir
  alternado e o melhor de N também na L2, ou folga maior) é mudança no teste da Luz (dono: Claude, fila da Luz/desempenho;
  motivo: fora da migração, e mexer na régua de outro plano pede o plano dele).
- Tela do editor (visto no print `p4p6-02`): o motivo da caixa apagada "Sobe a Parte da forma" sai na linha de baixo, e o de
  "Revive" e "Zona no chão" ao lado da caixa; só aparência, a regra está certa (dono: Claude, fila de acabamento do editor, se o
  dono pedir).
- Jornada M4: FEITA no Fechamento da rodada 2 (`e2e/migracao-habilidades-m4-pelo-editor.spec.ts`): P6 vermelha com a troca que nunca se desfaz, P11 vermelha sem a linha Efeitos na passiva (`LinhaDosEfeitos.tsx`); a P11 usa persona inventada (a Pergunta do Pacto não vale na passiva e o Salvar ficava apagado); verdes as 2, prints `m4-01` e `m4-02`. Era: Jornada M4 (P6: o Imbuir pelo "Pôr peça" troca a Ação, marcar "Vale sem ligar" a devolve sozinho e muda a frase da peça;
  P11: a técnica vira Passiva, a caixa do reforço já está nos Efeitos e cria o selo; salvar e reabrir): escrita como rascunho
  FORA do git (`tmp/migracao-habilidades/jornada-m4-rascunho.spec.ts`) e NÃO rodada, pelo app de dev que não abre (acima). Os
  seletores da Ação "Passiva" e do bloco "O que deixa" são palpite. Copiar para `client/e2e/`, rodar vermelha com o
  `PecasDaHabilidade.tsx`, o `BlocoDosEfeitos.tsx`, o `EditorDaHabilidade.tsx` e o `LinhaDosEfeitos.tsx` de antes de
  `6fb3182a6`/`9a764d3d2` e depois verde, até 4 prints (dono: Claude, a etapa de jornadas/Fechamento da rodada 2). A regra está
  coberta pelos testes de componente (só cliques na tela, sem store), vistos vermelhos.
- Ciclo de import do app de dev: FEITO (`f5e0962d3`, o conserto sugerido abaixo, aplicado). Era: rastreado na M4, sem conserto: `lib/condicoesProprias.ts` importa `gatilhoLido` de
  `lib/itens/pecasDoItem.ts`, que importa `mecanica/pecas.ts`; o motor chega a `mecanica/modelo.ts`, que (desde `57b3739c9`)
  importa `ehNomeDoCatalogo` de `lib/condicoes/fabrica.ts`, e a fábrica, no topo, chama `corDaPaleta` de `condicoesProprias.ts`
  ainda no meio da avaliação. Conserto sugerido, pequeno e sem mudar a API: levar `CORES_DE_CONDICAO`, `corDaPaleta` e
  `camposDoDesenho` (com os tipos deles) para um arquivo folha das condições, que a fábrica importa direto, e reexportar de
  `condicoesProprias.ts`; conferir com a sonda (Vite sem HMR) que a tela inicial abre (dono: Claude, a etapa de
  jornadas/Fechamento; não mexido na M4 por ser fora do editor e porque a outra etapa mexe nos itens agora). A aresta
  `mecanica/pecas.ts` até `modelo.ts` não foi conferida arquivo por arquivo.
