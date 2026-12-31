import {recall, remember} from "./sculpt";

/* Has the figures made by a worker. If that is not possible the page makes
   each of them itself when it is needed. */
let worker = null;
let alone = false;
const waiting = [];

const answer = () => {
  waiting
    .splice(0)
    .forEach(w => (hasShape(w.name) ? w.done() : waiting.push(w)));
};
export const hasShape = name => alone || Boolean(recall(name));

export function shapeOf(name) {
  if (!worker && !alone) {
    const giveUp = () => {
      alone = true;
      if (worker) worker.terminate();
      answer();
    };
    try {
      worker = new Worker(new URL("./sculptor.worker.js", import.meta.url));
      worker.onmessage = ({data}) => {
        if (!recall(data.name)) remember(data.name, data.shapes);
        answer();
        if (data.name === "imp true") worker.terminate();
      };
      worker.onerror = giveUp;
    } catch (error) {
      giveUp();
    }
  }
  return new Promise(done => {
    waiting.push({name, done});
    answer();
  });
}
