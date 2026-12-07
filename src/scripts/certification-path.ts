import { mountScene } from './certification-scene';

interface Parts {
  button: HTMLButtonElement;
  scene: HTMLElement;
  status: HTMLElement;
  template: HTMLTemplateElement;
}

interface Session {
  dispose?: () => void;
}

function controller({ button, scene, status, template }: Parts) {
  let current: Session | null = null;
  const render = (expanded: boolean): void => {
    button.setAttribute('aria-expanded', String(expanded));
    button.textContent = button.getAttribute(expanded ? 'data-close-label' : 'data-open-label');
    scene.hidden = !expanded;
  };
  const say = (key?: 'loading' | 'unavailable'): void => {
    status.textContent = key ? status.getAttribute(`data-${key}`) : '';
  };
  const close = (message?: 'unavailable'): void => {
    current?.dispose?.();
    current = null;
    scene.replaceChildren();
    render(false);
    say(message);
    button.focus();
  };
  const open = async (): Promise<void> => {
    const session: Session = {};
    current = session;
    scene.append(template.content.cloneNode(true));
    render(true);
    say('loading');
    button.scrollIntoView();
    scene.focus({ preventScroll: true });
    const fail = (): void => {
      if (current === session) close('unavailable');
    };
    const host = scene.firstElementChild as Element;
    const dispose = await mountScene(host, fail).catch(() => null);
    if (!dispose) return fail();
    if (current !== session) return dispose();
    session.dispose = dispose;
    say();
  };
  return { toggle: () => (current ? close() : void open()), escape: () => current && close() };
}

function partsOf(root: Element): Parts | null {
  const find = <T extends Element>(name: string): T | null =>
    root.querySelector<T>(`[data-certification-${name}]`);
  const parts = {
    button: find<HTMLButtonElement>('toggle'),
    scene: find<HTMLElement>('scene'),
    status: find<HTMLElement>('status'),
    template: find<HTMLTemplateElement>('template'),
  };
  return Object.values(parts).includes(null) ? null : (parts as Parts);
}

export function initCertificationPath(): void {
  const root = document.querySelector<HTMLElement>('[data-certification-path]');
  const parts = root && partsOf(root);
  if (!parts) return;
  const { toggle, escape } = controller(parts);
  parts.button.addEventListener('click', toggle);
  root.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') escape();
  });
}
