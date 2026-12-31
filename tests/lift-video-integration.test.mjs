import {test} from 'node:test';
import assert from 'node:assert/strict';
import {publishedRegistry, availableVideos} from '../public/video/registry.mjs';
import {mountExerciseVideos} from '../public/video/native-video.mjs';
import {attachExerciseVideos} from '../public/video/init.mjs';

test('no draft videos are published', () => {
 assert.deepEqual(publishedRegistry, []);
 assert.deepEqual(availableVideos([{exercise:'Barbell hip thrust',legacyIndex:56,kind:'quick',status:'private-draft',src:'/media/quick.mp4',captions:'/media/quick.vtt'}],'Barbell hip thrust',56),[]);
});
test('guide is preserved when a video is unavailable or the registry is empty', () => {
 class E { constructor(tag,doc){this.tag=tag;this.ownerDocument=doc;this.children=[];this.events={};this.attrs={}} append(...x){this.children.push(...x)} setAttribute(k,v){this.attrs[k]=v} addEventListener(k,v){this.events[k]=v} }
 const doc={createElement:t=>new E(t,doc)},parent=new E('div',doc),guide=new E('div',doc);parent.append(guide);
 assert.equal(attachExerciseVideos(parent,'Barbell hip thrust',56),null);
 assert.equal(parent.children[0],guide);
 const record={exercise:'Barbell hip thrust',legacyIndex:56,kind:'quick',status:'approved',src:'/media/quick.mp4',captions:'/media/quick.vtt'};
 const panel=mountExerciseVideos(parent,[record],record.exercise,record.legacyIndex);
 const video=panel.children[1].children[1];assert.equal(video.controls,true);assert.equal(video.children[0].kind,'captions');
 video.events.error();assert.match(panel.children[1].children[2].textContent,/illustrated guide remains available/);
 assert.equal(parent.children[0],guide);
});
