# Regras de trabalho do Labirinto

Uma página, fonte única. Quando uma memória antiga do Claude disser outra coisa, vale esta página. Mudou uma regra? Muda aqui, com a data e a fala do dono, e a memória aponta para cá. Versão de 11/12/2026.

## Quem decide
- O dono decide o que o programa faz. O Claude decide o "como" e, nas dúvidas abertas, escolhe o recomendado e anota no PEDIDOS como **DECISÃO DO CLAUDE**.
- Decisão não trivial (custo de errar alto): passar pelo conselho antes.
- Nunca cortar pedido em silêncio. Pendência de agente entra na fila na hora.

## Modelo e agentes
- **Exceção do goal de 22/12/2026** (dono: "dessa vez não vai ter limite pode usar quantos quiser contanto que [não] destrua o desempenho do computador ou atrapalhe um ao outro"): só durante `docs/planos/goal-2026-12-22.md`, valem os números de lá para agentes, escritores, effort max no item 16, conselho (2 passagens) e testes (3 por item). Fora dele, valem as regras abaixo.
- Padrão: Opus 5.5 com esforço xhigh. Fable só quando o dono pedir.
- No máximo 5 agentes em voo. Escritores: no máximo 3 ao mesmo tempo, em arquivos sem nada em comum. Rust: 1 escritor por vez.
- Não mandar recado (SendMessage) para agente de workflow em andamento: abre uma segunda execução que escreve nos mesmos arquivos.
- Agente que bate no limite de passos: conferir a hora do último registro e retomar na hora.

## Onde e como gravar
- Tudo direto na main, sem worktree. Única exceção: o worktree de release que o `publicar-versao.cjs` usa.
- Commit só dos próprios caminhos: `git commit -- <caminhos>`. Nunca `git add .` nem `commit -a`.
- Antes de `git worktree remove`, remover as junções `node_modules`.
- Hora nos registros sempre pelo relógio (`date`), nunca estimada.
- Disco: piso de 8 GB livres antes de trabalho pesado. Limpeza segura de vez em quando e no fim de cada publicação. Nunca apagar dado do dono.

## Testes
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
