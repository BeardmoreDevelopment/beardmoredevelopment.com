// Entry point: the page behaviour, then the drawing where the browser can show it.
import { $, initPage } from './page';

initPage();

const root = document.documentElement;
const noGL = () => root.classList.add('no-gl');

function canDraw(): boolean {
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  if (connection?.saveData) return false;
  return !!document.createElement('canvas').getContext('webgl2');
}

const canvas = $<HTMLCanvasElement>('#gl');
const labels = $('#labels');
// three.js is large, so it is only fetched where it can be used. Everyone else gets the static diagram.
if (canvas && labels && canDraw()) import('./model').then(({ initModel }) => initModel(canvas, labels)).catch(noGL);
else noGL();
