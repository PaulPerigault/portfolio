// Image Playwright partagée par le job CI `visual` et `npm run test:visual:update` : même
// navigateur, mêmes polices système, même architecture (amd64, celle des runners GitHub). Sa version
// doit égaler celle de @playwright/test (scripts/workflows-visual.test.mjs).
export const VISUAL_IMAGE =
  'mcr.microsoft.com/playwright:v1.66.0-noble@sha256:34fd38488e4367bb217f88795119f8f07eb2822ee8684d7f24d3430945319bbe';
export const VISUAL_PLATFORM = 'linux/amd64';
