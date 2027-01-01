import { useEffect, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Stamp, X } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';

export function BoasVindasCard() {
  const mostrarBoasVindas = useAppStore((s) => s.mostrarBoasVindas);
  const editandoApelido = useAppStore((s) => s.editandoApelido);
  const apelidoAtual = useAppStore((s) => s.apelido);
  const salvarApelido = useAppStore((s) => s.salvarApelido);
  const pularBoasVindas = useAppStore((s) => s.pularBoasVindas);
  const fecharEdicaoApelido = useAppStore((s) => s.fecharEdicaoApelido);

  const aberto = mostrarBoasVindas || editandoApelido;
  const [texto, setTexto] = useState(apelidoAtual);

  useEffect(() => {
    if (aberto) {
      setTexto(apelidoAtual);
    }
  }, [aberto, apelidoAtual]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    salvarApelido(texto);
  };

  const handleFechar = () => {
    if (mostrarBoasVindas) {
      pularBoasVindas();
    } else {
      fecharEdicaoApelido();
    }
  };

  return (
    <AnimatePresence>
      {aberto && (
        <motion.div
          key="boas-vindas-fundo"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-50 flex items-end justify-center p-4 sm:items-center"
          style={{ backgroundColor: 'rgba(19, 41, 61, 0.42)' }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="titulo-boas-vindas"
        >
          <motion.form
            key="boas-vindas-cartao"
            onSubmit={handleSubmit}
            initial={{ opacity: 0, y: 24, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 18, scale: 0.98 }}
            transition={{ duration: 0.22, ease: 'easeOut' }}
            className="card-papel w-full max-w-sm rounded-3xl p-5"
          >
            <div className="mb-4 flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl"
                  style={{
                    backgroundColor: 'var(--terracota-suave)',
                    color: 'var(--terracota)',
                  }}
                  aria-hidden="true"
                >
                  <Stamp className="h-5 w-5" />
                </div>
                <div>
                  <h2 id="titulo-boas-vindas" className="text-lg leading-tight font-bold">
                    {editandoApelido ? 'Seu carimbo' : 'Bem-vindo ao TraçoLab'}
                  </h2>
                  <p className="mt-0.5 text-sm" style={{ color: 'var(--texto-suave)' }}>
                    {editandoApelido
                      ? 'Mude o nome que aparece nas suas plantas.'
                      : 'Sem cadastro e sem senha. É só entrar e criar.'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleFechar}
                aria-label="Fechar cartão"
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition active:scale-95"
                style={{ color: 'var(--texto-suave)' }}
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <label
              htmlFor="campo-apelido"
              className="mb-1.5 block text-sm font-semibold"
            >
              Qual apelido vai no carimbo das plantas?
            </label>
            <input
              id="campo-apelido"
              type="text"
              maxLength={24}
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              placeholder="Ex.: Azer ou Tio Carlos"
              autoFocus
              className="w-full rounded-2xl border px-3.5 py-3 text-base font-medium outline-none transition"
              style={{
                backgroundColor: 'var(--bg-app)',
                borderColor: 'var(--borda-forte)',
                color: 'var(--texto)',
              }}
            />
            <div className="mt-2.5 flex items-center gap-2">
              <button
                id="botao-rapido-azer"
                type="button"
                onClick={() => salvarApelido('Azer')}
                className="inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-bold transition active:scale-[0.97]"
                style={{
                  backgroundColor: 'var(--primaria-suave)',
                  borderColor: 'color-mix(in srgb, var(--primaria) 30%, transparent)',
                  color: 'var(--primaria)',
                }}
              >
                <span>Usar “Azer”</span>
              </button>
              <span className="text-[11px]" style={{ color: 'var(--texto-suave)' }}>
                Toque rápido ou digite outro nome
              </span>
            </div>
            <p className="mt-2 text-xs" style={{ color: 'var(--texto-suave)' }}>
              Esse nome fica só neste celular e pode ser alterado quando quiser.
            </p>

            <div className="mt-5 flex flex-col gap-2">
              <button
                id="botao-salvar-apelido"
                type="submit"
                className="w-full rounded-2xl px-4 py-3 text-sm font-bold transition active:scale-[0.99]"
                style={{
                  backgroundColor: 'var(--primaria)',
                  color: 'var(--primaria-texto)',
                }}
              >
                {editandoApelido ? 'Guardar apelido' : 'Ir para a prancheta'}
              </button>

              {mostrarBoasVindas && (
                <button
                  id="botao-pular-boas-vindas"
                  type="button"
                  onClick={pularBoasVindas}
                  className="w-full rounded-2xl px-4 py-2.5 text-sm font-semibold transition active:scale-[0.99]"
                  style={{ color: 'var(--texto-suave)' }}
                >
                  Pular por agora
                </button>
              )}
            </div>
          </motion.form>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
