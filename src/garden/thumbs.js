// Small copies of the project pictures, made for the garden's cards and the
// projects booth (the originals run up to 4.5 MB; these are 10 to 60 KB).
const files = import.meta.glob('./projects/*.webp', { eager: true, import: 'default' });
export const thumbFor = (image) => image && files[`./projects/${image.replace(/\.\w+$/, '')}.webp`];
