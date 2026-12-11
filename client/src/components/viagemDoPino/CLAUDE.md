# viagemDoPino

Os pedaços do painel "Leva a…" do pino de viagem (`components/PinTravelControls.tsx`), tirados dele na Fase 3 da arrumação (`docs/planos/arrumacao-2026-12/PLANO.md`). O painel continua dono da escolha (cena, pino, cena nova) e das chamadas `on*`; aqui moram só peças que recebem tudo por props.

- `tipos.ts`: `PinTravelExitView`, a saída como o painel a mostra (o painel a reexporta: quem importa de `PinTravelControls` não muda).
- `ids.ts`: os ids fixos do painel (só um pino aberto por vez) e o teto do nome da cena nova.
- `modos.tsx`: a Passagem e o motivo da trancada (opções e frases), o "Aceita tentativas" e a "Passagem desta saída".
- `opcoesDaSaida.tsx`: Mão única, Trancar os dois lados, Dá vista e o painel da chegada oculta ("Só chegada").
- `passos.tsx`: o "Nome da saída" e os passos da escolha (cena nova, pino de chegada).
- `passe.tsx`: o item do passe e as fichas marcadas.
- `caracterizacao.test.tsx`: o HTML do painel gravado antes de partir. Os testes de comportamento seguem em `components/PinTravelControls.*.test.tsx`.

Os ids e os textos são os mesmos de antes: testes e e2e procuram por eles.
