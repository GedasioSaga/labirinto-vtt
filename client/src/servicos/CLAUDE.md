# client/src/servicos: as fachadas da rede para as telas

## O que mora aqui
- Uma fachada fina por assunto. Cada uma só reexporta, de `net/`, os valores que as telas (`components/`, `screens/`) usam: funções, tetos e constantes. Nada de regra nova aqui; a regra continua em `net/`.
- Os tipos não passam por aqui: vêm de `tipos/rede.ts` (só `export type`).
- Nasceu na Fase 3 da arrumação (12/12) para zerar o muro `tela-sem-rede` da guarda (`scripts/guarda-do-codigo.cjs`).

## Regras
- Tela importa daqui (valor) e de `tipos/rede.ts` (tipo), nunca de `net/` direto. A guarda reprova import novo de `net/` em `components/` ou `screens/`.
- Agrupe por assunto. Sem fachada-lixeira: valor de outro assunto ganha fachada própria.
- Fachada carrega, em tempo de execução, todos os módulos de `net/` que ela reexporta. Uma fachada usada por tela que entra em outra página (`player.html`, `sons.html`, `preludio.html`, a visão de jogador, o site do Lobby) só pode reexportar módulos que essa página já carregava. Por isso `visaoDeTeste.ts` (o `Toast` vai para a janela dos Sons) fica separada da `sessao.ts`, e `membrosDoLobby.ts` (os textos do Lobby vão para a página do jogador) fica separada da `nuvem.ts` (a ponte do Lobby vai para o Prelúdio).
- As fachadas de hoje: `sessao`, `visaoDeTeste`, `minijogos`, `fechaduras`, `batalha` (só o testkit do contrato do combate), `cutscene`, `sons`, `nuvem`, `membrosDoLobby`, `mochila` e `automacao`.
- `automacao.ts` (automação dos acionáveis, fatia d2, 20/12/2026) é a exceção: reexporta de `doApp/automacaoNoApp.ts` (`acionarDoMestre`, o "Acionar agora" da ficha "Ao acionar", que roda a lista pelo mesmo caminho do toque do jogador e grava um passo do Ctrl+Z), não de `net/`. A tela não importa `doApp/` (pedido da fatia); quem chama é `components/aoAcionar/AcionarAgora.tsx`. Prova: `doApp/automacaoNoApp.acionar.test.ts` (ida, volta, um passo do desfazer). Desde a fatia f (20/12/2026), sem `aoRodar` o "Acionar agora" entrega pela sala aberta (`ligarSalaAAutomacao`, ligada em `doApp/useSalaAbertaNoEditor.ts`): a tela nova aos jogadores e o recado do Avisar às donas das fichas; as fichas dos jogadores da sala vão como as `fixas` da troca de estado do mundo (a rotina não as move), como no toque pela ponte. Prova: `doApp/automacaoNoApp.rodadas.test.ts`.
- O que não é de `net/` não passa por aqui: a tela importa direto de `regras/` e `stores/`. O painel do cronômetro (`components/painelDaSala/Cronometro.tsx`) lê `regras/cronometro.ts` e `stores/cronometroStore.ts` (a fachada `cronometro` saiu em 15/12/2026).
- Valor novo que a tela precisa: some o nome na fachada do assunto, no `export { ... } from` do módulo de `net/` que já é dele.
