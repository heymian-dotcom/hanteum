// Collect mono PCM without feeding the microphone to the speakers.
class HanteumPCM extends AudioWorkletProcessor {
  constructor() {
    super();
    this.block = new Float32Array(2048);
    this.used = 0;
    this.port.onmessage=()=>{this.stopped=true};
  }
  process(inputs) {
    if(this.stopped)return false;
    const samples = inputs[0]?.[0];
    if (samples) {
      for (let i=0; i<samples.length; i++) {
        this.block[this.used++] = samples[i];
        if (this.used === this.block.length) {
          this.port.postMessage(this.block);
          this.used = 0;
        }
      }
    }
    return true;
  }
}
registerProcessor('hanteum-pcm', HanteumPCM);
