import {
  Armchair,
  CheckCircle2,
  Cloud,
  Compass,
  Download,
  FileImage,
  Home,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import { getCurrentAppVersion } from '../services/otaUpdater';

const DOWNLOAD_URL =
  'https://github.com/evandrogms-netizen/app-arquitetura/releases/latest/download/TracoLab.apk';

interface DownloadLandingPageProps {
  onOpenWebApp: () => void;
}

function StepIllustration({ step }: { step: 1 | 2 | 3 }) {
  return (
    <svg
      viewBox="0 0 64 64"
      className="h-14 w-14 shrink-0"
      aria-hidden="true"
    >
      <rect
        x="2"
        y="2"
        width="60"
        height="60"
        rx="16"
        fill="var(--bg-app)"
        stroke="var(--borda)"
        strokeWidth="2"
      />
      {step === 1 && (
        <>
          <path
            d="M32 16V38M32 38L23 29M32 38L41 29"
            stroke="#D95D39"
            strokeWidth="4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M18 44H46"
            stroke="#1D4E6B"
            strokeWidth="4"
            strokeLinecap="round"
          />
        </>
      )}
      {step === 2 && (
        <>
          <path
            d="M32 15L46 21V31C46 40 39 47 32 50C25 47 18 40 18 31V21L32 15Z"
            fill="var(--musgo-suave)"
            stroke="#3E7B5B"
            strokeWidth="3.2"
            strokeLinejoin="round"
          />
          <path
            d="M26 32L30 36L39 27"
            stroke="#3E7B5B"
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
        </>
      )}
      {step === 3 && (
        <>
          <path
            d="M18 46V30L32 18L46 30V46H18Z"
            fill="var(--primaria-suave)"
            stroke="#1D4E6B"
            strokeWidth="3.5"
            strokeLinejoin="round"
          />
          <path
            d="M27 46V35H37V46"
            stroke="#1D4E6B"
            strokeWidth="3"
            strokeLinejoin="round"
          />
          <circle cx="43" cy="21" r="4.5" fill="#D95D39" />
        </>
      )}
    </svg>
  );
}

function PranchetaHeroIllustration() {
  return (
    <svg
      viewBox="0 0 360 220"
      className="h-auto w-full"
      aria-label="Ilustração de uma planta baixa desenhada na prancheta do TraçoLab"
    >
      <rect x="4" y="4" width="352" height="212" rx="22" fill="#FCFAF5" stroke="#CFC7B8" strokeWidth="2" />
      <defs>
        <pattern id="landing-grid" width="20" height="20" patternUnits="userSpaceOnUse">
          <path d="M 20 0 L 0 0 0 20" fill="none" stroke="rgba(29,78,107,0.1)" strokeWidth="1" />
        </pattern>
      </defs>
      <rect x="14" y="14" width="332" height="192" rx="14" fill="url(#landing-grid)" />

      {/* Cômodo 1 */}
      <rect x="46" y="42" width="150" height="120" fill="#E8D3B4" stroke="#2B2D2F" strokeWidth="7" />
      {/* Cômodo 2 */}
      <rect x="196" y="42" width="118" height="72" fill="#EAE6DF" stroke="#2B2D2F" strokeWidth="7" />
      {/* Deque e piscina */}
      <rect x="196" y="114" width="118" height="48" fill="#C9A27C" stroke="#2B2D2F" strokeWidth="5" />
      <rect x="214" y="122" width="82" height="32" rx="6" fill="#69BFE0" stroke="#1D4E6B" strokeWidth="2.5" />
      <line x1="226" y1="138" x2="284" y2="138" stroke="#FFFFFF" strokeWidth="2" opacity="0.7" />

      {/* Janela */}
      <rect x="92" y="38" width="58" height="8" fill="#A8D8EA" stroke="#1D4E6B" strokeWidth="2" />
      {/* Porta com arco */}
      <line x1="126" y1="162" x2="160" y2="162" stroke="#FCFAF5" strokeWidth="9" />
      <path d="M 126 162 A 34 34 0 0 0 160 128" fill="none" stroke="#1D4E6B" strokeWidth="2.2" strokeDasharray="4 4" />
      <line x1="160" y1="162" x2="160" y2="128" stroke="#1D4E6B" strokeWidth="3.5" strokeLinecap="round" />

      {/* Móveis ilustrativos */}
      <rect x="64" y="58" width="70" height="42" rx="4" fill="#DCE5EC" stroke="#2B2D2F" strokeWidth="2" />
      <rect x="69" y="63" width="18" height="14" rx="2" fill="#FFFFFF" stroke="#2B2D2F" strokeWidth="1.2" />
      <rect x="69" y="81" width="18" height="14" rx="2" fill="#FFFFFF" stroke="#2B2D2F" strokeWidth="1.2" />

      {/* Cota */}
      <rect x="96" y="176" width="50" height="18" rx="6" fill="#FFFFFF" stroke="#E2DDD2" strokeWidth="1.5" />
      <text x="121" y="189" textAnchor="middle" fill="#1D4E6B" fontFamily="JetBrains Mono, monospace" fontSize="10" fontWeight="700">
        4,00 m
      </text>

      {/* Carimbo */}
      <rect x="242" y="172" width="96" height="28" rx="7" fill="#FFFFFF" stroke="#CFC7B8" strokeWidth="1.5" />
      <text x="250" y="184" fill="#D95D39" fontFamily="Plus Jakarta Sans, sans-serif" fontSize="7" fontWeight="800">
        TRAÇOLAB
      </text>
      <text x="250" y="194" fill="#2B2D2F" fontFamily="Plus Jakarta Sans, sans-serif" fontSize="8.5" fontWeight="700">
        Azer · 12,0 m²
      </text>
    </svg>
  );
}

export function DownloadLandingPage({ onOpenWebApp }: DownloadLandingPageProps) {
  const versionRaw = getCurrentAppVersion();
  const shortVersion = versionRaw.split('.').slice(0, 2).join('.');

  return (
    <div
      className="min-h-dvh"
      style={{
        backgroundColor: 'var(--bg-app)',
        color: 'var(--texto)',
      }}
    >
      <main className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-5 py-8 sm:py-12">
        {/* Cabeçalho simples e acolhedor */}
        <header className="flex flex-col items-center text-center">
          <div
            className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl border shadow-sm"
            style={{
              backgroundColor: 'var(--bg-superficie)',
              borderColor: 'var(--borda)',
              color: 'var(--primaria)',
            }}
            aria-hidden="true"
          >
            <Compass className="h-8 w-8" strokeWidth={2.2} />
          </div>

          <p
            className="text-xs font-bold uppercase tracking-widest"
            style={{ color: 'var(--terracota)' }}
          >
            TraçoLab · Versão {shortVersion}
          </p>

          <h1 className="mt-1.5 text-2xl font-extrabold leading-tight sm:text-4xl">
            Desenhe suas próprias plantas de casa
          </h1>

          <p
            className="mt-2.5 max-w-lg text-sm leading-relaxed sm:text-base"
            style={{ color: 'var(--texto-suave)' }}
          >
            Um aplicativo gratuito, leve e feito sob medida para jovens arquitetos aprenderem arquitetura criando — direto no celular e sem precisar de internet.
          </p>
        </header>

        {/* Cartão principal de ação */}
        <section className="card-papel rounded-3xl p-5 sm:p-6">
          <div className="flex flex-col gap-3">
            <a
              id="botao-baixar-celular"
              href={DOWNLOAD_URL}
              className="inline-flex min-h-[56px] w-full items-center justify-center gap-2.5 rounded-2xl px-5 py-3.5 text-center text-base font-extrabold shadow-sm transition active:scale-[0.98]"
              style={{
                backgroundColor: 'var(--terracota)',
                color: '#FFFFFF',
              }}
            >
              <Download className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span>Baixar TraçoLab no Celular (Grátis)</span>
            </a>

            <div
              className="flex items-center justify-center gap-2 rounded-2xl px-3.5 py-2.5 text-center text-xs font-semibold"
              style={{
                backgroundColor: 'var(--musgo-suave)',
                color: 'var(--musgo)',
              }}
            >
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                Você só instala 1 vez. Depois o aplicativo se atualiza sozinho!
              </span>
            </div>

            <button
              id="botao-testar-navegador"
              type="button"
              onClick={onOpenWebApp}
              className="inline-flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl border-2 px-5 py-3 text-sm font-bold transition active:scale-[0.98]"
              style={{
                borderColor: 'var(--primaria)',
                backgroundColor: 'var(--bg-superficie)',
                color: 'var(--primaria)',
              }}
            >
              <Smartphone className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Ou testar agora direto aqui no navegador</span>
            </button>
          </div>
        </section>

        {/* Guia Visual de 3 Passos (Sem Susto) */}
        <section aria-labelledby="titulo-passos">
          <h2 id="titulo-passos" className="mb-3 text-center text-lg font-extrabold">
            Como instalar em 3 passos simples
          </h2>

          <div className="flex flex-col gap-3">
            <article className="card-papel flex items-center gap-4 rounded-2xl p-4">
              <StepIllustration step={1} />
              <div>
                <h3 className="text-sm font-bold">1. Toque em Baixar</h3>
                <p className="mt-0.5 text-xs leading-relaxed" style={{ color: 'var(--texto-suave)' }}>
                  O arquivo bem leve do TraçoLab vai baixar no seu celular em poucos segundos.
                </p>
              </div>
            </article>

            <article className="card-papel flex items-center gap-4 rounded-2xl p-4">
              <StepIllustration step={2} />
              <div>
                <h3 className="text-sm font-bold">
                  2. Se o celular pedir permissão, toque em Permitir
                </h3>
                <p className="mt-0.5 text-xs leading-relaxed" style={{ color: 'var(--texto-suave)' }}>
                  O celular sempre mostra esse aviso para aplicativos feitos fora da loja. Pode ficar tranquilo: é 100% seguro e feito para a família.
                </p>
              </div>
            </article>

            <article className="card-papel flex items-center gap-4 rounded-2xl p-4">
              <StepIllustration step={3} />
              <div>
                <h3 className="text-sm font-bold">3. Toque em Instalar e pronto!</h3>
                <p className="mt-0.5 text-xs leading-relaxed" style={{ color: 'var(--texto-suave)' }}>
                  O ícone do TraçoLab aparece na tela do celular e todas as novidades futuras chegam sozinhas.
                </p>
              </div>
            </article>
          </div>
        </section>

        {/* Prévia charmosa da prancheta */}
        <section className="card-papel rounded-3xl p-4">
          <PranchetaHeroIllustration />
        </section>

        {/* O que o Azer pode fazer */}
        <section aria-labelledby="titulo-recursos" className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <h2 id="titulo-recursos" className="sr-only">
            O que dá para fazer no TraçoLab
          </h2>

          {[
            {
              icon: Home,
              title: '4 casas modelo prontas',
              desc: 'Casa com piscina, quarto gamer de 12 m², casa térrea e cabana moderna.',
            },
            {
              icon: Armchair,
              title: '35 móveis e área externa',
              desc: 'Camas, sofás, cozinha, piscina, churrasqueira, árvores e vaga de garagem.',
            },
            {
              icon: FileImage,
              title: 'Prancha pronta para imprimir',
              desc: 'Baixe a planta bonita com medidas e o carimbo assinado pelo Azer.',
            },
            {
              icon: Cloud,
              title: 'Cópia segura no Google Drive',
              desc: 'Opção gratuita para guardar as plantas na nuvem e poupar espaço no celular.',
            },
          ].map(({ icon: Icon, title, desc }) => (
            <div key={title} className="card-papel flex items-start gap-3 rounded-2xl p-3.5">
              <span
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                style={{ backgroundColor: 'var(--primaria-suave)', color: 'var(--primaria)' }}
                aria-hidden="true"
              >
                <Icon className="h-4 w-4" />
              </span>
              <div>
                <h3 className="text-xs font-bold">{title}</h3>
                <p className="mt-0.5 text-[11px] leading-relaxed" style={{ color: 'var(--texto-suave)' }}>
                  {desc}
                </p>
              </div>
            </div>
          ))}
        </section>

        <footer
          className="flex items-center justify-center gap-1.5 pt-2 text-center text-xs"
          style={{ color: 'var(--texto-suave)' }}
        >
          <ShieldCheck className="h-4 w-4" style={{ color: 'var(--musgo)' }} aria-hidden="true" />
          <span>Sem cadastro, sem anúncios e 100% gratuito.</span>
        </footer>
      </main>
    </div>
  );
}
