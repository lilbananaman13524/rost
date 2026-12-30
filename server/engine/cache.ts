import { compatibleKey } from "./semantic.ts";
import type { Store } from "./store.ts";
import { revision } from "./config.ts";
import { registry } from "./registry.ts";
import { strictRating, type Rating, type Work } from "./skills.ts";
export interface Candidate {
  signature: string;
  encoder: string;
  vector: Float32Array;
  match?: Rating;
}
export interface Shadow {
  lookup(work: Work, id: string): Promise<Candidate | undefined>;
}
export class Cache {
  private readonly namespace: string;
  constructor(
    readonly store: Store,
    readonly owner = "",
  ) {
    const { cfg } = store;
    this.namespace = store.key(
      JSON.stringify([
        owner,
        cfg.url?.href,
        cfg.epoch,
        cfg.ttl,
        cfg.modelFor("score"),
        registry.score.id,
        registry.score.prompt,
        registry.score.schema,
      ]),
    );
  }
  id(work: Work, version = revision) {
    return this.store.key(
      this.namespace + ":" + version + ":" + JSON.stringify(work),
    );
  }
  private signature(work: Work) {
    return this.store.key(
      this.namespace + ":" + revision + ":" + compatibleKey(work),
    );
  }
  equivalent(work: Work) {
    if (!this.store.cfg.cache || this.store.cfg.shadow) return;
    const signature = this.signature(work);
    try {
      const row = this.store.db
        .prepare(
          "SELECT id FROM cache WHERE signature=? AND version=? AND expires>? ORDER BY rowid DESC LIMIT 1",
        )
        .get(signature, revision, Date.now());
      if (row) return this.read(String(row.id));
    } catch {
      this.store.event("cache-error");
    }
  }
  read(id: string): Rating | undefined {
    if (!this.store.cfg.cache) return;
    try {
      const row = this.store.db
        .prepare(
          "SELECT rating FROM cache WHERE id=? AND version=? AND expires>?",
        )
        .get(id, revision, Date.now());
      if (row) return strictRating.parse(JSON.parse(String(row.rating)));
    } catch {
      this.store.event("cache-error");
    }
  }
  write(id: string, value: Rating, candidate?: Candidate, work?: Work) {
    if (!this.store.cfg.cache || value.preliminary) return;
    try {
      this.store.db
        .prepare("INSERT OR REPLACE INTO cache VALUES(?,?,?,?,?,?,?)")
        .run(
          id,
          revision,
          Date.now() + this.store.cfg.ttl,
          JSON.stringify(strictRating.parse(value)),
          candidate?.signature ??
            (work && !this.store.cfg.shadow ? this.signature(work) : null),
          candidate
            ? new Uint8Array(
                candidate.vector.buffer,
                candidate.vector.byteOffset,
                candidate.vector.byteLength,
              )
            : null,
          candidate?.encoder ?? null,
        );
      this.store.db.exec(
        "DELETE FROM cache WHERE rowid IN (SELECT rowid FROM cache ORDER BY rowid DESC LIMIT -1 OFFSET 2048)",
      );
    } catch {
      this.store.event("cache-error");
    }
  }
}
