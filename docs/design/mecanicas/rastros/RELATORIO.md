# Rastros (mecânica 1): relatório da construção

16/12/2026. Plano: `docs/planos/mecanicas-novas/PLANO.md`, seção 1, aprovada pelo conselho.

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

## Prints (1280 × 800)
- `rastros-01-mestre-liga-e-ve-as-pegadas-1280.png`: a página Cena com o bloco Rastros ligado e as pegadas molhadas depois da poça.
- `rastros-02-bia-ve-as-pegadas-molhadas-1280.png`: a tela da Bia com as mesmas pegadas.
  - Nesta rodada o Calçamento dela não terminou de pintar: o print não espera o `chao:pronto`.
- `rastros-03-bia-depois-do-minuto-1280.png`: com a duração de 1 min, as pegadas sumiram sozinhas.

## Provas
- Regra: `client/src/regras/rastros.test.ts` (quem deixa, quanto dura, como some, o teto, a pegada molhada).
- Vazamento: `client/src/net/hostSession.rastrosSecretos.test.ts`.
  - Vermelho com o recorte deixando passar tudo: falham 4 casos (sala secreta, zona oculta, fora da vista e tudo junto).
  - Verde com o recorte de verdade. O `vidaSecreta` (o pulo do `rev`) segue verde.
- Jornada só por gesto: `client/e2e/task-jornada-rastros.spec.ts`.
  - O mestre liga os rastros na página Cena e a Bia arrasta a Lara pela poça.
  - As duas telas desenham as 3 pegadas molhadas (`data-rastros`).
  - Depois do minuto, as duas telas mostram 0.
- Campanha: `lib/campanhaInteira.idaEVolta.test.ts` leva `MapData.rastros` e `Token.semRastro`. O mapa com rastros grava no formato 5.

## Medida com a rotina ligada (24 figurantes e o guarda)
- Sem rastros: mestre p95 16,8 ms, Bia p95 16,8 ms, nenhuma tarefa longa.
- Com 28 marcas na tela: mestre p95 16,8 ms, Bia p95 16,8 ms, nenhuma tarefa longa.
- O redesenho é um `Graphics` por segundo, e nada roda por quadro.
- O teto de 600 marcas não foi medido na tela: a medida por gesto chegou a 28.

## Fora desta entrega
- O figurante não deixa rastro (decisão do plano para a 1ª entrega).
- Rastro em cena de fundo: só a cena aberta no editor marca rastros.
- As marcas são da sessão: fechou o app, elas somem (decisão do plano).
