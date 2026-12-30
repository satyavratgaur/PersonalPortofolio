// Shojumaru, a brush-style display face (SIL Open Font License, served by
// Google Fonts from the link in index.html), for three places only: the zen lawn,
// the "Find me online" board and Satya's Digital Twin. Everything else keeps
// its own fonts.
export const DISPLAY = "Shojumaru, Georgia, 'Times New Roman', serif";

// The signs are drawn once into canvases, so the face has to be loaded first.
// The scene waits for it, but never longer than a second: past that the signs
// use Georgia rather than hold up the garden.
export const displayFontReady = () =>
  Promise.race([
    document.fonts && document.fonts.load ? document.fonts.load("48px Shojumaru").catch(() => {}) : Promise.resolve(),
    new Promise((resolve) => setTimeout(resolve, 1000)),
  ]);
