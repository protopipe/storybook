interface Replay {
  viewport: {
    width: number;
    height: number;
    scroll: { left: number; top: number };
    containers: { index: number; left: number; top: number }[];
  };
  landing: ('top' | 'bottom' | number)[];
  instance: string;
  contract: string;
  scenario: string;
  viewScenario: string;
  tags: string[];
  message: string;
}

async function openReplay() {
  const failure = document.getElementById('failure')!;
  const surface = document.getElementById('surface')!;
  const preview = document.querySelector('iframe')!;
  try {
    const response = await fetch('./replay.json');
    if (!response.ok) throw new Error('The recorded design check is unavailable.');
    const replay: Replay = await response.json();
    const { viewport } = replay;
    failure.textContent = `${replay.contract}: ${replay.message}`;
    const scenarios = replay.scenario === replay.viewScenario ? replay.scenario : `${replay.viewScenario} / ${replay.scenario}`;
    document.getElementById('context')!.textContent = [scenarios, ...replay.tags, `${viewport.width} × ${viewport.height}`].join(' · ');
    preview.width = String(viewport.width);
    preview.height = String(viewport.height);
    surface.hidden = false;
    await new Promise<void>(resolve => {
      preview.addEventListener('load', () => resolve(), { once: true });
      preview.src = './view.html';
    });

    const view = preview.contentWindow!;
    const targetDocument = preview.contentDocument!;
    await targetDocument.fonts.ready;
    const elements = targetDocument.querySelectorAll('*');
    for (const { index, left, top } of viewport.containers) {
      const container = elements[index];
      if (!container) throw new Error('A recorded scroll container is missing.');
      container.scrollTo({ left, top, behavior: 'instant' });
    }
    view.scrollTo({ ...viewport.scroll, behavior: 'instant' });
    const scrollTargets = targetDocument.querySelectorAll('[class]');
    for (const step of replay.landing) {
      if (typeof step === 'number') {
        const target = scrollTargets[step];
        if (!target) throw new Error('The recorded scroll target is missing.');
        target.scrollIntoView({ behavior: 'instant', block: 'start', inline: 'nearest' });
      } else {
        const top = step === 'top' ? 0 : Math.max(targetDocument.documentElement.scrollHeight, targetDocument.body?.scrollHeight ?? 0);
        view.scrollTo({ top, behavior: 'instant' });
      }
    }
    const instances = targetDocument.querySelectorAll<HTMLElement>(replay.instance);
    if (instances.length !== 1) throw new Error('The recorded component instance cannot be identified.');
    instances[0].style.outline = '2px dashed #a21caf';
    instances[0].style.outlineOffset = '-2px';
    surface.dataset.ready = 'true';
  } catch (error) {
    surface.hidden = true;
    failure.textContent = error instanceof Error ? error.message : 'The recorded design check is unavailable.';
  }
}

void openReplay();

export {};
