import { useState } from 'react';
import { Download, MoreVertical, Share, Smartphone } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { Modal } from './Modal';

interface PWAInstallButtonProps {
  variant?: 'compact' | 'rail' | 'sheet';
  onInstalled?: () => void;
}

export function PWAInstallButton({ variant = 'compact', onInstalled }: PWAInstallButtonProps) {
  const { canPromptNative, isInstalled, isIOS, promptInstall } = usePWAInstall();
  const [guideOpen, setGuideOpen] = useState(false);

  if (isInstalled) return null;

  const handleClick = async () => {
    if (canPromptNative) {
      const outcome = await promptInstall();
      if (outcome === 'accepted') {
        onInstalled?.();
      }
      return;
    }
    setGuideOpen(true);
  };

  return (
    <>
      {variant === 'compact' && (
        <button
          type="button"
          onClick={handleClick}
          className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-full bg-[#181818] text-white text-xs font-semibold hover:bg-[#2B2B2B] active:scale-[0.97] transition-all whitespace-nowrap shrink-0 shadow-xs"
          aria-label="Install Alba Android App"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Install</span>
        </button>
      )}

      {variant === 'rail' && (
        <button
          type="button"
          onClick={handleClick}
          className="w-full flex items-center justify-center lg:justify-start gap-3 min-h-[46px] px-3.5 rounded-2xl bg-[#EAE5DC] text-[#181818] text-sm font-semibold hover:bg-[#DFD9CE] active:scale-[0.98] transition-all"
          title="Install Alba Android App"
        >
          <Smartphone className="w-5 h-5 shrink-0" />
          <span className="hidden lg:inline truncate">Install App</span>
        </button>
      )}

      {variant === 'sheet' && (
        <button
          type="button"
          onClick={handleClick}
          className="w-full flex items-center justify-between gap-3 p-4 rounded-2xl bg-[#181818] text-white active:scale-[0.98] transition-all"
        >
          <div className="flex items-center gap-3 text-left">
            <span className="w-10 h-10 rounded-xl bg-white/12 flex items-center justify-center shrink-0">
              <Smartphone className="w-5 h-5 text-[#E6C79C]" />
            </span>
            <div>
              <p className="text-sm font-semibold">Install Alba on Android</p>
              <p className="text-xs text-white/70">Full-screen app icon & offline support</p>
            </div>
          </div>
          <Download className="w-4 h-4 shrink-0 text-[#E6C79C]" />
        </button>
      )}

      <Modal
        open={guideOpen}
        title="Install Alba App"
        subtitle="Add Alba to your home screen for full-screen Android app mode"
        onClose={() => setGuideOpen(false)}
      >
        <div className="space-y-4">
          {isIOS ? (
            <ol className="space-y-3 text-sm text-[#3A3834]">
              <li className="flex items-start gap-3 p-3 rounded-2xl bg-[#F7F5F2]">
                <span className="w-6 h-6 rounded-full bg-[#181818] text-white text-xs font-semibold flex items-center justify-center shrink-0 mt-0.5">
                  1
                </span>
                <span>
                  Tap the <Share className="inline w-4 h-4 mx-0.5 align-text-bottom" />{' '}
                  <strong>Share</strong> button in Safari.
                </span>
              </li>
              <li className="flex items-start gap-3 p-3 rounded-2xl bg-[#F7F5F2]">
                <span className="w-6 h-6 rounded-full bg-[#181818] text-white text-xs font-semibold flex items-center justify-center shrink-0 mt-0.5">
                  2
                </span>
                <span>
                  Scroll down and tap <strong>Add to Home Screen</strong>, then tap{' '}
                  <strong>Add</strong>.
                </span>
              </li>
            </ol>
          ) : (
            <ol className="space-y-3 text-sm text-[#3A3834]">
              <li className="flex items-start gap-3 p-3 rounded-2xl bg-[#F7F5F2]">
                <span className="w-6 h-6 rounded-full bg-[#181818] text-white text-xs font-semibold flex items-center justify-center shrink-0 mt-0.5">
                  1
                </span>
                <span>
                  Open this app directly in <strong>Chrome on Android</strong> (or Edge/Chrome on
                  desktop).
                </span>
              </li>
              <li className="flex items-start gap-3 p-3 rounded-2xl bg-[#F7F5F2]">
                <span className="w-6 h-6 rounded-full bg-[#181818] text-white text-xs font-semibold flex items-center justify-center shrink-0 mt-0.5">
                  2
                </span>
                <span>
                  Tap the <MoreVertical className="inline w-4 h-4 mx-0.5 align-text-bottom" />{' '}
                  browser menu and choose <strong>Install app</strong> or{' '}
                  <strong>Add to Home screen</strong>.
                </span>
              </li>
              <li className="flex items-start gap-3 p-3 rounded-2xl bg-[#F7F5F2]">
                <span className="w-6 h-6 rounded-full bg-[#181818] text-white text-xs font-semibold flex items-center justify-center shrink-0 mt-0.5">
                  3
                </span>
                <span>
                  Alba launches full-screen from your Android app drawer and works offline with
                  cloud sync when online.
                </span>
              </li>
            </ol>
          )}
          <button
            type="button"
            onClick={() => setGuideOpen(false)}
            className="w-full min-h-[48px] rounded-2xl bg-[#181818] text-white text-sm font-semibold hover:bg-[#2B2B2B] active:scale-[0.98] transition-all"
          >
            Got it
          </button>
        </div>
      </Modal>
    </>
  );
}
