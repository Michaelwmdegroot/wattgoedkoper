// The outer worker owns Tesseract's initialization and can be terminated at any time.
importScripts('./node_modules/tesseract.js/dist/tesseract.min.js');
let engine=null;
self.onmessage=async({data})=>{
 try{
  if(data.type==='init'){
   const base=new URL('./node_modules/',self.location.href);
   engine=await Tesseract.createWorker(['nld','eng'],1,{
    workerPath:new URL('tesseract.js/dist/worker.min.js',base).href,
    corePath:new URL('tesseract.js-core/tesseract-core-lstm.wasm.js',base).href,
    langPath:new URL('./lang/',self.location.href).href,workerBlobURL:false,cacheMethod:'none'
   });
   self.postMessage({id:data.id,result:true});
  }else if(data.type==='recognize'){
   const {data:result}=await engine.recognize(data.blob);
   self.postMessage({id:data.id,result:{text:result.text,confidence:result.confidence}});
  }
 }catch(error){self.postMessage({id:data.id,error:String(error.message||error)})}
};
