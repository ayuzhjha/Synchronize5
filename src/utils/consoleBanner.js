/**
 * Prints a styled developer & repository banner to the browser DevTools console once per session.
 */
export function printConsoleBanner() {
  if (typeof window === 'undefined' || window.__syncConsoleBannerPrinted) return
  window.__syncConsoleBannerPrinted = true

  console.log(
    '%c SYNCHRONIZE 5.0 %c XIM UNIVERSITY · SCSE ',
    [
      'background: linear-gradient(135deg, #1b0508 0%, #5c0810 60%, #99111d 100%)',
      'color: #ffece8',
      'font-size: 26px',
      'font-weight: 900',
      'letter-spacing: 0.14em',
      'padding: 10px 18px',
      'border: 1px solid #ff3324',
      'border-right: none',
      'border-radius: 6px 0 0 6px',
      'text-shadow: 0 0 14px rgba(255, 45, 31, 0.85)',
      'font-family: "Orbitron", "Montserrat", sans-serif',
    ].join(';'),
    [
      'background: #0a060c',
      'color: #ff5b4a',
      'font-size: 13px',
      'font-weight: 800',
      'letter-spacing: 0.18em',
      'padding: 15px 14px 14px',
      'border: 1px solid #ff3324',
      'border-left: none',
      'border-radius: 0 6px 6px 0',
      'font-family: "JetBrains Mono", monospace',
    ].join(';'),
  )

  console.log(
    '%c⚡ CREATED & ENGINEERED BY AJ %c  React · Three.js · OGL · GSAP · Vite',
    [
      'background: #14070b',
      'color: #ffd166',
      'font-size: 15px',
      'font-weight: 900',
      'letter-spacing: 0.08em',
      'padding: 6px 12px',
      'border-left: 3px solid #ff3324',
      'border-radius: 4px 0 0 4px',
      'text-shadow: 0 0 10px rgba(255, 196, 70, 0.45)',
    ].join(';'),
    [
      'background: #0d0a12',
      'color: #a9b4c9',
      'font-size: 12px',
      'font-weight: 600',
      'padding: 7px 10px',
      'border-radius: 0 4px 4px 0',
      'font-family: "JetBrains Mono", monospace',
    ].join(';'),
  )

  console.log(
    '%c📦 GitHub Repo:%c https://github.com/ayuzhjha/Synchronize5\n%c🐞 Found an issue in the Upside Down?%c Report it here → https://github.com/ayuzhjha/Synchronize5/issues',
    'color: #ff5b4a; font-weight: 800; font-size: 12px;',
    'color: #e6edf7; font-size: 12px;',
    'color: #ffd166; font-weight: 800; font-size: 12px;',
    'color: #9fb3d1; font-size: 12px;',
  )
}
