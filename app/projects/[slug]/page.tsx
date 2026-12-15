import { HyperApp } from '@/components/hyper-app';
export default async function Page({params}: { params: Promise<{slug:string}> }) { const {slug} = await params; return <HyperApp view="project" slug={slug}/>; }
