# Regras de trabalho do Labirinto

Uma página, fonte única. Quando uma memória antiga do Claude disser outra coisa, vale esta página. Mudou uma regra? Muda aqui, com a data e a fala do dono, e a memória aponta para cá. Versão de 11/12/2026.

## Quem decide
- O dono decide o que o programa faz. O Claude decide o "como" e, nas dúvidas abertas, escolhe o recomendado e anota no PEDIDOS como **DECISÃO DO CLAUDE**.
- Decisão não trivial (custo de errar alto): passar pelo conselho antes.
- Nunca cortar pedido em silêncio. Pendência de agente entra na fila na hora.

- **SEM PERGUNTAR, ELE TESTA NA VERSÃO (dono, 27/12/2026 00:50, literal: "e não precisa ficar me perguntando, eu testo quando lanaçar a versão"):** o Claude decide pelo recomendado, anota como DECISÃO DO CLAUDE e publica quando a conferência por outro agente passar. O "ok" de cada feature vem depois, com ele jogando a versão; o que ele não gostar passa na frente da fila. Continuam sendo perguntados só gasto de dinheiro, apagar dado dele e credencial.
- **6 AGENTES (dono, 27/12/2026, literal: "Ta então vamos aumentar o nivel, coloque 6 agentes em paralelo"):** até 6 ao mesmo tempo; até 3 escrevendo código, em arquivos diferentes; 1 teste pesado por vez na máquina.

## Modelo e agentes
- **Exceção do goal de 22/12/2026** (dono: "dessa vez não vai ter limite pode usar quantos quiser contanto que [não] destrua o desempenho do computador ou atrapalhe um ao outro"): só durante `docs/planos/goal-2026-12-22.md`, valem os números de lá para agentes, escritores, effort max no item 16, conselho (2 passagens) e testes (3 por item). Fora dele, valem as regras abaixo.
- Padrão: Opus 5.5 com esforço xhigh. Fable só quando o dono pedir.
- No máximo 5 agentes em voo. Escritores: no máximo 3 ao mesmo tempo, em arquivos sem nada em comum. Rust: 1 escritor por vez.
- Não mandar recado (SendMessage) para agente de workflow em andamento: abre uma segunda execução que escreve nos mesmos arquivos.
- Agente que bate no limite de passos: conferir a hora do último registro e retomar na hora.

## Onde e como gravar
- **FLECHAS E MAIN PROTEGIDA (ordem do dono, 27/12/2026 16:00; vence as linhas de baixo):** cada parte do programa tem uma equipe dona, a flecha. Cada item é um trabalho só, com ramo `flecha/<nome>` e worktree próprios, nas etapas Análise, Construir, Testar e Pull request. No máximo 5 itens ao mesmo tempo, e dois itens que precisam do mesmo arquivo rodam um depois do outro.
  - A main só recebe pull request com o teste curto do GitHub verde e o ramo em dia com ela, um por vez. "Feito" é estar na main com o teste curto verde.
  - Teste curto (`.github/workflows/curto.yml`, até 10 min): tipos, guarda e os testes de código mais perto da mudança, mais os de puzzle, minigame, campanha e segredo. A pureza da nuvem (`lib/nuvem/pureza.test.ts`) roda sempre, em todo envio. Falhou duas vezes: o item fica bloqueado, com o motivo.
  - A foto ou o vídeo na tela vem depois de entrar na main, no PC, um por vez, até 10 min. Passou do tempo é "não testado", nunca "passou".
  - Quebrou a main: desfazer na hora, também por pull request.
  - A fila, o mapa de arquivos e os defeitos ficam em `FILA.md`, `MAPA.md` e `BUGS.md`, na pasta principal, fora do git. Só quem conduz escreve neles.
  - O retrato do HTML inteiro (`*.caracterizacao.test.tsx`) não está no teste curto, porque muda a cada botão e daria conflito entre as flechas (DECISÃO DO CLAUDE): é refeito e lido antes de cada versão.
- O `publicar-versao.cjs` usa a sua própria worktree, do ramo `release/<versão>`.
- Commit só dos próprios caminhos: `git commit -- <caminhos>`. Nunca `git add .` nem `commit -a`.
- Antes de `git worktree remove`, remover as junções `node_modules`.
- Hora nos registros sempre pelo relógio (`date`), nunca estimada.
- Disco: piso de 8 GB livres antes de trabalho pesado. Limpeza segura de vez em quando e no fim de cada publicação. Nunca apagar dado do dono.

## Testes

- **Conferir pouco e o que importa (27/12/2026; o dono: "9 horas conferindo e consertando para eu mandar de volta, cara isso ta muito errado").** Antes de tudo, em 10 minutos: está bonito num mapa do tamanho dos dele (200 x 200), visto inteiro e de perto? Feio volta na hora. Depois, uma conferência de até 1 hora por novidade e um conserto. Ainda com defeito, sai desligada e a versão é publicada com o resto. Nunca segurar a versão por um item nem parar à espera de resposta dele.
- **BATERIA CURTA (dono, 26/12/2026 16:37, literal):** "São muitos teste tem que reduzir isso, mesmo com milhares de teste o canhão ainda veio bugado. Não acha melhor fazermos de outra maneira porque agora o gargalo é os testes, você constroi a features extremamente rápido mas os testes. Eu quero que mantenha realmente só os teste de puzzle, minigames e teste simples do resto. O bom é ter uma linha só para porcurar isso bugs, erros e fazer testes mas se de em pararelo e ver se não demora." Vence o que estiver escrito diferente abaixo.
  - **Para publicar:** só tipos, guarda, teste da campanha inteira, testes de puzzle e minigame e 1 teste simples por novidade da versão. Script: `~/jogos/goal-2212/bateria-curta.sh` (tipos, codigo e tela, ao mesmo tempo). As suítes inteiras (3.200 arquivos de código e 498 de tela) não travam mais versão.
  - **Por recurso:** quem constrói roda só o teste do que fez. Outro agente joga uma vez como mestre e como jogadora e põe a tela ao lado do protótipo aprovado; é isso que pega "não ficou épico", não teste de código.
  - **Linha de caça a bugs:** 1 agente fixo, em paralelo, joga o programa e roda as suítes grandes em pedaços, em prioridade baixa. O que achar vai para a versão seguinte. Só segura a atual se perder dado, travar o programa ou contar segredo à jogadora.
  - **DECISÃO DO CLAUDE:** os arquivos de teste antigos ficam no repositório, sem rodar por padrão; apagar não dá velocidade e a linha de caça os usa.
- **TESTES GRANDES NO GITHUB (dono, 26/12/2026 22:17, literal: "os testes, tambem pode fazer pelo github"):** as suítes grandes rodam nas máquinas do GitHub (`.github/workflows/testes.yml`, 8 partes de código e 16 de tela), ao enviar um ramo `testes/**` ou `release/**`. Em ensaio no ramo `testes/ensaio` desde 22:13; não trava versão. Ficam no PC só o teste do que se mexeu, a jornada por clique, a fluidez, o visual e a bateria curta. Antes de enviar um ramo: `node scripts/conferir-repo-publico.cjs`. O resultado é público: nada da campanha do dono nos testes.
- **O QUE FOR MELHOR E MAIS RÁPIDO NO GITHUB VAI PARA LÁ (dono, 27/12/2026 02:04, literal: "mas relaxa o que ele não consegue lá faz aqui, mas eu quero que o que for melhor mais rapido lá seja usado"):** no GitHub, a suíte de código, os tipos do projeto inteiro (5 min lá, uns 25 aqui, e aqui ocupa 4 GB) e as simulações longas de robô. No PC, só o teste do que se mexeu, os tipos do que se mexeu, a tela, a fluidez e o jogar. Quem termina um bloco grava e manda: `bash ~/jogos/goal-2212/mandar-testes.sh <cartão> main`.
- **TELA NO PC, MAS POUCA (dono, 26/12/2026 23:28, literal: "Os testes desse tipo pode fazer aqui na minha maquina mas pouca né."):** para publicar, até 30 minutos de testes de tela, 1 navegador por vez: 1 por novidade e os de puzzle e minigame que a versão mexeu. Os outros a linha de bugs roda aos poucos, com o PC livre. Código e tipos vão para o GitHub (no ensaio, 25.830 passaram e 1 falhou, de verdade); a tela lá ainda não vale (435 de 1.162 falharam por falta de placa de vídeo).
- **SEM VÍDEO POR ENQUANTO (dono, 26/12/2026 23:51, literal: "Por enquanto não precisa gravar videos, só quando eu pedir."):** a conferência continua, jogando nos mapas dele em cópia, com nota por frase e folha de contato em vez de vídeo.
- Regra geral (27/10 e 18/11): teste só quando o dono pede. Durante a construção, só `tsc`.
- **Exceção fixa (10/12):** o teste da campanha inteira (salva, fecha, reabre e confere tudo) é obrigatório antes de toda publicação.
- **Rodadas de conferência (dono, 25/12/2026, "Pode adotar agora."):** por parte, uma rodada completa com outro agente jogando e uma curta, só do que foi consertado. Uma terceira só com defeito sério, e nunca mais que três. Defeito leve não segura a versão: conserta depois ou sai do ramo. O canhão segue mais rigoroso, porque ele pediu 100%.
- **Exceção do plano de arrumação (11/12):** antes de partir um pedaço de arquivo, teste de caracterização da área. Depois, teste da área, `tsc` e teste da campanha.
- Antes de lançar recurso com tela: 1 jornada só de cliques, vista vermelha antes. Prova montada por estado forçado no código não vale.
- Jogos e animações: testes em camadas da regra global `~/.claude/rules/teste-de-jogos.md`. O dono joga por último.
- `tsc`: `cd client; NODE_OPTIONS=--max-old-space-size=12288 rtk proxy npx tsc --noEmit`. Sem esse limite de memória ele estoura.

## Publicar
- Só por `scripts/publicar-versao.cjs` (com `--com-google`). O atualizador lê o `latest.json` assinado.
- Publicar sozinho ao fechar uma mudança no app. Com várias frentes rodando, esperar o conjunto e publicar uma versão só.
- **Trava (10/12):** só publica com o teste da campanha passando e a pasta limpa. Senão, não publica e avisa o dono.
- Antes de dizer "feito" ou publicar: conferir item por item contra o texto literal do pedido, não contra o plano.
- Depois de entregar: pedir o aceite e gravar com `node ~/.claude/scripts/aceite.js sim|nao [--refez] [nota]`.

## Código
- Arquivo de lógica até 1.000 linhas. Acima disso, só pode diminuir (`node scripts/guarda-do-codigo.cjs`).
- Regra do jogo mora em `client/src/regras/` e é a mesma para o mestre e o jogador.
- Recurso novo nasce na pasta do assunto, com o `CLAUDE.md` da pasta atualizado.
- Tudo personalizável: nenhum efeito embutido. Cada efeito vira opção liga/desliga com valor.
- Uma coisa, um lugar: sem campo duplicado no editor.
- Toda mecânica nova entra no balanceador.

## Arte e animação
- Texturas, objetos e jogos de mesa são feitos no estúdio (`~/jogos/...`). O app só encaixa.
- Animação nova: protótipo para o dono aprovar, depois pacote assinado (`scripts/pacote-animacoes.cjs`).
- Animação de ambiente termina em até 5 s.
- Referência a jogo com direito autoral: aviso de 1 linha, sem insistir.

## Foco
- Só PC por enquanto: sem portão de celular.
- Qualidade antes de recurso novo.
