import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Aviso, Botao } from '../../design-system/componentes';
import { Icone } from '../../design-system/icones';
import { useApp } from '../../core/contexto';
import { textoDoErro } from '../../core/erros';
import { tituloDoRetiro, type SlugGrupo } from '../../core/dados/tipos';
import type { EsperaConectada } from '../../core/dados/tipos-espera';
import { formatarData } from '../pessoas/formato';
import { atualizarEspera } from './atualizarEspera';

/** A lista de espera em Planilhas conectadas. */
export function PlanilhaEspera({ grupo, espera, temChave, aoMudar }: { grupo: SlugGrupo; espera: EsperaConectada; temChave: boolean; aoMudar: () => Promise<void> }) {
  const { dados, atualizarEstado } = useApp();
  const { retiro } = espera;
  const [ocupado, setOcupado] = useState(false);
  const [resultado, setResultado] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  const tentar = async (acao: () => Promise<void>) => {
    setOcupado(true); setErro(null);
    try { await acao(); await aoMudar(); } catch (e) { setErro(textoDoErro(e, 'Não deu certo. Tente de novo.')); }
    setOcupado(false);
  };
  const atualizar = () => tentar(async () => {
    const novas = await atualizarEspera(dados, grupo, espera.ano, retiro?.id);
    setResultado(novas === 1 ? '1 nova' : `${novas} novas`);
    await atualizarEstado();
  });
  const desconectar = () => tentar(() => dados.salvarEspera(grupo, espera.ano, { googleId: null, gid: null }, retiro?.id));

  return (
    <section className="cartao">
      <div>
        <p className="sobretitulo">{retiro ? `${tituloDoRetiro(retiro.nome)} · lista de espera` : `Lista de espera de ${espera.ano}`}</p>
        <h2 className="titulo-3 planilha__nome">{espera.nomePlanilha}</h2>
        <p className="apoio" role="status">
          {ocupado ? 'Atualizando…' : espera.lidaEm ? `Atualizada em ${formatarData(espera.lidaEm)}` : 'Ainda não atualizada'}
          {!ocupado && resultado ? ` · ${resultado}` : ''}
        </p>
      </div>
      {erro && <Aviso tipo="erro" titulo="Não consegui atualizar">{erro}</Aviso>}
      <Link to={retiro ? `/g/${grupo}/retiros/${retiro.id}` : `/g/${grupo}/inscricoes`} className="voltar"><Icone nome="seta" />{retiro ? 'Abrir o retiro' : 'Ver a lista em Inscrições'}</Link>
      <div className="linha-botoes">
        <Botao variante="secundario" icone="trocar" disabled={!temChave || ocupado} onClick={atualizar}>Atualizar agora</Botao>
        <Botao variante="discreto" disabled={ocupado} onClick={desconectar}>Desconectar</Botao>
      </div>
      <p className="apoio">Desconectar não apaga ninguém da lista.</p>
    </section>
  );
}
