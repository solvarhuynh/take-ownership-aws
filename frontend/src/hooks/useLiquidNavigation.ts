import { useLayoutEffect, useRef } from 'react';

const TARGET = '[data-liquid-target]';

/** One decorative lens follows native links/buttons without changing their behavior. */
export function useLiquidNavigation(routeKey: string) {
  const headerRef = useRef<HTMLElement>(null);
  const lensRef = useRef<HTMLSpanElement>(null);
  const refreshRef = useRef<(() => void) | null>(null);

  useLayoutEffect(() => {
    const header = headerRef.current;
    const lens = lensRef.current;
    // Keep the normal active styles in environments without browser animation APIs.
    if (!header || !lens || !window.matchMedia || !lens.animate) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let animation: Animation | null = null;
    let hovered: HTMLElement | null = null;
    let current: HTMLElement | null = null;
    let frame = 0;

    const targetFrom = (node: EventTarget | null) => {
      const target = node instanceof Element ? node.closest<HTMLElement>(TARGET) : null;
      return target && header.contains(target) ? target : null;
    };
    const restingTarget = () => targetFrom(document.activeElement)
      ?? (hovered && header.contains(hovered) ? hovered : null)
      ?? header.querySelector<HTMLElement>(`${TARGET}[aria-current="page"]`);

    const moveTo = (target: HTMLElement | null, animate = true) => {
      current?.removeAttribute('data-liquid-highlighted');
      current = target;
      if (!target) {
        header.removeAttribute('data-liquid-visible');
        animation?.cancel();
        return;
      }

      const host = header.getBoundingClientRect();
      const next = target.getBoundingClientRect();
      if (!next.width || !next.height) return;
      const previous = lens.getBoundingClientRect();
      const wasVisible = header.hasAttribute('data-liquid-visible');
      animation?.cancel();

      // Read geometry once per target change; animate only the decorative transform.
      const x = next.left - host.left - 2;
      const y = next.top - host.top - 2;
      const width = next.width + 4;
      const height = next.height + 4;
      const transform = (cx: number, cy: number, w: number, h: number) =>
        `translate3d(${cx - w / 2}px, ${cy - h / 2}px, 0) scale(${w / width}, ${h / height})`;
      const endX = x + width / 2;
      const endY = y + height / 2;
      const endTransform = transform(endX, endY, width, height);
      lens.style.width = `${width}px`;
      lens.style.height = `${height}px`;
      lens.style.transform = endTransform;
      target.setAttribute('data-liquid-highlighted', '');
      header.setAttribute('data-liquid-visible', '');

      if (!animate || !wasVisible || reducedMotion.matches) return;
      const startX = previous.left - host.left + previous.width / 2;
      const startY = previous.top - host.top + previous.height / 2;
      const dx = endX - startX;
      const dy = endY - startY;
      const distance = Math.hypot(dx, dy);
      if (distance < 1 && Math.abs(previous.width - width) < 1) return;
      const horizontal = Math.abs(dx) >= Math.abs(dy);
      const stretch = Math.min(0.3, distance / 650);
      const middleWidth = (previous.width + width) / 2 * (horizontal ? 1 + stretch : 0.92);
      const middleHeight = (previous.height + height) / 2 * (horizontal ? 0.86 : 1 + stretch);

      // A brief stretch and recoil gives the lens the surface tension of a water drop.
      // On interruption, `previous` is the on-screen frame, so rapid changes stay continuous.
      animation = lens.animate([
        { transform: transform(startX, startY, previous.width, previous.height) },
        { offset: 0.44, transform: transform(startX + dx * 0.62, startY + dy * 0.62, middleWidth, middleHeight) },
        { offset: 0.76, transform: transform(endX + Math.sign(dx) * 2, endY + Math.sign(dy) * 2, width * 0.97, height * 1.04) },
        { transform: endTransform },
      ], { duration: Math.min(560, 380 + distance * 0.24), easing: 'cubic-bezier(0.22, 0.8, 0.3, 1)' });
    };

    const onPointerOver = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return;
      const target = targetFrom(event.target);
      if (target && target !== hovered) {
        hovered = target;
        moveTo(target);
      }
    };
    const onPointerLeave = () => {
      hovered = null;
      moveTo(restingTarget());
    };
    const onPointerDown = (event: PointerEvent) => moveTo(targetFrom(event.target));
    const onFocusIn = (event: FocusEvent) => moveTo(targetFrom(event.target));
    const onFocusOut = () => {
      window.cancelAnimationFrame(frame);
      frame = window.requestAnimationFrame(() => moveTo(restingTarget()));
    };
    const settle = () => moveTo(restingTarget(), false);
    const refresh = () => moveTo(restingTarget());
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(settle);
    observer?.observe(header);
    header.querySelectorAll(TARGET).forEach((target) => observer?.observe(target));
    header.addEventListener('pointerover', onPointerOver);
    header.addEventListener('pointerleave', onPointerLeave);
    header.addEventListener('pointerdown', onPointerDown);
    header.addEventListener('focusin', onFocusIn);
    header.addEventListener('focusout', onFocusOut);
    window.addEventListener('resize', settle);
    reducedMotion.addEventListener('change', settle);
    header.setAttribute('data-liquid-ready', '');
    refreshRef.current = refresh;
    settle();

    return () => {
      animation?.cancel();
      window.cancelAnimationFrame(frame);
      observer?.disconnect();
      header.removeEventListener('pointerover', onPointerOver);
      header.removeEventListener('pointerleave', onPointerLeave);
      header.removeEventListener('pointerdown', onPointerDown);
      header.removeEventListener('focusin', onFocusIn);
      header.removeEventListener('focusout', onFocusOut);
      window.removeEventListener('resize', settle);
      reducedMotion.removeEventListener('change', settle);
      current?.removeAttribute('data-liquid-highlighted');
      header.removeAttribute('data-liquid-ready');
      header.removeAttribute('data-liquid-visible');
      refreshRef.current = null;
    };
  }, []);

  useLayoutEffect(() => refreshRef.current?.(), [routeKey]);

  return { headerRef, lensRef };
}
