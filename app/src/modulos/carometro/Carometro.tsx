import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Aviso, Botao, EstadoVazio, Filtros, Seletor, CampoBusca } from '../../design-system/componentes';
import { useApp } from '../../core/contexto';
import { CabecalhoPagina } from '../../core/layout/CabecalhoPagina';
import { buscaCombina, normalizar } from '../../core/importacao/texto';
import type { PessoaCarometro } from '../../core/dados/tipos';
import { plural } from '../../core/plural';
import { GradeFotos } from './GradeFotos';
import { nomeRecorte, NOME_SEPARACAO, secoes, separacoesPossiveis, type ListaEscolhida, type Separacao } from './regras';
import { useImpressao } from './useImpressao';

/**
 * Carômetro do Núcleo: as fotos do resultado de Filtros, com pessoas de qualquer grupo.
 * A lista chega pelo estado da navegação, nunca pelo endereço. O de cada grupo fica em Participantes.
 */
export function Carometro() {
  const { dados, versao, ano } = useApp();
  const ids = (useLocation().state as ListaEscolhida | null)?.ids;
  const [pessoas, setPessoas] = useState<PessoaCarometro[] | null>(null);
  const [erro, setErro] = useState(false);
  const [escolhida, setEscolhida] = useState<Separacao | null>(null);
  const [busca, setBusca] = useState('');
  const [ajustando, setAjustando] = useState(false);
  const { preparando, imprimir } = useImpressao();

  useEffect(() => {
    let vivo = true;
    dados.carometroDePessoas(ids ?? [], ano).then((c) => { if (vivo) { setPessoas(c); setErro(false); } }, () => { if (vivo) setErro(true); });
    return () => { vivo = false; };
  }, [dados, ano, versao, ids]);

  const possiveis = useMemo(() => separacoesPossiveis(pessoas ?? []), [pessoas]);
  const por = escolhida && possiveis.includes(escolhida) ? escolhida : possiveis[0];
  const lista = useMemo(() => secoes((pessoas ?? []).filter((p) => buscaCombina(busca, `${p.nomeBusca} ${normalizar(p.apelido ?? '')}`.trim())), por), [pessoas, busca, por]);

  if (erro) return <Aviso tipo="erro" titulo="Não consegui abrir o carômetro">Recarregue a página.</Aviso>;
  if (!ids) {
    return (
      <div className="tela carometro">
        <CabecalhoPagina titulo="Carômetro" />
        <EstadoVazio icone="listaLupa" titulo="Escolha quem entra no carômetro" acao={<Link to="/nucleo/filtros" className="fnl-btn fnl-btn--principal">Abrir Filtros</Link>}>
          Em <strong>Filtros</strong>, escolha um filtro e toque em <strong>Ver no carômetro</strong>.
        </EstadoVazio>
      </div>
    );
  }
  if (!pessoas) return <p className="carregando">Carregando…</p>;

  const comFoto = pessoas.filter((p) => p.fotoDriveId).length;
  // Quem chega aqui é do Núcleo, que edita todos os grupos.
  const modoAjuste = ajustando && comFoto > 0;
  return (
    <div className="tela carometro">
      <CabecalhoPagina titulo="Carômetro">Foto, nome e apelido. Salinha, célula e ministério de {ano}.</CabecalhoPagina>
      <Aviso tipo="info" titulo={`Mostrando ${plural(pessoas.length, 'pessoa', 'pessoas')} de Filtros`} acao={<Link to="/nucleo/filtros" className="fnl-btn fnl-btn--discreto">Voltar aos filtros</Link>} />
      <Filtros resumo={[NOME_SEPARACAO[por], busca.trim() && `busca “${busca.trim()}”`]} aoLimpar={busca ? () => setBusca('') : undefined} abertoSempre={pessoas.length === 0}>
        <CampoBusca id="busca-carometro" rotulo="Buscar pelo nome ou apelido" valor={busca} aoMudar={setBusca} />
        <Seletor id="separar-carometro" rotulo="Separar por" valor={por} aoMudar={(v) => setEscolhida(v as Separacao)} opcoes={possiveis.map((s) => [s, NOME_SEPARACAO[s]])} />
      </Filtros>
      <p className="apoio nao-imprimir">
        {plural(pessoas.length, 'pessoa', 'pessoas')} · {comFoto} com foto. Quem não tem acesso à pasta de fotos no Drive vê só a inicial.
        {por === 'ministerio' && ' Quem serve em mais de um ministério aparece em cada um.'}
      </p>
      {pessoas.length === 0 ? <EstadoVazio icone="pessoas" titulo="Ninguém desta lista neste ano">Confira o ano no alto da tela.</EstadoVazio>
        : lista.length === 0 ? <EstadoVazio icone="busca" titulo="Ninguém com esse nome">Confira o nome ou o apelido.</EstadoVazio>
          : (
            <GradeFotos grupo={null} ano={ano} lista={lista} recorte={`Filtros · ${nomeRecorte(por)}`} ajustando={modoAjuste} acoes={<>
              {comFoto > 0 && <Botao variante="secundario" aria-pressed={modoAjuste} onClick={() => setAjustando(!modoAjuste)}>{modoAjuste ? 'Terminar ajustes' : 'Ajustar fotos'}</Botao>}
              <Botao variante="secundario" disabled={preparando} onClick={imprimir}>{preparando ? 'Preparando as fotos…' : 'Imprimir carômetro'}</Botao>
            </>} />
          )}
    </div>
  );
}
