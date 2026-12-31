import {publishedRegistry} from './registry.mjs';
import {mountExerciseVideos} from './native-video.mjs';
export function attachExerciseVideos(container, exercise, legacyIndex) {
 return mountExerciseVideos(container, publishedRegistry, exercise, legacyIndex);
}
