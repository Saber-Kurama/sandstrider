// File viewers and private browsing can disable persistent storage.
const temporary=new Map()
export function recall(key){
 try{return localStorage.getItem(key)??temporary.get(key)}catch{return temporary.get(key)}
}
export function remember(key,value){
 temporary.set(key,String(value))
 try{localStorage.setItem(key,String(value))}catch{}
}
