import { useState } from 'react';
import { useAvisoTemporario } from '../../design-system/avisoTemporario';
import { Aviso, Botao } from '../../design-system/componentes';
import { Icone } from '../../design-system/icones';
import { useApp } from '../../core/contexto';
import { nomeDoGrupo, type EquipeDoGrupo, type SlugGrupo } from '../../core/dados/tipos';
import { textoDoErro } from '../../core/erros';
import { plural } from '../../core/plural';
import { CabecalhoPagina } from '../../core/layout/CabecalhoPagina';

/** Por que estes ministérios não podem ser encerrados (o app usa cada um em outra tela). */
const MOTIVO_FIXO: Record<string, string> = {
  coordenacao: 'Este não pode ser encerrado: é onde fica a coordenação geral do grupo.',
  secretaria: 'Este não pode ser encerrado: o app usa a secretaria em outras telas, como a chamada da Crisma.',
  celulas: 'Este não pode ser encerrado: as células do grupo ficam dentro dele.',
};

/** Criar, renomear e encerrar os ministérios do grupo. A lista vale para todos os anos; encerrar não apaga quem já serviu nele. */
export function MinisteriosDoGrupo({ grupo, ano, equipe, aoMudar }: { grupo: SlugGrupo; ano: number; equipe: EquipeDoGrupo; aoMudar: () => Promise<void> }) {
  const { dados } = useApp();
  const [novo, setNovo] = useState('');
  const [aberto, setAberto] = useState<string | null>(null);
  const [editando, setEditando] = useState<{ id: string; nome: string } | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useAvisoTemporario<string>();
  const ativos = equipe.ministerios.filter((m) => !m.encerrado);
  const encerrados = equipe.ministerios.filter((m) => m.encerrado);
  const qtd = (id: string) => new Set(equipe.membros.filter((x) => x.ministerioId === id).map((x) => x.pessoaId)).size;

  const fazer = async (acao: () => Promise<unknown>, texto?: string) => {
    setErro(null); setAviso(null);
    try { await acao(); await aoMudar(); if (texto) setAviso(texto); return true; } catch (e) { setErro(textoDoErro(e)); return false; }
  };
  const criar = async () => { if (await fazer(() => dados.criarMinisterio(grupo, novo), `Ministério “${novo.trim()}” criado.`)) setNovo(''); };
  const salvarNome = async () => { if (editando && await fazer(() => dados.renomearMinisterio(editando.id, editando.nome), 'Nome mudado.')) setEditando(null); };

  return (
    <>
      <CabecalhoPagina titulo={`Ministérios de ${nomeDoGrupo(grupo)}`}>
        A lista vale para todos os anos. Mudar o nome muda também nos anos passados. Encerrar um ministério tira ele das listas, mas quem já serviu nele continua no histórico.
      </CabecalhoPagina>
      {erro && <Aviso tipo="erro" titulo="Não deu certo">{erro}</Aviso>}
      {aviso && <Aviso tipo="sucesso" titulo={aviso} aoFechar={() => setAviso(null)} />}
      <section className="cartao">
        <h2 className="titulo-3" style={{ margin: 0 }}>Ministérios em uso</h2>
        <ul className="equipe__lista">
          {ativos.map((m) => (
            <li key={m.id} className="equipe__linha equipe__linha--min">
              {editando?.id === m.id ? (
                <form className="equipe__editar" onSubmit={(e) => { e.preventDefault(); void salvarNome(); }}>
                  <label className="fnl-campo" htmlFor={`nome-${m.id}`}>
                    <span className="fnl-campo__rotulo">Novo nome de {m.nome}</span>
                    <input id={`nome-${m.id}`} className="fnl-campo__entrada" value={editando.nome} onChange={(e) => setEditando({ id: m.id, nome: e.target.value })} autoFocus />
                  </label>
                  <div className="linha-botoes">
                    <Botao type="submit">Salvar nome</Botao>
                    <Botao variante="discreto" onClick={() => setEditando(null)}>Cancelar</Botao>
                  </div>
                </form>
              ) : (
                <>
                  <span className="equipe__pessoa">
                    <span className="fnl-chamada__nome">{m.nome}</span>
                    <span className="fnl-chamada__apoio">{qtd(m.id) === 0 ? `Ninguém em ${ano}` : `${plural(qtd(m.id), 'pessoa', 'pessoas')} em ${ano}`}</span>
                  </span>
                  <button type="button" className="equipe__mais" aria-expanded={aberto === m.id} aria-label={`Mais opções: ${m.nome}`} onClick={() => setAberto(aberto === m.id ? null : m.id)}><Icone nome="pontos" /></button>
                  {aberto === m.id && (
                    <div className="equipe__opcoes">
                      <div className="opcoes">
                        <button type="button" className="opcoes__item" onClick={() => { setAberto(null); setEditando({ id: m.id, nome: m.nome }); }}><Icone nome="editar" />Mudar nome</button>
                        {!m.fixo && <button type="button" className="opcoes__item" onClick={() => { setAberto(null); void fazer(() => dados.encerrarMinisterio(m.id, ano), `${m.nome} foi encerrado.`); }}><Icone nome="x" />Encerrar ministério</button>}
                      </div>
                      {m.fixo && <p className="apoio">{MOTIVO_FIXO[m.tipo]}</p>}
                    </div>
                  )}
                </>
              )}
            </li>
          ))}
        </ul>
      </section>
      <section className="cartao">
        <h2 className="titulo-3" style={{ margin: 0 }}>Criar um ministério</h2>
        <form className="equipe__editar" onSubmit={(e) => { e.preventDefault(); void criar(); }}>
          <label className="fnl-campo" htmlFor="novo-ministerio">
            <span className="fnl-campo__rotulo">Nome do ministério</span>
            <input id="novo-ministerio" className="fnl-campo__entrada" value={novo} onChange={(e) => setNovo(e.target.value)} />
          </label>
          <div className="linha-botoes"><Botao type="submit" icone="mais" disabled={!novo.trim()}>Criar ministério</Botao></div>
        </form>
      </section>
      {encerrados.length > 0 && (
        <section className="cartao">
          <h2 className="titulo-3" style={{ margin: 0 }}>Encerrados</h2>
          <ul className="equipe__lista">
            {encerrados.map((m) => (
              <li key={m.id} className="equipe__linha equipe__linha--min">
                <span className="fnl-chamada__nome">{m.nome}</span>
                <Botao variante="secundario" onClick={() => fazer(() => dados.reabrirMinisterio(m.id), `${m.nome} voltou.`)}>Reabrir</Botao>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
