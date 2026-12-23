// Unpacks a light panorama away from the page's own thread: on a slow laptop this takes a third of a second, which would otherwise be a visible stop.
import { EXRLoader } from 'three/addons/loaders/EXRLoader.js';

const exr = new EXRLoader();
onmessage = ({ data: { id, buffer } }) => { try { const { data, width, height } = exr.parse(buffer); postMessage({ id, data, width, height }, [data.buffer]); } catch (e) { postMessage({ id, error: String(e) }); } };
