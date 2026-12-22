/** Isotipo de SoftMed: el trazo del pulso dibuja una M y termina en un punto, como un fonendoscopio. */
export function Isotipo() {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="9" fill="var(--marino)" />
      <path d="M6.5 21.5h2.6L12.4 10l4 9.4L20.4 10l2.4 8.2" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="23.6" cy="22.2" r="2.5" fill="var(--verde)" />
    </svg>
  );
}

export function Logo() {
  return <span className="marca"><Isotipo />SoftMed</span>;
}
