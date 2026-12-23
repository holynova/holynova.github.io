/* Portfolio card media: one active preview, no initial video requests,
 * no third-party iframe, and a static poster remains the project link. */
(function () {
  'use strict';
  let active = null;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)');
  const observer = typeof IntersectionObserver === 'function' ? new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (active?.stage === entry.target && !entry.isIntersecting) active.close();
    });
  }, { threshold: 0.08 }) : null;

  function close() {
    active?.close();
  }

  document.addEventListener('visibilitychange', () => { if (document.hidden) close(); });
  document.addEventListener('keydown', event => { if (event.key === 'Escape') close(); });
  reducedMotion.addEventListener('change', close);
  // Browsers without IntersectionObserver retain explicit click previews, but
  // still release them when the card scrolls away.
  if (!observer) window.addEventListener('scroll', () => {
    if (!active) return;
    const rect = active.stage.getBoundingClientRect();
    if (rect.bottom <= 0 || rect.top >= innerHeight) close();
  }, { passive: true });

  function sameOriginPath(path, prefix) {
    // Only repository-owned relative assets, not external or arbitrary HTML.
    return typeof path === 'string' && path.startsWith(prefix + '/') &&
      /^[\w./-]+$/.test(path) && !path.split('/').includes('..') ? path : '';
  }

  function setPortrait(stage, width, height) {
    if (width > 0 && height > 0) {
      stage.classList.toggle('media-portrait', height > width);
      stage.closest('.detail-card')?.classList.toggle('has-portrait-media', height > width);
      stage.classList.toggle('media-long', height > width * 3);
    }
  }

  function sizePoster(stage, media) {
    setPortrait(stage, Number(media?.width), Number(media?.height));
    const image = stage.querySelector('.card-demo-image');
    if (!image) return;
    // Metadata reserves height before lazy posters load. New or changed posters
    // still work without catalog dimensions.
    const update = () => {
      setPortrait(stage, image.naturalWidth, image.naturalHeight);
    };
    image.addEventListener('load', update);
    if (image.complete) update();
  }

  function previewButton(stage, text, title) {
    const button = document.createElement('button');
    button.className = 'card-preview-button';
    button.type = 'button';
    button.textContent = text;
    button.setAttribute('aria-label', title);
    button.setAttribute('aria-pressed', 'false');
    stage.append(button);
    return button;
  }

  function mountVideo(stage, cfg, t, title) {
    const src = sameOriginPath(cfg.src, 'previews');
    if (!src || !src.endsWith('.mp4')) return;
    const button = previewButton(stage, t('previewPlay'), t('previewPlayLabel', { name: title }));
    let video = null, token = 0, manual = false, manualPause = false, failed = false;
    const posterLink = stage.querySelector('.card-image-link');
    const label = (playing, error = false) => {
      button.textContent = t(error ? 'previewUnavailable' : playing ? 'previewPause' : 'previewPlay');
      button.setAttribute('aria-label', t(error ? 'previewUnavailableLabel' : playing ? 'previewPauseLabel' : 'previewPlayLabel', { name: title }));
      button.setAttribute('aria-pressed', String(playing));
      stage.classList.toggle('media-playing', playing);
    };
    function dispose() {
      token++;
      if (video) {
        video.pause();
        video.removeAttribute('src');
        video.load();
        video.remove();
        video = null;
      }
      if (active?.stage === stage) active = null;
      stage.classList.remove('media-preview-open');
      manual = false;
      label(false, failed);
    }
    function fail() {
      failed = true;
      dispose();
      button.disabled = true;
    }
    async function play(explicit) {
      if (failed || (video && !video.paused)) return;
      if (active?.stage !== stage) close();
      if (explicit) manual = true;
      if (!video) {
        video = document.createElement('video');
        video.className = 'card-preview-video';
        video.muted = true;
        video.defaultMuted = true;
        video.loop = true;
        video.playsInline = true;
        video.setAttribute('playsinline', '');
        video.preload = 'none';
        video.setAttribute('aria-hidden', 'true');
        video.addEventListener('error', fail, { once: true });
        stage.append(video);
        video.src = src;
      }
      active = { stage, close: dispose };
      const attempt = ++token;
      try {
        await video.play();
        if (token !== attempt || !video) return;
        stage.classList.add('media-preview-open');
        label(true);
      } catch {
        if (token !== attempt) return;
        // Autoplay can be denied. Restore the poster and let the user click.
        dispose();
      }
    }
    button.addEventListener('click', () => {
      if (failed) return;
      if (video && !video.paused) {
        manualPause = true;
        dispose();
      } else {
        manualPause = false;
        play(true);
      }
    });
    stage.addEventListener('pointerover', event => {
      if (event.pointerType !== 'mouse' || !finePointer.matches ||
          reducedMotion.matches || navigator.connection?.saveData ||
          manualPause || stage.contains(event.relatedTarget) ||
          event.target.closest('button') || !posterLink?.contains(event.target)) return;
      play(false);
    });
    stage.addEventListener('pointerleave', () => {
      manualPause = false;
      if (active?.stage === stage && !manual) dispose();
    });
    observer?.observe(stage);
  }

  function mountFallingText(stage, t, title) {
    const button = previewButton(stage, t('previewTry'), t('previewTryLabel', { name: title }));
    let panel = null, raf = 0, pieces = [], last = 0;
    function stop() {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    }
    function dispose() {
      stop();
      const focusWasInside = panel?.contains(document.activeElement);
      panel?.remove();
      panel = null;
      pieces = [];
      stage.classList.remove('media-preview-open');
      button.hidden = false;
      button.setAttribute('aria-pressed', 'false');
      if (focusWasInside && button.isConnected) button.focus({ preventScroll: true });
      if (active?.stage === stage) active = null;
    }
    function reset() {
      stop();
      pieces.forEach(p => {
        p.x = p.y = p.angle = p.vy = 0;
        p.el.style.transform = '';
      });
      panel.classList.remove('is-falling');
    }
    function launch() {
      if (!panel) return;
      reset();
      panel.classList.add('is-falling');
      const bounds = panel.querySelector('.card-mini-stage').getBoundingClientRect();
      pieces.forEach((p, i) => {
        const r = p.el.getBoundingClientRect();
        p.floor = Math.max(0, bounds.bottom - r.bottom - 12);
        p.vx = ((i * 73 % 7) - 3) * 22;
        p.spin = ((i * 17 % 11) - 5) * 0.7;
        p.vy = -18 - (i % 4) * 10;
        p.left = bounds.left - r.left;
        p.right = bounds.right - r.right;
      });
      if (reducedMotion.matches) {
        pieces.forEach(p => { p.el.style.transform = 'translateY(' + p.floor + 'px)'; });
        return;
      }
      last = performance.now();
      let elapsed = 0;
      function step(now) {
        if (!panel) return;
        const dt = Math.min(0.033, (now - last) / 1000);
        last = now;
        elapsed += dt;
        pieces.forEach(p => {
          p.vy += 530 * dt;
          p.y += p.vy * dt;
          p.x += p.vx * dt;
          p.angle += p.spin * dt * 30;
          if (p.y >= p.floor) {
            p.y = p.floor;
            p.vy = Math.abs(p.vy) > 36 ? -p.vy * .26 : 0;
            p.vx *= .77;
            p.spin *= .7;
          }
          if (p.x < p.left || p.x > p.right) {
            p.x = Math.max(p.left, Math.min(p.right, p.x)); p.vx *= -.5;
          }
          p.el.style.transform = 'translate(' + p.x.toFixed(1) + 'px,' + p.y.toFixed(1) + 'px) rotate(' + p.angle.toFixed(1) + 'deg)';
        });
        if (elapsed < 3) raf = requestAnimationFrame(step);
        else raf = 0;
      }
      raf = requestAnimationFrame(step);
    }
    button.addEventListener('click', () => {
      close();
      panel = document.createElement('div');
      panel.className = 'card-mini-preview';
      const canvas = document.createElement('div');
      canvas.className = 'card-mini-stage';
      const words = document.createElement('div');
      words.className = 'card-mini-words';
      words.setAttribute('aria-label', t('miniLineOne') + ' ' + t('miniLineTwo'));
      [t('miniLineOne'), t('miniLineTwo')].forEach(line => {
        const row = document.createElement('div');
        Array.from(line).forEach(char => {
          const letter = document.createElement('span');
          letter.setAttribute('aria-hidden', 'true');
          letter.textContent = char === ' ' ? '\u00a0' : char;
          row.append(letter);
          pieces.push({ el: letter, x: 0, y: 0, angle: 0, vy: 0 });
        });
        words.append(row);
      });
      canvas.append(words);
      const controls = document.createElement('div');
      controls.className = 'card-mini-controls';
      const tag = document.createElement('span');
      tag.textContent = t('miniLabel');
      const drop = document.createElement('button');
      drop.type = 'button'; drop.textContent = t('miniDrop'); drop.addEventListener('click', launch);
      const restart = document.createElement('button');
      restart.type = 'button'; restart.textContent = t('miniReset'); restart.addEventListener('click', reset);
      const exit = document.createElement('button');
      exit.type = 'button'; exit.textContent = '×'; exit.setAttribute('aria-label', t('miniClose'));
      exit.addEventListener('click', () => { dispose(); button.focus(); });
      controls.append(tag, drop, restart, exit);
      panel.append(canvas, controls);
      stage.append(panel);
      button.hidden = true;
      button.setAttribute('aria-pressed', 'true');
      stage.classList.add('media-preview-open');
      active = { stage, close: dispose };
      drop.focus({ preventScroll: true });
    });
    observer?.observe(stage);
  }

  function mount(card, repo, t, title) {
    const stage = card.querySelector('.card-media-box');
    if (!stage) return;
    sizePoster(stage, repo.media);
    const cfg = repo.media?.preview;
    if (cfg?.type === 'video') mountVideo(stage, cfg, t, title);
    if (cfg?.type === 'interactive' && cfg.id === 'falling-text') mountFallingText(stage, t, title);
  }

  function clear(grid) {
    if (active && grid.contains(active.stage)) close();
    grid.querySelectorAll('.card-media-box').forEach(stage => observer?.unobserve(stage));
  }

  window.PortfolioMedia = { mount, clear, sameOriginPath };
})();
