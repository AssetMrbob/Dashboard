function openDraftDb(): Promise<IDBDatabase> {
  return new Promise((resolve,reject)=>{
    const request=indexedDB.open('meeting-ai-recordings',1);
    request.onupgradeneeded=()=>{if(!request.result.objectStoreNames.contains('chunks'))request.result.createObjectStore('chunks',{autoIncrement:true})};
    request.onsuccess=()=>resolve(request.result);
    request.onerror=()=>reject(request.error);
  });
}

export async function saveChunk(meetingId:string,blob:Blob):Promise<void>{
  const db=await openDraftDb();
  try{await new Promise<void>((resolve,reject)=>{
    const tx=db.transaction('chunks','readwrite');
    tx.objectStore('chunks').add({meetingId,blob});
    tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);
  })}finally{db.close()}
}

export async function readChunks(meetingId:string,clear=false):Promise<Blob[]>{
  const db=await openDraftDb();
  try{return await new Promise<Blob[]>((resolve,reject)=>{
    const tx=db.transaction('chunks',clear?'readwrite':'readonly');
    const found:Blob[]=[];
    const cursor=tx.objectStore('chunks').openCursor();
    cursor.onsuccess=()=>{const current=cursor.result;if(!current)return;const value=current.value as {meetingId?:string;blob?:Blob};if(value.meetingId===meetingId&&value.blob){found.push(value.blob);if(clear)current.delete()}current.continue()};
    tx.oncomplete=()=>resolve(found);tx.onerror=()=>reject(tx.error);
  })}finally{db.close()}
}
