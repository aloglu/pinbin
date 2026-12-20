// Print the complete record, regardless of the visible tab or wire filter.
function printPages(){
 const heading = title=>'<header class="row"><strong>Kadran</strong>'+document.querySelector('.title .tag').textContent+'</header><h2>'+title+'</h2>'+warn
 const pages = [heading('Draft plan · No build reported')+'<img class="hero" alt="Watch concept" src="'+PathStill+'"><p>A watch with a dial. Turn the dial to browse the round display. The slide switch controls battery power.</p><h2>Parts</h2>'+parts.filter(p=>!p.g.userData.copy).map(p=>'<div class="item"><b>'+p.qty+' × '+p.name+'</b> · '+p.desc+'</div>').join('')]
 for(let start=0;start<leads.length;start+=19){
  const rows=leads.slice(start,start+19)
  pages.push(heading('Planned wiring · '+(start+1)+'–'+(start+rows.length)+' of '+leads.length)+
   '<p>Pin order and fit unverified. Off grid means no board hole is assigned.</p>'+
   rows.map((l,i)=>'<div class="item"><b>'+(start+i+1)+'. '+groups[l.group]+' · '+l.title+'</b><div class="wire">'+l.ids.map(endpoint).join('')+'</div></div>').join(''))
 }
 pages.push(heading('Checks and notes')+checkText+noteText+$('extras').innerHTML)
 $('paperCopy').innerHTML=pages.map(html=>'<section>'+html+'</section>').join('')
}
printPages()
