import type { SceneModule } from '@paulperigault/astro/milestones-3d';

interface Hooks {
  onDispose(dispose: () => void): void;
  onLost(): void;
}

const tracked = (mod: SceneModule, hooks: Hooks): SceneModule => ({
  ...mod,
  init(canvas, data, theme, options) {
    hooks.onDispose(() => options.onFallback('closed'));
    const onFallback = (reason: string): void => {
      options.onFallback(reason);
      hooks.onLost();
    };
    return mod.init(canvas, data, theme, { ...options, onFallback });
  },
});

export async function mountScene(host: Element, onLost: () => void): Promise<(() => void) | null> {
  const { defaultDeps, enhance } = await import('@paulperigault/astro/milestones-3d');
  const base = defaultDeps();
  let dispose = (): void => {};
  const hooks: Hooks = {
    onDispose: (next) => {
      dispose = next;
    },
    onLost,
  };
  await enhance(host, {
    ...base,
    ready: () => Promise.resolve(),
    load: async () => tracked(await base.load(), hooks),
  });
  return host.getAttribute('data-state') === 'enhanced' ? dispose : null;
}
