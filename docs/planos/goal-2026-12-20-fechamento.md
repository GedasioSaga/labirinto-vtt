# Fechamento do goal de 20/12/2026: tabela item por item

Escrita em 21/12/2026 07:20 (hora do `date`). Texto do goal: `docs/planos/goal-2026-12-20.md`. Registro completo de cada commit e de cada relatório de agente: `PEDIDOS.md` (entradas de 19 a 21/12).

## Os 5 itens do "PRONTO QUANDO"

| # | Item | Estado | Commits | Prova | O que não está provado |
|---|------|--------|---------|-------|------------------------|
| 1 | Automação das alavancas (d2 + f) | PRONTO | `571f65402` a `b8682f8a9`; a Visão de jogador roda a lista: `00c2adb7f` e seguintes; "Passar para a lista" e o recado: `b9c7ba09f` | Jornadas por clique `task-jornada-ligar-alavanca`, `task-jornada-passar-para-a-lista`, `task-jornada-lista-de-alavancas`, `task-jornada-som-do-aviso`; a 0.6.55 (`306218cd2`) saiu com o portão dessas jornadas verde | Limites da Visão de jogador ditos nas notas da 0.6.55: o Desfazer fica mudo, a ação ao zerar do relógio de teste não dispara, a rotina dos NPCs não acompanha o estado do teste |
| 2 | Esgoto grande | ENCERRADO PELO DONO, ABAIXO DA META | T1 a T3d e a rodada 2 da T3b: `3bf18dbb7`, `0bbc91a4d`, `69043cd4f`, `19255a1aa`, `daf294c2c` | Instalado no app dele em 20/12 16:20 como "Esgoto Grande (20/12 16h)", só acrescentando pasta nova, com manifesto de 514 arquivos iguais | Parte firme 1h03 de 1h35; válvulas 28 de 40; travessias 13 de 24; cadeias 3 de 7; nenhum jogador-leitor jogou o mapa; o peso do mestre não foi medido de novo (a T1 reprovou com 221 ms de tarefa longa); a prova inteira `provar-esgoto.spec.ts` foi parada. A rodada 3 está no `git stash` (stash@{0}) |
| 3 | População c, d, e | PRONTO | `de907b678` a `8d54d84d4` (8 commits) | Diagrama `docs/diagrams/populacao-comanda-gente.html` e a linha dele no INDEX conferidos | A B7 (ninguém chama `consultarPessoa`, 3 fatias) ficou como pendência registrada |
| 4 | Mobília, uma sala por vez | AS 8 SALAS FEITAS, mais polimento A e B | Salas: ver `PEDIDOS.md`; marcas do catálogo `8ccaf8d55`; polimento A `437a1069f` e outros; polimento B até `0185387fb`; jornada `44d752d74` | Para cada sala: regra com número antes, vermelho commitado antes, 200 sementes x 3 tamanhos, assinatura da Média por sala (as outras iguais), descarte com `objetosDeImagem: false`, folha lida por mim, jornada por clique. `interior-jornada.spec.ts` inteiro 9 de 9 | Objetos de imagem que entram: taverna 6 de 7, sala 12 de 13, quarto 13 de 16, cozinha 12 de 16, banheiro 13 de 20, loja 20 de 26, adega 11 de 17, oficina 14 de 21. Ninguém viu no app real, só folha e e2e. Palpites nunca provados: a chance 0,5 das canecas, o limite de mais de 2 lugares, 1 rádio por sala; a causa dos 16 sem funil na adega 8x5 |
| 5 | Fechamento | FEITO, COM A SUÍTE VERMELHA E EXPLICADA | ver abaixo | Guarda OK (0 arquivos acima de 1.000 linhas, 0 imports proibidos); `conferir-repo-publico` "nada bloqueia"; tsc das 2 configs exit 0; HANDOFF e PEDIDOS em dia; notas da 0.6.56 prontas em `tmp/rel-0.6.56/` (ignorada pelo git) | Versão 0.6.56 NÃO publicada: espera a palavra do dono |

## A suíte completa, rodada uma vez (04:26 a 07:17)

Comando: `node scripts/teste-rapido.cjs --nivel 2`. O e2e da 1ª rodada não subiu porque a porta 1420 estava ocupada por um servidor de desenvolvimento de 20/12 06:44 que não é meu (não mexi); os e2e rodaram de novo com `LAB_PORTA=1530` (128 min). Resultado: VERMELHO.

- tsc app e tsc e2e: passaram, 0 erros. Vitest de desempenho: passou, 14 arquivos, 211 testes.
- **Vitest rápido e lento: 36 falhas em 24.418 testes** (11 arquivos). 31 são testes velhos desatualizados, dívida conhecida desde a 0.6.54 (`App.caracterizacao` 23, `PaginaCena` 4, `App.colunaDireita` 1, `drawPropSilhouettes.mesas` 1, `player/alavanca.ui` 1, `FichaDaFerramenta` 1); 1 é o tempo de `planta.robo` sob carga; 2 são testes da pasta `regras/interior/plantaAntes/`, que é de outra sessão e nem está no git; 2 são as impressões digitais de pixels dos móveis (`pinturaDoMotor`, `cenasDoCatalogo`), com causa provável nos arquivos sujos de outra sessão em `doBombaDePistao` e `doCorpoEmPe` (nenhum commit meu ou dos agentes mexeu em `client/src/texturas`; NÃO provado revertendo esses arquivos).
- **E2e: 766 passaram e 199 falharam; e2e de tempo: 106 passaram e 40 falharam** (o comparador só conhecia 7 vermelhas, então 238 saem como "novas"). **222 delas têm a mesma causa:** `page.locator('canvas')` acha 2 elementos, porque o palco do canhão (`canvas.lb-canhao-palco`, commit `b22c6e890` de 15/12) está no editor desde antes da 0.6.55 e os specs antigos pegam o canvas sem escopo. O erro é o mesmo em todas ("strict mode violation"). Não vem das salas, do gás nem do polimento.
- As 17 restantes: 9 testes "tempo a 3x de cada tipo do catálogo em 3/4" (provável: o catálogo cresceu com os 133 objetos de imagem e/ou o WIP de texturas de outra sessão; NÃO provado), 1 de tempo sob carga (`task-meio-termo-chao`, 2.133 ms), e 7 sem causa classificada (`task-camadas-mover-item`, `task-jornada-caminho-com-cor-propria`, `task-jornada-condicao-do-editor`, `task-movimento-reduzido`, `task-door-app-1440`, `task-jornada-condicoes-personalizaveis`, `task-luz-mapa-de-luz`).
- Nenhuma falha é de arrumação de sala, de objeto de imagem, do gás nem da exportação de imagem; mas "nenhuma é minha" fica PROVADO só para os 222 do canvas duplo (mesma mensagem, mesma origem) e só como indício para o resto.

## O que fica para o dono

1. Publicar a 0.6.56 (notas em `tmp/rel-0.6.56/notas.md`)? A 0.6.55 também saiu com dívida de teste.
2. Faxina dos testes vermelhos: escopar o `canvas` nos specs (um ajuste de seletor, que mexe em muitos arquivos), atualizar os 31 testes velhos do vitest e a lista de vermelhas conhecidas. Recomendo fazer antes da próxima versão.
3. Densidade do gás do editor: 0,65 (ralo, caqui) ou mais denso, por exemplo 0,8? Padrão: deixar como está.
4. Recado automático de porta e luz depois de "Passar para a lista".
5. Ordenar a fila antiga de cerca de 160 pedidos pelo conselho.
6. Sujeira de outras sessões na main (bomba de pistão, corpo em pé, imagens do desempenho, `plantaAntes/`): ninguém deve commitar sem o dono da sessão.
