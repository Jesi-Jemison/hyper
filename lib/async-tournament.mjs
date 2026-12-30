import {openingFromLegacy,makeRound,submitBallot,roundReady,nextRound} from './round-ballots.mjs';

// The legacy record stays intact for audit and recovery; this creates an
// isolated candidate state that a transactional save can attach later.
export function fromLegacy(legacy) {
 if(legacy.state!=='active')throw Error('The existing tournament is not active.');
 const opening=openingFromLegacy(legacy,legacy.duels[0]);
 return {legacyId:legacy.id,state:'active',rounds:[opening],ranking:null};
}

export function castTournamentVote(tournament, actor, matchId, choice, scores) {
 if(tournament.state!=='active')throw Error('Tournament is not active.');
 const next=structuredClone(tournament),index=next.rounds.length-1;
 const round=submitBallot(next.rounds[index],matchId,actor,choice,scores);
 next.rounds[index]=round;
 if(!roundReady(round))return next;
 if(round.kind==='finals'){
  const final=round.matches[0],third=round.matches[1];
  next.ranking=[final.winner,final.candidates.find(id=>id!==final.winner),third.winner,third.candidates.find(id=>id!==third.winner)];
  next.state='complete';return next;
 }
 const winners=round.matches.map(m=>m.winner??m.candidates[0]);
 if(winners.length===1){
  const previous=next.rounds.at(-2);
  const lastEliminated=previous?.matches.filter(m=>m.winner&&m.candidates.length===2).map(m=>m.candidates.find(id=>id!==m.winner))??[];
  next.ranking=[winners[0],...round.matches[0].candidates.filter(id=>id!==winners[0]),...lastEliminated].slice(0,4);
  next.state='complete';return next;
 }
 if(winners.length===2&&round.matches.length===2&&round.matches.every(m=>m.candidates.length===2)){
  const losers=round.matches.map(m=>m.candidates.find(id=>id!==m.winner));
  const finals=makeRound([...winners,...losers],round.members,round.number+1);
  finals.kind='finals';next.rounds.push(finals);return next;
 }
 next.rounds.push(nextRound(round));return next;
}
