# cenario/: o que um pino revela em tela cheia

Duas famílias, escolhidas numa bandeja só (`CenarioSection.tsx` na ficha, `components/pinos/AnimacaoNoCartao.tsx` no cartão do pino):

- **A moldura de antes**: a panorâmica e os estilos do pacote de animações (`AnimacaoCenario.tsx`, `estilosDeCenario.ts`, `revelacao/`). Só no pino "!" com imagem.
- **As catorze animações de lugar** (`lugares/`, 31/12/2026): em todo pino que abre um cartão, com ou sem imagem. São do programa, não do pacote da internet.

`CenarioOverlay.tsx` é a tela cheia das duas, igual no jogador, na TV e no "Ver" do mestre.

## Regras

- O que o mestre escolheu fica em `Pin.cenario.lugar` (`lugares/escolhas.ts`). Campo ausente = jeito de fábrica. Duração, som e "toca de novo?" continuam em `CenarioDoPino`.
- `animacao` ausente = a que combina com o pino (`regras/pinos/lugarNoPino.ts`). Quem resolve é o mestre, antes de enviar: a intenção do pino não vai na rede.
- `lugares/dados.ts` é só dado e entra na abertura do programa. O motor (`lugares/motor`, `estilos`, `pintura`, `som`) só baixa por `import()`: nunca o importe direto de uma tela.
- As catorze são as do protótipo aprovado. `lugares/motor/passosDoPrototipo.json` é o resumo do que ele manda pintar e tocar; `lugares.test.ts` compara. Mudou um número de propósito: o resumo muda junto, e a mudança é decisão do dono.
- Uma tela, um motor. O que toca pega a tela já aquecida (`tela/aquecer.ts`), solta tudo ao fechar e avisa `lib/telaCoberta.ts`: o mapa de baixo para de se redesenhar.
- As miniaturas saem de uma oficina só, uma por vez, e esperam quem está tocando (`tela/miniaturas.ts`, `tela/placaOcupada.ts`).
- O preparo da placa (`lugares/aquecerNaFolga.ts`) roda em toda página de jogador e na TV, tenha ou não pino com animação: se dependesse do pino, contaria que ele existe. Começa assim que a página entra na mesa, atrás da tela de espera, porque abrir a placa para a página por um instante. No mestre, começa quando ele abre o cartão ou a seção onde se escolhe a animação.
- Até 5 s de fábrica, com o texto; nada pisca mais de 3 vezes por segundo; "Menos movimento" troca tudo por luz.
