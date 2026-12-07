import * as React from 'react';
import { cn } from 'cn';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export interface HorizontalSliderProps {
  children: React.ReactNode;
  as?: 'div' | 'nav';
  ariaLabel?: string;
  className?: string;
  contentClassName?: string;
  fadeFromClassName?: string;
  scrollStep?: number;
  showSliderBar?: boolean;
}

export function HorizontalSlider({
  children,
  as = 'div',
  ariaLabel,
  className,
  contentClassName,
  fadeFromClassName = 'from-background',
  scrollStep,
  showSliderBar = true,
}: HorizontalSliderProps) {
  const scrollContainerRef = React.useRef<HTMLElement | null>(null);
  const [hasOverflow, setHasOverflow] = React.useState(false);
  const [canScrollLeft, setCanScrollLeft] = React.useState(false);
  const [canScrollRight, setCanScrollRight] = React.useState(false);
  const [scrollProgress, setScrollProgress] = React.useState(0);
  const [thumbWidthPercent, setThumbWidthPercent] = React.useState(100);

  const updateScrollState = React.useCallback(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const tolerance = 2;
    const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
    const overflow = maxScroll > tolerance;

    setHasOverflow(overflow);
    setCanScrollLeft(overflow && el.scrollLeft > tolerance);
    setCanScrollRight(overflow && el.scrollLeft < maxScroll - tolerance);
    setScrollProgress(overflow ? Math.min(100, Math.max(0, (el.scrollLeft / maxScroll) * 100)) : 0);
    setThumbWidthPercent(
      overflow ? Math.max(18, Math.min(100, (el.clientWidth / el.scrollWidth) * 100)) : 100
    );
  }, []);

  React.useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;

    updateScrollState();

    const handleScroll = () => updateScrollState();
    el.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('resize', updateScrollState);

    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => updateScrollState());
      resizeObserver.observe(el);
      Array.from(el.children).forEach((child) => resizeObserver?.observe(child));
    }

    return () => {
      el.removeEventListener('scroll', handleScroll);
      window.removeEventListener('resize', updateScrollState);
      resizeObserver?.disconnect();
    };
  }, [updateScrollState, children]);

  const handleSlide = (direction: 'left' | 'right') => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const distance = scrollStep ?? Math.max(200, Math.round(el.clientWidth * 0.65));
    el.scrollBy({
      left: direction === 'left' ? -distance : distance,
      behavior: 'smooth',
    });
  };

  const handleRangeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const maxScroll = el.scrollWidth - el.clientWidth;
    if (maxScroll <= 0) return;
    const nextPercent = Number(e.target.value);
    setScrollProgress(nextPercent);
    el.scrollTo({
      left: (nextPercent / 100) * maxScroll,
      behavior: 'auto',
    });
  };

  const ContainerTag = as;
  const thumbLeftPercent = (scrollProgress / 100) * (100 - thumbWidthPercent);

  return (
    <div className={cn('space-y-1.5 min-w-0', className)}>
      <div className="relative group/slider min-w-0">
        {canScrollLeft && (
          <div
            className={cn(
              'pointer-events-none absolute inset-y-0 left-0 z-10 flex items-center pr-6 bg-gradient-to-r via-background/80 to-transparent',
              fadeFromClassName
            )}
          >
            <button
              type="button"
              onClick={() => handleSlide('left')}
              aria-label="Défiler vers la gauche"
              className="pointer-events-auto size-7 rounded-full border border-border/80 bg-background/95 hover:bg-muted text-foreground shadow-sm flex items-center justify-center transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <ChevronLeft className="size-4" />
            </button>
          </div>
        )}

        <ContainerTag
          ref={(node: HTMLElement | null) => {
            scrollContainerRef.current = node;
          }}
          aria-label={ariaLabel}
          className={cn('overflow-x-auto scroll-smooth no-scrollbar', contentClassName)}
        >
          {children}
        </ContainerTag>

        {canScrollRight && (
          <div
            className={cn(
              'pointer-events-none absolute inset-y-0 right-0 z-10 flex items-center pl-6 bg-gradient-to-l via-background/80 to-transparent',
              fadeFromClassName
            )}
          >
            <button
              type="button"
              onClick={() => handleSlide('right')}
              aria-label="Défiler vers la droite"
              className="pointer-events-auto size-7 rounded-full border border-border/80 bg-background/95 hover:bg-muted text-foreground shadow-sm flex items-center justify-center transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <ChevronRight className="size-4" />
            </button>
          </div>
        )}
      </div>

      {showSliderBar && hasOverflow && (
        <div className="relative h-3.5 flex items-center group/range px-0.5">
          <div className="relative w-full h-1.5 rounded-full bg-muted overflow-hidden">
            <div
              className="absolute inset-y-0 rounded-full bg-foreground/25 group-hover/range:bg-primary/65 transition-colors"
              style={{
                width: `${thumbWidthPercent}%`,
                left: `${thumbLeftPercent}%`,
              }}
            />
          </div>
          <input
            type="range"
            min={0}
            max={100}
            step={0.5}
            value={scrollProgress}
            onChange={handleRangeChange}
            aria-label={
              ariaLabel ? `Curseur de défilement — ${ariaLabel}` : 'Curseur de défilement'
            }
            className="absolute inset-0 w-full h-full opacity-0 cursor-grab active:cursor-grabbing"
          />
        </div>
      )}
    </div>
  );
}
