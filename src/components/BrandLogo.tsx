import logoBranca from '../assets/brand/logo-doctor-agua-branca.png';
import logoColorida from '../assets/brand/logo-doctor-agua-colorida.png';

interface BrandLogoProps {
  /**
   * 'dark'  → fundo escuro (usa a logomarca branca)
   * 'light' → fundo claro (usa a logomarca colorida)
   */
  background?: 'dark' | 'light';
  className?: string;
}

export default function BrandLogo({ background = 'light', className = 'h-10 w-auto' }: BrandLogoProps) {
  return (
    <img
      src={background === 'dark' ? logoBranca : logoColorida}
      alt="Doctor Água"
      className={`select-none object-contain ${className}`}
      draggable={false}
    />
  );
}
