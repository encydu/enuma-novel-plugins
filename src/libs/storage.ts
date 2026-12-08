export type StorageItem<T = unknown> = {
  created: Date;
  value: T;
  expires?: number;
};

class Storage {
  private db: Record<string, StorageItem>;

  constructor() {
    this.db = {};
  }

  set<T>(key: string, value: T, expires?: Date | number): void {
    this.db[key] = {
      created: new Date(),
      value,
      expires: expires instanceof Date ? expires.getTime() : expires,
    };
  }

  get<T = unknown>(key: string, raw: true): StorageItem<T> | undefined;
  get<T = unknown>(key: string, raw?: false): T | undefined;
  get<T = unknown>(key: string, raw?: boolean): T | StorageItem<T> | undefined {
    const item = this.db[key] as StorageItem<T> | undefined;
    if (item?.expires && Date.now() > item.expires) {
      this.delete(key);
      return undefined;
    }
    return raw ? item : item?.value;
  }

  getAllKeys(): string[] {
    return Object.keys(this.db);
  }

  delete(key: string): void {
    delete this.db[key];
  }

  clearAll(): void {
    this.db = {};
  }
}

export const storage = new Storage();

type StorageObject = Record<string, string>;

class LocalStorage {
  private db: StorageObject;

  constructor() {
    this.db = {};
  }

  get(): StorageObject | undefined {
    return this.db;
  }
}

export const localStorage = new LocalStorage();
export const sessionStorage = new LocalStorage();
