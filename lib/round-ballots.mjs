// Pure helpers for independent ballots in one fixed round. Persistence and
// authorisation belong to the caller; these helpers do not expose other votes.
export function makeRound(entrants, members, number=1) {
 if(!Array.isArray(entrants)||entrants.length<2||entrants.length>32||new Set(entrants).size!==entrants.length||entrants.some(id=>typeof id!=='string'||!id))throw Error('Choose between 2 and 32 different contenders.');
 if(!Array.isArray(members)||!members.length||new Set(members).size!==members.length||members.some(id=>typeof id!=='string'||!id))throw Error('Choose the round participants.');
 const matches=[],size=2**Math.ceil(Math.log2(entrants.length)),contests=entrants.length-size/2;
 for(let i=0;i<contests;i++)matches.push({id:'r'+number+'m'+i,candidates:entrants.slice(i*2,i*2+2),ballots:{}});
 for(const id of entrants.slice(contests*2))matches.push({id:'r'+number+'m'+matches.length,candidates:[id],ballots:{}});
 return {number,members:[...members],matches};
}

// Preserve a live rolling round's exact pending pairing and ballots. Prior
// decisions remain on the legacy record; only surviving entrants are seeded.
export function openingFromLegacy(legacy, currentPair) {
 const entrants=legacy.remaining, members=legacy.members;
 if((legacy.choices??[]).length||(legacy.ties??[]).length)throw Error('A round with previous decisions needs individual reconciliation.');
 if(!Array.isArray(entrants)||entrants.length<2||entrants.length>32||new Set(entrants).size!==entrants.length)throw Error('Invalid surviving entrants.');
 if(!Array.isArray(members)||!members.length||new Set(members).size!==members.length)throw Error('Invalid participants.');
 if(!Array.isArray(currentPair)||currentPair.length!==2||new Set(currentPair).size!==2||currentPair.some(id=>!entrants.includes(id)))throw Error('The existing pairing must be preserved.');
 const votes=legacy.votes??{};
 if(Object.entries(votes).some(([actor,v])=>!members.includes(actor)||![...currentPair,'tie'].includes(v)))throw Error('The existing ballot cannot be migrated safely.');
 if(members.every(actor=>Object.hasOwn(votes,actor)))throw Error('Resolve the existing completed ballot before migration.');
 const size=2**Math.ceil(Math.log2(entrants.length));
 const contestCount=entrants.length-size/2;
 if(contestCount<1)throw Error('Invalid bracket size.');
 const pending=new Set(entrants),pairs=[];
 const add=pair=>{if(pairs.length<contestCount&&Array.isArray(pair)&&pair.length===2&&pair[0]!==pair[1]&&pair.every(id=>pending.has(id))){pairs.push(pair);pair.forEach(id=>pending.delete(id));}};
 add(currentPair);
 for(const pair of legacy.duels??[])add(pair);
 const rest=entrants.filter(id=>pending.has(id));
 while(pairs.length<contestCount){const pair=rest.splice(0,2);if(pair.length!==2)throw Error('Cannot construct a stable bracket.');add(pair);}
 const byes=entrants.filter(id=>pending.has(id));
 return {number:1,members:[...members],matches:[...pairs.map((pair,i)=>({id:'r1m'+i,candidates:[...pair],ballots:i===0?{...votes}:{}})),...byes.map((id,i)=>({id:'r1m'+(pairs.length+i),candidates:[id],ballots:{}}))]};
}

export function roundProgress(round, actor) {
 const contests=round.matches.filter(m=>m.candidates.length===2);
 return {total:contests.length,completed:contests.filter(m=>Object.hasOwn(m.ballots,actor)).length};
}

export function nextUnvoted(round, actor) {
 return round.matches.find(m=>m.candidates.length===2&&!Object.hasOwn(m.ballots,actor))??null;
}

export function submitBallot(round, matchId, actor, choice, scores) {
 if(!round.members.includes(actor))throw Error('You are not a participant in this round.');
 const match=round.matches.find(m=>m.id===matchId);
 if(!match||match.candidates.length!==2||match.winner||match.outcome)throw Error('This matchup is no longer available.');
 if(Object.hasOwn(match.ballots,actor))throw Error('Your vote is already recorded.');
 if(![...match.candidates,'tie'].includes(choice))throw Error('Choose a contender or tie.');
 const next=structuredClone(round),m=next.matches.find(m=>m.id===matchId);
 m.ballots[actor]=choice;
 if(next.members.every(id=>Object.hasOwn(m.ballots,id))){
  const votes=next.members.map(id=>m.ballots[id]);
  const counts=m.candidates.map(id=>votes.filter(v=>v===id).length);
  const averages=m.candidates.map(id=>scores[id]??null);
  if(votes.every(v=>v==='tie'))m.outcome='unanimous-tie';
  else if(counts[0]!==counts[1]){m.winner=m.candidates[counts[0]>counts[1]?0:1];m.outcome='votes';}
  else if(averages.every(Number.isFinite)&&averages[0]!==averages[1]){m.winner=m.candidates[averages[0]>averages[1]?0:1];m.outcome='review-average';}
  else m.outcome='tie';
 }
 return next;
}

export function roundReady(round) {
 return round.matches.every(m=>m.candidates.length===1||!!m.winner);
}

export function nextRound(round) {
 if(!roundReady(round))throw Error('Complete and resolve every matchup first.');
 const winners=round.matches.map(m=>m.winner??m.candidates[0]);
 return winners.length===1?null:makeRound(winners,round.members,round.number+1);
}

export function publicMatch(match, actor) {
 const own=Object.hasOwn(match.ballots,actor);
 return {...match,ballots:own?{...match.ballots}:Object.fromEntries(Object.entries(match.ballots).map(([id])=>[id,true]))};
}
