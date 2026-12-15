'use client';

import { useRef, useState, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight, Folder } from 'lucide-react';
import type { Project } from '@/lib/models';

type BrowseProps = {
  projects: Project[];
  renderCard: (project: Project) => ReactNode;
  label: string;
};

export function ProjectFolders({ projects, renderCard, label }: BrowseProps) {
  const [selectedId, setSelectedId] = useState<string>();
  const selected = projects.find(project => project.id === selectedId) ?? projects[0];

  return (
    <section className="project-folders" aria-label={label}>
      <ul className="folder-stack" aria-label="Project folders">
        {projects.map(project => (
          <li key={project.id}>
            <button type="button" className="folder-tab"
              aria-pressed={project.id === selected.id} onClick={() => setSelectedId(project.id)}>
              <Folder size={17} aria-hidden="true" />
              <span>{project.name}</span>
            </button>
          </li>
        ))}
      </ul>
      <div className="folder-file" aria-label="Selected project">
        {renderCard(selected)}
      </div>
    </section>
  );
}

export function ProjectCarousel({ projects, renderCard, label }: BrowseProps) {
  const [current, setCurrent] = useState(0);
  const rail = useRef<HTMLDivElement>(null);

  function moveTo(index: number) {
    const track = rail.current;
    if (track) {
      const target = Math.max(0, Math.min(index, projects.length - 1));
      track.scrollTo({ left: target * track.clientWidth });
    }
  }

  return (
    <section className="project-carousel" aria-label={label} aria-roledescription="carousel">
      <div className="carousel-controls">
        <button type="button" className="button secondary small" aria-label="Previous project"
          disabled={current === 0} onClick={() => moveTo(current - 1)}>
          <ChevronLeft size={17} aria-hidden="true" />
        </button>
        <span className="carousel-position" role="status">{current + 1} of {projects.length}</span>
        <button type="button" className="button secondary small" aria-label="Next project"
          disabled={current === projects.length - 1} onClick={() => moveTo(current + 1)}>
          <ChevronRight size={17} aria-hidden="true" />
        </button>
      </div>
      <div className="carousel-rail" ref={rail} tabIndex={0} role="group" aria-label="Project cards"
        onScroll={({ currentTarget }) => {
          const { scrollLeft, clientWidth } = currentTarget;
          if (clientWidth) setCurrent(Math.max(0, Math.min(projects.length - 1, Math.round(scrollLeft / clientWidth))));
        }}
        onKeyDown={event => {
          if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
            event.preventDefault();
            moveTo(current + (event.key === 'ArrowRight' ? 1 : -1));
          }
        }}>
        {projects.map((project, index) => (
          <div className="carousel-slide" key={project.id} inert={index !== current}>
            {renderCard(project)}
          </div>
        ))}
      </div>
    </section>
  );
}
