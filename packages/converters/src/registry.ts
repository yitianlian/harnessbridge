import type { Converter, DetectionResult } from "./types.js";

export interface DetectionEntry extends DetectionResult {
  tool: string;
  displayName: string;
}

export class ConverterRegistry {
  private converters = new Map<string, Converter>();

  register(converter: Converter): void {
    this.converters.set(converter.id, converter);
  }

  get(id: string): Converter | undefined {
    return this.converters.get(id);
  }

  list(): Converter[] {
    return [...this.converters.values()];
  }

  ids(): string[] {
    return [...this.converters.keys()];
  }

  /** Auto-detect which tools have config in the project */
  async detect(projectRoot: string): Promise<DetectionEntry[]> {
    const results = await Promise.all(
      [...this.converters.values()].map(async (c) => ({
        tool: c.id,
        displayName: c.displayName,
        ...(await c.detect(projectRoot)),
      })),
    );
    return results
      .filter((r) => r.detected)
      .sort((a, b) => b.confidence - a.confidence);
  }
}

/** Global converter registry */
export const registry = new ConverterRegistry();
