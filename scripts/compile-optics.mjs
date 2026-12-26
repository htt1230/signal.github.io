import fs from 'node:fs'
const read=p=>JSON.parse(fs.readFileSync(p))
const keys=read('survey/measurements/optical-ids.json'),fit=read('survey/cache/ring-fit.json'),dots=read('survey/cache/diodes.json')
const models=read('survey/measurements/models.json'),catalog=read('data/catalog.json'),units={},review={}
const poly=s=>s.split(' ').map(p=>p.split(',').map(Number))
// Outline landmarks in a 1000 by 1000 aperture, traced from the local
// front and magnified views. Brim, jaw, cuff and heel remain separate corners.
const walks={
3:'398,104 420,98 430,78 478,76 502,92 522,95 517,109 500,113 499,157 487,166 490,197 572,223 694,294 724,344 743,472 723,508 688,507 672,463 663,372 616,347 625,536 671,665 764,839 687,893 664,861 638,807 534,559 510,562 431,720 407,900 317,897 329,869 350,865 367,694 446,473 430,410 323,455 215,473 199,452 254,423 345,372 419,272 444,202 448,169 423,150 422,119 399,117',
35:'177,493 227,462 328,390 391,310 435,206 435,172 401,147 399,114 374,111 379,90 400,86 412,64 478,69 498,96 529,103 528,121 501,124 490,189 581,219 736,302 762,385 769,490 746,534 716,529 689,474 679,380 625,349 641,544 679,667 763,870 663,919 650,901 663,876 613,811 516,553 497,551 428,705 372,920 273,899 282,878 311,872 339,705 427,491 416,418 311,480 229,511 218,501 187,514',
38:'168,469 302,387 389,288 428,187 422,166 391,143 392,112 369,108 372,92 395,85 407,61 463,62 486,91 525,102 523,117 501,120 497,162 486,178 657,247 736,293 770,409 766,481 744,517 707,512 687,470 669,357 625,335 645,519 689,693 768,868 670,927 654,909 667,887 638,866 525,564 505,560 434,728 380,924 276,884 278,867 309,858 342,711 423,486 413,414 292,471 232,483 219,473 183,488',
39:'269,463 331,416 402,341 453,222 452,167 425,142 420,107 398,100 418,89 429,66 478,66 499,87 524,99 505,104 503,154 491,187 635,247 709,303 727,462 704,505 673,482 661,367 619,345 620,527 660,658 740,838 662,900 647,872 626,836 521,569 502,566 429,715 382,898 297,872 320,847 353,687 425,509 419,416 300,476 242,478',
40:'217,437 367,359 424,277 449,190 421,151 423,113 399,102 435,89 447,69 500,78 539,111 517,122 505,175 667,250 722,297 760,443 738,498 704,487 673,347 642,326 651,507 777,808 707,885 681,857 549,562 521,550 455,702 414,900 326,865 348,833 372,671 445,492 432,409 303,469 229,470',
41:'154,493 271,414 377,327 430,215 428,189 394,165 393,120 366,119 368,95 398,92 409,68 468,68 493,90 524,102 518,119 498,120 488,186 617,224 731,283 772,462 747,516 713,516 693,486 664,360 618,345 651,554 729,764 773,873 672,919 665,901 676,880 641,849 521,558 507,556 428,731 383,916 274,891 285,866 307,864 349,693 421,486 404,409 282,482 228,495 205,486 169,504'
}
const stops={
3:'414,105 438,93 447,69 545,69 562,97 586,105 571,119 550,118 544,176 518,186 527,207 628,235 637,462 612,517 596,499 589,337 572,350 580,512 555,873 586,890 581,913 505,913 497,613 484,613 472,913 391,913 396,891 418,879 406,510 421,353 409,346 401,498 377,516 359,480 363,242 458,212 466,185 438,163 438,117',
35:'417,107 436,89 462,64 534,64 568,96 588,105 578,125 555,127 542,187 530,199 664,232 697,298 752,559 728,596 689,590 651,477 618,356 610,543 585,884 636,909 632,946 511,946 496,627 482,628 458,945 352,945 346,913 389,881 365,535 372,357 320,548 305,593 258,593 243,539 302,263 327,232 452,201 451,181 431,154 431,124 405,121',
38:'407,98 435,89 450,58 548,58 569,87 596,103 590,119 562,122 550,170 530,188 677,232 746,531 735,573 698,585 673,554 624,374 606,537 589,878 636,902 633,925 512,925 499,608 486,608 469,925 353,925 352,899 394,876 378,543 370,364 307,570 272,582 247,551 316,235 448,196 449,180 425,155 429,119 407,116',
39:'415,104 446,84 459,59 542,59 557,85 581,101 564,127 543,131 528,208 633,240 630,488 610,535 587,502 577,350 567,523 548,866 584,901 572,925 506,925 489,620 474,922 390,922 389,897 424,869 404,520 410,337 396,511 370,533 350,466 355,235 456,209 447,133 416,125',
40:'408,112 434,88 453,66 546,67 560,90 588,100 555,119 532,193 634,236 631,510 604,537 585,497 571,348 578,531 550,864 590,885 589,909 507,909 492,655 484,655 470,909 389,909 391,879 424,867 400,529 416,360 403,507 376,534 358,483 359,244 459,201 442,119',
41:'399,101 443,84 459,64 540,64 563,88 588,99 574,128 554,132 528,191 665,236 736,515 713,575 681,557 610,340 616,510 581,874 638,891 630,920 517,920 497,624 481,624 465,920 343,920 345,899 394,878 375,527 384,345 316,548 277,572 256,532 324,235 448,191 431,132 406,122'
}
const round=n=>Math.round(n)
const normalize=(pts,x,y,w,h)=>pts.map(([a,b])=>[round(1000*(a-x)/w),round(1000*(b-y)/h)])
const angle={left:180,right:0,straight:-90,'down-left':148,'up-left':-148,'up-right':-32}
function arrow(i,name){
 const rotate=pts=>pts.map(([x,y])=>{
  const a=angle[name]*Math.PI/180
  return [round(500+x*Math.cos(a)-y*Math.sin(a)),round(500+x*Math.sin(a)+y*Math.cos(a))]
 })
 if(i>=32){
 const [reach,half,tip,thick,shaft]=({32:[425,402,425,105,84],33:[404,369,411,94,57],34:[445,341,420,90,45]})[i]
 return {style:['diagonal','dimple','mesh'][i-32],paths:[rotate([[-reach,-thick/2],[shaft,-thick/2],[shaft,thick/2],[-reach,thick/2]]),rotate([[-30,-half+54],[34,-half],[tip,0],[34,half],[-30,half-54],[tip-120,0]])]}
 }
 const ky=i===2||i===28,flat=i===27
 const [rows,n,gap,from,to,apex,height]=ky?[8,8,39,-454,64,432,451]:flat?[10,12,46,-428,38,442,449]:[12,12,46,-446,55,452,425]
 const pts=[[apex,0],[apex-(ky?67:64),0]]
 for(const sign of [-1,1]){
  for(let j=0;j<rows;j++)pts.push([from+(to-from)*j/(rows-1),sign*gap/2])
  for(let j=1;j<=n;j++)pts.push([apex-(apex-2)*j/n,sign*height*j/n])
  for(let j=1;j<n;j++)pts.push([apex-65-(apex-36)*j/(n-1),sign*(height-31)*j/(n-1)])
 }
 return {style:flat?'fluted':'dot',points:rotate(pts),diameter:ky?19:flat?31:17,declared:ky?48:null}
}
for(const [i,id] of keys.entries()){
 const r=catalog.find(x=>x.id===id),m=models[id],set=units[id]={}
 const names=r.kind==='arrow'?m.directions??['left','straight','right']:r.kind==='pedestrian'?['stop','walk']:m.faces?['green','yellow','red','stop','walk']:['green','yellow','red']
 for(const name of names){
  const ped=['stop','walk'].includes(name),walk=name==='walk'
  const bulb=['bulb','prism','multi','arrowBulb'].includes(m.optics)
  let u={id:id+'/'+name,channel:name,source:bulb?'電球':'LED',style:'prism',evidence:'画像推定',aperture:ped?'square':'round',mm:ped?null:m.diameters?.[names.indexOf(name)]??m.mm.lens}
  if(fit[id]){
   const f=fit[id][name],type=m.optics
   u.style=type==='diamond'?'diamond':[1,8,26].includes(i)?'fluted':[9,45].includes(i)?'scatter':'dot'
   u.diameter=({dot:i===19?21:17,diamond:[24].includes(i)?78:name==='yellow'?52:64,scatter:52,fluted:31})[u.style]
   u.bands=f.bands.map(b=>[b.count,b.radius,b.turn])
   u.points=[[500,500]]
   for(const [n,radius,phase] of u.bands)for(let j=0;j<n;j++){
    const a=(j+phase)*2*Math.PI/n
    u.points.push([round(500+radius*.5*Math.cos(a)),round(500+radius*.5*Math.sin(a))])
   }
   u.lowContrast=f.bands.filter(b=>b.contrast<7).length
   u.cue=i===5?'放射状の整列と中心部の散光':i===15?'外周の空白を広くとる':i===19?'斜めに見える角形の素子':({dot:'黒い基板上の点光源',diamond:'周方向に並ぶ菱形の光斑',scatter:'細かい散光と背後の光斑',fluted:'縦筋のある光学面'})[u.style]
   if(i===19)u.style='facet'
   if(i===5)u.haze=true
  }else if(r.kind==='arrow'){
   Object.assign(u,arrow(i,name))
   u.cue=bulb?'分離した軸と山形の透過窓':u.declared?'図鑑記載の2列48素子。軸16点と山形32点':'軸と山形の2列。点数と間隔は画像推定'
  }else if(ped){
   if(i===36||i===37){
    const box=walk?(i===36?[76,73,205,200]:[62,53,221,215]):(i===36?[48,83,121,121]:[48,86,117,118])
    u.points=normalize(dots[i+'-'+(walk?'5':i===36?'1':'r')],...box)
    u.style='dot';u.diameter=i===36?21:22
    u.cue='人物の発光ピークを写真から抽出。反射と白飛びによる過不足の可能性あり'
   }else{
    const outline=(walk?walks:stops)[i]
    u.style=bulb?({3:'mesh',39:'frost',40:'smooth',53:'mesh'})[i]:'silhouette'
    u.paths=outline?[poly(outline)]:[]
    if(i===53){
     u.evidence='資料不足'
     u.paths=[poly(walk?'330,470 443,351 455,205 404,117 482,76 537,143 502,213 701,313 735,479 661,487 608,364 607,521 759,839 661,889 517,576 361,895 278,858 439,475 423,413 277,510':'406,98 531,92 565,158 522,213 632,256 627,523 572,524 561,904 498,905 484,594 461,897 396,897 411,518 352,505 356,250 446,215')]
    }
    u.cue=i===53?'懸垂型の下面。正対した拡大写真がなく細部未確認':bulb?'色付きレンズと淡色の透過人物':'帽子のつば、袖口、かかとを輪郭として採取'
   }
  }
  u.diffused=['diamond','scatter','silhouette'].includes(u.style)||[1,26,27].includes(i)
  u.board=bulb?null:u.diffused?'#21262b':u.style==='fluted'?'#333737':'#10151a'
  u.tint=({green:i===5?'#30efbe':i===15?'#41f7ac':'#24f3d2',yellow:'#ffb72b',red:'#ff3626',stop:i===41?'#ff572c':'#ff3f32',walk:'#28edc9'})[name]??'#2feacb'
  if(bulb&&ped)u.tint=walk?'#28bda9':'#f04728'
  set[name]=u
 }
}
const dir='data/optics/'
fs.mkdirSync(dir,{recursive:true})
for(const [id,optics] of Object.entries(units)){
 fs.writeFileSync(dir+id+'.json',JSON.stringify(optics)+'\n')
 for(const u of Object.values(optics)){
 const pts=u.points
 const distances=pts?.map(([x,y],i)=>Math.min(...pts.map(([a,b],j)=>i===j?Infinity:Math.hypot(x-a,y-b)))).sort((a,b)=>a-b)
 const px=pts?.flatMap(([x,y])=>[x,y])
 if(px?.some(a=>a<0||a>1000)||u.declared&&pts.length!==u.declared)throw Error(u.id)
 review[u.id]={status:u.evidence,pattern:u.style,source:catalog.find(r=>r.id===id).source,light:u.source,apparentPoints:pts?.length??null,declared:u.declared??null,physicalLEDCount:u.declared??null,physicalDiameterMm:null,visibleSpotRatio:u.diameter/1000||null,medianPitchRatio:pts?distances[pts.length>>1]/1000:null,lowContrastBands:u.lowContrast??null,remarks:u.cue??'電球用の近似プリズム。反射鏡の詳細は未確認'}
 }
}
fs.writeFileSync('reports/optics.json',JSON.stringify(review,null,2)+'\n')
console.log('models',keys.length,'channels',Object.keys(review).length)
