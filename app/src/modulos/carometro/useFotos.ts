import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useApp } from '../../core/contexto';
import { useBusca } from '../../core/useBusca';
import type { PessoaCarometro, SlugGrupo } from '../../core/dados/tipos';
import { useImpressao } from './useImpressao';

/** A chave Lista | Fotos de Participantes e Servos. O jeito de ver fica no endereço (`?ver=fotos`), para o "voltar" da ficha cair nele. */
export function useFotos(grupo: SlugGrupo) {
  const { dados, versao, ano } = useApp();
  const [busca, setBusca] = useSearchParams();
  const fotos = busca.get('ver') === 'fotos';
  const [pessoas, setPessoas] = useState<PessoaCarometro[] | null>(null);
  const [ajustando, setAjustando] = useState(false);
  const { falhou, buscar } = useBusca();
  useEffect(() => { if (!fotos) return; setPessoas(null); return buscar(dados.carometro(grupo, ano), setPessoas); }, [buscar, dados, versao, grupo, ano, fotos]);
  const verComo = (v: 'lista' | 'fotos') => { setAjustando(false); setBusca(v === 'fotos' ? { ver: 'fotos' } : {}, { replace: true }); };
  return { fotos, verComo, pessoas, falhou, ajustando, setAjustando, ...useImpressao() };
}
