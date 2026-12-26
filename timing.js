export function elapsed(minutes){
  return [minutes>=60?Math.floor(minutes/60)+' h':'',minutes%60?minutes%60+' min':''].filter(Boolean).join(' ')||'0 min';
}
export function clock(n){
  return [Math.floor(n/60)%24,n%60].map(x=>String(x).padStart(2,'0')).join(':')+(n>=1440?' (+'+Math.floor(n/1440)+'d)':'');
}
