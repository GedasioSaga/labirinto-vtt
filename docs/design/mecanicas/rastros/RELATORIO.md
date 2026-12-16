# Rastros (mecânica 1): relatório da construção

16/12/2026. Plano: `docs/planos/mecanicas-novas/PLANO.md`, seção 1, aprovada pelo conselho. Volta 2 do conselho no fim.

## O que o mestre vê
- Livro › Cena › **Rastros** (desligado de fábrica). Ali ficam: a chave, a duração (1 a 120 min, padrão 20), "Quem deixa" (Só jogadores ou Todos) e cada tipo de marca, que liga e desliga sozinho.
  - Os tipos são: pegadas; sangue abaixo de X% de vida; risco de quem é arrastado (a ficha caída); pegada molhada ao sair de poça (esta só aparece com poça no mapa).
  - Embaixo fica "Limpar rastros desta cena".
- No menu da ficha, com rastros ligados: "Não deixa rastro" e "Volta a deixar rastro". Usam o Ctrl+Z.
- No mapa ele vê todas as marcas da cena aberta, no piso em edição, na faixa `rastrosDoMapa`, logo abaixo da gente de fundo.

## O que a jogadora vê
- Só as marcas que a ficha dela enxerga agora: dentro da visão, fora de teto, de sala secreta fechada e de zona oculta não revelada, e só do piso dela.
- A marca chega sem id, sem ficha e sem piso, com a idade em segundos. A página desbota a marca sozinha.
- A marca fica sob a névoa: escurece na beira da vista e à noite, como o chão.

## O desenho de cada marca (peças)
- Pegada e molhada: 2 pés, um de cada lado da linha do passo. Cada pé é um ovo com rumo: a ponta, mais larga, vai para onde a ficha andava (o `ang` da marca); o calcanhar é mais estreito.
- Sangue: os 2 pés vermelhos e uma gota ao lado (3 peças).
- Risco do caído: 2 traços paralelos na direção do arrasto (2 peças).
- A conta "3 pegadas" contra "4 ovais" da volta 1: cada marca desenha 2 pés, então 3 marcas são 6 pés. A 3ª marca nasce na casa de chegada, que fica embaixo da ficha que acabou de chegar. Na foto aparecem 2 pares (4 ovais); o terceiro par está sob a Lara.
- A jornada confere as duas contas nas duas telas: `data-rastros` (marcas) e `data-rastros-pecas`, contado nos filhos visíveis da camada do Pixi. Pegada 3 → 6 peças; molhada 3 → 6; sangue 3 → 9; risco 3 → 6.

## Prints (1280 × 800)
Todos os prints da Bia esperam o `chao:pronto`: as marcas aparecem sobre o Calçamento já pintado. Os do mestre saem sem a Legenda (recolhida) e sem a dica da ferramenta.
- `rastros-04-mestre-pegada-comum-1280.png` e `rastros-05-bia-pegada-comum-1280.png`: a Lara anda no seco com o sangue desligado.
- `rastros-01-mestre-liga-e-ve-as-pegadas-1280.png` e `rastros-02-bia-ve-as-pegadas-molhadas-1280.png`: as molhadas depois da poça, no mesmo lugar nas duas telas.
- `rastros-06-mestre-sangue-1280.png` e `rastros-07-bia-sangue-1280.png`: a Lara, com 20 de 100 PV, deixa sangue.
- `rastros-08-mestre-risco-do-caido-1280.png` e `rastros-09-bia-risco-do-caido-1280.png`: o mestre arrasta o Rui, caído, e fica o risco.
- `rastros-03-bia-depois-do-minuto-1280.png`: com a duração de 1 min, o risco sumiu sozinho.
- `rastros-10-mestre-600-marcas-1280.png` e `rastros-11-bia-600-marcas-1280.png`: as 600 marcas da medida.

## Provas
- Regra: `client/src/regras/rastros.test.ts` (quem deixa, quanto dura, como some, o teto, a pegada molhada).
- Vazamento: `client/src/net/hostSession.rastrosSecretos.test.ts`.
  - Vermelho com o recorte deixando passar tudo: falham 4 casos (sala secreta, zona oculta, fora da vista e tudo junto).
  - Verde com o recorte de verdade. O `vidaSecreta` (o pulo do `rev`) segue verde.
- Jornada só por gesto: `client/e2e/task-jornada-rastros.spec.ts`, os 4 tipos na mesma jornada.
  - O mestre liga os rastros na página Cena (1 min). A Bia arrasta a Lara no seco: pegada comum.
  - O mestre liga a molhada e a Lara passa pela poça. Depois o mestre liga o sangue e a Lara volta deixando sangue.
  - Por fim, o mestre liga o risco e arrasta o Rui, caído, no editor.
  - Entre um tipo e outro, "Limpar rastros desta cena" zera as duas telas. Antes de cada arrasto, `document.elementFromPoint` confere que o ponto cai no canvas do mapa certo. Depois do minuto, as duas telas mostram 0.
- Campanha: `lib/campanhaInteira.idaEVolta.test.ts` leva `MapData.rastros` e `Token.semRastro`. O mapa com rastros grava no formato 5.

## Sangue e risco funcionam de verdade
- O sangue sai da vida da ficha (PV atual sobre o máximo, pela ficha do sistema) abaixo do limiar, e o risco sai da ficha com a condição `caido` que alguém move.
- A nota do PLANO.md:80 ("rastro de ficha com vida é segundo passo") fala da ficha com ROTINA (`Token.vida`, a vida de NPC) e do figurante, não do PV. Os dois seguem fora (ver abaixo).

## Medida com a rotina ligada (24 figurantes e o guarda)
- Volta 1: sem rastros, mestre p95 16,8 ms e Bia p95 16,8 ms; com 28 marcas, os mesmos 16,8 ms.
- **Volta 2, 600 marcas** (semente fixa 1601, os 4 tipos, todas desbotando, duração de 2 min; 1.348 peças): `e2e/task-jornada-rastros.spec.ts` com `LAB_MEDIR=1`.

  | Tela | Marcas na tela | p95 sem rastros | p95 com 600 | Tarefa longa máx. sem / com |
  |---|---|---|---|---|
  | Mestre | 600 | 16,8 ms | 16,9 ms | 55 ms / 58 ms |
  | Bia | 600 | 16,8 ms | 16,8 ms | 0 / 0 |

  - A tarefa longa do mestre (55 ms) já aparece sem nenhuma marca: é da rotina e do app, não dos rastros. Numa corrida anterior, com o mesmo desenho, deu 0 sem marcas e 78 ms com 600; nenhuma passou de 200 ms.
- O que mudou no desenho para caber: cada forma (pé, gota, traço) é um `GraphicsContext` só, dividido pelas peças. A peça muda só posição, giro, cor e opacidade, sem refazer geometria, e o Pixi junta tudo num lote.
- A opacidade anda em 40 degraus. O relógio de 1 s só mexe na marca que trocou de degrau, e para quando tudo some. Antes, o `Graphics` inteiro era refeito a cada segundo.

## Fora desta entrega
- O figurante e a ficha com rotina não deixam rastro (decisão do plano para a 1ª entrega).
- Rastro em cena de fundo: só a cena aberta no editor marca rastros.
- As marcas são da sessão: fechou o app, elas somem (decisão do plano).
