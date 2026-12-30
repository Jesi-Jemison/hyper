import {submitBallot} from './round-ballots.mjs';

// Positions are ordered from first to fourth. Rankings change only after the
// newcomer wins all four duels; an unresolved tie never eliminates a home.
export function startChallenge(ranking, challenger, members) {
 if(!Array.isArray(ranking)||ranking.length!==4||new Set(ranking).size!==4||ranking.some(id=>typeof id!=='string'||!id)||typeof challenger!=='string'||!challenger||ranking.includes(challenger))throw Error('A challenger and four ranked homes are required.');
 if(!Array.isArray(members)||!members.length||new Set(members).size!==members.length||members.some(id=>typeof id!=='string'||!id))throw Error('Choose the challenge participants.');
 return {state:'active',ranking:[...ranking],challenger,members:[...members],position:4,matches:[{id:'position-4',candidates:[challenger,ranking[3]],ballots:{}}]};
}

export function voteChallenge(challenge, actor, choice, scores) {
 if(challenge.state!=='active')throw Error('This challenge is finished.');
 const current=challenge.matches.at(-1);
 const round=submitBallot({members:challenge.members,matches:[current]},current.id,actor,choice,scores);
 const next=structuredClone(challenge),m=round.matches[0];next.matches[next.matches.length-1]=m;
 if(!m.winner)return next;
 if(m.winner!==next.challenger){next.state='lost';return next;}
 if(next.position===1){next.state='won';next.ranking=[next.challenger,...next.ranking.slice(0,3)];return next;}
 next.position--;
 next.matches.push({id:'position-'+next.position,candidates:[next.challenger,next.ranking[next.position-1]],ballots:{}});
 return next;
}
