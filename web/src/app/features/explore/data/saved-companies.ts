import { DOCUMENT, DestroyRef, Injectable, computed, inject, signal } from '@angular/core';

/** The same steps as ApplicationStatus in the API. */
export const STATUSES = ['interested', 'applied', 'interview', 'offer', 'rejected'] as const;
export type SavedStatus = (typeof STATUSES)[number];

export interface SavedCompany {
  readonly slug: string;
  readonly status: SavedStatus;
  readonly note: string;
  /** Local time as an input gives it, such as 2027-01-03T10:00, or empty. */
  readonly at: string;
}

export const NOTE_LENGTH = 500;
const STORAGE_KEY = 'wtw-saved';

/** The visitor's own list of companies. It stays in this browser and is never sent anywhere. */
@Injectable({ providedIn: 'root' })
export class SavedCompanies {
  private readonly entries = signal<ReadonlyMap<string, SavedCompany>>(
    read(localStorage.getItem(STORAGE_KEY)),
  );
  /** Removed since the page opened, so that saving again brings the note back. */
  private readonly removed = new Map<string, SavedCompany>();

  /** The browser refused to store the last change, for example because it has no space left. */
  readonly notStored = signal(false);
  /** Changes only when a company is added or removed, not while a note is typed. */
  readonly slugs = computed<ReadonlySet<string>>(() => new Set(this.entries().keys()), {
    equal: (a, b) => a.size === b.size && [...a].every((slug) => b.has(slug)),
  });

  constructor() {
    const window = inject(DOCUMENT).defaultView!;
    const follow = ({ key, newValue }: StorageEvent) => {
      if (key === STORAGE_KEY) this.entries.set(read(newValue));
    };
    // Keeps other open tabs from overwriting each other.
    window.addEventListener('storage', follow);
    inject(DestroyRef).onDestroy(() => window.removeEventListener('storage', follow));
  }

  get(slug: string): SavedCompany | undefined {
    return this.entries().get(slug);
  }

  toggle(slug: string): void {
    const entries = new Map(this.entries());
    const entry = entries.get(slug);
    if (entry) {
      entries.delete(slug);
      this.removed.set(slug, entry);
    } else entries.set(slug, this.removed.get(slug) ?? { slug, status: 'interested', note: '', at: '' });
    this.store(entries);
  }

  change(slug: string, change: Partial<Omit<SavedCompany, 'slug'>>): void {
    const entry = this.get(slug);
    if (entry) this.store(new Map(this.entries()).set(slug, { ...entry, ...change }));
  }

  private store(entries: ReadonlyMap<string, SavedCompany>): void {
    this.entries.set(entries);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify([...entries.values()]));
      this.notStored.set(false);
    } catch {
      this.notStored.set(true);
    }
  }
}

/** Reads what an older version or the visitor may have left there, and drops what does not fit. */
function read(text: string | null): ReadonlyMap<string, SavedCompany> {
  try {
    const list: unknown = JSON.parse(text ?? '[]');
    if (!Array.isArray(list)) return new Map();
    return new Map(
      list
        .filter((x): x is Partial<SavedCompany> & { slug: string } => typeof x?.slug === 'string')
        .map(({ slug, status, note, at }) => [
          slug,
          {
            slug,
            status: STATUSES.find((known) => known === status) ?? 'interested',
            note: typeof note === 'string' ? note.slice(0, NOTE_LENGTH) : '',
            at: typeof at === 'string' && !Number.isNaN(Date.parse(at)) ? at : '',
          },
        ]),
    );
  } catch {
    return new Map();
  }
}
