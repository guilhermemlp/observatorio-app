import { Download, MoreVertical, Share, Smartphone, X } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface InstallGuideModalProps {
  open: boolean;
  isIOS: boolean;
  isInAppBrowser: boolean;
  onClose: () => void;
}

const InstallGuideModal: React.FC<InstallGuideModalProps> = ({
  open,
  isIOS,
  isInAppBrowser,
  onClose,
}) => {
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const title = isIOS
    ? 'Instalar no iPhone ou iPad'
    : 'Instalar aplicativo no celular';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="mobile-install-guide-title"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/50 backdrop-blur-xs p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-2xl bg-white dark:bg-[#1A1B18] border border-stone-200 dark:border-stone-800 p-6 shadow-xl"
      >
        <div className="flex items-start justify-between gap-3">
          <h3
            id="mobile-install-guide-title"
            className="text-lg font-semibold text-stone-900 dark:text-stone-100"
          >
            {title}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar orientações de instalação"
            className="-mt-1 -mr-1 min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-stone-500 hover:bg-stone-100 dark:text-stone-400 dark:hover:bg-stone-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {isInAppBrowser && (
          <div className="mt-3 rounded-xl border border-amber-300/80 dark:border-amber-800 bg-amber-50/80 dark:bg-amber-950/40 px-3.5 py-2.5 text-xs text-amber-900 dark:text-amber-200">
            Você abriu o link dentro de um aplicativo (como WhatsApp ou Instagram). Toque
            no menu do canto e escolha{' '}
            <strong>{isIOS ? 'Abrir no Safari' : 'Abrir no navegador'}</strong> antes de
            instalar.
          </div>
        )}

        {isIOS ? (
          <ol className="mt-4 space-y-2.5 text-sm text-stone-600 dark:text-stone-300 list-decimal list-inside">
            <li>
              Abra este endereço no <strong>Safari</strong> e toque em{' '}
              <span className="inline-flex items-center gap-1 font-medium text-stone-900 dark:text-stone-100">
                <Share className="w-3.5 h-3.5 inline" aria-hidden="true" />
                Compartilhar
              </span>
              .
            </li>
            <li>
              Role as opções e toque em <strong>Adicionar à Tela de Início</strong>.
            </li>
            <li>
              Confirme em <strong>Adicionar</strong> no canto superior direito.
            </li>
          </ol>
        ) : (
          <ol className="mt-4 space-y-2.5 text-sm text-stone-600 dark:text-stone-300 list-decimal list-inside">
            <li>
              Toque no menu{' '}
              <span className="inline-flex items-center gap-0.5 font-medium text-stone-900 dark:text-stone-100">
                <MoreVertical className="w-3.5 h-3.5 inline" aria-hidden="true" />
                do navegador
              </span>{' '}
              (Chrome, Edge ou Samsung Internet).
            </li>
            <li>
              Selecione <strong>Instalar aplicativo</strong> ou{' '}
              <strong>Adicionar à tela inicial</strong>.
            </li>
            <li>Confirme para criar o atalho em tela cheia no seu aparelho.</li>
          </ol>
        )}

        <button
          type="button"
          onClick={onClose}
          className="mt-5 w-full min-h-[44px] rounded-xl bg-stone-900 text-white dark:bg-stone-100 dark:text-stone-900 text-sm font-medium hover:opacity-90 transition-opacity cursor-pointer"
        >
          Entendi
        </button>
      </div>
    </div>
  );
};

interface PWAInstallButtonProps {
  variant?: 'primary' | 'secondary';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'primary',
}) => {
  const { isInstallable, isInstalled, isIOS, isMobile, isInAppBrowser, install } =
    usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className={
          variant === 'primary'
            ? 'inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-emerald-800 text-white text-sm font-medium hover:bg-emerald-900 dark:bg-emerald-500 dark:text-stone-950 dark:hover:bg-emerald-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer'
            : 'inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-xl border border-stone-300 dark:border-stone-700 text-stone-800 dark:text-stone-100 text-sm font-medium hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer'
        }
      >
        <Download className="w-4 h-4" aria-hidden="true" />
        <span>Instalar aplicativo</span>
      </button>
    );
  }

  if (isIOS || isMobile) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowGuide(true)}
          className={
            variant === 'primary'
              ? 'inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-emerald-800 text-white text-sm font-medium hover:bg-emerald-900 dark:bg-emerald-500 dark:text-stone-950 dark:hover:bg-emerald-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer'
              : 'inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-xl border border-stone-300 dark:border-stone-700 text-stone-800 dark:text-stone-100 text-sm font-medium hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer'
          }
        >
          <Smartphone className="w-4 h-4" aria-hidden="true" />
          <span>{isIOS ? 'Instalar no iPhone/iPad' : 'Instalar no celular'}</span>
        </button>

        <InstallGuideModal
          open={showGuide}
          isIOS={isIOS}
          isInAppBrowser={isInAppBrowser}
          onClose={() => setShowGuide(false)}
        />
      </>
    );
  }

  return null;
};

export const PWAInstallBanner: React.FC = () => {
  const {
    isInstallable,
    isInstalled,
    isIOS,
    isMobile,
    isInAppBrowser,
    isBannerDismissed,
    dismissBanner,
    install,
  } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled || isBannerDismissed || (!isInstallable && !isMobile)) {
    return null;
  }

  const handleAction = () => {
    if (isInstallable) {
      void install();
    } else {
      setShowGuide(true);
    }
  };

  return (
    <>
      <section
        aria-label="Instalar aplicativo no aparelho"
        className="print:hidden mb-6 rounded-2xl bg-[#F2EFE8] dark:bg-[#1E201C] border border-stone-200 dark:border-stone-800 px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
      >
        <div className="flex items-start gap-3 min-w-0">
          <div className="mt-0.5 w-9 h-9 rounded-xl bg-emerald-800/10 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <Smartphone className="w-4 h-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-stone-900 dark:text-stone-100">
              {isMobile
                ? 'Instalar o Observatório no celular'
                : 'Instalar o Observatório no dispositivo'}
            </h2>
            <p className="mt-0.5 text-xs text-stone-600 dark:text-stone-400">
              {isInAppBrowser
                ? 'Abra este link no Safari ou Chrome para instalar na tela inicial e usar offline.'
                : 'Tenha um ícone na tela inicial com abertura rápida e funcionamento offline.'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
          <button
            type="button"
            onClick={handleAction}
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-emerald-800 text-white text-xs sm:text-sm font-medium hover:bg-emerald-900 dark:bg-emerald-500 dark:text-stone-950 dark:hover:bg-emerald-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            <span>{isInstallable ? 'Instalar agora' : 'Como instalar'}</span>
          </button>

          <button
            type="button"
            onClick={dismissBanner}
            aria-label="Dispensar aviso de instalação"
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-stone-500 hover:bg-stone-200/70 dark:text-stone-400 dark:hover:bg-stone-800 transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </section>

      <InstallGuideModal
        open={showGuide}
        isIOS={isIOS}
        isInAppBrowser={isInAppBrowser}
        onClose={() => setShowGuide(false)}
      />
    </>
  );
};
