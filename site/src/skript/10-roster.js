/* ---------- Roster ---------- */
let OPP={},OPC=null,HIST={},RAW={},ROS={},EX={},BYE={},CW=null;const byeOf=(n,w)=>{const t=(PINFO[n]||{}).tm;return t&&BYE[t]===w};const BYET='<span class="tag bye">BYE</span>';const GRPOF=p=>({QB:'QB',RB:'RBTE',FB:'RBTE',TE:'RBTE',WR:'WR',K:'K'})[p]||RMAP(p);
const RGRP=[['QB','QB'],['RB','RB'],['WR','WR'],['TE','TE'],['K','K'],['DEF','DEF'],['DL','DL'],['LB','LB'],['DB','DB']];
const RMAP=p=>({FB:'RB',DE:'DL',DT:'DL',NT:'DL',ILB:'LB',OLB:'LB',MLB:'LB',CB:'DB',S:'DB',SS:'DB',FS:'DB'})[p]||p;