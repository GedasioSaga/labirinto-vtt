# Dividir em cômodos: o segundo conselho (24/12/2026)

Pedido do dono: "tem que passar pelo conselho pelo menos 2 vezes depois de feito para achar erros e jugar o errado." Este foi o segundo: cinco lentes, cinco revisões às cegas e um presidente, com 20 casas sorteadas por quem não construiu.

**Está pronto?** Sim, se os itens 1 a 5 fecharem. As paredes fecham e as casas servem; faltam tapar um vazamento, impedir casa grande de um quarto só e jogar uma vez dentro dela.

**Provas feitas durante o conselho:** as casas com uma coluna de diferença das aprovadas (25x14 média e 27x16 rica) ficaram no nível delas. A Casa pequena moderna não é defeito: a tela só oferece esse tipo no medieval pobre.

## Lista de trabalho

Caminhos em `client/src/`.

1. **SEGURA. Vazamento.** Com "Cômodo: aparece só depois de visto" ligada, a casa dividida, que é uma região só, sai inteira para quem vê um pedaço dela, até as paredes do quarto trancado (`lib/nevoa/faseDosComodos.ts:86`, `faseDaMemoria.ts:259`). Região com `planta` não entra como cômodo lembrado, o que protege também o mapa com a chave já ligada; em `components/RoomControls.tsx:764`, a chave fica parada, com o motivo. Prova: teste vermelho antes; jogadora na entrada, chave ligada, nenhuma parede do quarto trancado no fio.
2. **SEGURA. Corte.** `regras/interior/planta/programa.ts:692`: quando não cabe tudo, sai o último da lista, e os quartos caem antes da sala de jantar. No médio e no rico, em lote de 200 casas da grade ou mais, o segundo quarto é o último a sair. Prova: 15x15, 16x14, 22x11, 20x14, 22x13, 24x15 e 25x15 com dois quartos onde couber e nenhuma sem cartão; as 12 aprovadas iguais.
3. **SEGURA. Régua.** `reguaDaCasa.ts:221`, depois da isenção das aprovadas: nesses lotes, menos de dois quartos é falta. Prova: nenhum cartão "sem falta" com um quarto; tempo até os cartões medido antes e depois.
4. **SEGURA. Textos.** `components/interior/rotulosDaPlanta.ts:61-63`: tirar "um cômodo só", "criados" e o depósito "atrás". `:74-76`: "Ficou sem" no lugar de "Não coube". `tipoDaCasa.ts:29-30`: dizer época e riqueza juntas. Prova: frases conferidas nas folhas.
5. **SEGURA. Uma partida.** Na casa 11 do sorteio, por cliques: entrar, achar porta trancada, lutar no corredor com ficha 2x2, sair pelo quintal, olhando a tela da jogadora. A ficha 2x2 não passar em porta de uma casa não é defeito.
6. **Caixas no quintal.** `salaDoComodo.ts:371`: `deTrabalho` sem quintal, poupando as aprovadas. Prova: nenhuma peça de apoio em quintal novo.
7. **Fechamento.** Vinte casas novas, só tipos clicáveis, sorteadas e olhadas uma vez por quem não construiu. Só volta o que quebrar os itens 1 a 6.

## Fora de vez

Poltronas soltas, cadeiras na parede, corredor em túnel, cozinha longe, cartão único, quintal contado com galpão, cor do quarto, boca do corredor aberta (a rica 6, aprovada, tem).

## Passa adiante

- Para a População: usar o cômodo já gravado no mapa para leitos e lojista ("esta casa dorme 5", o lojista na loja, cada um na sua cama à noite).
- Para a próxima leva do Mobiliar: "Outros móveis só deste cômodo".
