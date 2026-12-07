/*
 * Les badges ne sont demandés qu'à l'approche de leur section : `loading="lazy"` les télécharge dès
 * qu'elle est à environ un écran et demi, ce qui dépasse le budget de poids de la page.
 */
const MARGIN = '200px';

const load = (image: HTMLImageElement): void => {
  const source = image.dataset['badgeSrc'];
  if (source && image.getAttribute('src') !== source) image.src = source;
};

export const initDeferredBadges = (): void => {
  const images = [...document.querySelectorAll<HTMLImageElement>('img[data-badge-src]')];
  const observer = new IntersectionObserver(
    (entries) => {
      for (const { isIntersecting, target } of entries) {
        if (!isIntersecting) continue;
        observer.unobserve(target);
        load(target as HTMLImageElement);
      }
    },
    { rootMargin: MARGIN },
  );
  images.forEach((image) => observer.observe(image));
  window.addEventListener('beforeprint', () => images.forEach(load));
};
