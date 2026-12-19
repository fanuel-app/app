import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAvisoTemporario } from '../../design-system/avisoTemporario';
import { Aviso, Botao, EstadoVazio, Filtros } from '../../design-system/componentes';
import { Icone } from '../../design-system/icones';
import { useApp } from '../../core/contexto';
import { buscaCombina } from '../../core/importacao/texto';
import { NOME_PARTICIPANTE, type PainelFaltas, type ServoSecretaria, type SlugGrupo } from '../../core/dados/tipos';
import { LinhaFaltas } from '../faltas/LinhaFaltas';
import { acompanhamento, faixaDe, faixasDe, precisaContato } from '../faltas/regras';
import { lerQuemSou, salvarQuemSou } from './quemSou';

/** A carteira de quem é da secretaria: primeiro quem precisa de contato, depois o resto. */
export function MeusCrismandos({ grupo }: { grupo: SlugGrupo }) {
  const { dados, versao, ano } = useApp();
  const [painel, setPainel] = useState<PainelFaltas | null>(null);
  const [servos, setServos] = useState<ServoSecretaria[]>([]);
  const [eu, setEu] = useState<string | null>(() => lerQuemSou(grupo, ano));
  const [quem, setQuem] = useState<'todos' | 'contatar'>('todos');
  const [busca, setBusca] = useState('');
  const [aberta, setAberta] = useState<string | null>(null);
  const [feito, setFeito] = useAvisoTemporario<{ texto: string; desfazer: () => Promise<void> }>();
  const [erro, setErro] = useState(false);
  const carregar = useCallback(() => Promise.all([dados.faltas(grupo, ano), dados.secretaria(grupo, ano)]).then(([p, s]) => { setPainel(p); setServos(s); setErro(false); }, () => setErro(true)), [dados, grupo, ano]);
  useEffect(() => { void carregar(); }, [carregar, versao]);
  useEffect(() => { setEu(lerQuemSou(grupo, ano)); }, [grupo, ano]);

  const faixas = useMemo(() => (painel ? faixasDe(painel.faixas, painel.seguidas) : []), [painel]);
  const nome = NOME_PARTICIPANTE[grupo].varios.toLowerCase();
  if (erro) return <Aviso tipo="erro" titulo="Não consegui abrir esta tela">Recarregue a página.</Aviso>;
  if (!painel) return <p className="carregando">Carregando…</p>;

  const servo = servos.find((s) => s.id === eu) ?? null;
  const meus = servo ? painel.pessoas.filter((p) => p.servoId === servo.id).map((p) => {
    const faixa = faixaDe(p, faixas);
    const a = acompanhamento(p);
    return { p, faixa, a, precisa: !!faixa && precisaContato(a) };
  }) : [];
  const aContatar = meus.filter((x) => x.precisa).length;
  const semServo = painel.pessoas.filter((p) => !p.servoId).length;
  const visiveis = meus.filter((x) => (quem === 'todos' || x.precisa || x.p.id === aberta) && buscaCombina(busca, x.p.nomeBusca))
    .sort((a, b) => Number(b.precisa) - Number(a.precisa) || (a.precisa ? b.p.faltas - a.p.faltas : 0) || a.p.nomeBusca.localeCompare(b.p.nomeBusca));
  const trocar = (id: string) => { const s = servos.find((x) => x.id === id); setEu(id || null); salvarQuemSou(grupo, ano, id || null, s?.nome ?? null); setAberta(null); };

  return (
    <div className="tela">
      <div>
        <h1 className="titulo-1" style={{ margin: 0 }}>Meus {nome}</h1>
        <p className="apoio">Quem você acompanha em {ano}.</p>
      </div>
      {feito && <div className="aviso-flutuante"><Aviso tipo="sucesso" titulo={feito.texto} acao={<Botao variante="secundario" onClick={async () => { await feito.desfazer(); setFeito(null); await carregar(); }}>Desfazer</Botao>} aoFechar={() => setFeito(null)} /></div>}
      {servos.length === 0 ? (
        <EstadoVazio icone="cracha" titulo={`Ninguém na secretaria em ${ano}`}>Quando a equipe do ano for cadastrada, a secretaria aparece aqui.</EstadoVazio>
      ) : (
        <section className="cartao">
          <label className="fnl-campo" htmlFor="quem-sou"><span className="fnl-campo__rotulo">Quem é você?</span>
            <select id="quem-sou" className="fnl-campo__entrada" value={servo?.id ?? ''} onChange={(e) => trocar(e.target.value)}>
              <option value="">Escolha seu nome</option>{servos.map((s) => <option key={s.id} value={s.id}>{s.nome}</option>)}
            </select>
            <span className="fnl-campo__ajuda">Este aparelho lembra da sua escolha.</span></label>
        </section>
      )}
      {servo && (meus.length === 0 ? (
        <EstadoVazio icone="pessoas" titulo="Ninguém na sua lista ainda" acao={<Link to="distribuir" className="fnl-btn fnl-btn--principal">Distribuir {nome}</Link>}>Divida a turma entre os servos da secretaria.</EstadoVazio>
      ) : (
        <>
          <section className="grade-numeros grade-numeros--duas">
            <div className="fnl-kpi"><div className="fnl-kpi__rotulo">Na sua lista</div><div className="fnl-kpi__valor">{meus.length}</div></div>
            <div className="fnl-kpi"><div className="fnl-kpi__rotulo">A contatar</div><div className="fnl-kpi__valor">{aContatar}</div><div className={`fnl-kpi__contexto${aContatar ? ' fnl-kpi__contexto--alerta' : ''}`}>por causa de faltas</div></div>
          </section>
          <Filtros resumo={[quem === 'contatar' ? 'Quem falta contatar' : 'Todos', busca.trim() && `busca “${busca.trim()}”`]}
            aoLimpar={busca || quem !== 'todos' ? () => { setBusca(''); setQuem('todos'); } : undefined}>
            <label className="fnl-campo filtros__busca" htmlFor="busca-meus"><span className="fnl-campo__rotulo">Buscar pelo nome</span>
              <input id="busca-meus" type="search" className="fnl-campo__entrada" value={busca} onChange={(e) => setBusca(e.target.value)} autoComplete="off" /></label>
            <label className="fnl-campo" htmlFor="quem-meus"><span className="fnl-campo__rotulo">Mostrar</span>
              <select id="quem-meus" className="fnl-campo__entrada" value={quem} onChange={(e) => setQuem(e.target.value as 'todos')}><option value="todos">Todos</option><option value="contatar">Quem falta contatar</option></select></label>
</Filtros>
          {visiveis.length === 0 ? <EstadoVazio icone="check" titulo={busca.trim() ? 'Ninguém com esse nome na sua lista' : 'Ninguém a contatar'}>{busca.trim() ? 'Confira o nome.' : 'Tudo em dia por aqui.'}</EstadoVazio> : (
            <ul className="lista-servos lista-pessoas">
              {visiveis.map((x) => (
                <LinhaFaltas key={x.p.id} {...x} grupo={grupo} painel={painel} servos={servos} aberta={aberta === x.p.id} aoAbrir={() => setAberta(aberta === x.p.id ? null : x.p.id)}
                  aoFazer={async (f) => { setFeito(f); setAberta(null); await carregar(); }} />
              ))}
            </ul>
          )}
        </>
      ))}
      {servos.length > 0 && (
        <p className="apoio">
          <Link to="distribuir" className="voltar"><Icone nome="trocar" />Distribuir {nome}</Link>
          {semServo > 0 ? ` ${semServo} ainda sem ninguém acompanhando.` : ' Todos têm alguém acompanhando.'}
        </p>
      )}
    </div>
  );
}
