import { useState, type FormEvent } from 'react';
import { Aviso, Botao } from '../../design-system/componentes';
import { Icone } from '../../design-system/icones';
import { useApp } from '../../core/contexto';
import type { RegraInscricao, SlugGrupo } from '../../core/dados/tipos';
import type { Conferencia } from './carregar';
import type { Fazer } from './Inscricoes';
import { descreverRegra, efeitoDaRegra, erroDaRegra, regraConfere, sugerirRegra } from './regras';

const numero = (v: string) => (v.trim() === '' ? null : Number(v));
const inscricoes = (n: number) => (n === 1 ? '1 inscrição' : `${n} inscrições`);

/** A regra de idade do ano: mostrar, sugerir a do ano anterior e mudar, vendo o efeito antes de salvar. */
export function RegraIdade({ grupo, conferencia, fazer }: { grupo: SlugGrupo; conferencia: Conferencia; fazer: Fazer }) {
  const { dados, ano } = useApp();
  const { regra, regraAnterior } = conferencia;
  const sugestao = !regra && regraAnterior ? sugerirRegra(regraAnterior, ano) : null;
  const [form, setForm] = useState<{ min: string; max: string; dia: string } | null>(null);
  const abrir = () => {
    const r = regra ?? sugestao;
    setForm({ min: r?.idadeMinima?.toString() ?? '', max: r?.idadeMaxima?.toString() ?? '', dia: r?.idadeCompletaAte ?? '' });
  };

  if (!form && regra) {
    return (
      <p className="apoio inscricoes__idade">
        {descreverRegra(regra)}
        <button type="button" className="equipe__mais" aria-label="Mudar a regra de idade" title="Mudar a regra de idade" onClick={abrir}><Icone nome="editar" /></button>
      </p>
    );
  }
  if (!form) {
    return (
      <section className="cartao" aria-label="Regra de idade">
        <h2 className="titulo-3" style={{ margin: 0 }}>Regra de idade de {ano}</h2>
        <p className="apoio">
          {sugestao ? `Ainda não há regra para ${ano}. Em ${regraAnterior!.ano} era: ${descreverRegra(regraAnterior!.regra)} Confira e salve.` : 'Sem regra: a idade não é conferida.'}
        </p>
        <div className="linha-botoes"><Botao variante={sugestao ? 'principal' : 'secundario'} icone="editar" onClick={abrir}>{sugestao ? `Conferir a regra de ${ano}` : 'Escrever a regra'}</Botao></div>
      </section>
    );
  }

  const nova: RegraInscricao = { idadeMinima: numero(form.min), idadeMaxima: numero(form.max), idadeCompletaAte: form.dia || null };
  const erro = erroDaRegra(nova);
  const efeito = erro ? null : efeitoDaRegra(conferencia.inscricoes, regra, nova, conferencia.contexto);
  const salvar = async (e: FormEvent) => {
    e.preventDefault();
    if (erro) return;
    await fazer(`Regra de ${ano} salva.`, () => dados.salvarRegraInscricao(grupo, ano, nova));
    setForm(null);
  };
  const campo = (chave: 'min' | 'max' | 'dia', rotulo: string, type: 'number' | 'date') => (
    <label className="fnl-campo" htmlFor={`regra-${chave}`}>
      <span className="fnl-campo__rotulo">{rotulo}</span>
      <input id={`regra-${chave}`} type={type} inputMode={type === 'number' ? 'numeric' : undefined} min={type === 'number' ? 0 : undefined} className="fnl-campo__entrada"
        value={form[chave]} onChange={(e) => setForm({ ...form, [chave]: e.target.value })} />
    </label>
  );
  return (
    <form className="cartao" onSubmit={salvar} aria-label="Regra de idade" noValidate>
      <h2 className="titulo-3" style={{ margin: 0 }}>Regra de idade de {ano}</h2>
      <p className="apoio">Deixe em branco o que não quiser conferir.</p>
      <div className="inscricoes__regra">
        {campo('min', 'Idade mínima', 'number')}
        {campo('max', 'Idade máxima', 'number')}
        {campo('dia', 'Idade completa até', 'date')}
      </div>
      {erro && <Aviso tipo="erro" titulo={erro} />}
      {efeito && (
        <p className="apoio" role="status">
          {!regraConfere(nova) && 'A idade deixa de ser conferida. '}
          {efeito.paraConferir === 0 && efeito.confirmam === 0 ? 'Ao salvar, nenhuma inscrição muda de lista.' : (
            <><strong>Ao salvar:</strong> {[
              efeito.paraConferir > 0 && `${inscricoes(efeito.paraConferir)} ${efeito.paraConferir === 1 ? 'vai' : 'vão'} para conferir`,
              efeito.confirmam > 0 && `${inscricoes(efeito.confirmam)} ${efeito.confirmam === 1 ? 'passa' : 'passam'} a confirmada${efeito.confirmam === 1 ? '' : 's'}`,
            ].filter(Boolean).join(' e ')}. Ninguém sai da turma sozinho.</>
          )}
        </p>
      )}
      <div className="linha-botoes">
        <Botao type="submit" disabled={!!erro}>Salvar regra</Botao>
        <Botao variante="discreto" onClick={() => setForm(null)}>Cancelar</Botao>
      </div>
    </form>
  );
}
