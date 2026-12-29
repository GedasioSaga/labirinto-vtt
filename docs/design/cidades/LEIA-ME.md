# Protótipo da cidade

Abra o `index.html` com dois cliques (Chrome ou Edge). Não precisa de internet nem de programa ligado.

O que dá para fazer:

1. **Andar no mapa:** arraste, e use a roda para chegar perto. A tecla 0 mostra a cidade inteira.
2. **Bairro:** contorne um lugar e solte. As casas nascem de frente para as ruas.
3. **Rua:** puxe uma rua por cima das casas. As do caminho desbotam e abrem espaço; o resto fica no lugar.
4. **Muralha:** puxe, ou clique ponto a ponto e termine com dois cliques. Cada quina ganha torre, cada rua ganha portão.
5. **Apagar:** clique numa casa, numa rua ou na muralha. O lote da casa fica vazio até você encher os vazios.
6. **Cartão do bairro:** cor dos telhados, espaçado ou apertado, reto ou torto, tamanho, becos, pátio e sorteio novo.
7. **Abrir uma casa:** dois cliques nela, ou o botão do cartão. Só você vê os cômodos.
8. **Ver como jogadora:** a mesma cidade pela névoa. As setas andam, e toda casa responde "Trancada".

Ctrl+Z desfaz cada gesto e Ctrl+Y refaz. "Começar vazio" limpa o mapa. "Encher com 3.000 casas" é o teste de peso.

Três perguntas para você responder depois de brincar:

1. A cidade parece viva ou parece carimbo? Em que ponto?
2. Quando você puxou a rua ou a muralha, alguma coisa se mexeu que não devia?
3. As casas, as ruas e as torres estão grandes, pequenas ou certas?

---

Para quem mexe no código: `node docs/design/cidades/fonte/montar.cjs` refaz o `index.html`,
`node docs/design/cidades/fonte/folha.cjs <pasta>` pinta as fotos sem navegador e
`node --test docs/design/cidades/cidade.test.mjs` confere as contas. As fotos de cidades reais que guiaram o desenho
estão em `REFERENCIAS.md`.
