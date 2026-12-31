# Exercise video integration draft

This isolated branch adds a native HTML video panel hook to the existing Hyper Train exercise guide dialog. The published registry is empty. No private Studio preview is publicly registered. The existing illustrated guide remains available when a module or video fails. The hook does not change routines, workouts, IDs, logging or persistence.

The native player accepts only approved records matched by exercise name and legacy catalogue index. Browser-side status is not an access control mechanism. Approved video and caption paths must be served by an authorised production media system. Do not add private previews to public assets or the published registry.

Before merging, reconcile public/reset.html with current Hyper main because artwork work is ongoing. Review coordinated LIFT changes in Jesi-Jemison/lift branch feature/studio-video-integration. Implement and review production media storage and server-side access control, confirm publication approval, and test real media and captions on desktop and mobile, including missing-media fallback and workout operations. Current tests cover an empty registry, draft exclusion, caption tracks and preserving the guide. No production media or Hyper database migration is included.

Run node --test tests/lift-video-integration.test.mjs. Studio source and private review preview are on Jesi-Jemison/lift branch feature/movement-lab-studio. Read studio/STUDIO_HANDOVER.md there.
