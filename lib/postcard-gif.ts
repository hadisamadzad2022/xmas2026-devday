export async function postcardGif(draw: (phase: number) => ImageData) {
  const { GIFEncoder, quantize, applyPalette } = await import("gifenc");
  const encoder = GIFEncoder();
  const frames = 48;
  for (let i = 0; i < frames; i++) {
    await new Promise<void>((resolve) => setTimeout(resolve, 0));
    const { data, width, height } = draw(i / frames);
    const palette = quantize(data, 256);
    encoder.writeFrame(applyPalette(data, palette), width, height, { palette, delay: i % 2 ? 80 : 70, repeat: 0 });
  }
  encoder.finish();
  return new Blob([new Uint8Array(encoder.bytes())], { type: "image/gif" });
}
