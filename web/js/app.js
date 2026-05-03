/* ============================================
   Super Mario Phoenix — UI behavior
   Header scroll, mobile menu, scroll reveal
   ============================================ */
(function () {
  'use strict';

  // -------- Year in footer --------
  const yearEl = document.getElementById('year');
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  // -------- Header scroll state --------
  const header = document.getElementById('siteHeader');
  let ticking = false;
  function onScroll() {
    if (!ticking) {
      window.requestAnimationFrame(() => {
        if (header) {
          header.classList.toggle('scrolled', window.scrollY > 12);
        }
        ticking = false;
      });
      ticking = true;
    }
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // -------- Mobile nav --------
  const toggle = document.getElementById('navToggle');
  const links = document.getElementById('navLinks');
  if (toggle && links) {
    toggle.addEventListener('click', () => {
      const open = links.classList.toggle('open');
      toggle.classList.toggle('open', open);
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    links.querySelectorAll('a').forEach((a) =>
      a.addEventListener('click', () => {
        links.classList.remove('open');
        toggle.classList.remove('open');
        toggle.setAttribute('aria-expanded', 'false');
      })
    );
    // close on outside click
    document.addEventListener('click', (e) => {
      if (!links.contains(e.target) && !toggle.contains(e.target)) {
        links.classList.remove('open');
        toggle.classList.remove('open');
      }
    });
  }

  // -------- Scroll reveal (IntersectionObserver) --------
  const targets = document.querySelectorAll('.card, .char-card, .dl-card, .cred-block, .section-title, .section-sub');
  targets.forEach((t) => t.classList.add('reveal'));

  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add('in');
            io.unobserve(e.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: '0px 0px -40px 0px' }
    );
    targets.forEach((t) => io.observe(t));
  } else {
    targets.forEach((t) => t.classList.add('in'));
  }

  // -------- Smooth click sound on primary buttons --------
  let selectAudio;
  const playSelect = () => {
    try {
      if (!selectAudio) {
        selectAudio = new Audio('/assets/audio/select.wav');
        selectAudio.volume = 0.35;
      }
      selectAudio.currentTime = 0;
      selectAudio.play().catch(() => {});
    } catch (_) {}
  };
  document.querySelectorAll('.btn, .nav-links a.cta-link').forEach((b) => {
    b.addEventListener('click', playSelect);
  });

  // -------- Character card pop on tap --------
  document.querySelectorAll('.char-card').forEach((c) => {
    c.addEventListener('click', () => {
      c.style.transform = 'translateY(-12px) scale(1.03)';
      setTimeout(() => (c.style.transform = ''), 220);
    });
  });
})();
