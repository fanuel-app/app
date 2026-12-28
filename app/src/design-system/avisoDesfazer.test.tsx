// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { useAvisoTemporario } from './avisoTemporario';
import { AvisoDesfazer } from './componentes';

let raiz: Root;
let caixa: HTMLDivElement;

function Tela({ desfazer }: { desfazer: () => Promise<void> }) {
  const [feito, setFeito] = useAvisoTemporario<{ texto: string }>({ texto: 'Contato salvo' });
  return feito && <AvisoDesfazer feito={feito} mudar={setFeito} titulo={feito.texto} desfazer={desfazer} />;
}
const botao = () => [...caixa.querySelectorAll('button')].find((b) => b.textContent === 'Desfazer')!;

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.useFakeTimers();
  vi.spyOn(console, 'error').mockImplementation(() => {});
  caixa = document.createElement('div');
  raiz = createRoot(caixa);
});
afterEach(() => { act(() => raiz.unmount()); vi.useRealTimers(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

it('se desfazer falhar, avisa, mantém o botão e deixa tentar de novo', async () => {
  const desfazer = vi.fn<() => Promise<void>>().mockRejectedValueOnce(new Error('disk full')).mockResolvedValueOnce();
  act(() => raiz.render(<MemoryRouter><Tela desfazer={desfazer} /></MemoryRouter>));
  act(() => { vi.advanceTimersByTime(11000); });
  await act(async () => { botao().click(); });
  expect(caixa.textContent).toContain('Não consegui desfazer. Tente de novo.');
  expect(caixa.textContent).not.toContain('disk full');
  // O tempo do aviso recomeça: o botão não some logo depois da falha.
  act(() => { vi.advanceTimersByTime(5000); });
  await act(async () => { botao().click(); });
  expect(desfazer).toHaveBeenCalledTimes(2);
  expect(caixa.textContent).toBe('');
});
