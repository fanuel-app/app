import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { RepositorioPGliteLocal } from './dados/pglite-local';
import type { RepositorioDados } from './dados/repositorio';
import type { EstadoDados } from './dados/tipos';
import { lerPerfilSalvo, salvarPerfil, type Perfil } from './permissoes/perfis';

interface ContextoApp {
  dados: RepositorioDados;
  pronto: boolean;
  erro: string | null;
  estado: EstadoDados | null;
  /** Muda a cada alteração dos dados; telas usam para recarregar. */
  versao: number;
  atualizarEstado: () => Promise<void>;
  perfil: Perfil | null;
  escolherPerfil: (p: Perfil | null) => void;
  /** Anos com dados (mais recente primeiro). */
  anos: number[];
  /** Ano escolhido no seletor; vale para todas as telas. */
  ano: number;
  escolherAno: (a: number) => void;
}

const Ctx = createContext<ContextoApp | null>(null);

// Um único banco por aba. Fase B: trocar por um adaptador Supabase com a mesma interface.
const repositorio = new RepositorioPGliteLocal('idb://fanuel');

// Preparação única por aba (o React pode montar o provedor duas vezes em desenvolvimento).
let preparacao: Promise<void> | null = null;
function prepararDados(): Promise<void> {
  preparacao ??= (async () => {
    await repositorio.iniciar();
    // Primeira visita: já entra com os dados fictícios, para o protótipo nunca abrir vazio.
    let apagou = false;
    try { apagou = localStorage.getItem('fanuel.apagouDados') === '1'; } catch { /* sem armazenamento */ }
    if ((await repositorio.estado()).vazio && !apagou) await repositorio.carregarFicticios();
  })();
  return preparacao;
}

export function ProvedorApp({ children }: { children: ReactNode }) {
  const [pronto, setPronto] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [estado, setEstado] = useState<EstadoDados | null>(null);
  const [versao, setVersao] = useState(0);
  const [perfil, setPerfil] = useState<Perfil | null>(() => lerPerfilSalvo());
  const [anos, setAnos] = useState<number[]>([]);
  const [anoEscolhido, setAnoEscolhido] = useState<number | null>(() => {
    try { const v = sessionStorage.getItem('fanuel.ano'); return v ? Number(v) : null; } catch { return null; }
  });

  const lerEstado = useCallback(async () => {
    setEstado(await repositorio.estado());
    setAnos(await repositorio.anos());
  }, []);
  /** Nunca falha: quem chama acabou de salvar, e um erro aqui faria a tela dizer que não salvou. */
  const atualizarEstado = useCallback(async () => {
    try { await lerEstado(); } catch (e) { console.error(e); }
    setVersao((v) => v + 1);
  }, [lerEstado]);

  useEffect(() => {
    let ativo = true;
    (async () => {
      try {
        await prepararDados();
        if (ativo) {
          await lerEstado();
          setPronto(true);
        }
      } catch (e) {
        console.error(e);
        if (ativo) setErro('Não foi possível preparar os dados neste aparelho. Tente recarregar a página. Se continuar, use o Chrome ou o Edge atualizados.');
      }
    })();
    return () => { ativo = false; };
  }, [lerEstado]);

  const escolherPerfil = useCallback((p: Perfil | null) => {
    salvarPerfil(p);
    setPerfil(p);
  }, []);

  const escolherAno = useCallback((a: number) => {
    try { sessionStorage.setItem('fanuel.ano', String(a)); } catch { /* ok */ }
    setAnoEscolhido(a);
  }, []);
  // Sem escolha (ou escolha que não existe mais): o ano mais recente com dados.
  const ano = anoEscolhido && anos.includes(anoEscolhido) ? anoEscolhido : anos[0] ?? new Date().getFullYear();

  const valor = useMemo(
    () => ({ dados: repositorio, pronto, erro, estado, versao, atualizarEstado, perfil, escolherPerfil, anos, ano, escolherAno }),
    [pronto, erro, estado, versao, atualizarEstado, perfil, escolherPerfil, anos, ano, escolherAno],
  );
  return <Ctx.Provider value={valor}>{children}</Ctx.Provider>;
}

export function useApp(): ContextoApp {
  const c = useContext(Ctx);
  if (!c) throw new Error('useApp precisa estar dentro de <ProvedorApp>');
  return c;
}
