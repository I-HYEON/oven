// 홈 화면 설치 권유: 아래에서 올라오는 카드 (모양은 앱 안 브라우저 안내 카드와 같다, 스타일도 같이 쓴다)
import { t } from '../i18n/index.js';
import { icons } from './icons.js';
import { installState, promptInstall } from '../pwa.js';
import { track } from '../analytics.js';

/**
 * @param {{ toast: (msg: string) => void, onClose: () => void }} o  onClose: 설치했거나 "다음에 할게요" (다시 띄우지 않는다)
 */
export function showInstallSheet(o) {
  if (document.querySelector('.inapp')) return;
  const ios = installState() === 'ios';
  const steps = [t('s.install.ios1', { icon: icons.share }), t('s.install.ios2', { icon: icons.addBox }), t('s.install.ios3')];
  const el = document.createElement('div');
  el.className = 'inapp install';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-labelledby', 'install-t');
  el.innerHTML = `
    <div class="inapp-card">
      <div class="install-art" aria-hidden="true">
        <span class="install-phone"><i></i><i></i><i></i><img src="./icons/icon-192.png" alt=""><i></i><i></i></span>
      </div>
      <h2 id="install-t">${t('inst.t')}</h2>
      <p class="inapp-d">${t('inst.d')}</p>
      ${ios
        ? `<ol class="install-steps">${steps.map((x) => `<li>${x}</li>`).join('')}</ol>`
        : `<button class="cta inapp-go" type="button" data-add>${t('s.install.row')}</button><p class="inapp-how" data-manual hidden>${t('s.install.manual')}</p>`}
      <button class="inapp-stay" type="button">${t('inst.later')}</button>
    </div>`;
  const appEl = document.querySelector('.app');
  appEl?.setAttribute('inert', '');
  document.body.append(el);
  requestAnimationFrame(() => el.classList.add('in'));
  const close = () => {
    el.classList.remove('in');
    appEl?.removeAttribute('inert');
    setTimeout(() => el.remove(), 320);
    o.onClose();
  };
  el.querySelector('.inapp-stay')?.addEventListener('click', () => { track('install_card', { action: 'later' }); close(); });
  el.querySelector('[data-add]')?.addEventListener('click', async () => {
    track('install_card', { action: 'add' });
    // 브라우저가 설치 창을 준비해 뒀으면 바로 띄우고, 아니면 메뉴에서 찾는 방법을 보여 준다
    if (installState() === 'prompt') {
      if (await promptInstall()) { o.toast(t('s.install.done')); close(); }
      return;
    }
    el.querySelector('[data-manual]')?.removeAttribute('hidden');
  });
  el.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
  el.tabIndex = -1;
  el.focus({ preventScroll: true });
}
