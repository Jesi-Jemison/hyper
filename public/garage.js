const missions=['Glute Dimension','Total-body Takeover','Schwifty Strength','Microverse Express','Garage Gains']
function prop(i){
 const x=[35,362,680,998][i%4],y=[130,373,612][Math.floor(i/4)]
 return '<i aria-hidden="true" class="prop" style="background-position:'+x/12.36+'% '+y/8.28+'%"></i>'
}
const anchors={'glutes':[495,395],'hamstrings':[578,455],quads:[129,445],chest:[177,237],core:[182,323],abdominals:[180,297],shoulders:[110,195],triceps:[638,268],biceps:[82,272],calves:[594,578],lats:[490,269],'upper back':[537,222],'inner thighs':[207,445],'outer glutes':[609,370],obliques:[225,308],'hip flexors':[143,374],'hip rotators':[474,365],'side deltoids':[254,195],'rear deltoids':[610,195],'front deltoids':[110,195],'upper chest':[180,218],'upper traps':[533,191],'lower traps':[540,264],'serratus anterior':[231,269],'forearms':[59,359],'ankle stabilisers':[569,684],'foot stabilisers':[586,744]}
function targets(g){return g?[g[3],g[4]].flatMap((v,j)=>v.toLowerCase().split(/, */).map(m=>[m,!!j])):[]}
function scan(points){
 return '<div class="scan">'+points.map(([m,s,n,sel],i)=>{if(n===0)return ''
 let a=anchors[m]||[536,308],d=Math.min(34,9*Math.sqrt(n||1))
 return '<button type=button data-point="'+i+'" aria-label="'+m+' '+(s?'supporting':'primary')+'" style="left:'+a[0]/7.1+'%;top:'+a[1]/7.87+'%"><i class="'+(s?'support ':'')+(sel?'chosen':'')+'" style="width:'+d+'px;height:'+d+'px"></i></button>'
 }).join('')+'</div>'
}
function guideScan(g){
 let pts=targets(g).map(([m,s])=>[m,s,s?2:5])
 return '<div class="panel" onclick="let b=event.target.closest(\'[data-point]\');if(b)this.querySelector(\'output\').textContent=b.ariaLabel">'+scan(pts)+'<output aria-live="polite">Primary · '+g[3]+' / Supporting · '+g[4]+'</output></div>'
}
