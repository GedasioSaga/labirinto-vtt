//! A TRAVA: só o primeiro Labirinto aberto cria, aplica e limpa pontos.
//!
//! É um arquivo aberto com trava exclusiva do sistema. Ela solta sozinha quando o
//! processo termina, mesmo numa queda: não existe trava velha para limpar.

use std::fs::{File, OpenOptions, TryLockError};
use std::path::Path;
use std::time::{Duration, Instant};

use super::{erro_disco, ErroPontos, PASTA_DOS_PONTOS};

const ARQUIVO_DA_TRAVA: &str = "trava";
const ENTRE_TENTATIVAS: Duration = Duration::from_millis(100);

/// Enquanto este valor existe, este processo cuida dos pontos.
pub(super) struct Trava {
    _arquivo: File,
}

impl Trava {
    /// `None` = outro Labirinto tem a trava.
    pub(super) fn tentar(dados: &Path) -> Result<Option<Self>, ErroPontos> {
        let pasta = dados.join(PASTA_DOS_PONTOS);
        std::fs::create_dir_all(&pasta).map_err(|_| erro_disco("Não deu para criar a pasta dos pontos."))?;
        let arquivo = OpenOptions::new()
            .read(true)
            .write(true)
            .create(true)
            .truncate(false)
            .open(pasta.join(ARQUIVO_DA_TRAVA))
            .map_err(|_| erro_disco("Não deu para abrir a pasta dos pontos."))?;
        match arquivo.try_lock() {
            Ok(()) => Ok(Some(Self { _arquivo: arquivo })),
            Err(TryLockError::WouldBlock) => Ok(None),
            Err(TryLockError::Error(_)) => Err(erro_disco("Não deu para travar a pasta dos pontos.")),
        }
    }

    /// Tenta até `prazo` acabar (uma vez, se ele for zero).
    pub(super) fn esperar(dados: &Path, prazo: Duration) -> Result<Option<Self>, ErroPontos> {
        let comeco = Instant::now();
        loop {
            if let Some(trava) = Self::tentar(dados)? {
                return Ok(Some(trava));
            }
            if comeco.elapsed() >= prazo {
                return Ok(None);
            }
            std::thread::sleep(ENTRE_TENTATIVAS);
        }
    }
}
