import { useState } from 'react';
import { useAvisoTemporario } from '../../design-system/avisoTemporario';
import { Aviso, Botao } from '../../design-system/componentes';
import { useApp } from '../../core/contexto';
import { textoDoErro } from '../../core/erros';
import type { PessoaComparavel } from '../../core/dados/tipos';
import { buscaCombina, normalizar } from '../../core/importacao/texto';
import { formatarData } from './formato';

const MAXIMO = 8;

/** Liga esta ficha a um irmão que o app não achou sozinho (por exemplo, outro responsável e outro celular). */
export function AdicionarIrmao({ pessoaId, nome, pessoas, irmaos }: { pessoaId: string; nome: string; pessoas: PessoaComparavel[]; irmaos: string[] }) {
  const { dados, atualizarEstado } = useApp();
  const [aberto, setAberto] = useState(false);
  const [busca, setBusca] = useState('');
  const [feito, setFeito] = useAvisoTemporario<PessoaComparavel>();

  const [erro, setErro] = useState<string | null>(null);

  const achadas = busca.trim().length < 2 ? [] : pessoas
    .filter((p) => p.id !== pessoaId && !irmaos.includes(p.id) && buscaCombina(busca, normalizar(p.nome))).slice(0, MAXIMO);

  const ligar = async (p: PessoaComparavel) => {
    setErro(null);
    try { await dados.conferirPar(pessoaId, p.id, 'irmaos'); } catch (e) { setErro(textoDoErro(e, 'Não consegui salvar. Tente de novo.')); return; }
    setFeito(p); setAberto(false); setBusca('');
    await atualizarEstado();
  };
  const desfazer = async () => {
    if (!feito) return;
    setErro(null);
    try { await dados.desfazerConferencia(pessoaId, feito.id, 'irmaos'); } catch (e) { setErro(textoDoErro(e, 'Não consegui desfazer. Tente de novo.')); setFeito({ ...feito }); return; }
    setFeito(null);
    await atualizarEstado();
  };

  return (
    <div className="tela">
      {erro && <Aviso tipo="erro" titulo="Não deu certo">{erro}</Aviso>}
      {feito && <Aviso tipo="sucesso" titulo={`${feito.nome} é irmão(ã) de ${nome}`} acao={<Botao variante="secundario" onClick={desfazer}>Desfazer</Botao>} aoFechar={() => setFeito(null)} />}
      {!aberto ? (
        <Botao variante="discreto" icone="mais" onClick={() => setAberto(true)}>Adicionar irmão</Botao>
      ) : (
        <section className="cartao" aria-label="Adicionar irmão">
          <label className="fnl-campo" htmlFor="busca-irmao"><span className="fnl-campo__rotulo">Nome do irmão ou da irmã</span>
            <input id="busca-irmao" type="search" className="fnl-campo__entrada" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Ex.: Ana Souza" autoComplete="off" autoFocus /></label>
          {busca.trim().length >= 2 && (achadas.length === 0
            ? <p className="apoio">Ninguém com esse nome. A pessoa precisa ter ficha no app.</p>
            : (
              <ul className="repetidas">
                {achadas.map((p) => (
                  <li key={p.id}>
                    <Botao variante="secundario" largo onClick={() => ligar(p)}>
                      {p.nome}{p.dataNascimento ? ` · ${formatarData(p.dataNascimento)}` : ''}
                    </Botao>
                  </li>
                ))}
              </ul>
            ))}
          <Botao variante="discreto" onClick={() => { setAberto(false); setBusca(''); }}>Cancelar</Botao>
        </section>
      )}
    </div>
  );
}
