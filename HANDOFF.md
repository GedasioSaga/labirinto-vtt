# HANDOFF (curto; histórico em docs/arquivo/HANDOFF-2026.md)

Atualizado em 13/12/2026 23:59.

## Objetivo
Dois trabalhos em paralelo, com o dono dormindo (pediu para continuar sozinho em 13/12 às 23h29):

1. **/goal "Nenhuma noite se perde"** (literal no topo de `PEDIDOS.md`): provar a 0.6.39 por cliques, voltar no tempo, pontos no Drive, erros em arquivo, tela inteira de 51 para até 18, medidas. Para com a **0.6.40 montada e sem publicar**: só publica com o "pode publicar" dele.
2. **Mapa novo** (pedido de 13/12 às 23h27, literal fora do repo, no `PEDIDO.md` da pasta do mapa em `~/jogos/`): arte em Opus max com o conselho, no máximo 3 testes ao todo. Ideia que não seja objeto nem textura só vai para `IDEIAS.md` de lá, e ele só recebe a lista quando perguntar. Repo público: nada do mapa nem dos segredos dele aqui.

## Estado atual
- **Plano do goal:** `docs/planos/nenhuma-noite-se-perde/PLANO.md` (decisões, contrato Rust/TypeScript, ondas) e os três detalhes ao lado.
- **Onda 0 feita, sem compilar:** `desktop/src-tauri/src/pontos/` (guardar, listar, limpar, lixeira e volta na abertura, 55 testes escritos). Compila quando a suíte da 0.6.39 acabar.
- **Provas por cliques:** `tmp/noite-0640/` (cópia da campanha em `%APPDATA%\com.labirinto.noite`, sem a pasta `nuvem` de propósito; driver e roteiro em `provas/`). O app de prova é montado sem Google e com outro identificador.
- **0.6.39 publicada em 13/12 às 22:26, com a trava.** Plano, auditorias, medidas e roteiro em `docs/planos/consertos-0.6.39/`.
- **Plano de arrumação** (`docs/planos/arrumacao-2026-12/PLANO.md`): fases 0 a 3 publicadas e suíte completa fechada. A Fase 4 é regra permanente, no `CLAUDE.md` da raiz.
- **Vermelhos aceitos:** 7, todos do Meio-Termo lento para pintar (`client/e2e/vermelhas-conhecidas.json`; motivos em `docs/planos/arrumacao-2026-12/E2E-VERMELHOS.md`).
- **Cópia da campanha:** `Documentos\Labirinto-copias\2026-12-13-antes-da-0.6.39`.
- **Disco:** piso de 8 GB antes de trabalho pesado. A suíte do fim usou uns 4 GB e devolveu.
- **Windows Update:** reinicia sozinho fora do horário ativo (8h às 2h). Pausar antes de trabalhar de madrugada.

## Próximos passos
1. Ondas 1 a 4 do plano: compilar a parte Rust; Lobby, disco e gatilhos; Drive simulado, tela e tela inteira; erros em arquivo; roteiro por cliques, medidas, suíte e a 0.6.40 montada.
2. Do dono, sem travar: o roteiro de 20 min (`docs/planos/consertos-0.6.39/ROTEIRO.md`), ligar o Drive e marcar a mesa. Aceite com `node ~/.claude/scripts/aceite.js sim|nao [--refez] [nota]`.
3. **Para o dono decidir:**
   - as pastas soltas `../labirinto-backup`, `-f6`, `-mesas` e `-mt8`;
   - 2 pastas em `.claude/worktrees` que não estão registradas, e 3 worktrees com trabalho fora da main;
   - 82 branches fora da main (as da zona oculta foram refeitas na main, e as antigas seguem guardadas);
   - `client/src/lib/condicoes/conversao.ts`: pronto e nunca ligado. Ligar ou apagar;
   - 2 recursos nunca ligados que saíram na limpeza: porta que acompanha a parede no Prelúdio, e "Deixar Fácil/Justo/Duro";
   - peças do Meio-Termo lentas para pintar: otimizar as piores ou ter limite por tamanho;
   - a pergunta repetida das alterações ao sair sem salvar;
   - atributo exato de NPC nos dados 3D, terreno alto e porta secreta: suspeitas da auditoria (`VAZAMENTOS.md`).

## Limites aceitos na 0.6.39
- O vulto chega ao jogador com o mesmo código interno que a ficha tinha à luz.
- O chão que termina dentro da zona oculta mostra a ponta dele.
- O que o mestre mudar em outro andar entre uma sessão e outra aparece na aba quando a mesa reabre.
- Na luta, aliado do mesmo lado aparece inteiro mesmo longe no escuro (de propósito).

## Para publicar a próxima
Antes de compilar, `node scripts/conferir-repo-publico.cjs`. Depois: worktree `../labirinto-release`, 3 junções `node_modules` (raiz, client, lobby/nuvem), bump, push da branch e `tmp/rel-0.6.39/orquestra.ps1` como modelo. Apagar as junções antes de `git worktree remove`.

Suíte completa: `node scripts/teste-rapido.cjs --nivel 2` (2h20; `--so vitest` repete só a unidade, 35 min). Ela regrava imagens em `docs/`: devolver com `git restore`. Não editar `client/src` enquanto a etapa do navegador roda.

## Critério de pronto
Os 6 itens do /goal com a saída mostrada na conversa, a 0.6.40 montada sem publicar, e o mapa novo aberto e conferido no programa.

## Evidência
- Zona oculta e vazamentos, vermelho antes e verde depois: zona 19 falhas e depois 373 de 373; a segunda auditoria, 17 falhas no mapa e 19 na batalha, e depois 236 de 236 e 116 de 116. Saídas em `tmp/consertos-0639/provas/`.
- Velocidade (`VELOCIDADE-RESULTADO.md`, 5 rodadas de cada lado): arrastar sala no mapa de 1.321 paredes, 1.675 para 229 ms; arrastar ficha com 4 na mesa, 453 para 109 ms (1.321) e 167 para 65 ms (442).
- Suíte completa, 13/12 18:56 a 21:13: 11 falhas fora da lista, todas consertadas. Depois, sobre o código final: unidade 23.659 de 23.659, desempenho 210 de 210, os 2 arquivos de navegador 22 de 22 (21:32 a 22:09).
- `rtk proxy npx tsc --noEmit`, 13/12 21:32: exit 0, no app e nos testes de navegador.
- `node scripts/guarda-do-codigo.cjs`, 13/12 22:10: 0 arquivos acima de 1.000 linhas, 0 imports proibidos, GUARDA OK.
- `--so-trava`, 13/12 22:10: exit 0. Com `TRAVA_SIMULAR_FALHA=1`: "nada foi publicado", exit 1.
- v0.6.39: orquestra "22:26:49 R1 FIM exit=0"; release no GitHub com 4 arquivos; `latest.json` 0.6.39; instalador respondendo 200; site do Lobby no ar.
