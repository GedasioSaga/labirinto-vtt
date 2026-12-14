/*
 * O canhão inimigo atirando sozinho: só para o protótipo ter um mestre quando você está na tela da jogadora.
 * Mira como gente: escolhe alguém do grupo, erra um pouco e espera a mira fechar.
 */
(function (raiz) {
  'use strict';

  const R = raiz.Regras; const C = raiz.Contas;

  function criar(semente) {
    const r = C.sorteio(semente * 53 + 9);
    let quem = null; let descansa = 1.6; let erro = { x: 0, y: 0 };
    const escolhe = (m, c) => {
      const s = m.fichas.filter((f) => { if (f.lado !== 'grupo' || f.caido) return false; const p = C.prender(c, f.x, f.y); return !p.fora; });
      // a Lara é a preferida: é ela que você está jogando
      if (!s.length) return null;
      return r() < 0.6 && s.some((f) => f.id === 'lara') ? 'lara' : s[Math.floor(r() * s.length)].id;
    };
    function passo(m, dt) {
      const c = R.canhao(m, 'inimigo');
      if (!c || !c.sozinho) return;
      // canhão não atira sem ninguém: caíram os guardas do lado, ele fica largado e o mestre ainda pode pegar na mão
      if (R.gentePerto(m, c) < 1) { R.apagarPavio(m, c.id); if (c.quem) R.largar(m, c.id); quem = null; return; }
      if (c.balas <= 0) return;
      if (m.batalha) { naBatalha(m, c, dt); return; }
      descansa -= dt;
      if (!c.mira) { if (descansa <= 0 && escolhe(m, c)) { R.pegar(m, 'inimigo', 'mestre'); quem = null; } return; }
      const f = quem && R.ficha(m, quem);
      if (!f || f.caido) { quem = escolhe(m, c); erro = { x: C.normal(r) * 0.5, y: C.normal(r) * 0.5 }; if (!quem) R.largar(m, 'inimigo'); return; }
      if (m.avisos.some((a) => a.de === 'inimigo') || m.balas.some((b) => b.canhao === 'inimigo') || c.recarga > 0.9) return;
      R.apontar(m, 'inimigo', f.x + erro.x, f.y + erro.y);
      if (c.mira.q > 0.85 && c.recarga <= 0 && !c.mira.fora) { R.atirar(m, 'inimigo'); quem = null; }
    }
    function naBatalha(m, c, dt) {
      if (!R.ehAVezDe(m, Object.assign({}, c, { quem: 'mestre' }))) return;
      if (!c.mira) R.pegar(m, 'inimigo', 'mestre');
      const q = quem || (quem = escolhe(m, c)); const f = q && R.ficha(m, q);
      if (f) R.apontar(m, 'inimigo', f.x, f.y);
      const passou = m.t - m.batalha.t0;
      if (f && c.mira && c.mira.q > 0.85 && !m.batalha.agiu && !R.impede(m, c)) { R.atirar(m, 'inimigo'); descansa = 1.1; }
      else if (m.batalha.agiu || passou > 4 || (passou > 0.7 && R.impede(m, c) && !c.mira.fora)) { descansa -= dt; if (descansa <= 0 && !m.balas.some((b) => !b.naFila)) { quem = null; R.passarVez(m); } }
    }
    return { passo };
  }

  raiz.Sozinho = { criar };
})(typeof window !== 'undefined' ? window : globalThis);
