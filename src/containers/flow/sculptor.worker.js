import {createBeast} from "./beast";
import {sculptHero} from "./fighter";
import {createImps} from "./imp";
import {recall} from "./sculpt";

/* Sculpts all figures away from the page. The first ones needed come first. */
const send = name => {
  const shapes = recall(name);
  const buffers = shapes.flatMap(s => Object.values(s).map(a => a.buffer));
  // eslint-disable-next-line no-restricted-globals
  self.postMessage({name, shapes}, buffers);
};
const imps = createImps(thing => thing);
imps(false);
send("imp false");
sculptHero();
send("hero");
createBeast();
send("beast");
imps(true);
send("imp true");
