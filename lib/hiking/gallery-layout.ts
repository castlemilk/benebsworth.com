import type {Asset} from '@/lib/gen/content'
export type GalleryRow={items:{asset:Asset;width:number}[];height:number}
const aspectOf=(asset:Asset)=>asset.width&&asset.height?asset.width/asset.height:4/3
/** Keep original aspect ratios without packing portraits into unreadable slivers.
 * Choose row breaks together rather than greedily, so a final row is not left
 * with one orphaned photograph when a balanced full-width arrangement exists. */
export function justifyGalleryRows(items:Asset[],width:number,targetHeight:number,gap:number):GalleryRow[]{
 if(width<=0||items.length===0)return[]
 const minimum=Math.min(112,width)
 const aspects=items.map(aspectOf)
 const count=items.length
 const costs=new Array<number>(count+1).fill(Infinity)
 const choices: ({end:number;height:number}|undefined)[] = new Array(count+1)
 costs[count]=0
 const finalExactMaximum=targetHeight*1.6
 for(let start=count-1;start>=0;start--){
  let aspectSum=0,requiredHeight=0
  for(let end=start;end<count;end++){
   const aspect=aspects[end]
   aspectSum+=aspect
   requiredHeight=Math.max(requiredHeight,minimum/aspect)
   const rowLength=end-start+1
   const available=width-gap*(rowLength-1)
   if(available<=0)break
   const fit=available/aspectSum
   if(fit+1e-9<requiredHeight)break
   const last=end===count-1
   let height=fit,exact=true,occupancy=1
   if(last&&fit>Math.max(finalExactMaximum,requiredHeight)){
    exact=false
    height=Math.max(targetHeight,requiredHeight)
    occupancy=(aspectSum*height+gap*(rowLength-1))/width
   }
   const deviation=Math.abs(Math.log(height/targetHeight))
   let cost=deviation*deviation+(rowLength===1?.08:0)
   if(last&&!exact){
    cost+=1.2*Math.max(0,1-occupancy)+.12+(rowLength===1?.12:0)
   }
   const total=cost+costs[end+1]
   if(total<costs[start]){
    costs[start]=total
    choices[start]={end:end+1,height}
   }
  }
 }
 const rows:GalleryRow[]=[]
 for(let start=0;start<count;){
  const choice=choices[start]
  if(!choice)return rows
  rows.push({height:choice.height,items:items.slice(start,choice.end).map(asset=>({asset,width:aspectOf(asset)*choice.height}))})
  start=choice.end
 }
 return rows
}
