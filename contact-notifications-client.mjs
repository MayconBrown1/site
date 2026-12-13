const PATH = '/painel-mensagens.html';
const OWNER_UID = 'V2V9wAwTj9M29hO0wwblfZSLHCm2';

export function installContactNotificationControls({auth, onAuthStateChanged, endpoint, root}) {
  const toggle = root.querySelector('button');
  const status = root.querySelector('[role=status]');
  let registration;
  let vapidPublicKey;
  let user;
  root.hidden = true;

  const supported = () => Boolean(window.isSecureContext && 'serviceWorker' in navigator &&
    'Notification' in window && 'PushManager' in window);
  const signedIn = () => auth.currentUser?.uid === OWNER_UID &&
    auth.currentUser === user;
  const base = new URL(endpoint);
  if (base.protocol !== 'https:' || base.username || base.password) return;

  async function call(method, subscription) {
    if (!signedIn()) throw new Error('Sessão indisponível');
    const token = await user.getIdToken();
    if (!signedIn()) throw new Error('Sessão indisponível');
    const response = await fetch(new URL('/dispositivos', base), {
      method, credentials:'omit', redirect:'error',
      headers: {'Content-Type':'application/json', Authorization:'Bearer ' + token},
      body: JSON.stringify({subscription: method==='DELETE' ? {endpoint:subscription.endpoint} : subscription.toJSON()}),
      ...(typeof AbortSignal.timeout === 'function' ? {signal:AbortSignal.timeout(8000)} : {})
    });
    if (!response.ok) throw new Error('Serviço indisponível');
  }
  async function refresh() {
    const sub = await registration?.pushManager.getSubscription();
    toggle.textContent = sub ? 'Desativar notificações' : 'Ativar notificações';
    status.textContent = sub ? 'Notificações configuradas neste aparelho.' : '';
  }
  onAuthStateChanged(auth, async next => {
    user = next;
    root.hidden = !signedIn();
    toggle.disabled = true;
    if (root.hidden) return;
    if (!supported()) {
      status.textContent = /iPad|iPhone|iPod/i.test(navigator.userAgent)
        ? 'No iPhone, abra este painel pela Tela de Início para ativar os avisos.'
        : 'Este navegador não oferece notificações com o painel fechado.';
      return;
    }
    try {
      const ready = await fetch(new URL('/estado',base),{cache:'no-store',credentials:'omit'});
      if (!ready.ok) throw new Error('Serviço indisponível');
      const config = await ready.json();
      if (!config.ready || !/^[A-Za-z0-9_-]{87}$/.test(config.publicKey)) throw new Error('Configuração indisponível');
      vapidPublicKey = config.publicKey;
      registration = await navigator.serviceWorker.register('/contact-notifications-sw.js', {scope: PATH});
      await refresh();
      toggle.disabled = !signedIn();
    } catch {
      status.textContent = 'Não foi possível preparar as notificações neste aparelho.';
    }
  });
  toggle.addEventListener('click', async () => {
    if (!signedIn() || !registration) return;
    toggle.disabled = true;
    let newlyCreated;
    try {
      // Ask during this explicit click, before an asynchronous network operation.
      const permission = Notification.permission === 'default'
        ? await Notification.requestPermission() : Notification.permission;
      const active = await registration.pushManager.getSubscription();
      if (active) {
        await call('DELETE', active);
        await active.unsubscribe();
      } else {
        if (permission !== 'granted') {
          status.textContent = 'Permissão não concedida. Confira as permissões de notificações deste site.';
          return;
        }
        const raw = atob(vapidPublicKey.replace(/-/g,'+').replace(/_/g,'/'));
        newlyCreated = await registration.pushManager.subscribe({
          userVisibleOnly:true,
          applicationServerKey:Uint8Array.from(raw,c=>c.charCodeAt(0))
        });
        await call('POST', newlyCreated);
        newlyCreated = null;
      }
      await refresh();
    } catch {
      if (newlyCreated) await newlyCreated.unsubscribe().catch(() => {});
      status.textContent = 'Não consegui atualizar os avisos. Nenhuma mensagem do painel foi alterada.';
    } finally { toggle.disabled = !signedIn(); }
  });
}
