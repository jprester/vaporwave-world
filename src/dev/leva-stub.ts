// Production stand-in for `leva`, selected by vite.config.ts for builds. All
// controls return their defaults and no panel renders, so the app behaves the
// same without leva in the bundle. Development keeps the real package.

type ControlSchema = Record<string, unknown>;
type ControlValue<S> = S extends { value: infer V } ? V : S;
type ControlValues<S extends ControlSchema> = {
  [K in keyof S]: ControlValue<S[K]>;
};

export function useControls<S extends ControlSchema>(
  _name: string,
  schema: S,
): ControlValues<S> {
  const values: Record<string, unknown> = {};
  for (const [key, control] of Object.entries(schema)) {
    values[key] =
      control !== null && typeof control === "object" && "value" in control
        ? (control as { value: unknown }).value
        : control;
  }
  return values as ControlValues<S>;
}

export function Leva() {
  return null;
}
