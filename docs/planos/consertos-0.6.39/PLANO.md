# Plano da 0.6.39: só consertos e velocidade

Objetivo do dono (/goal de 13/12/2026, ~11:13). Nenhum recurso novo. Os relatórios de causa estão nesta pasta; cada frente lê o dela antes de editar.

| Arquivo | O que tem |
|---|---|
| `ZONA-OCULTA.md` | como o lugar da zona chega ao jogador e o conserto em 3 etapas |
| `VAZAMENTOS.md` | auditoria: 8 vazamentos confirmados, 3 suspeitas |
| `BATALHA-VIAGEM-CASA.md` | campo torto na batalha, aviso do viajar junto, aviso da casa fechada |
| `EDITOR-E-TELA.md` | setas, sala a 0%, barra de ferramentas, movimento reduzido |
| `VELOCIDADE.md` | o que pesa nos mapas reais, medidas antes e depois |

## Frentes (no máximo 3 escritores, sem arquivo em comum)

**F1, o recorte do jogador.** Dona de `client/src/lib/nevoa/`, `lib/fogFilter.ts`, `lib/luzDoItem.ts`, `lib/espiar.ts`, `lib/exploration.ts`, `net/sessao/` e dos testes dessas pastas.
1. Zona oculta, etapas 1, 2 e 3, um commit por etapa.
2. Vazamentos 2, 3, 6, 7 e 8.

**F2, batalha, viagem e casa.** Dona de `client/src/lib/batalha/`, `lib/dbt/`, `stores/batalha/`, `net/batalha/`, `net/protocoloDaBatalhaDBT.ts`, `net/ponte/passagensNaPonte.ts`, `components/labels.ts`, `stores/mapa/moverFicha.ts` e dos testes delas.
1. Vazamentos 1, 4 e 5.
2. Campo torto na batalha (One Piece e Dragon Ball).
3. Aviso do viajar junto.
4. Aviso da casa fechada.

**F3, editor e tela.** Dona de `client/src/lib/keymap.ts`, `pixi/canvas/`, `pixi/shapesRedraw.ts`, `lib/camadas/consulta.ts`, `main.css`, `components/dados3d/dados3d.css` e dos testes delas.
1. Setas que empurram a ficha.
2. Sala e Chão a 0%.
3. Barra de ferramentas numa fileira.
4. Movimento reduzido nos dados.

**F4, velocidade.** Só depois das três, com a máquina calma: medir antes, consertar as 3 piores, medir depois.

Quem fecha (o Claude principal): `client/e2e/vermelhas-conhecidas.json`, `docs/planos/arrumacao-2026-12/E2E-VERMELHOS.md`, `PEDIDOS.md`, `HANDOFF.md`, diagramas, guarda, tipos, suíte completa e publicação.

## Decisões do Claude (o dono mandou seguir pelo recomendado)

- **Ficha de um colega que pisa na zona oculta continua visível.** Sumir só ali marcaria o lugar. NPC continua escondido.
- **A etapa 3 da zona entra na mesma versão.** Nenhum dos 52 mapas do dono usa zona oculta hoje, mas sem ela um corredor que entra na zona passaria a aparecer inteiro.
- **Casa fechada: corrigir o texto, não criar o realce.** O realce seria recurso novo. O teste de navegador deixa de cobrar mudança de cor na parede e passa a cobrar que o texto diga o que a tela mostra.
- **Sala a 0% some com a grade; de 1% a 99% a grade continua com a força de hoje.** Acompanhar o meio do caminho pede outro desenho.
- **Registro da batalha Dragon Ball e One Piece usa o nome que o jogador conhece**, ou "alguém fora da vista".
- **As 3 suspeitas da auditoria** (atributo exato de NPC nos dados 3D, terreno alto, porta secreta) ficam na fila: a primeira é decisão do dono, as outras pedem um caso provado.

## Regra de cada conserto

1. Teste novo primeiro, rodado e VERMELHO pelo motivo certo. Guardar a saída.
2. Conserto mínimo. O teste fica verde; os da área também.
3. `rtk proxy npx tsc --noEmit` no fim do bloco, pela trava `scripts/pesado.cjs`.
4. Commit só dos próprios caminhos (`git commit -- <caminhos>`), mensagem em inglês no estilo da casa.
5. Nenhum teste antigo é afrouxado para passar. Teste que esperava o comportamento errado muda com o motivo escrito no commit.
6. Arquivo de lógica até 1.000 linhas, muros da guarda de pé, `CLAUDE.md` da pasta atualizado.
