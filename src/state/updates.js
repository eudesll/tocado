/* updates.js — Service worker e aviso de versão nova.
 * Quando uma publicação nova é baixada, mostramos "Atualizar" em vez de
 * trocar o código sozinho no meio de um ensaio. */
import { useEffect, useState } from 'react';

export function useAppUpdate() {
  const [waiting, setWaiting] = useState(null);

  useEffect(() => {
    if (!import.meta.env.PROD || !('serviceWorker' in navigator) || !/^https?:$/.test(location.protocol)) return undefined;
    let reloading = false;
    const onController = () => {
      if (reloading) return;
      reloading = true;
      window.location.reload();
    };
    navigator.serviceWorker.addEventListener('controllerchange', onController);

    navigator.serviceWorker.register('./sw.js').then((reg) => {
      const track = (worker) => {
        if (!worker) return;
        worker.addEventListener('statechange', () => {
          // "installed" com um controlador ativo = há uma versão nova esperando.
          if (worker.state === 'installed' && navigator.serviceWorker.controller) setWaiting(worker);
        });
      };
      if (reg.waiting && navigator.serviceWorker.controller) setWaiting(reg.waiting);
      reg.addEventListener('updatefound', () => track(reg.installing));
      // Confere se há publicação nova ao voltar para o app.
      const check = () => { if (document.visibilityState === 'visible') reg.update().catch(() => {}); };
      document.addEventListener('visibilitychange', check);
    }).catch((err) => console.warn('Service worker não registrado:', err.message));

    return () => navigator.serviceWorker.removeEventListener('controllerchange', onController);
  }, []);

  const apply = () => { if (waiting) waiting.postMessage({ type: 'SKIP_WAITING' }); };
  return { available: !!waiting, apply, dismiss: () => setWaiting(null) };
}
