/// <reference types="vite-plugin-pwa/client" />
import { useEffect, useState } from 'react';

interface InstallPrompt extends Event {
  prompt: () => Promise<unknown>;
}

export function usePwa() {
  const [invite, setInvite] = useState<InstallPrompt>();
  const [update, setUpdate] = useState<() => void>();
  useEffect(() => {
    const offer = (e: Event) => {
      e.preventDefault();
      setInvite(e as InstallPrompt);
    };
    const clear = () => setInvite(undefined);
    window.addEventListener('beforeinstallprompt', offer);
    window.addEventListener('appinstalled', clear);
    let timer: number | undefined;
    let accepted = false;
    if (import.meta.env.PROD && 'serviceWorker' in navigator) {
      void import('virtual:pwa-register')
        .then(({ registerSW }) => {
          const activate = registerSW({
            onNeedRefresh() {
              setUpdate(() => () => {
                accepted = true;
                void activate();
              });
            },
            // A different tab can accept an update while this one contains an unfinished form.
            onNeedReload() {
              if (accepted) location.reload();
            },
            onRegisteredSW(_, registration) {
              if (!registration) return;
              timer = window.setInterval(
                () => {
                  if (navigator.onLine && !registration.installing) void registration.update().catch(() => {});
                },
                60 * 60 * 1000,
              );
            },
          });
        })
        .catch(() => {
          /* Online planning also works without a service worker. */
        });
    }
    return () => {
      window.removeEventListener('beforeinstallprompt', offer);
      window.removeEventListener('appinstalled', clear);
      clearInterval(timer);
    };
  }, []);
  return {
    install:
      invite &&
      (() => {
        setInvite(undefined);
        void invite.prompt();
      }),
    update,
  };
}
