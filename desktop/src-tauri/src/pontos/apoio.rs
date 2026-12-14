//! O que os testes dos pontos usam em comum: uma pasta de dados temporária, que some no
//! fim, e uma campanha inventada.

use std::collections::BTreeMap;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicU32, Ordering};
use std::time::SystemTime;

use super::armazem::{Ambiente, TETO};
use super::{disco, PASTA_DOS_PONTOS};
use crate::preludio::copia::no_disco;

pub(super) type Resultado = Result<(), Box<dyn std::error::Error>>;

/// 14/12/2026 01:30:05.123 em UTC.
pub(super) const AGORA: u64 = 1_797_211_805_123;
pub(super) const UM_MINUTO: u64 = 60_000;
pub(super) const UM_DIA: u64 = 86_400_000;

/// A foto de token da campanha inventada, com o id que o acervo cita.
pub(super) const FOTO: &str = "tokens/token_teste-0001_original.png";

static NUMERO: AtomicU32 = AtomicU32::new(0);

/// Um disco com espaço e o teto de verdade.
pub(super) fn ambiente(agora: u64) -> Ambiente {
    Ambiente { agora, livre: Some(u64::MAX), teto: TETO }
}

/// Uma `<appData>` de mentira.
pub(super) struct Pasta(PathBuf);

impl Pasta {
    pub(super) fn nova(nome: &str) -> std::io::Result<Self> {
        let numero = NUMERO.fetch_add(1, Ordering::Relaxed);
        let pasta = std::env::temp_dir().join(format!("labirinto-pontos-{nome}-{}-{numero}", std::process::id()));
        disco::apagar_pasta(&pasta)?;
        std::fs::create_dir_all(&pasta)?;
        Ok(Self(pasta))
    }

    /// Com a campanha inventada dentro: dois mapas, um com cena e imagem, e as fichas.
    pub(super) fn com_campanha(nome: &str) -> std::io::Result<Self> {
        let pasta = Self::nova(nome)?;
        for (caminho, texto) in [
            ("maps/map_a/map.json", "mapa a, primeira versão"),
            ("maps/map_a/adventure.json", "aventura a, primeira versão"),
            ("maps/map_a/scenes/s1/map.json", "cena 1 do mapa a"),
            ("maps/map_b/map.json", "mapa b, primeira versão"),
            ("maps/map_b/fundo.png", "imagem do mapa b"),
            ("pastas/indice.json", "índice das pastas"),
            ("pastas/pasta_x/rpg.json", "fichas, primeira versão"),
            ("tokens/acervo.json", r#"{"itens":[{"id":"teste-0001","arquivo":"token_teste-0001_original.png"}]}"#),
            (FOTO, "foto do token 1"),
            ("nuvem/campanhas.json", "não entra num ponto"),
            ("contas/contas.json", "não entra num ponto"),
        ] {
            pasta.gravar(caminho, texto)?;
        }
        Ok(pasta)
    }

    pub(super) fn dados(&self) -> &Path {
        &self.0
    }

    pub(super) fn gravar(&self, caminho: &str, texto: &str) -> std::io::Result<()> {
        let destino = no_disco(&self.0, caminho);
        disco::criar_a_mae(&destino)?;
        std::fs::write(destino, texto)
    }

    pub(super) fn apagar(&self, caminho: &str) -> std::io::Result<()> {
        std::fs::remove_file(no_disco(&self.0, caminho))
    }

    pub(super) fn ler(&self, caminho: &str) -> Option<String> {
        std::fs::read_to_string(no_disco(&self.0, caminho)).ok()
    }

    pub(super) fn tem(&self, caminho: &str) -> bool {
        no_disco(&self.0, caminho).exists()
    }

    /// Troca a hora da última gravação do arquivo.
    pub(super) fn mexido_em(&self, caminho: &str, quando: SystemTime) -> std::io::Result<()> {
        std::fs::OpenOptions::new().write(true).open(no_disco(&self.0, caminho))?.set_modified(quando)
    }

    #[cfg(windows)]
    pub(super) fn juncao(&self, caminho: &str, alvo: &Path) -> std::io::Result<()> {
        let feito = std::process::Command::new("cmd")
            .args(["/c", "mklink", "/J"])
            .arg(no_disco(&self.0, caminho))
            .arg(alvo)
            .output()?;
        if feito.status.success() {
            Ok(())
        } else {
            Err(std::io::Error::other("o mklink não criou a junção"))
        }
    }

    /// Tudo o que há na pasta de dados (caminho → texto), menos os próprios pontos.
    pub(super) fn foto(&self) -> std::io::Result<BTreeMap<String, String>> {
        self.foto_de("", &|caminho| caminho != PASTA_DOS_PONTOS)
    }

    /// Tudo o que há em `pontos/` (caminho → texto).
    pub(super) fn foto_dos_pontos(&self) -> std::io::Result<BTreeMap<String, String>> {
        self.foto_de(PASTA_DOS_PONTOS, &|caminho| caminho != "pontos/trava")
    }

    fn foto_de(&self, raiz: &str, serve: &dyn Fn(&str) -> bool) -> std::io::Result<BTreeMap<String, String>> {
        let mut foto = BTreeMap::new();
        let mut pendentes = vec![raiz.to_owned()];
        while let Some(prefixo) = pendentes.pop() {
            let pasta = if prefixo.is_empty() { self.0.clone() } else { no_disco(&self.0, &prefixo) };
            for nome in disco::nomes_em(&pasta)? {
                let caminho = if prefixo.is_empty() { nome } else { format!("{prefixo}/{nome}") };
                if !serve(&caminho) {
                    continue;
                }
                if no_disco(&self.0, &caminho).is_dir() {
                    pendentes.push(caminho);
                } else {
                    let texto = String::from_utf8_lossy(&std::fs::read(no_disco(&self.0, &caminho))?).into_owned();
                    foto.insert(caminho, texto);
                }
            }
        }
        Ok(foto)
    }
}

impl Drop for Pasta {
    fn drop(&mut self) {
        let _ = std::fs::remove_dir_all(&self.0);
    }
}
