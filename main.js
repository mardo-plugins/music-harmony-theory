import {preview} from "./lib/preview.js";
import {renderHarmony} from "./lib/studio.js";

export function onLoad(context) {
  return preview(context, ["harmony", "theory", "chords-theory"], "toggleHarmony", renderHarmony);
}
