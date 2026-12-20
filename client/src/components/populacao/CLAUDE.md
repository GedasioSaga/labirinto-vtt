# components/populacao: a aba População do Livro do mestre

Aberta em 19/12/2026 com a etapa B3 da Cidade viva (plano `docs/planos/cidade-viva/PARTE-2-ZONAS-POPULACAO-CONTINENTE.md`;
protótipo aprovado em `docs/design/imersao/populacao/`).

## Quem monta
- `LivroDoMestre.tsx` (`components/livro/`) põe o marcador `PAGINA_DA_POPULACAO` logo depois de DOCS e antes do Roteiro
  (`comDocumentosEPopulacao`) e monta `<PaginaPopulacao />` no corpo do livro, como a página Documentos. A página é do
  próprio livro: a população é da campanha (`Adventure.populacao`), não do mapa. Página no store: `'populacao'`
  (`stores/livroDoMestreStore.ts`).
- Fechada, a página não monta o miolo (`ConteudoDaPopulacao`): a aventura que muda não custa nada aqui.

## O que mora aqui
- `PaginaPopulacao.tsx`: o título, "Sessão N" com Desfazer/Refazer da população, "Corrigir a sessão" (campo de número,
  `definirSessao`), a cidade nova, a escolha da cidade (com 2 ou mais) e as três fichas: a cidade (nome, época, total de
  10 a 50.000, apagar em dois cliques), as Zonas e o Censo.
  - A VILA PEQUENA (Cidade viva parte 6, fatia a, 19/12/2026): a cidade nova tem os atalhos "Vila pequena: 10 · 20 · 30"
    (`AtalhosDaVila`, só põem o número no campo, `aria-pressed` no que está nele). Não há tipo "Vila": é só o tamanho.
    O total anda de 1 em 1 até 100 e de 100 em 100 acima (`passoDosMoradores` em `rotulosDaPopulacao.ts`).
- `ListaDasZonas.tsx`: cada zona com uso, padrão, o que fazem, % por hora e os moradores dela; uma aberta por vez para
  editar; a zona nova; a linha "As zonas somam X; a cidade tem Y" quando a soma difere do total (conta na tela, sem
  seletor). A zona com 0 moradores (a vila pequena com muitas zonas) diz "Esta zona tem 0 moradores" no corpo. Exporta `CampoDoNome` (nome que escreve a cada letra com a `chave` da store) e `ApagarComConfirmacao`.
- `GenteDaZona.tsx` (Cidade viva parte 6, fatia b, 19/12/2026): a aba comanda a gente de fundo de TODAS as salas da
  zona. `OQueFazemDaZona` (o fazer: lista dos 4, "Voltar ao do uso") fica no lugar do antigo "O que fazem" só leitura;
  `GenteDaZona` vem depois das horas: "Gente andando" (o liga da zona), "Gente por sala" (Cada sala, Pouca 12, Média 24,
  Cheia 40 e o número; na cidade de menos de 100, "3 por sala na tela (a vila tem 10)"), "Senta nas cadeiras" (chance,
  quantos, tempo) e, fechado em "Susto e balanço", o susto com a volta e o balanço com a força. Cada controle mostra o
  que vale (o da zona ou o de fábrica de cada sala) e grava na zona ao mexer (`editarZona`; o arrasto junta pela `chave`
  `zona:<id>:<campo>`); "Voltar ao de cada sala" tira o campo (`null`). Os textos são os do cartão da sala
  (`gente/rotulosDaGente.ts`, um nome só) mais os de `rotulosDaPopulacao.ts`.
- `CensoDaCidade.tsx`: "5.000 moradores · N com nome" e a lista de quem tem nome. O nome é derivado na hora
  (`pessoaDoCenso`), nunca lido do arquivo; o ofício é o do dia da consulta.
- `rotulosDaPopulacao.ts`: os nomes dos 10 usos, 3 padrões e 2 épocas e as frases. O fazer e as horas vêm de
  `gente/rotulosDaGente.ts` e `vida/rotulosDaVida.ts` (um nome só).

## Regras
- Só tela: as ações e as leituras são da store (`stores/aventura/fatiaDaPopulacao.ts`, `aventura/seletores.ts`); a regra é
  de `regras/populacao/`. Nada de `net/` nem `player/` (muro `tela-sem-rede`): o jogador nunca recebe nada disto.
- O desfazer da população é próprio. Com o foco na página (fora de campo de texto), Ctrl+Z e Ctrl+Y são dela: o evento
  para no `onKeyDown` da página, antes do atalho do mapa na janela. No campo de texto, o Ctrl+Z é do campo.
- O "Achar" fica desligado, com o motivo escrito ("vem com o pincel de zona"), até a B4 dar à zona um lugar no mapa.
- O "O que fazem" muda desde a fatia b da parte 6 (`MudancaDaZona.fazer`). A ficha "Gente de fundo" da sala ainda
  edita a área e trava o fazer com zona (`components/gente/GenteDaSala.tsx`): a sala vira "Zona: X" na fatia c.
- Prova: `e2e/task-jornada-aba-populacao.spec.ts` (só cliques; confere o `adventure.json` que o Salvar gravou). Prints:
  `docs/design/cidade-viva/b3-*.png`.
