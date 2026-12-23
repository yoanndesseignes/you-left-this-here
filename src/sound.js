let ctx, filter, gain, source;

/** Le son des vagues, étouffé dès qu'on passe sous la surface. Chargé seulement si on l'active. */
export async function toggleSound(on) {
  if (on && !ctx) {
    ctx = new AudioContext();
    filter = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 18000 });
    gain = new GainNode(ctx, { gain: 0 });
    filter.connect(gain).connect(ctx.destination);
    const res = await fetch(`${import.meta.env.BASE_URL}sound/waves.mp3`);
    source = new AudioBufferSourceNode(ctx, { buffer: await ctx.decodeAudioData(await res.arrayBuffer()), loop: true });
    source.connect(filter); source.start();
  }
  if (!ctx) return;
  if (on) await ctx.resume();
  gain.gain.setTargetAtTime(on ? 0.7 : 0, ctx.currentTime, 0.25);
}

export function setDepth(under) {
  if (filter) filter.frequency.setTargetAtTime(18000 * (1 - under) ** 3 + 260, ctx.currentTime, 0.12);
}
