export function progressPercent(completed,total){const t=Math.max(0,Number(total)||0),c=Math.max(0,Number(completed)||0);return t===0?0:Math.min(100,Math.round(c*100/t));}
