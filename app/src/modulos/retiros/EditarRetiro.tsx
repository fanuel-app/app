import { useEffect, useState } from 'react';
import { Carregando } from '../../design-system/componentes';
import { useApp } from '../../core/contexto';
import { useBusca } from '../../core/useBusca';
import type { DataDoCronograma, RetiroComInscritos } from '../../core/dados/tipos';
import { FormularioData } from '../cronograma/FormularioData';

/** Nome, dias e lugar do retiro, no mesmo formulário do Cronograma. Apagar fica só lá. */
export function EditarRetiro({ retiro, aoSalvar, aoFechar }: { retiro: RetiroComInscritos; aoSalvar: () => Promise<void>; aoFechar: () => void }) {
  const { dados } = useApp();
  const [data, setData] = useState<DataDoCronograma>();
  const { falhou, buscar } = useBusca();
  useEffect(() => buscar(dados.cronograma(retiro.grupo, retiro.ano), (datas) => setData(datas.find((d) => d.id === retiro.id))), [buscar, dados, retiro.grupo, retiro.ano, retiro.id]);
  if (falhou || !data) return <Carregando falhou={falhou} oQue="o retiro" />;
  return <div className="cartao"><FormularioData grupo={retiro.grupo} atual={data} aoSalvar={aoSalvar} aoFechar={aoFechar} /></div>;
}
