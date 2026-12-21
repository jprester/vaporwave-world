// TSL, untyped. @types/three types every node by its GLSL-ish type, which is
// precise but fights swizzles, varyings and Fn parameters at every step of a
// shader graph. Shader code in this project reads TSL through this facade;
// the classes it feeds (materials, render targets) stay fully typed from
// "three/webgpu".
import * as TSL from "three/tsl";

/* eslint-disable @typescript-eslint/no-explicit-any */
export const tsl: any = TSL;
export type N = any;
