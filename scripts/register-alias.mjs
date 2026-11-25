// Registers the alias hook for `node --test` and for the gate scripts.
import { register } from "node:module";

register("./alias-loader.mjs", import.meta.url);
