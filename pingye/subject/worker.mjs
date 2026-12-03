// U²-NetP preprocessing and first-output normalization follow rembg's U2netpSession.
import * as ort from './ort.wasm.min.mjs';
ort.env.wasm.numThreads=1;
ort.env.wasm.wasmPaths=new URL('./',import.meta.url).href;

self.onmessage=async ({data:rgba})=>{
  try {
    const session=await ort.InferenceSession.create(new URL('u2netp.onnx',import.meta.url).href,{executionProviders:['wasm']});
    self.postMessage({phase:'正在识别主体…'});
    const pixels=320*320;
    const values=new Float32Array(3*pixels);
    const mean=[.485,.456,.406],std=[.229,.224,.225];
    let max=1;
    for (let i=0;i<rgba.length;i+=4) max=Math.max(max,rgba[i],rgba[i+1],rgba[i+2]);
    for (let c=0;c<3;c++) for (let i=0;i<pixels;i++) values[c*pixels+i]=(rgba[i*4+c]/max-mean[c])/std[c];
    const input=new ort.Tensor('float32',values,[1,3,320,320]);
    const result=await session.run({[session.inputNames[0]]:input},[session.outputNames[0]]);
    const prediction=result[session.outputNames[0]].data;
    let lo=Infinity,hi=-Infinity;
    for (const value of prediction) {lo=Math.min(lo,value);hi=Math.max(hi,value);}
    if (!(hi>.12 && hi-lo>.01)) {self.postMessage({error:'没有识别到明显主体，可用「补回」画出要保留的区域。',empty:true});return;}
    const alpha=new Uint8ClampedArray(pixels);
    for (let i=0;i<pixels;i++) alpha[i]=255*(prediction[i]-lo)/(hi-lo);
    self.postMessage({alpha},[alpha.buffer]);
  } catch(error) {
    console.error('Subject segmentation failed',error);
    self.postMessage({error:'抠图组件加载或运行失败，请重试。'});
  }
};
