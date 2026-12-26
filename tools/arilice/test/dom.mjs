// a small stand-in for the browser, drawing with Skia (the engine Chrome's canvas uses)
import { createCanvas, GlobalFonts, loadImage, Image, Path2D } from '@napi-rs/canvas';
import fs from 'node:fs';
const F=new URL('../build/',import.meta.url).pathname;
GlobalFonts.registerFromPath(F+'display.woff2','Space Grotesk'); GlobalFonts.registerFromPath(F+'mono.woff2','JetBrains Mono');
export { createCanvas, loadImage };
