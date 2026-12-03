import { useMemo, useState } from 'react';
import { Aviso, Botao } from '../../design-system/componentes';
import { Icone } from '../../design-system/icones';
import type { DecisaoLinha } from '../../core/dados/tipos';
import { MOTIVO, ehDuvida, type Analise } from './analise';
import { formatarData } from './formato';

export function Resumo({ decisoes }: { decisoes: DecisaoLinha[] }) {
  const n = (t: DecisaoLinha['tipo']) => decisoes.filter((d) => d.tipo === t).length;
  return (
    <ul className="resumo-importacao">
      <li><strong>{n('nova')}</strong> {n('nova') === 1 ? 'ficha nova' : 'fichas novas'}</li>
      <li><strong>{n('atualizar')}</strong> {n('atualizar') === 1 ? 'ficha atualizada' : 'fichas atualizadas'} (pessoas que já estavam no app)</li>
      <li><strong>{n('ignorar')}</strong> {n('ignorar') === 1 ? 'linha fica' : 'linhas ficam'} de fora</li>
    </ul>
  );
}

/** "Parece ser a mesma pessoa?" */
export function PassoRepetidas({ analise, decisoes, setDecisoes, aoVoltar, aoContinuar }: {
  analise: Analise; decisoes: DecisaoLinha[]; setDecisoes: (d: DecisaoLinha[]) => void; aoVoltar: () => void; aoContinuar: () => void;
}) {
  const { linhas, parecidas, repetidaNaPlanilha } = analise;
  const [verCertas, setVerCertas] = useState(false);
  const [verAvisos, setVerAvisos] = useState(false);
  const idx = useMemo(() => linhas.map((_, i) => i), [linhas]);
  const confira = idx.filter((i) => !linhas[i].erro && repetidaNaPlanilha[i] == null && parecidas[i].length > 0 && ehDuvida(parecidas[i][0]));
  const certas = idx.filter((i) => !linhas[i].erro && repetidaNaPlanilha[i] == null && parecidas[i].length > 0 && !ehDuvida(parecidas[i][0]));
  const semNome = idx.filter((i) => linhas[i].erro);
  const repetidas = idx.filter((i) => repetidaNaPlanilha[i] != null);
  const comAvisos = idx.filter((i) => !linhas[i].erro && linhas[i].avisos.length > 0);
  const decidir = (i: number, d: DecisaoLinha) => setDecisoes(decisoes.map((x, j) => (j === i ? d : x)));

  const cartao = (i: number) => {
    const l = linhas[i];
    const d = decisoes[i];
    const nome = `linha-${i}`;
    return (
      <li key={i} className="cartao repetida">
        <p className="sobretitulo">Linha {l.linha} da planilha</p>
        <p className="repetida__nome">{l.dados.nome}{l.dados.dataNascimento ? ` · ${formatarData(l.dados.dataNascimento)}` : ''}</p>
        <fieldset className="repetida__opcoes">
          <legend className="sr-only">O que fazer com {l.dados.nome}</legend>
          {parecidas[i].map((p) => (
            <label key={p.pessoaId} className={`opcoes__item${d.tipo === 'atualizar' && d.pessoaId === p.pessoaId ? ' opcoes__item--marcado' : ''}`}>
              <input type="radio" name={nome} checked={d.tipo === 'atualizar' && d.pessoaId === p.pessoaId} onChange={() => decidir(i, { tipo: 'atualizar', pessoaId: p.pessoaId })} />
              <span>É <strong>{p.nome}</strong>{p.dataNascimento ? `, ${formatarData(p.dataNascimento)}` : ''} <span className="apoio">({MOTIVO[p.motivo]}): atualizar a ficha</span></span>
            </label>
          ))}
          <label className={`opcoes__item${d.tipo === 'nova' ? ' opcoes__item--marcado' : ''}`}>
            <input type="radio" name={nome} checked={d.tipo === 'nova'} onChange={() => decidir(i, { tipo: 'nova' })} />
            <span>É outra pessoa: criar ficha nova</span>
          </label>
          <label className={`opcoes__item${d.tipo === 'ignorar' ? ' opcoes__item--marcado' : ''}`}>
            <input type="radio" name={nome} checked={d.tipo === 'ignorar'} onChange={() => decidir(i, { tipo: 'ignorar' })} />
            <span>Não importar esta linha</span>
          </label>
        </fieldset>
      </li>
    );
  };

  return (
    <>
      <section className="cartao">
        <h2 className="titulo-3" style={{ margin: 0 }}>Parece ser a mesma pessoa?</h2>
        <Resumo decisoes={decisoes} />
      </section>

      {confira.length > 0 ? (
        <>
          <Aviso tipo="atencao" titulo={`Confira ${confira.length === 1 ? '1 pessoa' : `${confira.length} pessoas`}`}>
            O nome ou o CPF bate com alguém que já está no app, mas não temos certeza. Se você não mudar nada, entra como ficha nova.
          </Aviso>
          <ul className="repetidas">{confira.map(cartao)}</ul>
        </>
      ) : (
        <Aviso tipo="sucesso" titulo="Nenhuma dúvida">Não achamos nomes parecidos que precisem de conferência.</Aviso>
      )}

      {certas.length > 0 && (
        <section className="cartao">
          <button type="button" className="abrir" aria-expanded={verCertas} onClick={() => setVerCertas(!verCertas)}>
            <Icone nome="seta" className={`lista-servos__seta${verCertas ? ' lista-servos__seta--aberta' : ''}`} />
            {certas.length} {certas.length === 1 ? 'pessoa já está' : 'pessoas já estão'} no app (mesmo CPF ou mesmo nome e nascimento)
          </button>
          {verCertas && <ul className="repetidas">{certas.map(cartao)}</ul>}
        </section>
      )}

      {(semNome.length > 0 || repetidas.length > 0 || comAvisos.length > 0) && (
        <section className="cartao">
          <button type="button" className="abrir" aria-expanded={verAvisos} onClick={() => setVerAvisos(!verAvisos)}>
            <Icone nome="seta" className={`lista-servos__seta${verAvisos ? ' lista-servos__seta--aberta' : ''}`} />
            Avisos: {[
              semNome.length && `${semNome.length} sem nome`,
              repetidas.length && `${repetidas.length} ${repetidas.length === 1 ? 'resposta repetida' : 'respostas repetidas'}`,
              comAvisos.length && `${comAvisos.length} com algum campo que não deu para ler`,
            ].filter(Boolean).join(' · ')}
          </button>
          {verAvisos && (
            <ul className="avisos-linhas">
              {semNome.map((i) => <li key={`e${i}`}><strong>Linha {linhas[i].linha}:</strong> {linhas[i].erro} Fica de fora.</li>)}
              {repetidas.map((i) => <li key={`r${i}`}><strong>Linha {linhas[i].linha}:</strong> {linhas[i].dados.nome} respondeu de novo na linha {linhas[repetidaNaPlanilha[i]!].linha}. Fica só a resposta mais nova.</li>)}
              {comAvisos.map((i) => <li key={`a${i}`}><strong>Linha {linhas[i].linha} ({linhas[i].dados.nome}):</strong> {linhas[i].avisos.join(' ')}</li>)}
            </ul>
          )}
        </section>
      )}

      <div className="formulario__acoes">
        <Botao largo onClick={aoContinuar}>Continuar</Botao>
        <Botao variante="discreto" onClick={aoVoltar}>Voltar</Botao>
      </div>
    </>
  );
}
