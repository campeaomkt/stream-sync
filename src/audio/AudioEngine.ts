import { AudioChannel, AudioMeterReading } from '../types/studio';
import { computeRmsDbFromTimeDomain, dbToGain } from '../utils/audioMath';

type AudioSinkElement = HTMLAudioElement & {
  setSinkId?: (sinkId: string) => Promise<void>;
};

interface ChannelGraph {
  id: string;
  sourceNode: AudioNode | null;
  oscillator: OscillatorNode | null;
  sourceStream: MediaStream | null;
  highpass: BiquadFilterNode;
  eqLow: BiquadFilterNode;
  eqMid: BiquadFilterNode;
  eqHigh: BiquadFilterNode;
  compressor: DynamicsCompressorNode;
  delay: DelayNode;
  faderGain: GainNode;
  panner: StereoPannerNode;
  splitter: ChannelSplitterNode;
  analyserL: AnalyserNode;
  analyserR: AnalyserNode;
  sendVirtual: GainNode;
  sendMonitor: GainNode;
  sendRecord: GainNode;
  peakDb: number;
  lastPeakAt: number;
  active: boolean;
}

export class StreamSyncAudioEngine {
  private ctx: AudioContext | null = null;
  private channels: Map<string, ChannelGraph> = new Map();
  private sampleBuffer = new Float32Array(256);

  // Master buses
  private virtualMasterGain: GainNode | null = null;
  private virtualAnalyser: AnalyserNode | null = null;
  private virtualDest: MediaStreamAudioDestinationNode | null = null;
  private virtualSinkEl: AudioSinkElement | null = null;

  private monitorMasterGain: GainNode | null = null;
  private monitorDest: MediaStreamAudioDestinationNode | null = null;
  private monitorSinkEl: AudioSinkElement | null = null;

  private recordMasterGain: GainNode | null = null;
  private recordDest: MediaStreamAudioDestinationNode | null = null;

  private virtualPeakDb = -60;
  private virtualLastPeakAt = 0;

  private currentSampleRate: 44100 | 48000 = 48000;
  private virtualOutputDeviceId = 'default';
  private monitorOutputDeviceId = 'default';
  private virtualBusEnabled = false;
  private monitorBusEnabled = false;

  public readonly supportsSinkId: boolean =
    typeof window !== 'undefined' &&
    typeof HTMLMediaElement !== 'undefined' &&
    'setSinkId' in HTMLMediaElement.prototype;

  public ensureContext(sampleRate: 44100 | 48000 = this.currentSampleRate): AudioContext {
    if (!this.ctx) {
      this.currentSampleRate = sampleRate;
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx({ sampleRate });

      // Virtual Camera / Meet / Zoom Audio Bus
      this.virtualMasterGain = this.ctx.createGain();
      this.virtualMasterGain.gain.value = 1;
      this.virtualAnalyser = this.ctx.createAnalyser();
      this.virtualAnalyser.fftSize = 256;
      this.virtualDest = this.ctx.createMediaStreamDestination();
      this.virtualMasterGain.connect(this.virtualAnalyser);
      this.virtualAnalyser.connect(this.virtualDest);

      // Monitor / Headphones Bus
      this.monitorMasterGain = this.ctx.createGain();
      this.monitorMasterGain.gain.value = 0.85;
      this.monitorDest = this.ctx.createMediaStreamDestination();
      this.monitorMasterGain.connect(this.monitorDest);

      // Recording Bus
      this.recordMasterGain = this.ctx.createGain();
      this.recordMasterGain.gain.value = 1;
      this.recordDest = this.ctx.createMediaStreamDestination();
      this.recordMasterGain.connect(this.recordDest);

      // Hidden audio elements for real hardware sink routing (e.g. VB-CABLE / BlackHole)
      this.virtualSinkEl = document.createElement('audio') as AudioSinkElement;
      this.virtualSinkEl.autoplay = true;
      this.virtualSinkEl.srcObject = this.virtualDest.stream;
      this.virtualSinkEl.muted = true; // Enabled when Virtual Camera A/V is active or user monitors cable

      this.monitorSinkEl = document.createElement('audio') as AudioSinkElement;
      this.monitorSinkEl.autoplay = true;
      this.monitorSinkEl.srcObject = this.monitorDest.stream;
      this.monitorSinkEl.muted = false;
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public async resumeContext(): Promise<AudioContext> {
    const ctx = this.ensureContext();
    if (ctx.state === 'suspended') {
      try {
        await ctx.resume();
      } catch {
        // Ignore resume failure
      }
    }
    return ctx;
  }

  public getVirtualAudioStream(): MediaStream | null {
    this.ensureContext();
    return this.virtualDest?.stream ?? null;
  }

  public getRecordAudioStream(): MediaStream | null {
    this.ensureContext();
    return this.recordDest?.stream ?? null;
  }

  public isChannelConnected(channelId: string): boolean {
    const graph = this.channels.get(channelId);
    return Boolean(graph && graph.active);
  }

  private getOrCreateChannel(channel: AudioChannel): ChannelGraph {
    const ctx = this.ensureContext();
    const existing = this.channels.get(channel.id);
    if (existing) return existing;

    const highpass = ctx.createBiquadFilter();
    highpass.type = 'highpass';
    highpass.frequency.value = channel.filters.noiseFilterEnabled ? 85 : 20;
    highpass.Q.value = 0.7;

    const eqLow = ctx.createBiquadFilter();
    eqLow.type = 'lowshelf';
    eqLow.frequency.value = 120;
    eqLow.gain.value = channel.filters.eqLowDb;

    const eqMid = ctx.createBiquadFilter();
    eqMid.type = 'peaking';
    eqMid.frequency.value = 1100;
    eqMid.Q.value = 1.1;
    eqMid.gain.value = channel.filters.eqMidDb;

    const eqHigh = ctx.createBiquadFilter();
    eqHigh.type = 'highshelf';
    eqHigh.frequency.value = 7500;
    eqHigh.gain.value = channel.filters.eqHighDb;

    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = channel.filters.compressorEnabled ? -20 : 0;
    compressor.knee.value = 12;
    compressor.ratio.value = channel.filters.compressorEnabled ? 4 : 1;
    compressor.attack.value = 0.005;
    compressor.release.value = 0.14;

    const delay = ctx.createDelay(0.5);
    delay.delayTime.value = Math.max(0, Math.min(0.5, channel.filters.delayMs / 1000));

    const faderGain = ctx.createGain();
    faderGain.gain.value = channel.muted ? 0 : dbToGain(channel.volumeDb);

    const panner = ctx.createStereoPanner();
    panner.pan.value = Math.max(-1, Math.min(1, channel.pan));

    const splitter = ctx.createChannelSplitter(2);
    const analyserL = ctx.createAnalyser();
    analyserL.fftSize = 256;
    const analyserR = ctx.createAnalyser();
    analyserR.fftSize = 256;

    const sendVirtual = ctx.createGain();
    sendVirtual.gain.value = channel.sendToVirtualCam ? 1 : 0;
    const sendMonitor = ctx.createGain();
    sendMonitor.gain.value = channel.sendToMonitor ? 1 : 0;
    const sendRecord = ctx.createGain();
    sendRecord.gain.value = channel.sendToRecord ? 1 : 0;

    // Chain DSP
    highpass.connect(eqLow);
    eqLow.connect(eqMid);
    eqMid.connect(eqHigh);
    eqHigh.connect(compressor);
    compressor.connect(delay);
    delay.connect(faderGain);
    faderGain.connect(panner);

    // Meters
    panner.connect(splitter);
    splitter.connect(analyserL, 0);
    splitter.connect(analyserR, 1);

    // Silent keepalive sink forces Chromium to actively pull audio frames from
    // getDisplayMedia / desktop loopback streams into the analyser and VU meters
    const keepalive = ctx.createGain();
    keepalive.gain.value = 0;
    splitter.connect(keepalive);
    keepalive.connect(ctx.destination);

    // Routing buses
    if (this.virtualMasterGain) panner.connect(sendVirtual).connect(this.virtualMasterGain);
    if (this.monitorMasterGain) panner.connect(sendMonitor).connect(this.monitorMasterGain);
    if (this.recordMasterGain) panner.connect(sendRecord).connect(this.recordMasterGain);

    const graph: ChannelGraph = {
      id: channel.id,
      sourceNode: null,
      oscillator: null,
      sourceStream: null,
      highpass,
      eqLow,
      eqMid,
      eqHigh,
      compressor,
      delay,
      faderGain,
      panner,
      splitter,
      analyserL,
      analyserR,
      sendVirtual,
      sendMonitor,
      sendRecord,
      peakDb: -60,
      lastPeakAt: 0,
      active: false,
    };

    this.channels.set(channel.id, graph);
    return graph;
  }

  public syncChannelParams(channel: AudioChannel): void {
    const graph = this.channels.get(channel.id);
    if (!graph || !this.ctx) return;

    const now = this.ctx.currentTime;
    graph.faderGain.gain.setTargetAtTime(channel.muted ? 0 : dbToGain(channel.volumeDb), now, 0.015);
    graph.panner.pan.setTargetAtTime(Math.max(-1, Math.min(1, channel.pan)), now, 0.015);

    graph.sendVirtual.gain.setTargetAtTime(channel.sendToVirtualCam ? 1 : 0, now, 0.015);
    graph.sendMonitor.gain.setTargetAtTime(channel.sendToMonitor ? 1 : 0, now, 0.015);
    graph.sendRecord.gain.setTargetAtTime(channel.sendToRecord ? 1 : 0, now, 0.015);

    graph.highpass.frequency.setTargetAtTime(channel.filters.noiseFilterEnabled ? 85 : 20, now, 0.02);
    graph.eqLow.gain.setTargetAtTime(channel.filters.eqLowDb, now, 0.02);
    graph.eqMid.gain.setTargetAtTime(channel.filters.eqMidDb, now, 0.02);
    graph.eqHigh.gain.setTargetAtTime(channel.filters.eqHighDb, now, 0.02);
    graph.compressor.threshold.setTargetAtTime(channel.filters.compressorEnabled ? -20 : 0, now, 0.02);
    graph.compressor.ratio.setTargetAtTime(channel.filters.compressorEnabled ? 4 : 1, now, 0.02);
    graph.delay.delayTime.setTargetAtTime(Math.max(0, Math.min(0.5, channel.filters.delayMs / 1000)), now, 0.03);

    // Toggle oscillator on/off cleanly for test_tone channels
    if (channel.kind === 'test_tone') {
      if (!channel.muted && !graph.oscillator) {
        this.startTestTone(channel);
      } else if (channel.muted && graph.oscillator) {
        this.disconnectChannelSource(channel.id);
      }
    }
  }

  public syncMasterVirtual(gainDb: number, muted: boolean): void {
    if (!this.virtualMasterGain || !this.ctx) return;
    const now = this.ctx.currentTime;
    this.virtualMasterGain.gain.setTargetAtTime(muted ? 0 : dbToGain(gainDb), now, 0.015);
  }

  public attachMediaStream(channel: AudioChannel, stream: MediaStream): boolean {
    const audioTracks = stream.getAudioTracks();
    if (audioTracks.length === 0) return false;

    const ctx = this.ensureContext();
    const graph = this.getOrCreateChannel(channel);
    this.disconnectChannelSource(channel.id);

    const audioOnlyStream = new MediaStream(audioTracks);
    const srcNode = ctx.createMediaStreamSource(audioOnlyStream);
    srcNode.connect(graph.highpass);

    graph.sourceNode = srcNode;
    graph.sourceStream = audioOnlyStream;
    graph.active = true;
    this.syncChannelParams(channel);
    return true;
  }

  public startTestTone(channel: AudioChannel): void {
    const ctx = this.ensureContext();
    const graph = this.getOrCreateChannel(channel);
    this.disconnectChannelSource(channel.id);

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = 1000;
    const toneTrim = ctx.createGain();
    toneTrim.gain.value = 0.25;
    osc.connect(toneTrim);
    toneTrim.connect(graph.highpass);
    osc.start();

    graph.oscillator = osc;
    graph.sourceNode = toneTrim;
    graph.active = true;
    this.syncChannelParams(channel);
  }

  public disconnectChannelSource(channelId: string): void {
    const graph = this.channels.get(channelId);
    if (!graph) return;
    if (graph.oscillator) {
      try {
        graph.oscillator.stop();
        graph.oscillator.disconnect();
      } catch {
        // Ignore already stopped oscillator
      }
      graph.oscillator = null;
    }
    if (graph.sourceNode) {
      try {
        graph.sourceNode.disconnect();
      } catch {
        // Ignore disconnect error
      }
      graph.sourceNode = null;
    }
    graph.sourceStream = null;
    graph.active = false;
  }

  public removeChannel(channelId: string): void {
    this.disconnectChannelSource(channelId);
    const graph = this.channels.get(channelId);
    if (graph) {
      try {
        graph.highpass.disconnect();
        graph.panner.disconnect();
        graph.sendVirtual.disconnect();
        graph.sendMonitor.disconnect();
        graph.sendRecord.disconnect();
      } catch {
        // Ignore
      }
      this.channels.delete(channelId);
    }
  }

  public async setVirtualOutputDevice(deviceId: string): Promise<boolean> {
    this.virtualOutputDeviceId = deviceId;
    this.ensureContext();
    if (!this.virtualSinkEl) return false;
    if (this.supportsSinkId && this.virtualSinkEl.setSinkId) {
      try {
        await this.virtualSinkEl.setSinkId(deviceId === 'default' ? '' : deviceId);
        return true;
      } catch {
        return false;
      }
    }
    return false;
  }

  public async setMonitorOutputDevice(deviceId: string): Promise<boolean> {
    this.monitorOutputDeviceId = deviceId;
    this.ensureContext();
    if (!this.monitorSinkEl) return false;
    if (this.supportsSinkId && this.monitorSinkEl.setSinkId) {
      try {
        await this.monitorSinkEl.setSinkId(deviceId === 'default' ? '' : deviceId);
        return true;
      } catch {
        return false;
      }
    }
    return false;
  }

  public async setVirtualBusPlayback(enabled: boolean): Promise<void> {
    this.virtualBusEnabled = enabled;
    this.ensureContext();
    if (!this.virtualSinkEl) return;
    // Prevent audio feedback loop on default speakers when user is NOT routing to a virtual cable
    const isDefaultSpeaker = this.virtualOutputDeviceId === 'default' || this.virtualOutputDeviceId === '';
    this.virtualSinkEl.muted = !enabled || (isDefaultSpeaker && !this.monitorBusEnabled);
    if (enabled) {
      try {
        await this.virtualSinkEl.play();
      } catch {
        // Browser autoplay guard
      }
    }
  }

  public async setMonitorPlayback(enabled: boolean): Promise<void> {
    this.monitorBusEnabled = enabled;
    this.ensureContext();
    if (!this.monitorSinkEl) return;
    this.monitorSinkEl.muted = !enabled;
    if (enabled) {
      try {
        await this.monitorSinkEl.play();
      } catch {
        // Browser autoplay guard
      }
    }
  }

  public playChimeToVirtualBus(): void {
    const ctx = this.ensureContext();
    if (!this.virtualMasterGain || !this.monitorMasterGain) return;

    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99]; // C5, E5, G5 triad
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      const start = now + idx * 0.08;
      env.gain.setValueAtTime(0.0001, start);
      env.gain.linearRampToValueAtTime(0.18, start + 0.02);
      env.gain.exponentialRampToValueAtTime(0.0001, start + 0.32);
      osc.connect(env);
      env.connect(this.virtualMasterGain!);
      env.connect(this.monitorMasterGain!);
      osc.start(start);
      osc.stop(start + 0.35);
    });
    if (this.monitorSinkEl) {
      this.monitorSinkEl.muted = false;
      void this.monitorSinkEl.play().catch(() => {});
    }
  }

  public readChannelMeter(channelId: string): AudioMeterReading {
    const graph = this.channels.get(channelId);
    if (!graph || !graph.active) {
      return { leftDb: -60, rightDb: -60, peakDb: -60, clipping: false };
    }

    graph.analyserL.getFloatTimeDomainData(this.sampleBuffer);
    const leftDb = computeRmsDbFromTimeDomain(this.sampleBuffer);
    graph.analyserR.getFloatTimeDomainData(this.sampleBuffer);
    const rightDb = computeRmsDbFromTimeDomain(this.sampleBuffer);

    const maxDb = Math.max(leftDb, rightDb);
    const now = performance.now();
    if (maxDb >= graph.peakDb || now - graph.lastPeakAt > 1200) {
      graph.peakDb = maxDb;
      graph.lastPeakAt = now;
    }

    return {
      leftDb,
      rightDb,
      peakDb: graph.peakDb,
      clipping: maxDb > -0.5,
    };
  }

  public readVirtualMasterMeter(): AudioMeterReading {
    if (!this.virtualAnalyser) {
      return { leftDb: -60, rightDb: -60, peakDb: -60, clipping: false };
    }
    this.virtualAnalyser.getFloatTimeDomainData(this.sampleBuffer);
    const db = computeRmsDbFromTimeDomain(this.sampleBuffer);
    const now = performance.now();
    if (db >= this.virtualPeakDb || now - this.virtualLastPeakAt > 1200) {
      this.virtualPeakDb = db;
      this.virtualLastPeakAt = now;
    }
    return {
      leftDb: db,
      rightDb: db,
      peakDb: this.virtualPeakDb,
      clipping: db > -0.5,
    };
  }

  public getDiagnostics() {
    return {
      contextState: this.ctx?.state ?? 'idle',
      sampleRate: this.ctx?.sampleRate ?? this.currentSampleRate,
      virtualBusEnabled: this.virtualBusEnabled,
      monitorOutputDeviceId: this.monitorOutputDeviceId,
      virtualOutputDeviceId: this.virtualOutputDeviceId,
      supportsSinkId: this.supportsSinkId,
      activeChannelCount: Array.from(this.channels.values()).filter((c) => c.active).length,
    };
  }

  public dispose(): void {
    this.channels.forEach((_, id) => this.disconnectChannelSource(id));
    this.channels.clear();
    if (this.virtualSinkEl) {
      this.virtualSinkEl.pause();
      this.virtualSinkEl.srcObject = null;
    }
    if (this.monitorSinkEl) {
      this.monitorSinkEl.pause();
      this.monitorSinkEl.srcObject = null;
    }
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
