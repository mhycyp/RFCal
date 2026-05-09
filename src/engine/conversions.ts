export function dbToLinear(valueDb: number): number {
  return 10 ** (valueDb / 10);
}

export function linearToDb(value: number): number {
  if (value <= 0) {
    throw new Error("Linear value must be greater than zero.");
  }

  return 10 * Math.log10(value);
}

export function mhzToHz(valueMHz: number): number {
  return valueMHz * 1_000_000;
}
