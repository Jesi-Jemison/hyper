import {availableVideos} from './registry.mjs';

// Adds video beside an existing exercise guide. It never replaces the guide.
// An explicit local-review flag is required to display a private draft.
export function mountExerciseVideos(container, records, exercise, legacyIndex, options = {}) {
  const items = availableVideos(records, exercise, legacyIndex, options.allowDrafts === true);
  if (!items.length) return null;
  const doc = container.ownerDocument;
  const panel = doc.createElement('section');
  panel.className = 'lift-video-panel';
  panel.setAttribute('aria-label', 'Exercise videos');
  const title = doc.createElement('h3');
  title.textContent = 'Exercise videos';
  panel.append(title);
  for (const item of items) {
    const block = doc.createElement('div');
    const heading = doc.createElement('h4');
    heading.textContent = item.kind.charAt(0).toUpperCase() + item.kind.slice(1) +
      (item.status === 'private-draft' ? ' · Private draft' : '');
    const video = doc.createElement('video');
    video.controls = true;
    video.preload = 'metadata';
    video.playsInline = true;
    video.setAttribute('aria-label', exercise + ' ' + item.kind + ' video');
    video.src = item.src;
    const track = doc.createElement('track');
    track.kind = 'captions';
    track.label = 'English captions';
    track.srclang = 'en';
    track.src = item.captions;
    track.default = true;
    video.append(track);
    const status = doc.createElement('p');
    status.setAttribute('role', 'status');
    video.addEventListener('error', () => {
      status.textContent = 'Video unavailable. The illustrated guide remains available.';
    });
    block.append(heading, video, status);
    panel.append(block);
  }
  container.append(panel);
  return panel;
}
