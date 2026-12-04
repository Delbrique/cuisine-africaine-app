// src/components/IntroSplash.js
// Intro au lancement : une braise traverse « Libiyo » et allume les lettres une à une
// (« light sweep »). Jouée une fois par chargement de page, par-dessus l'app qui charge derrière.
// Animations : Web Animations API (element.animate), transform + opacity (+ lueur des lettres).
import React, { useEffect, useLayoutEffect, useRef } from 'react';
import { Box } from '@mui/material';
import { patternBg } from './ui/Logo';

const LETTRES = [
  { c: 'L' }, { c: 'i' }, { c: 'b' }, { c: 'i' },
  { c: 'y', yo: true }, { c: 'o', yo: true },
];
const EASE = 'cubic-bezier(.22,.61,.36,1)'; // ease-out
const FOND = '#1F1410';

// Chorégraphie (ms depuis l'ouverture)
const T = {
  fantome: [300, 400], // lettres 0 → 0.12
  braise: [700, 1200], // traversée
  logo: [1900, 400],
  slogan: [2000, 400],
  sortie: [3000, 400],
};

export default function IntroSplash({ onDone }) {
  const rootRef = useRef(null);
  const motRef = useRef(null);
  const lettresRef = useRef([]);
  const braiseRef = useRef(null);
  const logoRef = useRef(null);
  const sloganRef = useRef(null);
  const annule = useRef(false); // démonté : plus rien ne doit démarrer
  const termine = useRef(false); // onDone déjà appelé
  const sortie = useRef(null); // animation de fondu final
  const anims = useRef([]);
  const timers = useRef([]);
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;

  const animer = (el, keyframes, options) => {
    if (!el?.animate) return null;
    const a = el.animate(keyframes, { fill: 'both', easing: EASE, ...options });
    anims.current.push(a);
    return a;
  };

  const fin = () => {
    if (termine.current || annule.current) return;
    termine.current = true;
    onDoneRef.current?.();
  };

  /** (Re)programme le fondu final ; un nouvel appel remplace le précédent (tap = sortie immédiate). */
  const terminer = (duree = 400, delai = 0) => {
    sortie.current?.cancel();
    const root = rootRef.current;
    const depart = root ? Number(getComputedStyle(root).opacity) : 1;
    const a = animer(root, [{ opacity: depart }, { opacity: 0 }], { duration: duree, delay: delai });
    sortie.current = a;
    if (a) a.onfinish = fin;
    else timers.current.push(setTimeout(fin, duree + delai));
  };

  // Barre d'état sombre pendant l'intro ; la valeur d'origine revient à la fin.
  useEffect(() => {
    const metas = [...document.querySelectorAll('meta[name="theme-color"]')];
    const avant = metas.map((m) => m.getAttribute('content'));
    metas.forEach((m) => m.setAttribute('content', FOND));
    document.documentElement.classList.remove('booting'); // fin de l'écran de démarrage de index.html
    return () => metas.forEach((m, i) => m.setAttribute('content', avant[i]));
  }, []);

  useLayoutEffect(() => {
    annule.current = false;
    termine.current = false;
    const lettres = lettresRef.current.filter(Boolean);
    const reduit = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (reduit) {
      // Mouvement réduit : tout s'affiche directement, 1 s, puis fondu de 300 ms.
      [...lettres, logoRef.current, sloganRef.current].forEach((el) => el && (el.style.opacity = 1));
      terminer(300, 1000);
    } else {
      const t0 = performance.now();
      // 2. Lettres « fantômes »
      lettres.forEach((el) => animer(el, [{ opacity: 0 }, { opacity: 0.12 }], { delay: T.fantome[0], duration: T.fantome[1] }));
      // 4–5. Logo puis slogan
      animer(logoRef.current, [{ opacity: 0, transform: 'scale(.85)' }, { opacity: 1, transform: 'scale(1)' }], { delay: T.logo[0], duration: T.logo[1] });
      animer(sloganRef.current, [{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'translateY(0)' }], { delay: T.slogan[0], duration: T.slogan[1] });
      // 7. Sortie
      terminer(T.sortie[1], T.sortie[0]);

      // 3. Braise : positions mesurées une fois la police chargée (ou au plus tard à 600 ms).
      const mesurerEtLancer = () => {
        if (annule.current || termine.current || !motRef.current) return;
        const ref = motRef.current.getBoundingClientRect();
        const pos = lettres.map((el) => {
          const r = el.getBoundingClientRect();
          return { gauche: r.left - ref.left, centre: r.left - ref.left + r.width / 2, droite: r.right - ref.left };
        });
        if (!pos.length) return;
        const x0 = pos[0].gauche - 12;
        const x1 = pos[pos.length - 1].droite + 12;
        const ecoule = performance.now() - t0;
        const debut = Math.max(0, T.braise[0] - ecoule);
        const duree = T.braise[1];

        const braise = braiseRef.current;
        animer(braise, [{ transform: `translateX(${x0}px)` }, { transform: `translateX(${x1}px)` }], { delay: debut, duration: duree, easing: 'linear' });
        animer(braise, [{ opacity: 0 }, { opacity: 1, offset: 0.08 }, { opacity: 1, offset: 0.9 }, { opacity: 0 }], { delay: debut, duration: duree + 200, easing: 'linear' });

        // Chaque lettre s'allume quand la braise passe sur elle.
        lettres.forEach((el, i) => {
          const t = debut + (duree * (pos[i].centre - x0)) / (x1 - x0);
          const lueur = LETTRES[i].yo ? '#FFC857' : '#C2461A';
          animer(el, [{ opacity: 0.12 }, { opacity: 1 }], { delay: t, duration: 150 });
          animer(el, [{ textShadow: `0 0 14px ${lueur}` }, { textShadow: '0 0 0 rgba(194,70,26,0)' }], { delay: t, duration: 400, fill: 'forwards' });
        });
      };
      const pret = document.fonts?.ready || Promise.resolve();
      let lance = false;
      const lancer = () => { if (!lance) { lance = true; mesurerEtLancer(); } };
      pret.then(lancer);
      timers.current.push(setTimeout(lancer, 600));
    }

    return () => {
      // Démontage (et double montage du StrictMode en développement) : on arrête tout.
      anims.current.forEach((a) => a.cancel());
      anims.current = [];
      timers.current.forEach(clearTimeout);
      timers.current = [];
      sortie.current = null;
      annule.current = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <Box
      ref={rootRef}
      // Tap / clic : on passe l'intro (fondu immédiat).
      onClick={() => terminer(250)}
      role="presentation"
      sx={{
        position: 'fixed', inset: 0, zIndex: 2100, cursor: 'pointer', userSelect: 'none',
        display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 2.5,
        background: `${patternBg('#F2A93B', 0.06)}, radial-gradient(circle at 50% 45%, rgba(194,70,26,0.22), transparent 60%), radial-gradient(circle at 50% 45%, #2E211A 0%, ${FOND} 55%, #120C09 100%)`,
        WebkitTapHighlightColor: 'transparent',
      }}
    >
      <Box
        ref={logoRef}
        component="img"
        src={`${process.env.PUBLIC_URL}/logo.svg`}
        alt=""
        sx={{ width: 72, height: 72, opacity: 0, filter: 'drop-shadow(0 6px 14px rgba(169,55,15,.28))' }}
      />

      <Box
        ref={motRef}
        role="img"
        aria-label="Libiyo"
        sx={{
          position: 'relative', whiteSpace: 'nowrap', lineHeight: 1.05,
          fontFamily: '"Fraunces Variable", Georgia, serif', fontWeight: 700,
          fontSize: 'clamp(40px, 12vw, 56px)', letterSpacing: '0.02em', color: '#FFF3E0',
        }}
      >
        {LETTRES.map(({ c, yo }, i) => (
          <Box
            key={i}
            component="span"
            aria-hidden
            ref={(el) => { lettresRef.current[i] = el; }}
            sx={{ display: 'inline-block', opacity: 0, ...(yo && { fontStyle: 'italic', color: '#FFC857' }) }}
          >
            {c}
          </Box>
        ))}

        {/* Braise + traînée */}
        <Box
          ref={braiseRef}
          aria-hidden
          sx={{ position: 'absolute', left: 0, top: '58%', width: 0, height: 0, opacity: 0, pointerEvents: 'none' }}
        >
          <Box sx={{ position: 'absolute', right: 2, top: -1, width: 40, height: 2, borderRadius: 2, background: 'linear-gradient(to left, #FF8A4C, transparent)' }} />
          <Box
            sx={{
              position: 'absolute', left: -4, top: -4, width: 8, height: 8, borderRadius: '50%', background: '#FFE2B0',
              boxShadow: '0 0 10px 3px #FFC857, 0 0 22px 8px rgba(194,70,26,.7)',
            }}
          />
        </Box>
      </Box>

      <Box
        ref={sloganRef}
        sx={{
          opacity: 0, maxWidth: 280, textAlign: 'center', textTransform: 'uppercase',
          fontFamily: '"Plus Jakarta Sans Variable", system-ui, sans-serif', fontSize: 11, fontWeight: 600,
          letterSpacing: '0.22em', lineHeight: 1.6, color: 'rgba(255,243,224,0.6)',
        }}
      >
        Le carnet de cuisine de la famille africaine
      </Box>
    </Box>
  );
}
