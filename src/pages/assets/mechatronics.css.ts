// The legacy workbench must stay usable without downloading Tailwind at runtime.
import css from '../../styles/mechatronics.css?inline';

export function GET() {
  return new Response(css, { headers: { 'Content-Type': 'text/css' } });
}
