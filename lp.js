// 紹介ページの動き: ハンバーガーメニュー、カルーセル、モーダル
(function () {
  'use strict';

  // ---- ハンバーガーメニュー ----
  const burger = document.querySelector('.hamburger');
  const drawer = document.getElementById('drawer');
  const backdrop = document.querySelector('.drawer-backdrop');
  function setMenu(open) {
    burger.setAttribute('aria-expanded', String(open));
    burger.setAttribute('aria-label', open ? 'メニューを閉じる' : 'メニューを開く');
    drawer.hidden = !open;
    backdrop.hidden = !open;
    if (open) drawer.querySelector('a').focus();
  }
  burger.addEventListener('click', () => setMenu(burger.getAttribute('aria-expanded') !== 'true'));
  backdrop.addEventListener('click', () => setMenu(false));
  drawer.addEventListener('click', e => { if (e.target.closest('a')) setMenu(false); });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !drawer.hidden) { setMenu(false); burger.focus(); }
  });
  // PCの幅に広げたら閉じる
  window.matchMedia('(min-width: 900px)').addEventListener('change', e => { if (e.matches) setMenu(false); });

  // ---- カルーセル（最後の次は最初に戻る、ぐるっと一周する） ----
  // 前後に同じスライドの写しを並べておき、写しの所まで来たら本物の位置へ一瞬で戻す
  document.querySelectorAll('.carousel').forEach(carousel => {
    const track = carousel.querySelector('.carousel-track');
    const originals = Array.from(track.children);
    const n = originals.length;
    const dots = carousel.querySelector('.dots');

    const makeClone = slide => {
      const c = slide.cloneNode(true);
      c.setAttribute('aria-hidden', 'true');
      c.inert = true;
      c.classList.add('is-clone');
      return c;
    };
    originals.slice().reverse().forEach(sl => track.prepend(makeClone(sl)));
    originals.forEach(sl => track.append(makeClone(sl)));
    const all = Array.from(track.children); // 写し / 本物 / 写し の 3 組

    originals.forEach((sl, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'dot';
      b.setAttribute('aria-label', (i + 1) + '枚目: ' + sl.querySelector('h3').firstChild.textContent.trim());
      b.addEventListener('click', () => go(n + i));
      dots.appendChild(b);
    });

    const pos = i => all[i].offsetLeft - all[0].offsetLeft;
    function current() {
      const x = track.scrollLeft;
      let best = 0;
      for (let i = 1; i < all.length; i++) {
        if (Math.abs(pos(i) - x) < Math.abs(pos(best) - x)) best = i;
      }
      return best;
    }
    function jump(i) { // 動きなしで移動
      track.style.scrollBehavior = 'auto';
      track.scrollLeft = pos(i);
      requestAnimationFrame(() => { track.style.scrollBehavior = ''; });
    }
    function go(i) {
      track.scrollTo({ left: pos(Math.max(0, Math.min(all.length - 1, i))), behavior: reduceMotion() ? 'auto' : 'smooth' });
    }
    function reduceMotion() { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; }

    // 写しの上で止まったら、同じ見た目の本物の位置へ戻す
    function settle() {
      const c = current();
      if (c < n) jump(c + n);
      else if (c >= 2 * n) jump(c - n);
      updateDots();
    }
    function updateDots() {
      const k = current() % n;
      dots.querySelectorAll('.dot').forEach((d, i) => d.setAttribute('aria-current', String(i === k)));
    }

    carousel.querySelectorAll('[data-dir]').forEach(b => {
      b.addEventListener('click', () => go(current() + Number(b.dataset.dir)));
    });
    track.addEventListener('keydown', e => {
      if (e.key === 'ArrowRight') { e.preventDefault(); go(current() + 1); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); go(current() - 1); }
    });

    let timer = null;
    track.addEventListener('scroll', () => {
      requestAnimationFrame(updateDots);
      clearTimeout(timer);
      timer = setTimeout(settle, 140); // scrollend に対応していないブラウザ用
    }, { passive: true });
    if ('onscrollend' in window) track.addEventListener('scrollend', () => { clearTimeout(timer); settle(); });
    window.addEventListener('resize', () => jump(n + (current() % n)));

    jump(n);
    updateDots();
  });

  // ---- モーダル ----
  document.querySelectorAll('[data-open-modal]').forEach(btn => {
    btn.addEventListener('click', () => {
      const dlg = document.getElementById(btn.dataset.openModal);
      dlg.showModal();
      dlg.querySelector('[data-close-modal]').focus();
    });
  });
  document.querySelectorAll('dialog.modal').forEach(dlg => {
    dlg.addEventListener('click', e => {
      if (e.target === dlg || e.target.closest('[data-close-modal]')) dlg.close();
    });
  });
})();
