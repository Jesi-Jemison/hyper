import {makeRound,openingFromLegacy} from './round-ballots.mjs';
import {castTournamentVote} from './async-tournament.mjs';
import {startChallenge,voteChallenge} from './ranked-challenge.mjs';

export function arena(r){
 if(r.asyncTournament)return r.asyncTournament;
 const alive=r.remaining;
 const pair=r.duels?.find(p=>p.every(id=>alive.includes(id))&&!r.ties.includes([...p].sort().join('|')));
 if(!pair||r.choices.length||r.members.every(id=>Object.hasOwn(r.votes,id)))return null;
 return {legacyId:r.id,state:'active',rounds:[openingFromLegacy(r,pair)]};
}
export function current(t){
 if(!t.challenge)return t.rounds.at(-1);
 const c=t.challenge;
 return {members:c.members,number:5-c.position,matches:[c.matches.at(-1)]};
}
export function advance(r,actor,request,scores){
 const t=structuredClone(arena(r)),round=current(t);
 const m=round.matches.find(x=>x.id===request.match);
 if(r.id!==request.session||t.state!=='active'||!m||!r.members.includes(actor)||request.attempt!==(m.past?.length||0))throw Error('Changed matchup');
 if(request.revote){
  if(!m.outcome||m.winner)throw Error('No tie');
  (m.past??=[]).push({ballots:m.ballots,outcome:m.outcome});
  m.ballots={};delete m.outcome;return t;
 }
 if(!t.challenge)return castTournamentVote(t,actor,m.id,request.choice,scores);
 t.challenge=voteChallenge(t.challenge,actor,request.choice,scores);
 if(t.challenge.state!=='active'){t.state='complete';t.ranking=t.challenge.ranking}
 return t;
}
export function createArena(ids,members,ranking){
 return ranking.length===4?{state:'active',challenge:startChallenge(ranking,ids.find(id=>!ranking.includes(id)),members),rounds:[]}:
 {state:'active',rounds:[makeRound(ids,members)]};
}
